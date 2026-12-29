// Cevap anahtarı: { "1": "A", "2": "C", ... } — 5 seçenek (A-E).
export type AnswerKey = Record<string, string>;

export type ParsedKey = {
  key: AnswerKey;
  count: number;
  missing: number[]; // 1..max arasında eksik numaralar
  duplicates: number[]; // aynı numaraya farklı cevap yazılanlar
};

// "1-A, 2-C 3.B 4) d" gibi metinleri ayrıştırır.
export function parseAnswerKey(text: string): ParsedKey {
  const key: AnswerKey = {};
  const duplicates: number[] = [];
  const re = /(\d{1,3})\s*[-.):=]?\s*([A-Ea-e])(?![A-Za-z])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text || ""))) {
    const n = String(parseInt(m[1], 10));
    const v = m[2].toUpperCase();
    if (key[n] && key[n] !== v && !duplicates.includes(+n)) duplicates.push(+n);
    key[n] = v;
  }
  const nums = Object.keys(key).map(Number);
  const max = nums.length ? Math.max(...nums) : 0;
  const missing: number[] = [];
  for (let i = 1; i <= max; i++) if (!key[String(i)]) missing.push(i);
  return { key, count: nums.length, missing, duplicates };
}

export function isValidKey(k: unknown): k is AnswerKey {
  if (!k || typeof k !== "object") return false;
  const e = Object.entries(k as Record<string, unknown>);
  return e.length > 0 && e.length <= 300 && e.every(([n, v]) => /^\d{1,3}$/.test(n) && typeof v === "string" && /^[A-E]$/.test(v));
}

// Cevaplar: { "1": "A" } (boş bırakılan yok). Sunucuda puanlama.
export function scoreAnswers(key: AnswerKey, answers: Record<string, string>) {
  let correct = 0, wrong = 0, blank = 0;
  const wrongQuestions: number[] = [];
  for (const n of Object.keys(key).map(Number).sort((a, b) => a - b)) {
    const a = answers[String(n)];
    if (!a) blank++;
    else if (a === key[String(n)]) correct++;
    else { wrong++; wrongQuestions.push(n); }
  }
  return { correct_count: correct, wrong_count: wrong, blank_count: blank, wrong_questions: wrongQuestions };
}
