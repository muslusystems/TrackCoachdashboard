import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";
import { isAdminCoach } from "@/lib/admin";

export const dynamic = "force-dynamic";

// Yönetici: onay bekleyen koç başvuruları
export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  if (!(await isAdminCoach(s.coachId))) return NextResponse.json({ error: "Yönetici değilsin" }, { status: 403 });
  const { data, error } = await supabaseAdmin
    .from("coach_registrations").select("id, name, email, created_at").order("created_at", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ items: data || [] });
}
