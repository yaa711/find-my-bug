import { test, expect, type Page } from "@playwright/test";
import type { Report, Verification } from "../src/types";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const click = (page: Page, name: string) => button(page, name).click();
const find = (page: Page) => click(page, "Find a failing case");
const options = (page: Page) => click(page, "Advanced settings");
const details = (page: Page) =>
  page.getByText("Test details and how the input got smaller").click();
const prompts = (page: Page) =>
  page.getByText("Copy repair feedback (optional)").click();

async function download(
  page: Page,
): Promise<Report & { verification: Verification | null }> {
  const pending = page.waitForEvent("download");
  await click(page, "Export results");
  const file = await pending;
  expect(file.suggestedFilename()).toMatch(/^find-my-bug-.*\.json$/);
  const stream = await file.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString());
}

async function fits(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  for (const el of await page
    .locator(".bar, .next-foot, .mast nav, .evidence, .history")
    .all()) {
    expect(
      await el.evaluate((n) => n.scrollWidth - n.clientWidth),
    ).toBeLessThanOrEqual(1);
  }
}
async function offline(page: Page) {
  await page.route("**/api/health", (route) =>
    route.fulfill({
      json: {
        version: "1.0.0",
        runner: {
          available: false,
          reason: "Docker unavailable (test fixture)",
        },
      },
    }),
  );
}
test("the example guides a repair without revealing the answer via shortcuts", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Which input breaks this code?" }),
  ).toBeVisible();
  await expect(page.locator(".evidence")).toHaveCount(0);
  await page.keyboard.press("Control+Enter");
  await expect(
    page.getByRole("heading", { name: "The second zero is missing" }),
  ).toBeVisible();
  await expect(page.getByRole("img", { name: "Missing 0" })).toBeVisible();
  await expect(page.locator(".call")).toContainText("solve([0, 0])");
  await expect(page.locator(".step button")).toHaveCount(6);
  await click(page, "Why stop here?");
  const why = page.getByRole("dialog");
  await expect(why).toContainText("solve([0])");
  await expect(why).toContainText("Passed");
  await page.keyboard.press("Escape");
  await click(page, "Replay");
  await expect(page.locator(".arrows")).toContainText("1 / 6");
  await click(page, "Pause");
  await click(page, "Next input");
  await expect(page.locator(".step-caption")).toContainText("Removed");
  await page.locator(".step button").last().click();
  await click(page, "Previous input");
  await expect(page.locator(".call")).toContainText("solve([3, 3])");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".call")).toContainText("solve([0, 0])");
  await page.keyboard.press("Control+Enter");
  await expect(button(page, "Get a hint")).toBeVisible();
  await expect(page.locator("mark")).toHaveCount(0);
  await click(page, "Get a hint");
  await expect(page.locator("mark")).toHaveText("set(numbers)");
  await click(page, "Explain this line");
  await expect(page.locator(".teach")).toContainText("set() keeps one copy");
  await expect(page.getByLabel("Reduction strategy")).toBeHidden();
  await details(page);
  await expect(page.getByText("12 → 2", { exact: true })).toBeVisible();
  await expect(page.getByText("Local fixed point reached")).toBeVisible();
  await prompts(page);
  await click(page, "Failure only");
  await expect(page.getByLabel("Repair prompt")).not.toHaveValue(/Expected:/);
  await click(page, "Reduced input");
  await expect(page.getByLabel("Repair prompt")).toHaveValue(/Expected:/);
  await click(page, "See a fix");
  await expect(page.locator(".added")).toContainText("return sorted(numbers)");
  await click(page, "Check fix");
  await expect(page.locator(".pass-row").first()).toContainText("Passed");
  await expect(page.locator(".pass-row").last()).toContainText(
    "100 / 100 passed",
  );
  const report = await download(page);
  expect(report.source.code).toContain("sorted(set(");
  expect(report.shrink?.reduced.input.numbers).toEqual([0, 0]);
  expect(report.verification?.regression?.status).toBe("passed");
  expect(report.verification?.source.code).toContain("sorted(numbers)");
  expect(report.verification?.overlap_count).toBe(0);
  expect(report.verification?.passed).toBe(100);
  await click(page, "Review failure");
  await expect(button(page, "See a fix")).toBeVisible();
  expect(errors).toEqual([]);
});

