-- Öğrenci girişi (Telegram ile): login_tokens tablosuna rol ve öğrenci alanı eklenir.
-- Koç girişini etkilemez; mevcut satırlar koç girişi olarak kalır.
alter table login_tokens add column if not exists role text;
alter table login_tokens add column if not exists student_id uuid references students(id) on delete cascade;
