"use client";
import type { Question } from "@/lib/questions";

const L = ["A", "B", "C", "D", "E"] as const;
const box = "w-full rounded-md border border-ink-200 bg-white px-2 py-1.5 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-signal-400";

export default function QuestionEditor({ questions, onChange }: { questions: Question[]; onChange: (q: Question[]) => void }) {
  const set = (i: number, patch: Partial<Question>) => onChange(questions.map((q, k) => (k === i ? { ...q, ...patch } : q)));
  return (
    <ul className="max-h-[480px] space-y-3 overflow-y-auto rounded-md border border-ink-200 p-3">
      {questions.map((q, i) => {
        const empty = !q.text.trim() || L.some((k) => !q.options[k].trim());
        return (
          <li key={q.n} className={"rounded-md border p-2 " + (empty ? "border-amber-300 bg-amber-50" : "border-ink-100")}>
            <div className="mb-1 flex items-center justify-between text-xs text-ink-600">
              <span className="font-semibold">Soru {q.n}{q.has_figure ? " · şekil/grafik var (öğrencide görünmez)" : ""}</span>
              <button type="button" className="text-red-600 hover:underline" onClick={() => onChange(questions.filter((_, k) => k !== i))}>
                Sil
              </button>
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
