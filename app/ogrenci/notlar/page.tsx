import { Download, BookOpen } from "lucide-react";
import { getStudentSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

function size(n: number | null) {
  if (!n) return "";
  return n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
}

export default async function NotesPage() {
  const s = (await getStudentSession())!;
  const { data: rec } = await supabaseAdmin
    .from("study_note_students").select("note_id, seen_at").eq("student_id", s.studentId);
  const ids = (rec || []).map((r: any) => r.note_id as string);
  const seen = new Map((rec || []).map((r: any) => [r.note_id as string, r.seen_at as string | null]));
  const { data: notes } = ids.length
    ? await supabaseAdmin
        .from("study_notes").select("id, title, description, file_name, file_size, created_at").in("id", ids).eq("ready", true)
        .order("created_at", { ascending: false })
    : { data: [] as any[] };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink-900">Çalışma notları</h1>
        <p className="mt-1 text-sm text-ink-400">Koçunun sana gönderdiği notlar. İndirip çalışabilirsin.</p>
      </div>
      <Card>
        <CardContent className="p-0">
          {!notes?.length ? (
            <p className="flex items-center justify-center gap-2 p-6 text-sm text-ink-400"><BookOpen size={16} /> Henüz çalışma notun yok.</p>
          ) : (
            <ul className="divide-y divide-ink-100">
              {notes.map((n: any) => (
                <li key={n.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="font-medium text-ink-900">
                      {n.title}
                      {!seen.get(n.id) && <span className="ml-2 rounded-full bg-signal-100 px-2 py-0.5 text-xs font-semibold text-signal-700">Yeni</span>}
                    </p>
                    {n.description && <p className="text-sm text-ink-500">{n.description}</p>}
                    <p className="text-xs text-ink-400">
                      {new Date(n.created_at).toLocaleDateString("tr-TR")} · {n.file_name} {size(n.file_size) && "· " + size(n.file_size)}
                    </p>
                  </div>
                  <a
                    href={`/api/ogrenci/not/${n.id}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-signal-600 px-4 py-2 text-sm font-medium text-white hover:bg-signal-700"
                  >
                    <Download size={15} /> İndir
                  </a>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
