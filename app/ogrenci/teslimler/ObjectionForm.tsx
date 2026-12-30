"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ObjectionForm({ submissionId }: { submissionId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function send() {
    setBusy(true);
    setErr("");
    const r = await fetch("/api/ogrenci/itiraz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submissionId, text }),
    });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(j.error || "Gönderilemedi");
    router.refresh();
  }

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-3 rounded-md border border-ink-200 px-3 py-1.5 text-xs font-medium text-ink-900 hover:bg-ink-50">
        ✋ Sonuca itiraz et
      </button>
    );
  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs text-ink-600">Hangi soruya, neden itiraz ettiğini yaz. Her teslim için bir kez itiraz edebilirsin; mesajın koçuna iletilir.</p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        maxLength={1000}
        placeholder='örn. "4. soruda cevabım doğru, anahtar hatalı olabilir"'
        className="w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-signal-400"
      />
      {err && <p className="text-xs text-red-600">{err}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={send} disabled={busy || text.trim().length < 5} className="rounded-md bg-ink-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
          {busy ? "Gönderiliyor…" : "İtirazı gönder"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-ink-400 underline">Vazgeç</button>
      </div>
    </div>
  );
}
