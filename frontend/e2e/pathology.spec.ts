import { expect, test, type APIRequestContext } from "@playwright/test";

const suffix = Date.now().toString(36).toUpperCase();
const testName = `Hemoglobin ${suffix}`;
const testCode = `HB-${suffix}`;
const patient = `Demo Patient ${suffix}`;

// Each test gets its own persisted fixtures, so cases also work in isolation.
async function seed(request: APIRequestContext) {
  const code =
    `FIX-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`.toUpperCase();
  const today = (await (await request.get("/api/health")).json())
    .today as string;
  const testResponse = await request.post("/api/tests", {
    data: {
      name: `Fixture Hemoglobin ${code}`,
      code,
      sampleType: "Whole blood",
      normalRange: "12–17 g/dL",
      price: 180,
    },
  });
  expect(testResponse.status()).toBe(201);
  const testId = (await testResponse.json()).id as number;
  const patientName = `Fixture Patient ${code}`;
  const orderResponse = await request.post("/api/orders", {
    data: {
      patientName,
      phone: "9000000000",
      testId,
      orderDate: today,
    },
  });
  expect(orderResponse.status()).toBe(201);
  const orderId = (await orderResponse.json()).id as number;
  const completion = await request.put(`/api/orders/${orderId}/result`, {
    data: {
      resultValue: "14.2 g/dL",
      technicianNotes: "Synthetic browser test fixture.",
    },
  });
  expect(completion.status()).toBe(200);
  return { testId, orderId, today, patientName, testCode: code };
}

test("create a test, search, create an order, complete and reopen its report", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("pageerror", (error) => consoleErrors.push(error.message));
  const today = (await (await page.request.get("/api/health")).json()).today;
  await page.goto("/tests");
  await page.getByLabel("Test name", { exact: false }).fill(testName);
  await page.getByLabel("Test code", { exact: false }).fill(testCode);
  await page.getByLabel("Price", { exact: false }).fill("180.50");
  await page.getByLabel("Sample type", { exact: false }).fill("Whole blood");
  await page
    .getByLabel("Normal range", { exact: false })
    .fill("12.0–17.5 g/dL");
  await page.getByRole("button", { name: "Add test to catalogue" }).click();
  await expect(page.getByRole("status").filter({ hasText: "added to the catalogue" })).toContainText(
    "added to the catalogue",
  );
  await page
    .getByRole("textbox", { name: "Search tests by name" })
    .fill(suffix.toLowerCase());
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText(testName);
  const testId = (
    await (await page.request.get(`/api/tests?search=${suffix}`)).json()
  )[0].id;
  await page
    .getByRole("textbox", { name: "Search tests by name" })
    .fill("NO-MATCH-XYZ");
  await expect(
    page.getByRole("heading", { name: "No matching tests" }),
  ).toBeVisible();

  await page
    .getByRole("link", { name: "Test orders", exact: false })
    .first()
    .click();
  await page.getByLabel("Patient name", { exact: false }).fill(patient);
  await page.getByLabel("Phone number", { exact: false }).fill("9876543210");
  await page
    .getByLabel("Select test", { exact: false })
    .selectOption({ label: `${testName} · ${testCode}` });
  await page.locator("#order-date").fill(today);
  await page.getByRole("button", { name: "Create test order" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Order created" }),
  ).toContainText("Order created");
  const card = page.locator(".order-card").filter({ hasText: patient });
  await expect(card).toContainText("Pending");
  await card.getByRole("link", { name: "Enter result" }).click();
  const orderId = Number(new URL(page.url()).searchParams.get("order"));
  await expect(page.locator(".patient-summary")).toContainText(patient);
  await page
    .getByLabel("Test result value", { exact: false })
    .fill("14.2 g/dL");
  await page
    .getByLabel("Technician notes", { exact: false })
    .fill("Synthetic demonstration report. Sample satisfactory.");
  await page.getByRole("button", { name: "Save & mark completed" }).click();
  await expect(page.locator("#lab-report")).toContainText("14.2 g/dL");
  await page.reload();
  await expect(page.locator("#lab-report")).toContainText(patient);
  await expect(page.locator("#lab-report")).toContainText("Completed");
  await expect(
    page.getByRole("button", { name: "Print / Save PDF" }),
  ).toBeVisible();
  const stored = await (
    await page.request.get(`/api/orders/${orderId}`)
  ).json();
  expect(stored.status).toBe("COMPLETED");
  expect(stored.resultValue).toBe("14.2 g/dL");
  expect(stored.testId).toBe(testId);
  expect(consoleErrors).toEqual([]);
});

test("duplicate test codes display the server error and keep the entered form", async ({
  page,
}) => {
  const fixture = await seed(page.request);
  await page.goto("/tests");
  await page.getByLabel("Test name", { exact: false }).fill("Duplicate test");
  await page
    .getByLabel("Test code", { exact: false })
    .fill(fixture.testCode.toLowerCase());
  await page.getByLabel("Sample type", { exact: false }).fill("Blood");
  await page.getByLabel("Normal range", { exact: false }).fill("normal");
  await page.getByRole("button", { name: "Add test to catalogue" }).click();
  await expect(page.getByRole("alert")).toContainText("already exists");
  await expect(page.getByLabel("Test name", { exact: false })).toHaveValue(
    "Duplicate test",
  );
});

test("required inputs are validated and historical orders can be filtered", async ({
  page,
}) => {
  const { testId, today, patientName } = await seed(page.request);
  await page.goto("/orders");
  await page.getByRole("button", { name: "Create test order" }).click();
  await expect(page.getByText("Enter the patient's name.")).toBeVisible();
  await expect(page.getByText("Use 7–15 digits")).toBeVisible();
  const yesterday = new Date(`${today}T12:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const date = yesterday.toISOString().slice(0, 10);
  const response = await page.request.post("/api/orders", {
    data: {
      patientName: `Historical ${suffix}`,
      phone: "9000000000",
      testId,
      orderDate: date,
    },
  });
  expect(response.status()).toBe(201);
  await page.locator("#orders-filter").fill(date);
  await expect(page.locator(".order-list")).toContainText(
    `Historical ${suffix}`,
  );
  await expect(page.locator(".order-list")).not.toContainText(patientName);
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(page.locator(".order-list")).toContainText(patientName);
  await expect(page.locator(".order-list")).not.toContainText(
    `Historical ${suffix}`,
  );
});

test("completed results reject a second write and unknown links show a clear error", async ({
  page,
}) => {
  const { orderId } = await seed(page.request);
  const response = await page.request.put(`/api/orders/${orderId}/result`, {
    data: { resultValue: "99", technicianNotes: "Overwrite attempt" },
  });
  expect(response.status()).toBe(409);
  await page.goto("/results?order=999999999");
  await expect(page.getByRole("alert")).toContainText("Order was not found");
});

test("all screens fit a mobile viewport and the report has print output", async ({
  page,
}) => {
  const { orderId } = await seed(page.request);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/tests", "/orders", `/results?order=${orderId}`]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
  }
  await expect(page.locator("#lab-report")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".sidebar")).toBeHidden();
  await expect(page.locator("#lab-report")).toBeVisible();
  await expect(page.getByRole("note")).toBeVisible();
  await expect(page.getByRole("note")).toContainText("Demonstration only — not for clinical use.");
});
