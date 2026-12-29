export type Question = {
  n: number;
  text: string;
  options: { A: string; B: string; C: string; D: string; E: string };
  has_figure?: boolean;
};

const L = ["A", "B", "C", "D", "E"] as const;

// Sunucuda gelen soruları doğrular ve temizler; geçersizse null.
export function cleanQuestions(raw: unknown): Question[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 300) return null;
  const seen = new Set<number>();
  const out: Question[] = [];
  for (const q of raw as any[]) {
    const n = Number(q?.n);
    if (!Number.isInteger(n) || n < 1 || n > 999 || seen.has(n)) return null;
    seen.add(n);
    const o = q?.options || {};
    const options = {} as Question["options"];
    for (const k of L) options[k] = String(o[k] ?? "").slice(0, 600);
    out.push({ n, text: String(q?.text ?? "").slice(0, 4000), options, has_figure: !!q?.has_figure });
  }
  return out.sort((a, b) => a.n - b.n);
}
