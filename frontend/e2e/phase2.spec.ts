import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/demo");
});

test("demo reaches an AI-labeled dashboard without a model key", async ({ page }) => {
  await page.getByTestId("demo-run-demo-beauty").click();
  await expect(page.getByTestId("analysis-ready")).toBeVisible();
  await expect(page.getByTestId("narrative-source")).toContainText("демо");
  await page.getByRole("link", { name: "Открыть дашборд" }).click();
  await expect(page.getByTestId("scenario-additional")).toBeVisible();
  await expect(page.getByText("Заранее написанный текст для демо")).toBeVisible();
  await page.getByRole("link", { name: "Точки роста" }).click();
  await expect(page.getByTestId("opportunity-card-aov_increase")).toBeVisible();
  await page.getByTestId("scenario-toggle-reactivation").click();
  await page.getByRole("link", { name: "Симулятор" }).click();
  await expect(page.getByRole("heading", { name: "А что, если...?" })).toBeVisible();
  const before = await page.getByTestId("simulator-additional").innerText();
  await page.getByTestId("control-aov_increase_ratio").fill("20");
  await expect(page.getByTestId("simulator-additional")).not.toHaveText(before);
  await page.getByLabel("Название сценария").fill("Вечерний");
  await page.getByTestId("save-scenario").click();
  await expect(page.getByText("Вечерний")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Вечерний")).toBeVisible();
});

test("a failed recommendation request keeps the financial result", async ({ page }) => {
  await page.route("**/api/v1/narrative", (route) =>
    route.fulfill({ status: 500, contentType: "application/json", body: "{}" }),
  );
  await page.getByTestId("demo-run-demo-beauty").click();
  await expect(page.getByTestId("narrative-error")).toHaveCount(0);
  await expect(page.getByTestId("narrative-source")).toContainText("демо");
  await expect(page.getByTestId("analysis-ready")).toBeVisible();
  await page.getByRole("link", { name: "Открыть дашборд" }).click();
  await expect(page.getByTestId("dashboard-revenue")).toContainText(
    /1[\s\u00a0\u202f]?000[\s\u00a0\u202f]?000/,
  );
});

test("the simulator fits a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId("demo-run-demo-coffee").click();
  await expect(page.getByTestId("analysis-ready")).toBeVisible();
  await page.goto("/dashboard/simulator");
  await page.getByTestId("control-aov_increase_ratio").fill("15");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  expect(overflow).toBe(false);
});
