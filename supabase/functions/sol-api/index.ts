import { webhook, webhookSecret } from "./webhook.mjs";
import { profileKey, telegramVerifier } from "./auth.mjs";
import { reminderPreferences, reminderWorker, wordWorker, comebackWorker } from "./reminder-job.mjs";
import { handler, supabaseRpc, supabaseStore } from "./handler.mjs";
import { usageRecorder } from "./usage.mjs";
import { wordActions } from "./word-actions.mjs";
import { BOT_ID, WEB_ORIGIN } from "./config.mjs";

const admin = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ||
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const url = Deno.env.get("SUPABASE_URL") || "";
const bot = Deno.env.get("SOL_BOT_ID") || BOT_ID;
const origin = Deno.env.get("SOL_WEB_ORIGIN") || WEB_ORIGIN;
const rpc = supabaseRpc(url, admin);
const token = Deno.env.get("TELEGRAM_BOT_TOKEN")?.trim();
const reminders = reminderWorker({rpc, token, botId: bot, origin});
const comebacks = comebackWorker({rpc, token, botId: bot, origin});
const sync = supabaseStore(url, admin);
const secret = await webhookSecret(token, bot, Deno.env.get("SOL_WEBHOOK_SECRET"));
const usage = usageRecorder(rpc, Deno.env.get("SOL_USAGE_SECRET") || secret);
const actions = wordActions({botId: bot, token, origin, sync, usage,
  waitUntil: (task: Promise<unknown>) => EdgeRuntime.waitUntil(task)
});
const words = wordWorker({rpc, token, botId: bot, origin, words: actions});
const handle = handler({
  usage,
  reminder: reminderPreferences(rpc),
  origin,
  verify: bot && admin && url ? telegramVerifier(bot) : null,
  sync
});

const botReply = webhook(origin, secret,
  async (userId: number) => sync(await profileKey(bot, userId), null, null),
  async (userId: number, needWord: boolean) => rpc("sol_preview_v1", {
    p_key: await profileKey(bot, userId), p_word: needWord
  }),
  async (userId: number, digest: string) => rpc("sol_bind_preview_v1", {
    p_key: await profileKey(bot, userId), p_digest: digest
  }),
  async (userId: number, days: number, page: number) => rpc("sol_stats_v1", {
    p_key: await profileKey(bot, userId), p_days: days, p_page: page
  }),
  actions
);
Deno.serve((request: Request) => {
  const path = new URL(request.url).pathname;
  if (path.endsWith("/reminder-job")) return reminders(request);
  if (path.endsWith("/comeback-job")) return comebacks(request);
  if (path.endsWith("/word-job")) return words(request);
  if (path.endsWith("/telegram")) return botReply(request);
  return handle(request);
});
