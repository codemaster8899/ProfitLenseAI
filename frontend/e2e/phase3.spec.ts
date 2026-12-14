import { expect, test } from "@playwright/test";

test("a demo business gets a labeled plan, copy, and a private report", async ({ page }) => {
  await page.route("**/api/v1/action-plan", (route) => route.fulfill({ status: 500, body: "{}" }));
  await page.route("**/api/v1/marketing-toolkit", (route) =>
    route.fulfill({ status: 500, body: "{}" }),
  );
  await page.goto("/demo");
  await page.getByTestId("demo-run-demo-beauty").click();
  await expect(page.getByTestId("analysis-ready")).toBeVisible();
  await page.goto("/dashboard/action-plan");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Ваш план роста на 30 дней");
  await page.getByTestId("build-plan").click();
  await expect(page.getByText("Пример для демо, не ответ модели")).toBeVisible();
  const box = page.locator("[data-testid^='task-']").first();
  await box.check();
  const id = await box.getAttribute("data-testid");
  await page.reload();
  await expect(page.getByTestId(id ?? "")).toBeChecked();
  await page.getByTestId("build-copy").click();
  await expect(page.getByRole("button", { name: "Копировать" }).first()).toBeVisible();
  await page.goto("/dashboard/report");
  await expect(page.getByTestId("report-preview")).toBeVisible();
  await expect(page.getByTestId("report-preview")).not.toContainText("Луна");
  await expect(page.getByTestId("report-name")).toHaveCount(0);
  await page.getByTestId("share-name").check();
  await expect(page.getByTestId("report-name")).toContainText("Луна");
});

test("the plan fits a phone width", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1440) > 500);
  await page.goto("/demo");
  await page.getByTestId("demo-run-demo-coffee").click();
  await expect(page.getByTestId("analysis-ready")).toBeVisible();
  await page.goto("/dashboard/action-plan");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);
});