test("draft stays separate from the example, including when Docker is unavailable", async ({
  page,
}) => {
  await offline(page);
  await page.goto("/");
  await click(page, "Your code");
  const input = page.getByLabel("Your Python draft");
  await expect(input).toHaveValue(/sorted\(set/);
  await expect(button(page, "Run my code")).toBeDisabled();
  await expect(page.getByText(/Docker unavailable/)).toBeVisible();
  await click(page, "Back to example");
  await find(page);
  await click(page, "Get a hint");
  await click(page, "Edit draft");
  const code = "def solve(numbers):\n    return sorted(numbers)\n";
  await input.fill(code);
  await expect(page.getByText("Example results")).toBeVisible();
  await expect(page.locator(".draft-status")).toContainText("hasn’t run");
  await click(page, "See a fix");
  await click(page, "Original code");
  await click(page, "Your code");
  await expect(input).toHaveValue(code);
  await click(page, "Binary search");
  await click(page, "Your code");
  await expect(input).toHaveValue(/target/);
  await click(page, "Array sorting");
  await click(page, "Your code");
  await expect(input).toHaveValue(code);
});

test("each problem has its own hints and fixes, with a working example in settings", async ({
  page,
}) => {
  await page.goto("/");
  for (const [task, phrase] of [
    ["Binary search", "return mid"],
    ["Maximum subarray", "current = 0"],
  ]) {
    await click(page, task);
    await find(page);
    await click(page, "Get a hint");
    await expect(page.locator("mark")).toHaveText(phrase);
    await click(page, "See a fix");
    await click(page, "Check fix");
    await expect(page.getByText("100 / 100 passed")).toBeVisible();
  }
  await options(page);
  await page.getByLabel("Choose an example").selectOption("correct");
  await click(page, "Done");
  await find(page);
  await expect(
    page.getByText("No errors found in these tests", { exact: true }),
  ).toBeVisible();
  await expect(button(page, "Get a hint")).toHaveCount(0);
});

test("small screens show optional steps and keep actions in reach", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(button(page, "Find a failing case")).toBeVisible();
  await fits(page);
  await find(page);
  await expect(button(page, "Get a hint")).toBeInViewport();
  await expect(button(page, "Replay")).toBeHidden();
  await page.getByText("Show steps").click();
  await click(page, "Previous input");
  await expect(page.locator(".call")).toContainText("solve([3, 3])");
  await page.getByText("Hide steps").click();
  await expect(page.locator(".call")).toContainText("solve([0, 0])");
  for (const width of [320, 375, 390, 620, 800, 801, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await fits(page);
  }
  await page.setViewportSize({ width: 320, height: 720 });
  await click(page, "Get a hint");
  await fits(page);
  await click(page, "See a fix");
  await fits(page);
  await click(page, "Check fix");
  await expect(page.getByText("100 / 100 passed")).toBeVisible();
  await fits(page);
});

test("the workbench, guide and errors use English only", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(button(page, "Find a failing case")).toBeVisible();
  const english = async () =>
    expect(await page.locator("body").innerText()).not.toMatch(
      /[\p{Script=Han}]/u,
    );
  await english();
  await click(page, "How it works");
  await expect(
    page.getByRole("heading", {
      name: "A small input makes a bug easier to see.",
    }),
  ).toBeVisible();
  await english();
  await click(page, "Back to practice");
  await page.route("**/api/run", (route) =>
    route.fulfill({
      status: 409,
      json: { error: "An experiment is already running. Try again shortly." },
    }),
  );
  await find(page);
  await expect(page.getByRole("alert")).toContainText(
    "An experiment is already running.",
  );
  await english();
});

