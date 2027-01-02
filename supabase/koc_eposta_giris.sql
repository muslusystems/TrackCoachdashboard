-- Koç için e-posta + şifre girişi ve yönetici onaylı koç kaydı.
alter table coaches add column if not exists password_hash text;
alter table coaches add column if not exists reset_token_hash text;
alter table coaches add column if not exists reset_expires_at timestamptz;
alter table coaches alter column telegram_id drop not null;

-- Onay bekleyen koç kayıtları: yönetici onaylayana kadar coaches tablosuna GİRMEZ.
create table if not exists coach_registrations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  password_hash text not null,
  created_at timestamptz not null default now()
);
create unique index if not exists coach_registrations_email_uq on coach_registrations (lower(email));
alter table coach_registrations enable row level security;
