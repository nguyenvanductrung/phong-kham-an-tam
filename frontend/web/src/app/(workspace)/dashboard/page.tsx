import { redirect } from "next/navigation";
import { RoleDashboard } from "@/components/role-dashboard";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.value.roles.includes("PATIENT")) redirect("/portal");
  return <RoleDashboard/>;
}
