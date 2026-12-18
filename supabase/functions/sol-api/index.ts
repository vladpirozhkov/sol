import { webhook } from "./webhook.mjs";
import { telegramVerifier } from "./auth.mjs";
import { handler, supabaseStore } from "./handler.mjs";
import { BOT_ID, WEB_ORIGIN } from "./config.mjs";

const admin = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ||
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const url = Deno.env.get("SUPABASE_URL") || "";
const bot = Deno.env.get("SOL_BOT_ID") || BOT_ID;
const origin = Deno.env.get("SOL_WEB_ORIGIN") || WEB_ORIGIN;
const handle = handler({
  origin,
  verify: bot && admin && url ? telegramVerifier(bot) : null,
  sync: supabaseStore(url, admin)
});

const botReply = webhook(origin, Deno.env.get("SOL_WEBHOOK_SECRET"));
Deno.serve((request: Request) => new URL(request.url).pathname.endsWith("/telegram")
  ? botReply(request)
  : handle(request));
