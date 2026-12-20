import { redirect } from "next/navigation";
import { PatientsWorkspace } from "@/components/patients-workspace";
import { getSession } from "@/lib/session";
export const dynamic="force-dynamic";
export default async function PatientsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }){
  const session=await getSession();
  if(!session)redirect("/login");
  if(session.value.roles.includes("PATIENT"))redirect("/portal");
  if(!session.value.roles.some(role=>["SUPER_ADMIN","CLINIC_MANAGER","RECEPTIONIST"].includes(role)))redirect("/dashboard");
  const params = await searchParams;
  return <PatientsWorkspace openCreate={params.create === "1"} initialSearch={typeof params.q === "string" ? params.q.slice(0, 200) : ""}/>;
}

