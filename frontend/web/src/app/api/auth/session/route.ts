import { NextResponse } from "next/server";
import { deleteSession, getSession, rotateSession, RefreshUnavailable } from "@/lib/session";
import { isValidRoleSet, sameRoles } from "@/lib/role-policy";

export const dynamic = "force-dynamic";

export async function GET() {
  let session = await getSession();
  if (!session) return NextResponse.json({ authenticated: false }, { status: 401, headers: { "cache-control": "no-store" } });
  if(!isValidRoleSet(session.value.roles)){await deleteSession(session.id);return NextResponse.json({authenticated:false},{status:401,headers:{"cache-control":"no-store"}});}
  const oldRoles=session.value.roles;
  if(session.value.expiresAt<=Date.now()+60_000){
    try{
      const updated=await rotateSession(session.id,session.value);
      if(!updated){await deleteSession(session.id);return NextResponse.json({authenticated:false},{status:401,headers:{"cache-control":"no-store"}});}
      session={...session,value:updated};
    }catch(error){if(error instanceof RefreshUnavailable)return NextResponse.json({errorCode:"AUTH_SERVICE_UNAVAILABLE",detail:"Dịch vụ đăng nhập tạm thời chưa sẵn sàng."},{status:503,headers:{"cache-control":"no-store"}});throw error;}
  }
  const response=NextResponse.json({ authenticated: true, userId: session.value.userId, fullName: session.value.fullName,
    roles: session.value.roles, csrfToken: session.value.csrfToken }, { headers: { "cache-control": "no-store" } });
  if(!sameRoles(oldRoles,session.value.roles))response.headers.set("x-session-changed","1");
  return response;
}

