-- Lisans zorlaması açılmadan ÖNCE bir kez çalıştır:
-- Mevcut (silinmemiş) öğrencilere en az 3 gün geçiş süresi verir.
update students
set license_end_date = greatest(coalesce(license_end_date, current_date), current_date + 3)
where deleted_at is null;
