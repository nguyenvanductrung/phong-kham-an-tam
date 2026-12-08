import { redirect } from "next/navigation";
import { ClinicalWorkspace } from "@/components/clinical-workspace";
import { ClinicalRecordList } from "@/components/clinical-record-list";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export default async function ClinicalPage({searchParams}:{searchParams:Promise<{tab?:string}>}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.value.roles.includes("DOCTOR")) redirect("/appointments");
  const params=await searchParams;
  return params.tab==="records"?<ClinicalRecordList/>:<ClinicalWorkspace/>;
}
