import { redirect } from "next/navigation";
import { ClinicalWorkspace } from "@/components/clinical-workspace";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export default async function ClinicalPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.value.roles.includes("DOCTOR")) redirect("/appointments");
  const params = await searchParams;
  const appointmentId = typeof params.appointmentId === "string" ? params.appointmentId : "";
  const date = typeof params.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.date) && !Number.isNaN(Date.parse(params.date)) ? params.date : undefined;
  return <ClinicalWorkspace initialAppointmentId={appointmentId} initialDate={date}/>;
}
