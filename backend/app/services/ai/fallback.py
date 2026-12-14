from __future__ import annotations

from app.domain.models import Analysis, Profile
from app.services.ai.narrative import Narrative, OpportunityNote

_COPY = {
    "ru": {
        "summary": "Ниже — пояснение по правилам. Цифры на экране посчитал финансовый движок, не языковая модель.",  # noqa: E501
        "strength": "Оценка опирается только на показатели, которые вы ввели.",
        "challenge": "Часть возможностей остаётся качественной, пока не хватает исходных данных.",
        "quick": "Начните с возможности с небольшим усилием и уже посчитанным эффектом.",
        "strategic": "Практики удержания и автоматизации меняют приоритет, но не заменяют расчёт.",
        "risk": "Это сценарий. Он не обещает выручку.",
        "missing": "Добавьте пустые показатели, если хотите увидеть оценку вместо качественной карточки.",  # noqa: E501
        "note": "Карточка построена по формуле и допущению, которые подписаны в расчёте.",
        "action": "Сверьте исходные данные и решите, подходит ли иллюстративное допущение.",
        "experiment": "Выберите одну возможность и измерьте её на коротком отрезке, не складывая её с другими.",  # noqa: E501
        "metric": "Смотрите отдельную оценку на карточке и полноту данных.",
    },
    "en": {
        "summary": "This explanation comes from rules. The figures on screen were calculated by the financial engine, not a language model.",  # noqa: E501
        "strength": "The assessment uses only the figures you entered.",
        "challenge": "Some opportunities stay qualitative until the missing inputs are known.",
        "quick": "Start with a low-effort opportunity that already has a calculated effect.",
        "strategic": "Retention and automation practices change priority. They do not replace the calculation.",  # noqa: E501
        "risk": "This is a scenario. It does not promise revenue.",
        "missing": "Fill the blank figures if you want an estimate instead of a qualitative card.",
        "note": "The card uses the formula and the labeled assumption in the calculation.",
        "action": "Check the inputs and decide whether the illustrative assumption fits.",
        "experiment": "Run one opportunity on a short window. Do not add it to the others.",
        "metric": "Use the separate estimate on the card and the data-completeness figure.",
    },
}

_DEMO = {
    "beauty_salon": {
        "ru": {
            "summary": "У салона уже есть поток записей и заметная доля гостей, которые давно не приходили. Имеет смысл отдельно посмотреть чек и возврат этих гостей.",  # noqa: E501
            "experiment": "Возьмите гостей без визита дольше обычного цикла и предложите им одно конкретное возвращение. Через две недели посчитайте, сколько записей состоялось.",  # noqa: E501
            "action": "Перед акцией запишите, кто уже не ходит, и не смешивайте эту группу с новыми заявками.",  # noqa: E501
        },
        "en": {
            "summary": "The salon already has a booking flow and a known group of guests who have not returned. Look at the ticket and that group separately.",  # noqa: E501
            "experiment": "Take guests who missed their usual cycle and offer one specific reason to come back. After two weeks, count the visits that happened.",  # noqa: E501
            "action": "Write down who has already stopped coming before the offer, and keep that group apart from new inquiries.",  # noqa: E501
        },
    },
    "restaurant_cafe": {
        "ru": {
            "summary": "У кофейни много коротких покупок. Рост чека и повторный визит — разные решения, их не нужно складывать в одну сумму.",  # noqa: E501
            "experiment": "На две недели предложите один понятный дозаказ к самому частому напитку и посчитайте, как часто его берут.",  # noqa: E501
            "action": "Не обещайте гостю скидку, пока не видно, окупается ли дозаказ.",
        },
        "en": {
            "summary": "The café has many short purchases. A higher ticket and a repeat visit are different decisions. Do not add them into one sum.",  # noqa: E501
            "experiment": "For two weeks, offer one clear add-on to the most common drink and count how often it is taken.",  # noqa: E501
            "action": "Do not add a discount until you can see whether the add-on pays for itself.",
        },
    },
    "ecommerce": {
        "ru": {
            "summary": "У магазина есть и рекламный поток, и покупатели, которые перестали заказывать. Конверсию лидов и возврат старых покупателей считайте раздельно.",  # noqa: E501
            "experiment": "На одной кампании меняйте только страницу товара или только письмо тем, кто давно не покупал. Не оба сразу.",  # noqa: E501
            "action": "Сначала зафиксируйте текущую конверсию лида, иначе будет не с чем сравнить.",
        },
        "en": {
            "summary": "The store has both an ad flow and buyers who stopped ordering. Count lead conversion and reactivation separately.",  # noqa: E501
            "experiment": "In one campaign, change only the product page or only the note to people who have not ordered. Not both at once.",  # noqa: E501
            "action": "Write down the current lead conversion before the test, or there is nothing to compare.",  # noqa: E501
        },
    },
}


def rule_narrative(
    profile: Profile, analysis: Analysis, language: str, *, error_code: str | None = None
) -> Narrative:  # noqa: E501
    copy = _COPY["en" if language == "en" else "ru"]
    source = "unavailable" if error_code else "rules"
    return _build(profile, analysis, copy, source=source, provider="rules", error_code=error_code)


def demo_narrative(profile: Profile, analysis: Analysis, language: str) -> Narrative:
    language_key = "en" if language == "en" else "ru"
    specific = _DEMO.get(profile.industry.value, {}).get(language_key)
    copy = dict(_COPY[language_key])
    if specific:
        copy["summary"] = specific["summary"]
        copy["experiment"] = specific["experiment"]
        copy["action"] = specific["action"]
    return _build(profile, analysis, copy, source="demo", provider="demo", error_code=None)


def _build(
    profile: Profile,
    analysis: Analysis,
    copy: dict[str, str],
    *,
    source: str,
    provider: str,
    error_code: str | None,
) -> Narrative:
    del profile
    notes = tuple(
        OpportunityNote(
            opportunity_id=item.id,
            explanation=copy["note"],
            actions=(copy["action"],),
            experiment=copy["experiment"],
            success_metric=copy["metric"],
            risk=copy["risk"],
        )
        for item in analysis.opportunities
    )
    return Narrative(
        source=source,
        provider=provider,
        model=None,
        error_code=error_code,
        executive_summary=copy["summary"],
        strengths=(copy["strength"],),
        challenges=(copy["challenge"],),
        opportunity_notes=notes,
        quick_wins=(copy["quick"],),
        strategic=(copy["strategic"],),
        recommendations=(copy["action"],),
        industry_examples=(),
        experiments=(copy["experiment"],),
        success_metrics=(copy["metric"],),
        risks=(copy["risk"],),
        missing_information=tuple(analysis.data_completeness.missing_fields[:8])
        or (copy["missing"],),  # noqa: E501
    )
