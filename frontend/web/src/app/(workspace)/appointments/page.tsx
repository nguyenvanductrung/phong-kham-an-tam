import { AppointmentsWorkspace } from "@/components/appointments-workspace";

export default async function AppointmentsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const patientId = typeof params.patientId === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.patientId) ? params.patientId : undefined;
  return <AppointmentsWorkspace initialPatientId={patientId} openBooking={params.create === "1"}/>;
}
