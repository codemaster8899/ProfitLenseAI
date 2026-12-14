import { expect, test, type Page } from "@playwright/test";

async function noHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  expect(overflow).toBe(false);
}

async function choose(page: Page, testId: string) {
  await page.getByTestId(testId).locator("input").check();
}

async function answerPractices(page: Page, answer: "yes" | "no") {
  const ids = [
    "crm",
    "loyalty_program",
    "referral_program",
    "automated_reminders",
    "email_or_messenger_marketing",
    "upselling_or_cross_selling",
    "customer_feedback",
    "business_analytics",
    "ai_tools",
    "automated_workflows",
  ];
  for (const id of ids) {
    await page.getByTestId(`practice-${id}-${answer}`).check();
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
});

test("landing reaches a completed assessment", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1 })).toContainText("зарабатывать больше");
  await page.getByTestId("cta-primary").click();
  await choose(page, "industry-ecommerce");
  await choose(page, "model-product");
  await choose(page, "employees-2_5");
  await choose(page, "goal-increase_revenue");
  await page.getByTestId("step-next").click();
  await page.getByTestId("field-average_order_value").fill("3000");
  await page.getByTestId("field-monthly_transactions").fill("800");
  await page.getByTestId("step-next").click();
  await expect(page.getByTestId("derived-note")).toBeVisible();
  await page.getByTestId("step-next").click();
  await page.getByTestId("step-next").click();
  await page.getByTestId("step-next").click();
  await answerPractices(page, "no");
  await page.getByTestId("step-next").click();
  await page.getByTestId("submit-assessment").click();
  await expect(page.getByTestId("analysis-ready")).toBeVisible();
  await page.getByRole("link", { name: "Открыть дашборд" }).click();
  await expect(page.getByTestId("dashboard-revenue")).toContainText(
    /2[\s\u00a0\u202f]?400[\s\u00a0\u202f]?000/,
  );
  await expect(page.getByTestId("opportunity-aov_increase")).toBeVisible();
  await expect(page.getByText("Общей суммы нет")).toBeVisible();
});

test("validation and conditional fields", async ({ page }) => {
  await page.getByTestId("cta-primary").click();
  await page.getByTestId("step-next").click();
  await expect(page.getByTestId("step-error")).toBeVisible();
  await choose(page, "industry-beauty_salon");
  await choose(page, "model-service");
  await choose(page, "employees-1");
  await choose(page, "goal-increase_profit");
  await page.getByTestId("step-next").click();
  await page.getByTestId("field-monthly_revenue").fill("nope");
  await page.getByTestId("step-next").click();
  await expect(page.getByText("Введите ноль или положительное число")).toBeVisible();
  await page.getByTestId("field-monthly_revenue").fill("1000");
  await page.getByTestId("step-next").click();
  await expect(page.getByTestId("appointment-fields")).toBeVisible();
  await expect(page.getByTestId("subscription-fields")).toHaveCount(0);
  await page.getByTestId("step-back").click();
  await page.getByTestId("step-back").click();
  await choose(page, "industry-restaurant_cafe");
  await choose(page, "model-subscription");
  await page.getByTestId("step-next").click();
  await page.getByTestId("step-next").click();
  await expect(page.getByTestId("appointment-fields")).toHaveCount(0);
  await expect(page.getByTestId("subscription-fields")).toBeVisible();
});

test("demo selection uses the engine", async ({ page }) => {
  await page.getByTestId("cta-secondary").click();
  await expect(page.getByText("Вымышленный пример").first()).toBeVisible();
  await page.getByTestId("demo-run-demo-beauty").click();
  await expect(page.getByTestId("analysis-ready")).toBeVisible();
  await page.getByRole("link", { name: "Открыть дашборд" }).click();
  await expect(page.getByTestId("dashboard-revenue")).toContainText(
    /1[\s\u00a0\u202f]?000[\s\u00a0\u202f]?000/,
  );
  await expect(page.getByTestId("opportunity-appointment_recovery")).toBeVisible();
  await expect(page.getByTestId("opportunity-retention_subscription")).toHaveCount(0);
});

test("assessment survives a reload and can be deleted", async ({ page }) => {
  await page.goto("/demo");
  await page.getByTestId("demo-run-demo-coffee").click();
  await expect(page.getByTestId("analysis-ready")).toBeVisible();
  await page.reload();
  await page.goto("/dashboard");
  await expect(page.getByTestId("dashboard-revenue")).toContainText(
    /1[\s\u00a0\u202f]?200[\s\u00a0\u202f]?000/,
  );
  await page.goto("/history");
  await page.getByRole("button", { name: "Удалить", exact: true }).click();
  await page.getByRole("button", { name: "Удалить оценку", exact: true }).click();
  await expect(page.getByText("История появится")).toBeVisible();
  await page.getByTestId("history-clear").click();
  await page.getByTestId("clear-confirm").click();
  await expect(page.getByText("История появится")).toBeVisible();
});

test("language and theme switch", async ({ page }) => {
  if ((page.viewportSize()?.width ?? 1440) < 640) {
    await page.getByTestId("nav-toggle").click();
    await page.getByTestId("lang-en-mobile").click();
  } else {
    await page.getByTestId("lang-en").click();
  }
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Your business can earn more",
  );
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByTestId("theme-toggle").click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).not.toHaveClass(/dark/);
});

test("mobile navigation opens", async ({ page }) => {
  test.skip(page.viewportSize()!.width >= 768, "desktop nav is visible");
  await page.getByTestId("nav-toggle").click();
  await expect(page.getByTestId("nav-analyze-mobile")).toBeVisible();
});

test("layouts do not overflow", async ({ page }) => {
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await noHorizontalOverflow(page);
    await page.goto("/assessment");
    await noHorizontalOverflow(page);
    await page.goto("/demo");
    await noHorizontalOverflow(page);
  }
});
