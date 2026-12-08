import { expect, test, type Page } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const demoPassword = process.env.DEMO_LOGIN_PASSWORD ?? readDemoPassword();
const receptionist = "receptionist@antam.local";
const manager = "manager@antam.local";
const doctor = "doctor@antam.local";

test.setTimeout(180_000);

test("staff records a visit and the linked patient can read the signed result", async ({ page }) => {
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const patientName = `E2E Patient ${suffix}`;
  const patientPhone = `09${suffix.slice(-8)}`;
  const patientEmail = `e2e-${suffix}@example.test`;
  const accountEmail = `portal-${suffix}@example.test`;
  const patientPassword = `Patient-E2E-${suffix}`;
  const diagnosis = `E2E diagnosis ${suffix}`;
  const medication = `E2E medicine ${suffix}`;
  const amendmentReason = `E2E amendment ${suffix}`;
  const amendmentNote = `E2E amendment draft ${suffix}`;

  await signIn(page, receptionist, demoPassword);
  await page.goto("/patients");
  await page.getByRole("button", { name: "Thêm bệnh nhân" }).click();
  const patientDialog = page.getByRole("dialog");
  await patientDialog.getByLabel("Họ và tên").fill(patientName);
  await patientDialog.getByLabel("Số điện thoại").fill(patientPhone);
  await patientDialog.getByLabel("Email").fill(patientEmail);
  await patientDialog.getByRole("button", { name: "Lưu hồ sơ" }).click();
  await expect(page.getByText(patientName).first()).toBeVisible();

  await page.goto("/appointments");
  await page.getByRole("button", { name: "Tạo lịch hẹn" }).click();
  const bookingDialog = page.getByRole("dialog");
  await bookingDialog.getByLabel("Tìm bệnh nhân").fill(patientName);
  await bookingDialog.getByRole("button", { name: new RegExp(patientName) }).click();
  await bookingDialog.getByLabel("Dịch vụ").selectOption({ index: 1 });
  await bookingDialog.getByLabel("Bác sĩ").selectOption({ index: 1 });

  const bookingDate = await findBookableDate(page, bookingDialog);
  const availableSlot = bookingDate.slots[0];
  const slotLabel = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(availableSlot.startsAt));
  await bookingDialog.getByRole("button", { name: slotLabel, exact: true }).click();
  await bookingDialog.getByRole("button", { name: "Tạo lịch", exact: true }).click();

  const createdNotice = page.getByRole("status");
  await expect(createdNotice).toContainText("Đã tạo lịch AP-");
  const appointmentNumber = (await createdNotice.innerText()).match(/AP-[A-Z0-9]+/)?.[0];
  expect(appointmentNumber).toBeTruthy();
  await page.getByLabel("Ngày bắt đầu").fill(bookingDate.date);
  const appointmentRow = page.locator("article").filter({ hasText: appointmentNumber! });
  await appointmentRow.getByRole("button", { name: "Xác nhận" }).click();
  await appointmentRow.getByRole("button", { name: "Tiếp đón" }).click();

  await signOut(page);
  await signIn(page, doctor, demoPassword);
  await page.goto("/clinical");
  await page.getByLabel("Ngày khám").fill(bookingDate.date);
  await page.getByRole("button").filter({ hasText: appointmentNumber! }).click();
  await page.getByRole("button", { name: "Bắt đầu khám" }).click();
  await page.getByRole("button", { name: "Mở bệnh án" }).click();

  await page.getByLabel("Lý do đến khám").fill("Kiểm tra răng định kỳ.");
  await page.getByLabel("Khám lâm sàng").fill("Ghi nhận từ kiểm thử đầu cuối.");
  await page.getByLabel("Chẩn đoán").fill(diagnosis);
  await page.getByLabel("Hướng điều trị").fill("Theo dõi và tái khám.");
  await page.getByLabel("Số răng").fill("36");
  await page.getByLabel("Gần", { exact: true }).check();
  await page.getByLabel("Nhai", { exact: true }).check();
  await page.getByRole("button", { name: "Thêm tình trạng răng" }).click();
  await page.getByLabel("Dịch vụ").selectOption({ index: 1 });
  await page.getByLabel("Số lượng").fill("2");
  await page.getByLabel("Giảm giá (đ)").fill("10000");
  await page.getByRole("button", { name: "Thêm thủ thuật" }).click();
  await expect(page.getByText(/SL 2 · Đơn giá .* · Giảm 10\.000/)).toBeVisible();
  const recordNumber = (await page.locator("p.eyebrow").filter({ hasText: /HS-/ }).first().innerText()).trim();
  await page.getByRole("button", { name: "Chốt bệnh án" }).click();
  await expect(page.getByText("Bệnh án đã chốt, chỉ đọc")).toBeVisible();

  await page.getByLabel("Tệp PDF hoặc ảnh").setInputFiles({
    name: `e2e-${suffix}.pdf`,
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\nE2E attachment\n%%EOF"),
  });
  await page.getByRole("button", { name: "Tải tệp lên" }).click();
  await expect(page.getByText(`e2e-${suffix}.pdf`)).toBeVisible();

  await page.getByRole("button", { name: "Mở hoặc tạo kế hoạch" }).click();
  await page.getByLabel("Dịch vụ dự kiến").selectOption({ index: 1 });
  await page.getByRole("spinbutton", { name: "Số lượng", exact: true }).fill("2.5");
  await page.getByRole("button", { name: "Thêm hạng mục" }).click();
  await expect(page.getByText(/SL 2\.5 · Đơn giá/)).toBeVisible();
  await expect(page.getByText("Kế hoạch điều trị · phiên bản 1")).toBeVisible();
  await page.getByRole("button", { name: "Duyệt và khóa kế hoạch" }).click();
  await expect(page.getByText("APPROVED")).toBeVisible();

  await fillMedication(page, 0, medication);
  await page.getByRole("button", { name: "Thêm thuốc" }).click();
  await fillMedication(page, 1, `${medication} B`);
  await page.getByRole("button", { name: "Thêm thuốc" }).click();
  await fillMedication(page, 2, `${medication} C`);
  await page.getByLabel("Tôi đã kiểm tra người bệnh và toàn bộ thuốc trong đơn.").check();
  await page.getByRole("button", { name: "Phát hành đơn thuốc" }).click();
  await expect(page.getByText(medication).first()).toBeVisible();

  await page.getByPlaceholder("Lý do bổ sung").fill(amendmentReason);
  await page.getByRole("button", { name: "Tạo bản bổ sung" }).click();
  await expect(page).toHaveURL(/\/clinical\/records\/[0-9a-f-]+/);
  await expect(page.getByText(`Bản bổ sung: ${amendmentReason}`)).toBeVisible();
  const amendmentRecordNumber = (await page.locator("p.eyebrow").filter({ hasText: /HS-/ }).first().innerText()).trim();
  await page.getByLabel("Khám lâm sàng").fill(amendmentNote);
  await page.getByRole("button", { name: "Lưu bản nháp" }).click();
  await expect(page.getByText("Bản nháp đã được lưu.")).toBeVisible();

  await page.goto("/clinical?tab=records");
  await expect(page.getByRole("heading", { name: "Bệnh án đã lập" })).toBeVisible();
  await page.getByLabel("Mã bệnh án").fill(recordNumber);
  const recordLink = page.getByRole("link", { name: new RegExp(recordNumber) });
  await expect(recordLink).toBeVisible();
  const recordHref = await recordLink.getAttribute("href");
  const recordId = new URL(recordHref!, "http://127.0.0.1:3000").pathname.split("/").at(-1);
  await recordLink.click();
  await expect(page).toHaveURL(new RegExp(`/clinical/records/${recordId}`));
  await page.reload();
  await expect(page.getByText("Bệnh án đã chốt, chỉ đọc")).toBeVisible();
  await expect(page.getByText(`${medication} B`)).toBeVisible();
  await expect(page.getByText(`${medication} C`)).toBeVisible();

  await signOut(page);
  await signIn(page, manager, demoPassword);
  await page.goto("/accounts");
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
  const accountDialog = page.getByRole("dialog");
  await accountDialog.getByLabel("Họ và tên").fill(patientName);
  await accountDialog.getByLabel("Email đăng nhập").fill(accountEmail);
  await accountDialog.getByLabel("Mật khẩu tạm thời").fill(patientPassword);
  await accountDialog.getByLabel("Nhóm tài khoản").selectOption("PATIENT");
  await accountDialog.getByRole("button", { name: "Tạo tài khoản" }).click();
  await expect(page.getByText(accountEmail).first()).toBeVisible();

  await page.goto("/patients");
  await page.getByLabel("Tìm bệnh nhân").fill(patientName);
  const patientRow = page.getByRole("row").filter({ hasText: patientName });
  await patientRow.click();
  const candidateInput = page.getByLabel("Tìm tài khoản bệnh nhân");
  await candidateInput.fill(accountEmail);
  await page.getByRole("button", { name: new RegExp(accountEmail) }).click();
  await page.getByRole("button", { name: "Liên kết tài khoản" }).click();
  await expect(page.getByText("Đã liên kết với tài khoản bệnh nhân.", { exact: true })).toBeVisible();

  await signOut(page);
  await signIn(page, accountEmail, patientPassword);
  await page.goto("/records");
  await waitForPublishedDiagnosis(page, diagnosis);
  await expect(page.getByText(diagnosis, { exact: true })).toBeVisible();
  await expect(page.getByText(medication).first()).toBeVisible();
  await expect(page.getByText(`${medication} B`)).toBeVisible();
  await expect(page.getByText(`${medication} C`)).toBeVisible();
  await expect(page.getByText("36", { exact: true })).toBeVisible();
  await expect(page.getByText(/36 · CARIES · MESIAL, OCCLUSAL/)).toBeVisible();
  await expect(page.getByText(`e2e-${suffix}.pdf`)).toBeVisible();
  await expect(page.getByText("Kế hoạch điều trị đã được duyệt")).toBeVisible();

  await signOut(page);
  await signIn(page, doctor, demoPassword);
  await page.goto("/clinical?tab=records");
  await page.getByLabel("Mã bệnh án").fill(amendmentRecordNumber);
  await page.getByRole("link", { name: new RegExp(amendmentRecordNumber) }).click();
  await expect(page.getByLabel("Khám lâm sàng")).toHaveValue(amendmentNote);
  await expect(page.getByText(`Bản bổ sung: ${amendmentReason}`)).toBeVisible();
  await signOut(page);
  await signIn(page, manager, demoPassword);
  await page.goto("/patients");
  await page.getByLabel("Tìm bệnh nhân", { exact: true }).fill(patientName);
  await page.getByRole("row").filter({ hasText: patientName }).click();
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  const deleteDialog = page.getByRole("dialog", { name: "Xóa vĩnh viễn" });
  await deleteDialog.getByRole("button", { name: "Xóa vĩnh viễn", exact: true }).click();
  await expect(deleteDialog.getByRole("alert")).toContainText("đã được liên kết hoặc sử dụng");
  await deleteDialog.getByRole("button", { name: "Đóng", exact: true }).click();
  await page.getByRole("button", { name: "Lưu trữ", exact: true }).click();
  const archiveDialog = page.getByRole("dialog", { name: "Lưu trữ hồ sơ" });
  await archiveDialog.getByRole("button", { name: "Lưu trữ hồ sơ", exact: true }).click();
  await expect(archiveDialog).not.toBeVisible();
  await signOut(page);
  await signIn(page, accountEmail, patientPassword);
  await expect(page.getByRole("status")).toContainText("Hồ sơ đang được lưu trữ");
  await expect(page.getByRole("button", { name: "Đặt lịch khám", exact: true })).toHaveCount(0);
  await page.goto("/records");
  await expect(page.getByText(diagnosis)).toBeVisible();
  await expect(page.getByText(medication).first()).toBeVisible();
  await expect(page.getByText(`e2e-${suffix}.pdf`)).toBeVisible();
  await signOut(page);
  await signIn(page, manager, demoPassword);
  await page.goto("/patients");
  await page.getByLabel("Lọc trạng thái hồ sơ").selectOption("ARCHIVED");
  await page.getByLabel("Tìm bệnh nhân", { exact: true }).fill(patientName);
  await page.getByRole("row").filter({ hasText: patientName }).click();
  await page.getByRole("button", { name: "Khôi phục", exact: true }).click();
  const restoreDialog = page.getByRole("dialog", { name: "Khôi phục hồ sơ" });
  await restoreDialog.getByRole("button", { name: "Khôi phục hồ sơ", exact: true }).click();
  await expect(restoreDialog).not.toBeVisible();
});

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  // Simulate browser autofill/password managers that set the native input value without firing React change events.
  await page.getByLabel("Email").evaluate((input, value) => { (input as HTMLInputElement).value = value; }, email);
  await page.getByLabel("Mật khẩu").evaluate((input, value) => { (input as HTMLInputElement).value = value; }, password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/(dashboard|portal)$/);
}

