import { expect, test } from "@playwright/test";
import { workspaceMenu, workspaceRole } from "../src/lib/workspace-roles";

test("each workspace prioritizes its own tasks", () => {
  const expected = {
    RECEPTIONIST: ["/dashboard", "/appointments", "/patients"],
    DOCTOR: ["/dashboard", "/appointments", "/clinical"],
    ASSISTANT: ["/dashboard", "/appointments"],
    CLINIC_MANAGER: ["/dashboard", "/statistics", "/appointments", "/patients", "/catalog", "/accounts"],
    SUPER_ADMIN: ["/dashboard", "/accounts", "/catalog", "/appointments", "/patients"],
    PATIENT: ["/portal", "/appointments", "/records"],
  };
  for (const [role, destinations] of Object.entries(expected)) {
    expect(workspaceMenu([role]).map(item => item.href)).toEqual(destinations);
  }
});

test("overlapping roles respect the scheduling data scope", () => {
  expect(workspaceRole(["CLINIC_MANAGER", "DOCTOR"])).toBe("DOCTOR");
  const staffMenu = workspaceMenu(["CLINIC_MANAGER", "DOCTOR"]).map(item => item.href);
  expect(staffMenu).toContain("/clinical");
  expect(staffMenu).toContain("/accounts");
  expect(staffMenu).not.toContain("/statistics");
  expect(new Set(staffMenu).size).toBe(staffMenu.length);
  expect(workspaceMenu(["RECEPTIONIST", "PATIENT"]).map(item => item.href)).toEqual([
    "/portal", "/appointments", "/records",
  ]);
});