test("strategy, generator and attempts match exported evidence after settings change", async ({
  page,
}) => {
  await page.goto("/");
  await options(page);
  await page.getByLabel("Reduction strategy").selectOption("single");
  await page.getByLabel("Input generation").selectOption("evaluation");
  await click(page, "Done");
  await find(page);
  await details(page);
  const recorded = page.getByTestId("recorded-settings");
  await expect(recorded).toContainText("Single deletion");
  await expect(recorded).toContainText("Evaluation");
  await page.getByText(/^All reduction attempts/).click();
  await expect(page.locator(".attempt-list")).toContainText("accepted");
  await options(page);
  await page.getByLabel("Reduction strategy").selectOption("block");
  await click(page, "Done");
  await expect(recorded).toContainText("Single deletion");
  const report = await download(page);
  expect(report.strategy).toBe("single");
  expect(report.profile).toBe("evaluation");
  expect(report.candidate_calls).toBe(report.tested + report.shrink!.calls);
  expect(report.shrink!.attempts.filter((a) => a.call !== null)).toHaveLength(
    report.shrink!.calls,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await fits(page);
});

test("zero reduction budget preserves the original feedback only", async ({
  page,
}) => {
  await page.goto("/");
  await options(page);
  await page.getByLabel("Reduction budget").fill("0");
  await click(page, "Done");
  await find(page);
  await prompts(page);
  await details(page);
  await expect(button(page, "Reduced input")).toHaveCount(0);
  await expect(page.getByLabel("Repair prompt")).toHaveValue(/Expected:/);
  await expect(page.getByText("Reduction not started")).toBeVisible();
  await expect(page.locator(".history")).toHaveCount(0);
});

test("a Python draft can be run, fixed and checked in Docker", async ({
  page,
}) => {
  test.skip(
    process.env.LAB_DOCKER_TESTS !== "1",
    "Requires a built Docker runner",
  );
  test.setTimeout(150000);
  await page.goto("/");
  await options(page);
  await page.getByLabel("Reduction budget").fill("0");
  await click(page, "Done");
  await click(page, "Your code");
  const input = page.getByLabel("Your Python draft");
  await click(page, "Run my code");
  await expect(page.locator(".evidence")).toContainText("Your output", {
    timeout: 15000,
  });
  await expect(button(page, "Get a hint")).toHaveCount(0);
  const code = "def solve(numbers):\n    return sorted(numbers)";
  await input.fill(code);
  await expect(page.locator(".draft-status")).toContainText("Draft changed");
  await page.keyboard.press("Control+Enter");
  await expect(page.getByText("Your fix passed these tests")).toBeVisible({
    timeout: 80000,
  });
  await expect(page.locator(".pass-row").first()).toContainText("Passed");
  await expect(page.locator(".pass-row").last()).toContainText(
    "100 / 100 passed",
  );
  const report = await download(page);
  expect(report.source.mode).toBe("custom");
  expect(report.source.code).toContain("sorted(set(");
  expect(report.verification?.source.code).toBe(code);
  expect(report.verification?.source.mode).toBe("custom");
  expect(report.verification?.overlap_count).toBe(0);
});

test("invalid settings can be cancelled and a limited search makes no stopping claim", async ({
  page,
}) => {
  await page.goto("/");
  await options(page);
  await page.getByLabel("Search budget").fill("0");
  await expect(button(page, "Done")).toBeDisabled();
  await page.keyboard.press("Escape");
  await options(page);
  await expect(page.getByLabel("Search budget")).toHaveValue("100");
  await page.getByLabel("Reduction budget").fill("8");
  await click(page, "Done");
  await find(page);
  await expect(page.locator(".evidence")).toContainText(
    "Reduction budget exhausted",
  );
  await expect(button(page, "Why stop here?")).toHaveCount(0);
});

test("editing a copy retains line positions and indentation, and resetting keeps the draft", async ({
  page,
}) => {
  await page.route("**/api/health", (route) =>
    route.fulfill({
      json: { version: "1.0.0", runner: { available: true, reason: "Ready" } },
    }),
  );
  await page.goto("/");
  await find(page);
  await click(page, "Get a hint");
  const first = page.locator(".program-line").first();
  const position = await first.boundingBox();
  await click(page, "Edit a copy");
  await expect(page.getByLabel("Your Python draft")).toHaveValue(/sorted\(set/);
  expect(await first.boundingBox()).toEqual(position);
  const editor = page.getByLabel("Your Python draft");
  await editor.fill("def solve(numbers):");
  await editor.press("Enter");
  await editor.pressSequentially("return sorted(numbers)");
  const draft = "def solve(numbers):\n    return sorted(numbers)";
  await expect(editor).toHaveValue(draft);
  await expect(page.locator(".program-line")).toHaveCount(2);
  await click(page, "Reset example");
  await expect(page.locator(".evidence")).toHaveCount(0);
  await click(page, "Your code");
  await expect(editor).toHaveValue(draft);
});
