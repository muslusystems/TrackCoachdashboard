"use client";

import { useEffect, useState } from "react";
import { BookOpen, Check, Eye, EyeOff, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type StudentOption = { id: string; name_surname: string; class_id: string | null };
type ClassOption = { id: string; class_name: string };
type Note = {
  id: string; title: string; description: string | null; file_name: string; created_at: string;
  students: { id: string; name: string; seenAt: string | null }[];
};

const inp = "flex h-10 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-signal-400";

export default function CalismaNotlariPage() {
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [targetType, setTargetType] = useState<"class" | "students">("class");
  const [classId, setClassId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  async function loadNotes() {
    const r = await fetch("/api/notlar", { cache: "no-store" });
    const d = await r.json().catch(() => ({}));
    if (r.ok) setNotes(d.items || []);
  }
  useEffect(() => {
    Promise.all([
      fetch("/api/ogrenciler").then((r) => r.json()),
      fetch("/api/siniflar").then((r) => r.json()),
      loadNotes(),
    ]).then(([s, c]) => {
      setStudents(s.students || []);
      setClasses(c.classes || []);
    }).finally(() => setLoading(false));
  }, []);

  async function submit() {
    setMsg(null);
    if (!title.trim()) return setMsg({ ok: false, text: "Başlık yaz." });
    if (!file) return setMsg({ ok: false, text: "Bir dosya seç." });
    if (targetType === "class" && !classId) return setMsg({ ok: false, text: "Sınıf seç." });
    if (targetType === "students" && !selected.length) return setMsg({ ok: false, text: "En az bir öğrenci seç." });
    setBusy(true);
    try {
      const r = await fetch("/api/notlar", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "init", title, description, fileName: file.name, size: file.size,
          classId: targetType === "class" ? classId : undefined,
          studentIds: targetType === "students" ? selected : undefined,
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Not oluşturulamadı");
      const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      const fd = new FormData();
      fd.append("cacheControl", "3600");
      fd.append("", file);
      const up = await fetch(d.signedUrl, { method: "PUT", body: fd, headers: anon ? { apikey: anon, "x-upsert": "false" } : { "x-upsert": "false" } });
      if (!up.ok) {
        await fetch(`/api/notlar/${d.noteId}`, { method: "DELETE" });
        throw new Error("Dosya yüklenemedi (" + up.status + "). Tekrar dene.");
      }
      const f = await fetch("/api/notlar", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "finish", noteId: d.noteId }),
      });
      const fj = await f.json().catch(() => ({}));
      if (!f.ok) throw new Error(fj.error || "Not yayınlanamadı");
      setMsg({ ok: true, text: `✅ Not ${d.count} öğrenciye atandı, bildirim gönderildi.` });
      setTitle(""); setDescription(""); setFile(null); setSelected([]); setClassId("");
      (document.getElementById("not-dosya") as HTMLInputElement | null)?.value && ((document.getElementById("not-dosya") as HTMLInputElement).value = "");
      await loadNotes();
    } catch (e: any) {
      setMsg({ ok: false, text: e?.message || "Hata" });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Bu çalışma notu öğrencilerden de kaldırılacak. Silinsin mi?")) return;
    const r = await fetch(`/api/notlar/${id}`, { method: "DELETE" });
    if (r.ok) setNotes((n) => n.filter((x) => x.id !== id));
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={BookOpen} title="Çalışma Notları" description="Dosya yükle, öğrencilere ya da sınıfa ata. Öğrenci indirir, sen görüp görmediğini takip edersin." />
      <Card>
        <CardHeader><CardTitle>Yeni çalışma notu</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <input className={inp} placeholder="Başlık (örn. Üslü sayılar özet)" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          <input className={inp} placeholder="Açıklama (isteğe bağlı)" value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} />
          <input id="not-dosya" type="file" className="block w-full text-sm" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg,.webp" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <p className="text-xs text-ink-400">PDF, Word, PowerPoint, Excel ya da görsel · en fazla 50 MB</p>
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="radio" checked={targetType === "class"} onChange={() => setTargetType("class")} /> Sınıf</label>
            <label className="flex items-center gap-2"><input type="radio" checked={targetType === "students"} onChange={() => setTargetType("students")} /> Seçili öğrenciler</label>
          </div>
          {loading ? <p className="text-sm text-ink-400">Yükleniyor…</p> : targetType === "class" ? (
            <select className={inp} value={classId} onChange={(e) => setClassId(e.target.value)}>
              <option value="">Sınıf seç…</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.class_name}</option>)}
            </select>
          ) : (
            <div className="max-h-56 space-y-1 overflow-y-auto">
              {!students.length && <p className="text-sm text-ink-400">Henüz öğrencin yok.</p>}
              {students.map((s) => (
                <label key={s.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-ink-50">
                  <input type="checkbox" checked={selected.includes(s.id)} onChange={() => setSelected((p) => p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id])} />
                  {s.name_surname}
                </label>
              ))}
            </div>
          )}
          {msg && <p className={"text-sm " + (msg.ok ? "text-progress-700" : "text-red-600")}>{msg.text}</p>}
          <Button onClick={submit} disabled={busy}>{busy ? "Yükleniyor…" : "Notu ata"}</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Atanan notlar</CardTitle></CardHeader>
        <CardContent className="p-0">
          {!notes.length ? <p className="p-6 text-sm text-ink-400">Henüz çalışma notu atamadın.</p> : (
            <ul className="divide-y divide-ink-100">
              {notes.map((n) => {
                const seen = n.students.filter((s) => s.seenAt).length;
                return (
                  <li key={n.id} className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="min-w-0 flex-1 basis-48">
                        <p className="font-medium text-ink-900">{n.title}</p>
                        <p className="text-xs text-ink-400">{new Date(n.created_at).toLocaleDateString("tr-TR")} · {n.file_name}</p>
                      </div>
                      <button className="rounded-full bg-ink-100 px-3 py-1 text-xs font-semibold text-ink-700" onClick={() => setOpen(open === n.id ? null : n.id)}>
                        {seen}/{n.students.length} gördü
                      </button>
                      <button aria-label="Sil" className="text-ink-400 hover:text-red-600" onClick={() => remove(n.id)}><Trash2 size={16} /></button>
                    </div>
                    {open === n.id && (
                      <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                        {n.students.map((s) => (
                          <li key={s.id} className="flex items-center gap-2 text-sm">
                            {s.seenAt ? <Eye size={14} className="text-progress-700" /> : <EyeOff size={14} className="text-ink-400" />}
                            <span className={s.seenAt ? "text-ink-800" : "text-ink-400"}>{s.name}</span>
                            {s.seenAt && <span className="text-xs text-ink-400"><Check size={11} className="mr-0.5 inline" />{new Date(s.seenAt).toLocaleDateString("tr-TR")}</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
