"use client";
import type { Question } from "@/lib/questions";

// Görseli en fazla 900 px genişliğe küçültüp JPEG data URL'e çevirir.
function toDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 900 / img.width);
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      const g = c.getContext("2d")!;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Görsel okunamadı")); };
    img.src = url;
  });
}

const L = ["A", "B", "C", "D", "E"] as const;
const box = "w-full rounded-md border border-ink-200 bg-white px-2 py-1.5 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-signal-400";

export default function QuestionEditor({ questions, onChange }: { questions: Question[]; onChange: (q: Question[]) => void }) {
  const addImage = async (i: number, f: Blob | null | undefined) => {
    if (!f || !f.type.startsWith("image/")) return;
    try { set(i, { image: await toDataUrl(f) }); } catch { /* yoksay */ }
  };
  const set = (i: number, patch: Partial<Question>) => onChange(questions.map((q, k) => (k === i ? { ...q, ...patch } : q)));
  return (
    <ul className="max-h-[480px] space-y-3 overflow-y-auto rounded-md border border-ink-200 p-3">
      {questions.map((q, i) => {
        const empty = q.image ? false : !q.text.trim() || L.some((k) => !q.options[k].trim());
        return (
          <li key={q.n} className={"rounded-md border p-2 " + (empty ? "border-amber-300 bg-amber-50" : "border-ink-100")}>
            <div className="mb-1 flex items-center justify-between text-xs text-ink-600">
              <span className="font-semibold">Soru {q.n}{q.has_figure ? " · şekil/grafik var (öğrencide görünmez)" : ""}</span>
              <button type="button" className="text-red-600 hover:underline" onClick={() => onChange(questions.filter((_, k) => k !== i))}>
                Sil
              </button>
            </div>
            {q.image && (
              <div className="mb-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={q.image} alt="" className="max-h-48 rounded border border-ink-100" />
                <button type="button" className="ml-2 text-xs text-red-600 hover:underline" onClick={() => set(i, { image: undefined })}>Görseli kaldır</button>
              </div>
            )}
            <div
              tabIndex={0}
              onPaste={(e) => addImage(i, Array.from(e.clipboardData.files)[0])}
              className="mb-1 flex items-center gap-2 rounded border border-dashed border-ink-200 px-2 py-1 text-xs text-ink-600 focus:border-signal-500 focus:outline-none"
            >
              <span>{q.image ? "Görseli değiştir:" : "Şekil/grafik görseli:"} buraya tıkla ve Ctrl+V ile yapıştır, ya da</span>
              <input type="file" accept="image/*" className="max-w-[170px] text-xs" onChange={(e) => addImage(i, e.target.files?.[0])} />
            </div>
            <textarea className={box} rows={3} value={q.text} onChange={(e) => set(i, { text: e.target.value })} placeholder="Soru metni" />
            <div className="mt-1 grid gap-1 sm:grid-cols-2">
              {L.map((k) => (
                <div key={k} className="flex items-center gap-1">
                  <span className="w-4 text-xs font-semibold text-ink-600">{k}</span>
                  <input className={box} value={q.options[k]} onChange={(e) => set(i, { options: { ...q.options, [k]: e.target.value } })} />
                </div>
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
