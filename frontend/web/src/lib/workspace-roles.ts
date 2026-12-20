import { CalendarDays, ChartColumn, ClipboardList, LayoutDashboard, ShieldCheck, Stethoscope, UsersRound } from "lucide-react";

export const roleLabels: Record<string, string> = {
  SUPER_ADMIN: "Quản trị hệ thống",
  CLINIC_MANAGER: "Quản lý phòng khám",
  DOCTOR: "Bác sĩ",
  RECEPTIONIST: "Lễ tân",
  ASSISTANT: "Phụ tá",
  PATIENT: "Bệnh nhân",
};

// Patient and doctor APIs scope data to the current person when roles overlap.
export function workspaceRole(roles: string[]) {
  return ["PATIENT", "DOCTOR", "CLINIC_MANAGER", "SUPER_ADMIN", "RECEPTIONIST", "ASSISTANT"]
    .find(role => roles.includes(role)) ?? "";
}

const destinations = {
  dashboard: { href: "/dashboard", icon: LayoutDashboard },
  appointments: { href: "/appointments", icon: CalendarDays },
  patients: { href: "/patients", icon: UsersRound },
  clinical: { href: "/clinical", icon: Stethoscope },
  statistics: { href: "/statistics", icon: ChartColumn },
  catalog: { href: "/catalog", icon: ClipboardList },
  accounts: { href: "/accounts", icon: ShieldCheck },
  portal: { href: "/portal", icon: LayoutDashboard },
  records: { href: "/records", icon: ClipboardList },
};

type Destination = keyof typeof destinations;
type Entry = [Destination, string];
const menus: Record<string, Entry[]> = {
  RECEPTIONIST: [["dashboard", "Tiếp đón hôm nay"], ["appointments", "Lịch hẹn"], ["patients", "Hồ sơ bệnh nhân"]],
  DOCTOR: [["dashboard", "Khám hôm nay"], ["appointments", "Lịch của tôi"], ["clinical", "Bệnh án"]],
  ASSISTANT: [["dashboard", "Hỗ trợ hôm nay"], ["appointments", "Lịch khám"]],
  CLINIC_MANAGER: [["dashboard", "Tổng quan vận hành"], ["statistics", "Thống kê"], ["appointments", "Lịch phòng khám"], ["patients", "Bệnh nhân"], ["catalog", "Danh mục & ca làm"], ["accounts", "Tài khoản"]],
  SUPER_ADMIN: [["dashboard", "Tổng quan quản trị"], ["accounts", "Tài khoản & quyền"], ["catalog", "Danh mục & ca làm"], ["appointments", "Lịch phòng khám"], ["patients", "Bệnh nhân"]],
  PATIENT: [["portal", "Trang của tôi"], ["appointments", "Lịch hẹn của tôi"], ["records", "Kết quả khám"]],
};

export function workspaceMenu(roles: string[]) {
  const role = workspaceRole(roles);
  const entries = [...(menus[role] ?? [])];
  // Retain accessible destinations for staff with additional roles.
  if (role !== "PATIENT") {
    for (const additional of roles) {
      if (additional === "PATIENT") continue;
      for (const entry of menus[additional] ?? []) {
        if (entry[0] === "dashboard" || entry[0] === "statistics" && roles.includes("DOCTOR")) continue;
        if (!entries.some(([key]) => key === entry[0])) entries.push(entry);
      }
    }
  }
  return entries.map(([key, label]) => ({ ...destinations[key], label }));
}
