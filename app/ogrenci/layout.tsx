import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { getStudentSession } from "@/lib/session";
import { getStudentData } from "@/lib/studentData";
import { StudentNav } from "@/components/StudentNav";
import { PushToggle } from "@/components/PushToggle";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { avatarStyle, initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

// Öğrenci alanı: yalnızca öğrenci oturumu girer. Koç oturumu ya da oturumsuz ziyaret girişe gider.
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const session = await getStudentSession();
  if (!session) redirect("/login");

  let pendingCount = 0;
  try {
    pendingCount = (await getStudentData(session.studentId)).pending.length;
  } catch {
    pendingCount = 0;
  }

  let noteCount = 0;
  try {
    const { data: rec } = await supabaseAdmin
      .from("study_note_students").select("note_id").eq("student_id", session.studentId).is("seen_at", null);
    const ids = (rec || []).map((r: any) => r.note_id as string);
    if (ids.length) {
      const { count } = await supabaseAdmin
        .from("study_notes").select("id", { count: "exact", head: true }).in("id", ids).eq("ready", true);
      noteCount = count || 0;
    }
  } catch {
    noteCount = 0;
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex w-full shrink-0 flex-col bg-gradient-to-b from-night-900 via-night-800 to-night-700 px-4 py-5 md:sticky md:top-0 md:h-screen md:w-64 md:py-7">
        <div className="mb-4 flex items-center gap-3 px-2 md:mb-9">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-signal-300 to-signal-600 font-display text-lg font-semibold text-white shadow-card">
            T
          </span>
          <div>
            <p className="font-display text-lg font-semibold leading-tight text-white">TrackCoach</p>
            <p className="text-xs text-signal-200">Öğrenci paneli</p>
          </div>
        </div>
        <StudentNav pendingCount={pendingCount} noteCount={noteCount} />
        <PushToggle />
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-white/[0.08] p-3 md:mt-6">
          <span
            className={
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold " +
              avatarStyle(session.name || "Öğrenci")
            }
          >
            {initials(session.name || "Öğrenci")}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{session.name}</p>
            <form action="/api/auth/logout" method="post">
              <button type="submit" className="flex items-center gap-1 text-xs text-signal-200 hover:text-white">
                <LogOut size={12} /> Çıkış yap
              </button>
            </form>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 md:px-10 md:py-9">
        <div className="mx-auto max-w-4xl">{children}</div>
      </main>
    </div>
  );
}
