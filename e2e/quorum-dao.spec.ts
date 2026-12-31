import { test, expect } from "@playwright/test";

test.describe("QuorumDAO Navigation & Core Shell", () => {
  test("renders dashboard summary, empty/unconfigured state, and navigates across all P0 routes", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Governance Proposals" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Connect Wallet" })).toBeVisible();
    await expect(page.getByText("Active proposals")).toBeVisible();
    await expect(page.getByText("Your voting power")).toBeVisible();
    await expect(page.getByText("Delegation status")).toBeVisible();

    // Navigate to Create Proposal screen
    await page.getByRole("link", { name: "Create" }).first().click();
    await expect(page.getByRole("heading", { name: "Create Proposal" })).toBeVisible();
    await expect(page.getByLabel("Title")).toBeVisible();

    // Validate client-side validation error message
    await page.getByLabel("Title").fill("Hi");
    await page.getByLabel("Title").blur();
    await expect(page.getByText(/at least 5 characters/i)).toBeVisible();

    // Navigate to Delegation screen
    await page.getByRole("link", { name: "Delegation" }).first().click();
    await expect(
      page.getByRole("heading", { name: /Delegation & Voting Power/i })
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Connect Wallet/i }).last()).toBeVisible();
  });
});
