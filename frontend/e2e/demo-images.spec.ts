import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";

test("capture the current README demo", async ({ page }) => {
  test.skip(
    process.env.LAB_REFRESH_DEMOS !== "1",
    "Opt-in documentation capture",
  );
  mkdirSync("../docs/images", { recursive: true });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const capture = async (name: string) => {
    await page.mouse.move(0, 0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await page.screenshot({
      path: "../docs/images/" + name + ".png",
      fullPage: true,
    });
  };
  await page.setViewportSize({ width: 1360, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Which input breaks this code?" }),
  ).toBeVisible();
  await capture("workbench");
  await button("Find a failing case").click();
  await expect(
    page.getByRole("heading", { name: "The second zero is missing" }),
  ).toBeVisible();
  await expect(button("Why stop here?")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText("Show steps")).toBeVisible();
  await capture("mobile");
  await page.setViewportSize({ width: 1360, height: 844 });
  await button("Get a hint").click();
  await expect(page.locator("mark")).toHaveText("set(numbers)");
  await capture("failure");
  await button("See a fix").click();
  await button("Check fix").click();
  await expect(page.locator(".pass-row").first()).toContainText("Passed");
  await expect(page.getByText("100 / 100 passed")).toBeVisible();
  await capture("check-fix");
});