async function fillMedication(page: Page, index: number, name: string) {
  await page.getByLabel("Tên thuốc").nth(index).fill(name);
  await page.getByLabel("Liều dùng").nth(index).fill("500 mg");
  await page.getByLabel("Đường dùng").nth(index).fill("Uống");
  await page.getByLabel("Tần suất").nth(index).fill("Ngày 2 lần");
  await page.getByLabel("Số ngày").nth(index).fill("5");
  await page.getByLabel("Số lượng").nth(index).fill("10 viên");
}

async function waitForPublishedDiagnosis(page: Page, diagnosis: string) {
  await expect.poll(async () => {
    const responsePromise = page.waitForResponse(
      (response) => response.request().method() === "GET"
        && new URL(response.url()).pathname.includes("/clinical/patients/")
        && new URL(response.url()).pathname.endsWith("/records"),
      { timeout: 5_000 },
    ).catch(() => null);
    await page.reload();
    const response = await responsePromise;
    if (!response?.ok()) return false;
    const records = await response.json() as { record: { diagnosis: string | null } }[];
    return records.some(({ record }) => record.diagnosis === diagnosis);
  }, { timeout: 30_000, intervals: [1_000] }).toBe(true);
}

test("staff can edit, archive, restore and delete an unused patient record", async ({ page }) => {
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const originalName = `CRUD Patient ${suffix}`;
  const updatedName = `Updated CRUD ${suffix}`;
  await signIn(page, receptionist, demoPassword);
  await page.goto("/patients");
  await page.getByRole("button", { name: "Thêm bệnh nhân" }).click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Họ và tên").fill(originalName);
  await dialog.getByLabel("Số điện thoại").fill("0900000000");
  await dialog.getByRole("button", { name: "Lưu hồ sơ", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await page.getByRole("button", { name: "Sửa thông tin", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "Sửa thông tin bệnh nhân" });
  await dialog.getByLabel("Họ và tên").fill(updatedName);
  await dialog.getByLabel("Số điện thoại", { exact: true }).fill("0911111111");
  await dialog.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(dialog).not.toBeVisible();
  await page.getByLabel("Tìm bệnh nhân", { exact: true }).fill(updatedName);
  await expect(page.getByRole("row").filter({ hasText: updatedName })).toContainText("0911111111");
  await page.getByRole("button", { name: "Lưu trữ", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "Lưu trữ hồ sơ" });
  await dialog.getByRole("button", { name: "Lưu trữ hồ sơ", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: updatedName })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Đặt lịch khám", exact: true })).toHaveCount(0);
  await page.getByLabel("Lọc trạng thái hồ sơ").selectOption("ARCHIVED");
  await page.getByRole("row").filter({ hasText: updatedName }).click();
  await page.getByRole("button", { name: "Khôi phục", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "Khôi phục hồ sơ" });
  await dialog.getByRole("button", { name: "Khôi phục hồ sơ", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await page.getByLabel("Lọc trạng thái hồ sơ").selectOption("ACTIVE");
  await page.getByRole("row").filter({ hasText: updatedName }).click();
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  dialog = page.getByRole("dialog", { name: "Xóa vĩnh viễn" });
  await dialog.getByRole("button", { name: "Xóa vĩnh viễn", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: updatedName })).toHaveCount(0);
});

async function signOut(page: Page) {
  const logoutResponse = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/auth/logout", { timeout: 10_000 });
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).first().click();
  const response = await logoutResponse;
  expect(response.ok(), `logout returned HTTP ${response.status()}`).toBe(true);
  await expect(page).toHaveURL(/\/login(?:\?.*)?$/);
}

async function findBookableDate(page: Page, dialog: ReturnType<Page["getByRole"]>) {
  const dateInput = dialog.getByLabel("Ngày khám");
  for (let offset = 1; offset <= 7; offset += 1) {
    const date = clinicDate(offset);
    const weekday = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Ho_Chi_Minh",
      weekday: "short",
    }).format(new Date(`${date}T12:00:00+07:00`));
    if (weekday === "Sun") continue;

    const responsePromise = page.waitForResponse(
      (response) => response.url().includes("availability?") && response.request().method() === "GET"
        && new URL(response.url()).searchParams.get("date") === date,
      { timeout: 20_000 },
    );
    await dateInput.fill(date);
    const response = await responsePromise;
    if (!response.ok()) continue;
    const slots = (await response.json()) as { startsAt: string; availableChairs: string[] }[];
    if (slots.length > 0) return { date, slots };
  }
  throw new Error("Không tìm thấy ngày còn giờ hẹn trong 7 ngày tới.");
}

function clinicDate(offsetDays: number) {
  const date = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function readDemoPassword() {
  let directory = process.cwd();
  for (let depth = 0; depth <= 4; depth += 1) {
    const envPath = resolve(directory, ".env");
    if (existsSync(envPath)) {
      const value = readFileSync(envPath, "utf8").match(/^DEMO_LOGIN_PASSWORD=(.*)$/m)?.[1]?.trim();
      if (value) return value;
    }
    directory = resolve(directory, "..");
  }
  throw new Error("Set DEMO_LOGIN_PASSWORD or run scripts/bootstrap.ps1 before the E2E flow.");
}
