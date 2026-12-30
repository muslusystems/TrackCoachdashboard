"use client";

import { useEffect, useState, useCallback } from "react";
import { UploadCloud, FileText, X, Plus, FileUp } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseAnswerKey } from "@/lib/answerKey";
import type { Question } from "@/lib/questions";
import QuestionEditor from "@/components/QuestionEditor";

type ClassOption = { id: string; class_name: string };
type StudentOption = { id: string; name_surname: string; class_id: string | null };
type LessonOption = { id: string; name: string };
type TopicOption = { id: string; name: string; lesson_id: string };

// Soru soru sınav ekranı şimdilik kapalı: test PDF + optik form olarak çözülür.
const SORU_SORU_MODU = false;

export default function OdevAtaPage() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [lessons, setLessons] = useState<LessonOption[]>([]);
  const [topics, setTopics] = useState<TopicOption[]>([]);
  const [coachId, setCoachId] = useState("");
  const [loading, setLoading] = useState(true);

  const [file, setFile] = useState<File | null>(null);
  const [answerFile, setAnswerFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [answerKey, setAnswerKey] = useState("");
  const [online, setOnline] = useState(false);
  const [reading, setReading] = useState(false);
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [readingQ, setReadingQ] = useState(false);
  const [qNote, setQNote] = useState("");
  const [readNote, setReadNote] = useState("");
  const [duration, setDuration] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [targetType, setTargetType] = useState<"class" | "students">("class");
  const [classId, setClassId] = useState("");
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  
  const [lessonId, setLessonId] = useState("");
  const [topicId, setTopicId] = useState("");
  
  // Inline Ekleme State'leri
  const [isLessonOpen, setIsLessonOpen] = useState(false);
  const [isTopicOpen, setIsTopicOpen] = useState(false);
  const [newLessonName, setNewLessonName] = useState("");
  const [newTopicName, setNewTopicName] = useState("");
  const [savingLesson, setSavingLesson] = useState(false);
  const [savingTopic, setSavingTopic] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [studentsRes, classesRes, meRes, derslerRes, konularRes] = await Promise.all([
          fetch("/api/ogrenciler").then((r) => r.json()),
          fetch("/api/siniflar").then((r) => r.json()),
          fetch("/api/me").then((r) => r.json()),
          fetch("/api/dersler").then((r) => r.json()).catch(() => ({ lessons: [] })),
          fetch("/api/konular").then((r) => r.json()).catch(() => ({ topics: [] })),
        ]);
        setStudents(studentsRes.students || []);
        setClasses(classesRes.classes || []);
        setCoachId(meRes.coachId || "");
        setLessons(derslerRes.lessons || []);
        setTopics(konularRes.topics || []);
      } catch (error) {
        console.error("Veriler yüklenirken hata oluştu:", error);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) setFile(dropped);
  }, []);

  function toggleStudent(id: string) {
    setSelectedStudents((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleAddLesson() {
    if (!newLessonName.trim()) return;
    setSavingLesson(true);
    const res = await fetch("/api/dersler", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newLessonName }),
    });
    setSavingLesson(false);
    if (res.ok) {
      const data = await res.json();
      setLessons([...lessons, data.lesson]);
      setLessonId(data.lesson.id);
      setTopicId("");
      setNewLessonName("");
      setIsLessonOpen(false);
    }
  }

  async function handleAddTopic() {
    if (!newTopicName.trim() || !lessonId) return;
    setSavingTopic(true);
    const res = await fetch("/api/konular", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newTopicName, lesson_id: lessonId }),
    });
    setSavingTopic(false);
    if (res.ok) {
      const data = await res.json();
      setTopics([...topics, data.topic]);
      setTopicId(data.topic.id);
      setNewTopicName("");
      setIsTopicOpen(false);
    }
  }

  const filteredTopics = topics.filter((t) => t.lesson_id === lessonId);

  async function readKeyFromFile() {
    if (!answerFile) return;
    setReading(true);
    setReadNote("");
    try {
      const fd = new FormData();
      fd.set("file", answerFile);
      const r = await fetch("/api/anahtar-oku", { method: "POST", body: fd });
      const j = await r.json().catch(() => ({}));
      if (!j.ok) {
        setReadNote(j.error || "Anahtar okunamadı.");
      } else {
        setAnswerKey(j.text);
        setReadNote(
          `${j.count} cevap okundu. Lütfen kontrol et, yanlış okunanı düzelt.` +
            (j.uncertain?.length ? ` Emin olunamayan sorular: ${j.uncertain.join(", ")} (eklemelisin).` : "")
        );
      }
    } catch {
      setReadNote("Anahtar okunamadı.");
    } finally {
      setReading(false);
    }
  }

  async function readQuestionsFromPdf() {
    if (!file) return;
    setReadingQ(true);
    setQNote("");
    try {
      const webhookUrl = process.env.NEXT_PUBLIC_N8N_ODEV_ATA_WEBHOOK_URL;
      const secret = process.env.NEXT_PUBLIC_TRACKCOACH_WEBHOOK_SECRET;
      if (!webhookUrl || !secret) throw new Error("Sunucu ayarı eksik");
      const fd = new FormData();
      fd.set("data", file);
      const r = await fetch(webhookUrl.replace(/[^/]+\/?$/, "sorulari-oku"), {
        method: "POST",
        headers: { "x-trackcoach-secret": secret },
        body: fd,
      });
      const j = await r.json().catch(() => ({}));
      if (!j.ok) {
        setQNote(j.error || "Sorular okunamadı.");
      } else {
        setQuestions(j.questions);
        setQNote(`${j.count} soru okundu. Aşağıda her soruyu kontrol et, yanlış okunanı düzelt (sarı olanlar eksik).`);
      }
    } catch {
      setQNote("Sorular okunamadı.");
    } finally {
      setReadingQ(false);
    }
  }

  async function handleSubmit() {
    setResult(null);

    if (!file) {
      setResult({ ok: false, message: "Bir dosya seç." });
      return;
    }
    if (!title.trim()) {
      setResult({ ok: false, message: "Ödev başlığını gir." });
      return;
    }
    if (!lessonId) {
      setResult({ ok: false, message: "Lütfen bir ders seçin." });
      return;
    }
    if (!topicId) {
      setResult({ ok: false, message: "Lütfen bir konu seçin." });
      return;
    }
    if (targetType === "class" && !classId) {
      setResult({ ok: false, message: "Bir sınıf seç." });
      return;
    }
    if (targetType === "students" && selectedStudents.length === 0) {
      setResult({ ok: false, message: "En az bir öğrenci seç." });
      return;
    }

    const parsedKey = parseAnswerKey(answerKey);
    if (online) {
      if (parsedKey.count === 0) {
        setResult({ ok: false, message: "Online test için cevap anahtarını elle gir (örn. 1-A, 2-C…)." });
        return;
      }
      if (parsedKey.missing.length || parsedKey.duplicates.length) {
        setResult({
          ok: false,
          message:
            (parsedKey.missing.length ? `Anahtarda eksik soru: ${parsedKey.missing.join(", ")}. ` : "") +
            (parsedKey.duplicates.length ? `Çelişen cevap: ${parsedKey.duplicates.join(", ")}.` : ""),
        });
        return;
      }
      if (questions) {
        const bad = questions.filter((q) => !q.text.trim() || (["A", "B", "C", "D", "E"] as const).some((k) => !q.options[k].trim())).map((q) => q.n);
        if (bad.length) {
          setResult({ ok: false, message: `Şu sorularda metin veya şık eksik: ${bad.join(", ")}. Düzelt ya da sil.` });
          return;
        }
        const qn = new Set(questions.map((q) => String(q.n)));
        const keyOnly = Object.keys(parsedKey.key).filter((n) => !qn.has(n));
        const qOnly = questions.filter((q) => !parsedKey.key[String(q.n)]).map((q) => q.n);
        if (keyOnly.length || qOnly.length) {
          setResult({
            ok: false,
            message:
              (keyOnly.length ? `Anahtarda olup soruda olmayan: ${keyOnly.join(", ")}. ` : "") +
              (qOnly.length ? `Soruda olup anahtarda olmayan: ${qOnly.join(", ")}.` : ""),
          });
          return;
        }
      }
      if (!window.confirm(`${parsedKey.count} soruluk online test atansın mı?`)) return;
    }
    if (!online && !answerKey.trim() && !answerFile) {
      const ok = window.confirm(
        "Cevap anahtarı eklemedin.\n\nAnahtar yokken yapay zekâ cevapları kendi bilgisiyle değerlendirir; çizim, geometri ve çok adımlı sorularda sonuçlar daha az güvenilir olabilir. Bu ödevin sonuçları 'Anahtarsız' diye işaretlenecek.\n\nYine de atansın mı?"
      );
      if (!ok) return;
    }

    setSubmitting(true);
    try {
      const webhookUrl = process.env.NEXT_PUBLIC_N8N_ODEV_ATA_WEBHOOK_URL;
      const secret = process.env.NEXT_PUBLIC_TRACKCOACH_WEBHOOK_SECRET;
      if (!webhookUrl || !secret || !coachId) {
        throw new Error("Sunucu ayarları veya oturum bilgisi eksik.");
      }

      const formData = new FormData();
      formData.set("data", file);
      formData.set("coachId", coachId);
      formData.set("title", title);
      formData.set("description", description);
      formData.set("answerKey", answerKey);
      formData.set("assignmentType", "pdf");
      if (online) formData.set("mode", "online");
      formData.set("dueDate", dueDate);
      formData.set("lessonId", lessonId);
      formData.set("topicId", topicId);
      formData.set("targetType", targetType);
      formData.set("classId", targetType === "class" ? classId : "");
      formData.set("studentIds", targetType === "students" ? JSON.stringify(selectedStudents) : "[]");

      if (answerFile) {
        formData.set("answerFile", answerFile);
      }

      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "x-trackcoach-secret": secret },
        body: formData,
      });

      let data: { ok?: boolean; error?: string; assignedCount?: number; assignmentId?: string } = {};
      try {
        data = await res.json();
      } catch {
        throw new Error(`Sunucudan geçersiz yanıt geldi (durum: ${res.status}).`);
      }

      if (!res.ok || data.ok === false) {
        throw new Error(data.error || "Bir şeyler ters gitti.");
      }

      let onlineNote = "";
      if (online) {
        const id = data.assignmentId;
        const r2 = id
          ? await fetch(`/api/odevler/${id}/online`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ answerKey: parsedKey.key, durationMinutes: duration ? Number(duration) : null, questions }),
            })
          : null;
        if (!r2 || !r2.ok) onlineNote = " Ancak online test ayarı kaydedilemedi; ödev fotoğraf teslimli olarak kaldı.";
      }
      // Online ayarı kaydedildikten sonra: atanan öğrencilere uygulama bildirimi (arka planda; başarısız olursa ödev yine atanmış kalır).
      if (data.assignmentId) fetch(`/api/odevler/${data.assignmentId}/bildirim`, { method: "POST" }).catch(() => {});
      setResult({
        ok: !onlineNote,
        message: `Ödev ${data.assignedCount ?? ""} öğrenciye atandı.${onlineNote}`,
      });
      
      setFile(null);
      setAnswerFile(null);
      setTitle("");
      setDescription("");
      setAnswerKey("");
      setOnline(false);
      setQuestions(null);
      setQNote("");
      setDuration("");
      setDueDate("");
      setSelectedStudents([]);
      setClassId("");
    } catch (err) {
      setResult({
        ok: false,
        message: err instanceof Error ? err.message : "Bir şeyler ters gitti.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        icon={FileUp}
        title="Ödev Ata"
        description="Dosyayı yükle, ders ve konuyu seç, öğrencilere Telegram'dan ulaştır."
      />

      <Card>
        <CardHeader>
          <CardTitle>Dosya</CardTitle>
        </CardHeader>
        <CardContent>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={onDrop}
            className={`flex flex-col items-center justify-center rounded-md border-2 border-dashed px-6 py-10 text-center transition-colors ${
              dragActive
                ? "border-signal-400 bg-signal-50"
                : "border-ink-200 bg-ink-50"
            }`}
          >
            {file ? (
              <div className="flex items-center gap-3">
                <FileText size={24} className="text-signal-600" />
                <span className="text-sm text-ink-900">{file.name}</span>
                <button onClick={() => setFile(null)} aria-label="Kaldır">
                  <X size={16} className="text-ink-400 hover:text-ink-800" />
                </button>
              </div>
            ) : (
              <>
                <UploadCloud size={28} className="mb-2 text-ink-400" />
                <p className="text-sm text-ink-600">
                  Dosyayı buraya sürükle-bırak
                </p>
                <label className="mt-3 cursor-pointer text-sm font-medium text-signal-600 hover:text-signal-800">
                  ya da bilgisayardan seç
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                </label>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Ödev bilgileri</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Ders Seçimi veya Ekleme */}
            <div>
              <label className="mb-1 block text-sm font-medium text-ink-600">
                Ders
              </label>
              {!isLessonOpen ? (
                <div className="flex gap-2">
                  <select
                    value={lessonId}
                    onChange={(e) => {
                      setLessonId(e.target.value);
                      setTopicId("");
                    }}
                    className="flex h-10 flex-1 rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-signal-400"
                  >
                    <option value="">Ders seç…</option>
                    {lessons.map((l) => (
                      <option key={l.id} value={l.id}>{l.name}</option>
                    ))}
                  </select>
                  <Button 
                    variant="secondary" 
                    type="button"
                    onClick={() => setIsLessonOpen(true)}
                    className="h-10 w-10 shrink-0 p-0"
                  >
                    <Plus size={16} />
                  </Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Input
                    value={newLessonName}
                    onChange={(e) => setNewLessonName(e.target.value)}
                    placeholder="örn. Matematik"
                    className="h-10"
                  />
                  <Button type="button" onClick={handleAddLesson} disabled={savingLesson} className="h-10">
                    {savingLesson ? "..." : "Ekle"}
                  </Button>
                  <Button 
                    variant="ghost" 
                    type="button"
                    onClick={() => setIsLessonOpen(false)}
                    className="h-10 w-10 shrink-0 p-0 text-ink-400 hover:text-ink-800"
                  >
                    <X size={16} />
                  </Button>
                </div>
              )}
            </div>

            {/* Konu Seçimi veya Ekleme */}
            <div>
              <label className="mb-1 block text-sm font-medium text-ink-600">
                Konu
              </label>
              {!isTopicOpen ? (
                <div className="flex gap-2">
                  <select
                    value={topicId}
                    onChange={(e) => setTopicId(e.target.value)}
                    disabled={!lessonId}
                    className="flex h-10 flex-1 rounded-md border border-ink-200 bg-white px-3 text-sm disabled:bg-ink-50 disabled:text-ink-400 focus:outline-none focus:ring-2 focus:ring-signal-400"
                  >
                    <option value="">Konu seç…</option>
                    {filteredTopics.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                  <Button 
                    variant="secondary" 
                    type="button"
                    disabled={!lessonId}
                    onClick={() => setIsTopicOpen(true)}
                    className="h-10 w-10 shrink-0 p-0"
                  >
                    <Plus size={16} />
                  </Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Input
                    value={newTopicName}
                    onChange={(e) => setNewTopicName(e.target.value)}
                    placeholder="örn. Türev"
                    className="h-10"
                  />
                  <Button type="button" onClick={handleAddTopic} disabled={savingTopic} className="h-10">
                    {savingTopic ? "..." : "Ekle"}
                  </Button>
                  <Button 
                    variant="ghost" 
                    type="button"
                    onClick={() => setIsTopicOpen(false)}
                    className="h-10 w-10 shrink-0 p-0 text-ink-400 hover:text-ink-800"
                  >
                    <X size={16} />
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-ink-600">
              Başlık
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="örn. Türev Test 2"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink-600">
              Açıklama (opsiyonel)
            </label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="örn. 1-15 arası soruları çöz"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink-600">
              Son teslim tarihi (opsiyonel)
            </label>
            <Input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink-600">
              Cevap anahtarı (opsiyonel — öğrenciye asla gösterilmez)
            </label>
            <textarea
              value={answerKey}
              onChange={(e) => setAnswerKey(e.target.value)}
              placeholder="örn. 1-A, 2-C, 3-B, 4-D, 5-A ..."
              rows={4}
              className="flex w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-signal-400"
            />
            <p className="mt-1 text-xs text-ink-400">
              Bunu girersen, öğrenci fotoğrafını gönderdiğinde yapay zeka
              cevaplarını bu anahtarla karşılaştırıp doğru/yanlış sayısını
              hesaplar. Bu metin öğrenciye hiçbir zaman gösterilmez.
            </p>
          </div>
          <div className="rounded-md border border-ink-200 p-3">
            <label className="flex items-center gap-2 text-sm font-medium text-ink-900">
              <input type="checkbox" checked={online} onChange={(e) => setOnline(e.target.checked)} />
              Online test olarak ata (öğrenci uygulamada A–E işaretler)
            </label>
            {online && (
              <div className="mt-3 space-y-2 text-sm">
                <p className="text-xs text-ink-400">
                  Yukarıdaki cevap anahtarı alanına anahtarı yaz; sonuç doğru/yanlış/boş olarak otomatik hesaplanır.
                  {" "}Anahtar şu an: <b>{parseAnswerKey(answerKey).count}</b> soru
                  {parseAnswerKey(answerKey).missing.length ? ` (eksik: ${parseAnswerKey(answerKey).missing.join(", ")})` : ""}.
                </p>
                <Input type="number" min={1} max={600} value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="Süre (dakika) — sadece denemeler için, boş = süresiz" />
                {SORU_SORU_MODU && (
                  <>
                <div className="pt-1">
                  <Button type="button" variant="secondary" onClick={readQuestionsFromPdf} disabled={readingQ || !file}>
                    {readingQ ? "Sorular okunuyor (1-2 dk)…" : "Soruları PDF'ten oku (soru soru sınav)"}
                  </Button>
                  {!file && <p className="mt-1 text-xs text-ink-400">Önce yukarıdan soru PDF'ini seç.</p>}
                  {qNote && <p className="mt-1 text-xs text-ink-600">{qNote}</p>}
                </div>
                {questions && <QuestionEditor questions={questions} onChange={setQuestions} />}
                  </>
                )}
              </div>
            )}
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink-600">
              Cevap Dosyası Yükle (PDF/Görsel - Opsiyonel)
            </label>
            {answerFile ? (
              <div className="flex h-10 w-full items-center justify-between rounded-md border border-ink-200 bg-ink-50 px-3 py-2 text-sm text-ink-900">
                <span className="truncate">{answerFile.name}</span>
                <button
                  type="button"
                  onClick={() => setAnswerFile(null)}
                  className="ml-2 flex items-center justify-center text-ink-400 hover:text-ink-800"
                  aria-label="Cevap dosyasını kaldır"
                >
                  <X size={16} />
                </button>
              </div>
            ) : (
              <input
                type="file"
                onChange={(e) => setAnswerFile(e.target.files?.[0] || null)}
                className="flex h-10 w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm"
              />
            )}
            {answerFile && online && (
              <div className="mt-2">
                <Button type="button" variant="secondary" onClick={readKeyFromFile} disabled={reading}>
                  {reading ? "Okunuyor…" : "Dosyadan cevap anahtarını oku"}
                </Button>
              </div>
            )}
            {readNote && <p className="mt-1 text-xs text-ink-600">{readNote}</p>}
          </div>
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Kime atanacak</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                checked={targetType === "class"}
                onChange={() => setTargetType("class")}
              />
              Bir sınıfın tamamı
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                checked={targetType === "students"}
                onChange={() => setTargetType("students")}
              />
              Seçili öğrenciler
            </label>
          </div>

          {loading ? (
            <p className="text-sm text-ink-400">Yükleniyor…</p>
          ) : targetType === "class" ? (
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="flex h-10 w-full rounded-md border border-ink-200 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-signal-400"
            >
              <option value="">Sınıf seç…</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.class_name}
                </option>
              ))}
            </select>
          ) : (
            <div className="max-h-56 space-y-1 overflow-y-auto">
              {students.length === 0 && (
                <p className="text-sm text-ink-400">Henüz öğrencin yok.</p>
              )}
              {students.map((s) => (
                <label
                  key={s.id}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-ink-50"
                >
                  <input
                    type="checkbox"
                    checked={selectedStudents.includes(s.id)}
                    onChange={() => toggleStudent(s.id)}
                  />
                  {s.name_surname}
                </label>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {result && (
        <p
          className={`mt-4 text-sm ${
            result.ok ? "text-progress-700" : "text-pending-700"
          }`}
        >
          {result.message}
        </p>
      )}

      <Button
        onClick={handleSubmit}
        disabled={submitting}
        className="mt-4 w-full"
      >
        {submitting ? "Atanıyor…" : "Ödevi Ata"}
      </Button>
    </div>
  );
}
