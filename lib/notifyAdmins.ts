import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { adminBot } from "@/lib/telegramBot";
import { sendPushToCoach } from "@/lib/push";

// Tüm yöneticilere uygulama bildirimi + (Telegram'ı varsa) Telegram mesajı. Yanıttan önce beklenmeli.
export async function notifyAdmins(opts: { title: string; body: string; url: string; tag: string; text: string }) {
  const { data: admins } = await supabaseAdmin.from("coaches").select("id, telegram_id").eq("is_admin", true);
  await Promise.allSettled(
    (admins || []).flatMap((a: any) => [
      sendPushToCoach(a.id, { title: opts.title, body: opts.body, url: opts.url, tag: opts.tag }),
      a.telegram_id ? adminBot("sendMessage", { chat_id: String(a.telegram_id), text: opts.text }) : Promise.resolve(),
    ])
  );
}
