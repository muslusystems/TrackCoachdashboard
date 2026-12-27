import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { getStudentSession } from "@/lib/session";
import { avatarStyle, initials } from "@/lib/utils";

// Öğrenci alanı: yalnızca öğrenci oturumu girer. Koç oturumu ya da oturumsuz ziyaret girişe gider.
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const session = await getStudentSession();
  if (!session) redirect("/login");

  return (
    <div className="min-h-screen bg-ink-50">
      <header className="flex items-center gap-3 bg-gradient-to-r from-night-900 to-night-700 px-4 py-3 text-white">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-signal-300 to-signal-600 font-display font-semibold text-white">
          T
        </span>
        <p className="flex-1 font-display text-lg font-semibold">TrackCoach</p>
        <span
          className={
            "flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold " + avatarStyle(session.name)
          }
        >
          {initials(session.name)}
        </span>
        <form action="/api/auth/logout" method="post">
          <button type="submit" className="flex items-center gap-1 text-xs text-signal-200 hover:text-white">
            <LogOut size={12} /> Çıkış
          </button>
        </form>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  );
}
