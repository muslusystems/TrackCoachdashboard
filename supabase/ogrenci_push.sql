alter table push_subscriptions add column if not exists student_id uuid references students(id) on delete cascade;
alter table push_subscriptions alter column coach_id drop not null;
