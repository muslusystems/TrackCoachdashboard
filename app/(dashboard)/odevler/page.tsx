"use client";

import { useEffect, useState } from "react";
import { Pencil, Trash2, ExternalLink, KeyRound, Folder, ChevronRight, ChevronDown, FileText } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseAnswerKey } from "@/lib/answerKey";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Assignment = {
  id: string;
  title: string;
  description: string | null;
  assignment_type: string | null;
  mode?: string | null;
  drive_pdf_url: string | null;
  due_date: string | null;
  answer_key: string | null;
  answer_key_file_url?: string | null;
  lesson_id: string | null;
  topic_id: string | null;
  created_at: string;
  results: {
    student_id: string;
    created_at: string;
    correct: number | null;
    wrong: number | null;
    wrong_questions: number[];
    corrected?: boolean;
    objection_pending?: boolean;
  }[];
  student_assignments: {
    id: string;
    status: string;
    student_id: string;
    class_id?: string | null;
    students: { name_surname: string; class_id?: string | null } | null;
  }[];
};

type Lesson = { id: string; name: string };
type ClassOpt = { id: string; class_name: string };
type Topic = { id: string; name: string; lesson_id: string };

const NONE = "_none";

export default function OdevlerPage() {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);

  const [editing, setEditing] = useState<Assignment | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editAnswerKey, setEditAnswerKey] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [lessonFolder, setLessonFolder] = useState<string | null>(null);
  const [topicFolder, setTopicFolder] = useState<string | null>(null);
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [classFolder, setClassFolder] = useState<string | null>(null);
  const [openStudents, setOpenStudents] = useState<Record<string, boolean>>({});
  const [renameTarget, setRenameTarget] = useState<{ kind: "lesson" | "topic"; id: string } | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameSaving, setRenameSaving] = useState(false);
  const [renameError, setRenameError] = useState("");
  const [editLessonId, setEditLessonId] = useState("");
  const [editTopicId, setEditTopicId] = useState("");

  async function load() {
    setLoading(true);
    const [res, dRes, kRes, sRes] = await Promise.all([
      fetch("/api/odevler").then((r) => r.json()),
      fetch("/api/dersler").then((r) => r.json()).catch(() => ({ lessons: [] })),
      fetch("/api/konular").then((r) => r.json()).catch(() => ({ topics: [] })),
      fetch("/api/siniflar").then((r) => r.json()).catch(() => ({ classes: [] })),
    ]);
    setClasses(sRes.classes || []);
    setAssignments(res.assignments || []);
    setLessons(dRes.lessons || []);
    setTopics(kRes.topics || []);
    setLoading(false);
  }

  const lessonIds = new Set(lessons.map((l) => l.id));
  const topicIds = new Set(topics.map((t) => t.id));
  const lessonOf = (a: Assignment) =>
    a.lesson_id && lessonIds.has(a.lesson_id) ? a.lesson_id : NONE;
  const topicOf = (a: Assignment) =>
    a.topic_id && topicIds.has(a.topic_id) ? a.topic_id : NONE;
  // Ödevin sınıfları: atama anında öğrencilerin bulunduğu sınıflar (sınıfsızsa NONE). Birden çok sınıf olabilir.
  // Öğrenci sonradan sınıf değiştirse de ödev atandığı sınıfta kalır.
  const classIds = new Set(classes.map((c) => c.id));
  const classesOf = (a: Assignment): string[] => {
    const set = new Set<string>();
    (a.student_assignments || []).forEach((x) => {
      const cid = x.class_id;
      if (cid && classIds.has(cid)) set.add(cid);
    });
    return set.size ? Array.from(set) : [NONE];
  };
  const inClass = (a: Assignment, cid: string) => classesOf(a).includes(cid);

  useEffect(() => {
    load();
  }, []);

  function openEdit(a: Assignment) {
    setEditing(a);
    setEditTitle(a.title || "");
    setEditDescription(a.description || "");
    setEditAnswerKey(a.answer_key || "");
    setEditDueDate(a.due_date || "");
    setEditLessonId(a.lesson_id && lessonIds.has(a.lesson_id) ? a.lesson_id : "");
    setEditTopicId(a.topic_id && topicIds.has(a.topic_id) ? a.topic_id : "");
    setFormError("");
  }

  async function handleSave() {
    if (!editing) return;
    if (!editTitle.trim()) {
      setFormError("Başlık boş olamaz.");
      return;
    }
    setSaving(true);
    const res = await fetch(`/api/odevler/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle,
        description: editDescription,
        answer_key: editAnswerKey,
        due_date: editDueDate,
        lesson_id: editLessonId,
        topic_id: editTopicId,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setFormError(j.error || "Kaydedilemedi, tekrar dene.");
      return;
    }
    const j = await res.json().catch(() => ({}));
    if (j.rescore) {
      window.alert(`Cevap anahtarı güncellendi. ${j.rescore.total} teslimden ${j.rescore.changed} öğrencinin sonucu yeniden hesaplandı; yapay zekâ açıklamaları birkaç dakikada yenilenecek.`);
    }
    setEditing(null);
    load();
  }

  async function handleDelete(id: string) {
    const a = assignments.find((x) => x.id === id);
    if (!window.confirm(`"${a?.title || "Bu ödev"}" ödevini silmek istediğine emin misin?\n\nÖdev listeden kaldırılır; öğrencilerin geçmiş teslimleri saklanır.`)) return;
    setDeletingId(id);
    const res = await fetch(`/api/odevler/${id}`, { method: "DELETE" });
    setDeletingId(null);
    if (res.ok) {
      setAssignments((prev) => prev.filter((a) => a.id !== id));
    }
  }

  function openRename(kind: "lesson" | "topic", id: string, name: string) {
    setRenameTarget({ kind, id });
    setRenameValue(name);
    setRenameError("");
  }

  async function submitRename() {
    if (!renameTarget) return;
    if (!renameValue.trim()) {
      setRenameError("Ad boş olamaz.");
      return;
    }
    setRenameSaving(true);
    const url = (renameTarget.kind === "lesson" ? "/api/dersler/" : "/api/konular/") + renameTarget.id;
    const res = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: renameValue }),
    });
    setRenameSaving(false);
    if (!res.ok) {
      setRenameError("Kaydedilemedi, tekrar dene.");
      return;
    }
    setRenameTarget(null);
    load();
  }

  async function deleteFolder(kind: "lesson" | "topic", id: string, name: string, count: number) {
    const what = kind === "lesson" ? "dersi" : "konuyu";
    const detail =
      kind === "lesson"
        ? "Dersin konuları silinir. İçindeki ödevler silinmez, \"Derssiz\" klasörüne taşınır."
        : "İçindeki ödevler silinmez, \"Konusuz\" klasörüne taşınır.";
    if (!window.confirm(`"${name}" ${what} silmek istediğine emin misin?\n\n${count} ödev etkilenecek. ${detail}`)) return;
    const url = (kind === "lesson" ? "/api/dersler/" : "/api/konular/") + id;
    const res = await fetch(url, { method: "DELETE" });
    if (!res.ok) {
      window.alert("Silinemedi, tekrar dene.");
      return;
    }
    if (kind === "lesson") {
      setLessonFolder(null);
      setClassFolder(null);
      setTopicFolder(null);
    } else {
      setTopicFolder(null);
    }
    load();
  }

  function folderCard(
    key: string,
    name: string,
    count: number,
    onClick: () => void,
    manage?: { onRename: () => void; onDelete: () => void }
  ) {
    return (
      <div key={key} className="group relative">
      <button
        onClick={onClick}
        className="group flex w-full items-center gap-3 rounded-card border border-ink-100 bg-white p-4 pr-24 text-left shadow-card transition-all hover:-translate-y-0.5 hover:border-signal-200"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-signal-50 text-signal-600 transition-colors group-hover:bg-signal-100">
          <Folder size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-ink-900">{name}</p>
          <p className="text-xs text-ink-400">{count} ödev</p>
        </div>
      </button>
      {manage ? (
        <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1">
          <button
            onClick={manage.onRename}
            aria-label={`${name} adını değiştir`}
            title="Adını değiştir"
            className="rounded-lg p-1.5 text-ink-400 transition-colors hover:bg-signal-50 hover:text-signal-600"
          >
            <Pencil size={15} />
          </button>
          <button
            onClick={manage.onDelete}
            aria-label={`${name} sil`}
            title="Sil"
            className="rounded-lg p-1.5 text-ink-400 transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 size={15} />
          </button>
        </div>
      ) : (
        <ChevronRight size={16} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-400" />
      )}
      </div>
    );
  }

  function renderBreadcrumb() {
    if (lessonFolder === null) return null;
    const lessonName = lessonFolder === NONE ? "Derssiz" : lessons.find((l) => l.id === lessonFolder)?.name || "Ders";
    const className =
      classFolder === null ? null : classFolder === NONE ? "Sınıfsız" : classes.find((c) => c.id === classFolder)?.class_name || "Sınıf";
    const topicName =
      topicFolder === null || lessonFolder === NONE
        ? null
        : topicFolder === NONE
        ? "Konusuz"
        : topics.find((t) => t.id === topicFolder)?.name || "Konu";
    const Sep = () => <ChevronRight size={14} className="text-ink-400" />;
    const link = "hover:text-ink-900 hover:underline";
    return (
      <div className="mb-4 flex flex-wrap items-center gap-1 text-sm text-ink-600">
        <button
          className={link}
          onClick={() => {
            setLessonFolder(null);
            setClassFolder(null);
            setTopicFolder(null);
          }}
        >
          Dersler
        </button>
        <Sep />
        {className ? (
          <button
            className={link}
            onClick={() => {
              setClassFolder(null);
              setTopicFolder(null);
            }}
          >
            {lessonName}
          </button>
        ) : (
          <span className="font-medium text-ink-900">{lessonName}</span>
        )}
        {className && (
          <>
            <Sep />
            {topicName ? (
              <button className={link} onClick={() => setTopicFolder(null)}>
                {className}
              </button>
            ) : (
              <span className="font-medium text-ink-900">{className}</span>
            )}
          </>
        )}
        {topicName && (
          <>
            <Sep />
            <span className="font-medium text-ink-900">{topicName}</span>
          </>
        )}
      </div>
    );
  }

  function renderResults(a: Assignment) {
    const list = a.student_assignments || [];
    const byStudent = new Map(a.results.map((r) => [r.student_id, r]));
    const rows = list.map((x) => {
      const r = byStudent.get(x.student_id);
      const done = x.status !== "pending" || !!r;
      const total = r && r.correct != null && r.wrong != null ? r.correct + r.wrong : 0;
      const pct = total > 0 ? Math.round(((r!.correct as number) / total) * 100) : null;
      return { x, r, done, pct };
    });
    // Teslim edenler önce (yüksek başarıdan düşüğe), bekleyenler sonda
    rows.sort((p, q) => Number(q.done) - Number(p.done) || (q.pct ?? -1) - (p.pct ?? -1));
    const scored = rows.filter((r) => r.pct != null);
    const avg = scored.length ? Math.round(scored.reduce((t, r) => t + (r.pct as number), 0) / scored.length) : null;
    const wrongCount = new Map<number, number>();
    rows.forEach((r) => r.r?.wrong_questions.forEach((n) => wrongCount.set(n, (wrongCount.get(n) || 0) + 1)));
    const topWrong = [...wrongCount.entries()]
      .filter(([, c]) => c >= 2 || scored.length === 1)
      .sort((p, q) => q[1] - p[1] || p[0] - q[0])
      .slice(0, 5);
    const barColor = (v: number) => (v >= 70 ? "bg-progress-500" : v >= 50 ? "bg-pending-500" : "bg-red-500");

    return (
      <div className="mt-4 space-y-3">
        <div className="flex flex-wrap gap-2 text-xs font-medium">
          <span className="rounded-full bg-progress-100 px-3 py-1 text-progress-700">
            Teslim: {rows.filter((r) => r.done).length}/{rows.length}
          </span>
          <span className="rounded-full bg-signal-50 px-3 py-1 text-signal-700">
            Ortalama başarı: {avg == null ? "—" : `%${avg}`}
          </span>
          {!a.answer_key && !a.answer_key_file_url && (
            <span className="rounded-full bg-pending-100 px-3 py-1 text-pending-700">
              Anahtarsız: sonuçlar yapay zekânın kendi değerlendirmesi
            </span>
          )}
          {topWrong.length > 0 && (
            <span className="rounded-full bg-red-50 px-3 py-1 text-red-700">
              En çok yanlış yapılan sorular:{" "}
              {topWrong.map(([n, c]) => `${n}. soru (${c} kişi)`).join(", ")}
            </span>
          )}
        </div>
        <div className="overflow-x-auto rounded-xl border border-ink-100">
          <table className="w-full min-w-[34rem] text-sm">
            <thead>
              <tr className="border-b border-ink-100 bg-ink-50 text-left text-xs text-ink-400">
                <th className="px-3 py-2 font-medium">Öğrenci</th>
                <th className="px-3 py-2 font-medium">Durum</th>
                <th className="px-3 py-2 text-right font-medium">Doğru</th>
                <th className="px-3 py-2 text-right font-medium">Yanlış</th>
                <th className="px-3 py-2 font-medium">Başarı</th>
                <th className="px-3 py-2 font-medium">Teslim</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ x, r, done, pct }) => (
                <tr key={x.id} className="border-b border-ink-50 last:border-0">
                  <td className={"px-3 py-2 font-medium " + (done ? "text-green-700" : "text-red-600")}>
                    {x.students?.name_surname || "(öğrenci)"}
                    {r?.corrected && (
                      <span className="ml-2 rounded-full bg-signal-50 px-2 py-0.5 text-[10px] font-semibold text-signal-700">
                        Koç düzeltti
                      </span>
                    )}
                    {r?.objection_pending && (
                      <span className="ml-2 rounded-full bg-pending-100 px-2 py-0.5 text-[10px] font-semibold text-pending-700">
                        İtiraz bekliyor
                      </span>
                    )}
                  </td>
                  <td className={"px-3 py-2 text-xs font-semibold " + (done ? "text-green-700" : "text-red-600")}>
                    {done ? "Ödev teslim edildi" : "Ödev teslim bekliyor"}
                  </td>
                  <td className="px-3 py-2 text-right text-ink-900">{r?.correct ?? "—"}</td>
                  <td className="px-3 py-2 text-right text-ink-900">{r?.wrong ?? "—"}</td>
                  <td className="px-3 py-2">
                    {pct == null ? (
                      <span className="text-ink-400">—</span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <span className="h-1.5 w-16 overflow-hidden rounded-full bg-ink-100">
                          <span className={"block h-full rounded-full " + barColor(pct)} style={{ width: `${pct}%` }} />
                        </span>
                        <span className="text-xs font-medium text-ink-900">%{pct}</span>
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-xs text-ink-600">
                    {r ? new Date(r.created_at).toLocaleDateString("tr-TR", { day: "numeric", month: "long" }) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  function renderAssignment(a: Assignment) {
    const list = a.student_assignments || [];
    const delivered = list.filter((x) => x.status !== "pending").length;
    const isOpen = !!openStudents[a.id];
    return (
      <Card key={a.id}>
        <CardContent className="py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="font-medium text-ink-900">
                  {a.title}
                  {!a.answer_key && !a.answer_key_file_url && (
                    <span className="ml-2 rounded-full bg-pending-100 px-2 py-0.5 text-[10px] font-semibold text-pending-700">
                      Anahtarsız
                    </span>
                  )}
                </p>
                {a.answer_key && (
                  <span title="Cevap anahtarı tanımlı">
                    <KeyRound size={14} className="text-progress-500" />
                  </span>
                )}
              </div>
              {a.description && (
                <p className="mt-0.5 truncate text-sm text-ink-600">{a.description}</p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-400">
                <span>{list.length} öğrenciye atandı</span>
                {list.length > 0 && (
                  <button
                    onClick={() => setOpenStudents((p) => ({ ...p, [a.id]: !p[a.id] }))}
                    className="flex items-center gap-1 rounded border border-ink-200 px-2 py-0.5 text-ink-600 hover:bg-ink-50"
                  >
                    {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                    {isOpen ? "Gizle" : "Göster"}
                  </button>
                )}
                <span className="font-medium text-progress-700">
                  {delivered}/{list.length} öğrenci teslim etti
                </span>
                {a.due_date && <span>Son tarih: {a.due_date}</span>}
                <span>{new Date(a.created_at).toLocaleDateString("tr-TR")}</span>
                {a.drive_pdf_url && (
                  <a
                    href={a.drive_pdf_url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-signal-600 hover:text-signal-800"
                  >
                    Dosyayı gör <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              {a.mode === "online" && (
                <a href={`/odevler/${a.id}/analiz`} className="inline-flex items-center rounded-md border border-ink-200 px-3 text-sm font-medium text-ink-900 hover:bg-ink-50">
                  📊 Test analizi
                </a>
              )}
              <Button variant="secondary" onClick={() => openEdit(a)}>
                <Pencil size={14} />
              </Button>
              <Button
                variant="secondary"
                onClick={() => handleDelete(a.id)}
                disabled={deletingId === a.id}
                className="text-pending-700 hover:bg-pending-100"
              >
                <Trash2 size={14} />
              </Button>
            </div>
          </div>
          {isOpen && renderResults(a)}
        </CardContent>
      </Card>
    );
  }

  return (
    <div>
      <PageHeader
        icon={FileText}
        title="Ödevler"
        description="Ödevleri ders, sınıf ve konulara göre klasörlerde gör, kimin teslim ettiğini takip et."
      />

      {loading ? (
        <p className="text-sm text-ink-400">Yükleniyor…</p>
      ) : assignments.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-ink-400">
            Henüz ödev atamadın. "Ödev Ata" sayfasından başlayabilirsin.
          </CardContent>
        </Card>
      ) : (
        <>
          {renderBreadcrumb()}
          {lessonFolder === null && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {lessons.map((l) =>
                folderCard(
                  l.id,
                  l.name,
                  assignments.filter((a) => lessonOf(a) === l.id).length,
                  () => {
                    setLessonFolder(l.id);
                    setClassFolder(null);
                    setTopicFolder(null);
                  },
                  {
                    onRename: () => openRename("lesson", l.id, l.name),
                    onDelete: () =>
                      deleteFolder("lesson", l.id, l.name, assignments.filter((a) => lessonOf(a) === l.id).length),
                  }
                )
              )}
              {assignments.some((a) => lessonOf(a) === NONE) &&
                folderCard(NONE, "Derssiz", assignments.filter((a) => lessonOf(a) === NONE).length, () => {
                  setLessonFolder(NONE);
                  setClassFolder(null);
                  setTopicFolder(null);
                })}
            </div>
          )}

          {lessonFolder !== null && classFolder === null && (() => {
            const inLesson = assignments.filter((a) => lessonOf(a) === lessonFolder);
            const classCards = classes
              .map((c) => ({ c, n: inLesson.filter((a) => inClass(a, c.id)).length }))
              .filter((x) => x.n > 0);
            const noClassN = inLesson.filter((a) => inClass(a, NONE)).length;
            if (!classCards.length && !noClassN) {
              // Bu derste ödev yok: konular (varsa) yönetilebilsin
              const own = topics.filter((t) => t.lesson_id === lessonFolder);
              return (
                <div className="space-y-3">
                  <p className="text-sm text-ink-400">Bu derste henüz ödev yok.</p>
                  {own.length > 0 && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {own.map((t) =>
                        folderCard(t.id, t.name, 0, () => {}, {
                          onRename: () => openRename("topic", t.id, t.name),
                          onDelete: () => deleteFolder("topic", t.id, t.name, 0),
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            }
            return (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {classCards.map(({ c, n }) => folderCard(c.id, c.class_name, n, () => { setClassFolder(c.id); setTopicFolder(null); }))}
                {noClassN > 0 &&
                  folderCard(NONE, "Sınıfsız", noClassN, () => { setClassFolder(NONE); setTopicFolder(null); })}
              </div>
            );
          })()}

          {lessonFolder !== null && lessonFolder !== NONE && classFolder !== null && topicFolder === null && (() => {
            const inLessonClass = assignments.filter((a) => lessonOf(a) === lessonFolder && inClass(a, classFolder));
            const cnt = (tid: string) => inLessonClass.filter((a) => topicOf(a) === tid).length;
            const ts = topics
              .filter((t) => t.lesson_id === lessonFolder)
              .map((t) => ({ t, n: cnt(t.id) }))
              .sort((x, y) => Number(y.n > 0) - Number(x.n > 0));
            const konusuz = cnt(NONE);
            return (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {ts.map(({ t, n }) =>
                  folderCard(t.id, t.name, n, () => setTopicFolder(t.id), {
                    onRename: () => openRename("topic", t.id, t.name),
                    onDelete: () =>
                      deleteFolder(
                        "topic",
                        t.id,
                        t.name,
                        assignments.filter((a) => lessonOf(a) === lessonFolder && topicOf(a) === t.id).length
                      ),
                  })
                )}
                {konusuz > 0 && folderCard(NONE, "Konusuz", konusuz, () => setTopicFolder(NONE))}
              </div>
            );
          })()}

          {lessonFolder === NONE && classFolder !== null && (
            <div className="space-y-3">
              {assignments
                .filter((a) => lessonOf(a) === NONE && inClass(a, classFolder))
                .map((a) => renderAssignment(a))}
            </div>
          )}

          {lessonFolder !== null && lessonFolder !== NONE && classFolder !== null && topicFolder !== null && (
            <div className="space-y-3">
              {assignments
                .filter((a) => lessonOf(a) === lessonFolder && inClass(a, classFolder) && topicOf(a) === topicFolder)
                .map((a) => renderAssignment(a))}
            </div>
          )}
        </>
      )}

      <Dialog open={!!renameTarget} onOpenChange={(open) => !open && setRenameTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {renameTarget?.kind === "lesson" ? "Dersin adını değiştir" : "Konunun adını değiştir"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitRename()}
              maxLength={60}
              autoFocus
            />
            {renameError && <p className="text-sm text-pending-700">{renameError}</p>}
            <Button onClick={submitRename} disabled={renameSaving} className="w-full">
              {renameSaving ? "Kaydediliyor…" : "Kaydet"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ödevi düzenle</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-ink-600">
                Başlık
              </label>
              <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink-600">
                Açıklama
              </label>
              <Input
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink-600">
                Son teslim tarihi
              </label>
              <Input
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink-600">
                Cevap anahtarı
              </label>
              <textarea
                value={editAnswerKey}
                onChange={(e) => setEditAnswerKey(e.target.value)}
                rows={4}
                className="flex w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-signal-400"
              />
              {editing?.mode === "online" && (() => {
                const p = parseAnswerKey(editAnswerKey);
                return (
                  <p className="mt-1 text-xs text-ink-600">
                    Online test: anahtarı değiştirip kaydedersen teslim edilmiş tüm sonuçlar yeniden hesaplanır ve sonucu değişen öğrencilere bildirim gider.{" "}
                    <b>{p.count}</b> soru okundu{p.missing.length ? ` · eksik: ${p.missing.join(", ")}` : ""}{p.duplicates.length ? ` · çelişen: ${p.duplicates.join(", ")}` : ""}.
                  </p>
                );
              })()}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink-600">Ders</label>
              <select
                value={editLessonId}
                onChange={(e) => {
                  setEditLessonId(e.target.value);
                  setEditTopicId("");
                }}
                className="flex h-10 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-signal-400"
              >
                <option value="">Dersiz</option>
                {lessons.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-ink-600">Konu</label>
              <select
                value={editTopicId}
                onChange={(e) => setEditTopicId(e.target.value)}
                disabled={!editLessonId}
                className="flex h-10 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-signal-400 disabled:opacity-50"
              >
                <option value="">Konusuz</option>
                {topics.filter((t) => t.lesson_id === editLessonId).map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            {formError && <p className="text-sm text-pending-700">{formError}</p>}
            <Button onClick={handleSave} disabled={saving} className="w-full">
              {saving ? "Kaydediliyor…" : "Kaydet"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
