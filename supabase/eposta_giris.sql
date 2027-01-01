-- E-posta + şifre ile öğrenci girişi ve koç onaylı kayıt.
alter table students add column if not exists email text;
alter table students add column if not exists password_hash text;
alter table students alter column telegram_id drop not null;
create unique index if not exists students_email_uq on students (lower(email)) where email is not null and deleted_at is null;

-- Onay bekleyen kayıtlar: onaylanana kadar students tablosuna GİRMEZ.
create table if not exists student_registrations (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references coaches(id) on delete cascade,
  name_surname text not null,
  email text not null,
  password_hash text not null,
  created_at timestamptz not null default now()
);
create unique index if not exists student_registrations_email_uq on student_registrations (lower(email));
create index if not exists student_registrations_coach_idx on student_registrations(coach_id, created_at desc);
alter table student_registrations enable row level security;

-- Şifre sıfırlama: öğrenci istek gönderir, koç tek kullanımlık bağlantı üretir.
alter table students add column if not exists reset_requested_at timestamptz;
alter table students add column if not exists reset_token_hash text;
alter table students add column if not exists reset_expires_at timestamptz;
