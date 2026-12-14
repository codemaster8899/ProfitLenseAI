import type { DraftScenario } from "@/types/scenario";
import type { ActionPlanRecord, MarketingDraft, PlanTask } from "@/types/plan";

const STEPS: Record<string, [string, string, string, string]> = {
  aov_increase: [
    "Выберите одну дополнительную позицию к самому частому заказу.",
    "Две недели предлагайте её каждому второму клиенту и считайте согласия.",
    "Оставьте формулировку, которую сотрудники произносят без подсказки.",
    "Запишите порядок предложения и решите, на какие смены его распространить.",
  ],
  reactivation: [
    "Выпишите клиентов, которые не приходили дольше обычного цикла.",
    "Отправьте одному короткому списку одно конкретное приглашение вернуться.",
    "Сравните, кто ответил, и уберите формулировку, на которую не отвечают.",
    "Опишите, кого звать повторно, и не смешивайте этот список с новыми заявками.",
  ],
  appointment_recovery: [
    "Посмотрите, какие записи срываются чаще всего.",
    "Для одного вида записи добавьте напоминание и запасное окно.",
    "Сравните, сколько окон удалось занять, и уберите лишнее напоминание.",
    "Закрепите один порядок напоминания для всех администраторов.",
  ],
  conversion: [
    "Запишите, сколько заявок сейчас становятся покупкой.",
    "Измените только один экран или один ответ на заявку и смотрите две недели.",
    "Оставьте изменение, после которого заявок стало больше покупок.",
    "Опишите этот ответ так, чтобы его мог повторить другой сотрудник.",
  ],
};

export function scenarioSignature(draft: DraftScenario): string {
  return JSON.stringify({
    selected: [...draft.selected].sort(),
    preset: draft.preset,
    confirm: draft.confirmDistinctGroups,
    ramp: draft.rampMonths,
    overrides: draft.overrides,
  });
}

export function localDemoPlan(
  profileId: string,
  profileUpdatedAt: string,
  draft: DraftScenario,
): ActionPlanRecord {
  const ids = draft.selected.filter((id) => id in STEPS).slice(0, 3);
  const chosen = ids.length ? ids : ["aov_increase"];
  const tasks: PlanTask[] = [];
  for (const [index, opportunityId] of chosen.entries()) {
    const steps = STEPS[opportunityId] ?? STEPS.aov_increase;
    steps.forEach((description, weekIndex) => {
      const week = weekIndex + 1;
      tasks.push({
        id: `${opportunityId}-w${week}`,
        opportunity_id: opportunityId,
        week,
        title: description.replace(/\.$/, ""),
        description,
        priority: week < 3 ? "high" : "medium",
        effort: week === 1 ? "low" : "medium",
        outcome: "Станет ясно, стоит ли повторять этот шаг.",
        success_metric: "Число ответов или завершённых действий за две недели.",
        status: "open",
      });
    });
    void index;
  }
  return {
    id: crypto.randomUUID(),
    profileId,
    profileUpdatedAt,
    scenarioSignature: scenarioSignature(draft),
    source: "demo",
    errorCode: null,
    message: "",
    tasks,
    generatedAt: new Date().toISOString(),
  };
}

export function localDemoToolkit(
  profileId: string,
  opportunityId: string,
  tone: string,
): MarketingDraft {
  const prefix =
    tone === "informal"
      ? "Привет. "
      : tone === "premium"
        ? "Будем рады видеть вас. "
        : "Здравствуйте. ";
  const body = `${prefix}Если вам удобно вернуться, ответьте, и мы предложим одно конкретное время или одну позицию.`;
  const kinds = opportunityId === "aov_increase" ? ["upsell", "headline"] : ["telegram", "sms"];
  return {
    id: crypto.randomUUID(),
    profileId,
    opportunityId,
    tone,
    source: "demo",
    errorCode: null,
    message: "",
    items: kinds.map((kind) => ({ kind, title: kind, body })),
  };
}
