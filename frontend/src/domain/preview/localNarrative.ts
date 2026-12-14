import { localAnalysis } from "@/domain/preview/localEngine";
import type { BusinessProfile, Narrative } from "@/types/analysis";

const COPY = {
  ru: {
    summary:
      "Ниже — пояснение по правилам. Цифры на экране посчитал финансовый движок, не языковая модель.",
    strength: "Оценка опирается только на показатели, которые вы ввели.",
    challenge: "Часть возможностей остаётся качественной, пока не хватает исходных данных.",
    quick: "Начните с возможности с небольшим усилием и уже посчитанным эффектом.",
    strategic: "Практики удержания и автоматизации меняют приоритет, но не заменяют расчёт.",
    risk: "Это сценарий. Он не обещает выручку.",
    missing: "Добавьте пустые показатели, если хотите увидеть оценку вместо качественной карточки.",
    note: "Карточка построена по формуле и допущению, которые подписаны в расчёте.",
    action: "Сверьте исходные данные и решите, подходит ли иллюстративное допущение.",
    experiment:
      "Выберите одну возможность и измерьте её на коротком отрезке, не складывая её с другими.",
    metric: "Смотрите отдельную оценку на карточке и полноту данных.",
  },
  en: {
    summary:
      "This explanation comes from rules. The figures on screen were calculated by the financial engine, not a language model.",
    strength: "The assessment uses only the figures you entered.",
    challenge: "Some opportunities stay qualitative until the missing inputs are known.",
    quick: "Start with a low-effort opportunity that already has a calculated effect.",
    strategic:
      "Retention and automation practices change priority. They do not replace the calculation.",
    risk: "This is a scenario. It does not promise revenue.",
    missing: "Fill the blank figures if you want an estimate instead of a qualitative card.",
    note: "The card uses the formula and the labeled assumption in the calculation.",
    action: "Check the inputs and decide whether the illustrative assumption fits.",
    experiment: "Run one opportunity on a short window. Do not add it to the others.",
    metric: "Use the separate estimate on the card and the data-completeness figure.",
  },
} as const;

const DEMO: Record<string, { ru: DemoCopy; en: DemoCopy }> = {
  beauty_salon: {
    ru: {
      summary:
        "У салона уже есть поток записей и заметная доля гостей, которые давно не приходили. Имеет смысл отдельно посмотреть чек и возврат этих гостей.",
      experiment:
        "Возьмите гостей без визита дольше обычного цикла и предложите им одно конкретное возвращение. Через две недели посчитайте, сколько записей состоялось.",
      action:
        "Перед акцией запишите, кто уже не ходит, и не смешивайте эту группу с новыми заявками.",
    },
    en: {
      summary:
        "The salon already has a booking flow and a known group of guests who have not returned. Look at the ticket and that group separately.",
      experiment:
        "Take guests who missed their usual cycle and offer one specific reason to come back. After two weeks, count the visits that happened.",
      action:
        "Write down who has already stopped coming before the offer, and keep that group apart from new inquiries.",
    },
  },
  restaurant_cafe: {
    ru: {
      summary:
        "У кофейни много коротких покупок. Рост чека и повторный визит — разные решения, их не нужно складывать в одну сумму.",
      experiment:
        "На две недели предложите один понятный дозаказ к самому частому напитку и посчитайте, как часто его берут.",
      action: "Не обещайте гостю скидку, пока не видно, окупается ли дозаказ.",
    },
    en: {
      summary:
        "The café has many short purchases. A higher ticket and a repeat visit are different decisions. Do not add them into one sum.",
      experiment:
        "For two weeks, offer one clear add-on to the most common drink and count how often it is taken.",
      action: "Do not add a discount until you can see whether the add-on pays for itself.",
    },
  },
  ecommerce: {
    ru: {
      summary:
        "У магазина есть и рекламный поток, и покупатели, которые перестали заказывать. Конверсию лидов и возврат старых покупателей считайте раздельно.",
      experiment:
        "На одной кампании меняйте только страницу товара или только письмо тем, кто давно не покупал. Не оба сразу.",
      action: "Сначала зафиксируйте текущую конверсию лида, иначе будет не с чем сравнить.",
    },
    en: {
      summary:
        "The store has both an ad flow and buyers who stopped ordering. Count lead conversion and reactivation separately.",
      experiment:
        "In one campaign, change only the product page or only the note to people who have not ordered. Not both at once.",
      action:
        "Write down the current lead conversion before the test, or there is nothing to compare.",
    },
  },
};

type DemoCopy = { summary: string; experiment: string; action: string };

export function localNarrative(profile: BusinessProfile, language: "ru" | "en"): Narrative {
  const lang = language === "en" ? "en" : "ru";
  const copy: { summary: string; experiment: string; action: string } & Record<string, string> = {
    ...COPY[lang],
  };
  const specific = profile.fictional ? DEMO[profile.industry]?.[lang] : undefined;
  if (specific) {
    copy.summary = specific.summary;
    copy.experiment = specific.experiment;
    copy.action = specific.action;
  }
  const analysis = localAnalysis(profile);
  const missing = analysis.data_completeness.missing_fields.slice(0, 8);
  return {
    source: profile.fictional ? "demo" : "rules",
    provider: profile.fictional ? "demo" : "rules",
    model: null,
    error_code: null,
    executive_summary: copy.summary,
    strengths: [copy.strength],
    challenges: [copy.challenge],
    opportunity_notes: analysis.opportunities.map((item) => ({
      opportunity_id: item.id,
      explanation: copy.note,
      actions: [copy.action],
      experiment: copy.experiment,
      success_metric: copy.metric,
      risk: copy.risk,
    })),
    quick_wins: [copy.quick],
    strategic: [copy.strategic],
    recommendations: [copy.action],
    industry_examples: [],
    experiments: [copy.experiment],
    success_metrics: [copy.metric],
    risks: [copy.risk],
    missing_information: missing.length ? missing : [copy.missing],
  };
}
