-- Çalışma notları: koç dosya yükler, öğrencilere/sınıflara atar, öğrenci indirir.
create table if not exists study_notes (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references coaches(id) on delete cascade,
  title text not null,
  description text,
  file_path text not null,
  file_name text not null,
  file_size bigint,
  ready boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists study_note_students (
  note_id uuid not null references study_notes(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (note_id, student_id)
);
create index if not exists study_notes_coach_idx on study_notes(coach_id, created_at desc);
create index if not exists study_note_students_student_idx on study_note_students(student_id);
alter table study_notes enable row level security;
alter table study_note_students enable row level security;

-- Özel (private) dosya kovası, 50 MB sınır
insert into storage.buckets (id, name, public, file_size_limit)
values ('calisma-notlari', 'calisma-notlari', false, 52428800)
on conflict (id) do nothing;
