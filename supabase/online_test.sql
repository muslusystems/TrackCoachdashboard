alter table assignments
  add column if not exists mode text default 'photo',
  add column if not exists answer_key_json jsonb,
  add column if not exists duration_minutes int;
alter table student_assignments
  add column if not exists started_at timestamptz,
  add column if not exists deadline_at timestamptz,
  add column if not exists answers_json jsonb;

-- Soru soru online sınav (soru metni + A-E şıkları)
alter table assignments
  add column if not exists questions_json jsonb;
