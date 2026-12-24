-- Shopier siparişlerini işlenmiş olarak kaydeden tablo (bir kez çalıştır)
create table if not exists shopier_orders (
  order_id text primary key,
  result text not null,            -- credited | unmatched | amount_mismatch | unparsed
  coach_id uuid references coaches(id),
  buyer_email text,
  detail text,
  created_at timestamptz not null default now()
);
alter table shopier_orders enable row level security;
revoke all on shopier_orders from anon, authenticated;
