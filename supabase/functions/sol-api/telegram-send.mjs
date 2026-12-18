const reminder = [
  '¡Hola! ☀️ ¿Qué tal?',
  'Самое время уделить несколько минут испанскому: выучить новые слова, повторить знакомые или пройти небольшой урок.',
  'Даже маленький шаг сегодня приближает тебя к свободному общению.',
  '¡Vamos! — Вперёд!'
].join('\n\n');

// PostgreSQL can return bigint IDs as either a decimal string or a number.
function privateId(value) {
  if (typeof value === 'string' && /^[1-9]\d{0,15}$/.test(value)) value = Number(value);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

function appUrl(origin) {
  try {
    const url = new URL(origin);
    if (url.protocol === 'https:' && (origin === url.origin || origin === url.origin + '/')) {
      return url.origin + '/';
    }
  } catch { /* No message should have a broken launch button. */ }
  return null;
}

// The scheduled sender and private Telegram previews share the entire payload.
// The destination always belongs to the configured site.
export function dailyPayload(chatId, origin, word) {
  const chat = privateId(chatId), url = appUrl(origin);
  if (!chat || !url) return null;
  if (word && (!/^m[0-9]-[0-9]{1,3}$/.test(word.id) || !word.text || word.text.length > 4096)) return null;
  const destination = word ? url + '?word=' + word.id : url;
  return {
    chat_id: chat, text: word ? word.text : reminder,
    ...(word ? {parse_mode: 'HTML'} : {}),
    reply_markup: {inline_keyboard: [[{text: '¡Vamos!', web_app: {url: destination}}]]}
  };
}

export function createTelegramSender({token, botId, origin, transport = fetch}) {
  const secret = typeof token === 'string' ? token.trim() : '';
  const bot = privateId(botId), url = appUrl(origin);
  let verified = false;

  // The Bot API embeds the credential in the URL. Never pass a fetch exception,
  // the URL, or Telegram's raw response through to logs or the job caller.
  async function call(method, payload) {
    try {
      const response = await transport('https://api.telegram.org/bot' + secret + '/' + method, {
        method: 'POST', redirect: 'error', credentials: 'omit',
        headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000)
      });
      const data = await response.json();
      if (response.ok && data?.ok === true) return {result: data.result};
      if (data?.ok === false && data.error_code === response.status) {
        return {code: data.error_code, description: data.description, delay: data.parameters?.retry_after};
      }
    } catch { /* A lost acknowledgement does not prove delivery failed. */ }
    return {};
  }

  async function check() {
    verified = false;
    if (!secret) return 'missing';
    if (!bot || !secret.startsWith(bot + ':')) return 'wrong_bot';
    if (!/^\d+:[A-Za-z0-9_-]{20,}$/.test(secret)) return 'unauthorized';
    if (!url) return 'unavailable';
    const {result, code} = await call('getMe', {});
    if (code === 401 || code === 403 || code === 404) return 'unauthorized';
    if (!Number.isSafeInteger(result?.id)) return 'unavailable';
    if (result.id !== bot || result.is_bot === false) return 'wrong_bot';
    verified = true;
    return 'ok';
  }

  async function send(chatId, word) {
    const payload = verified && dailyPayload(chatId, url, word);
    if (!payload) return {status: 'rejected'};
    const chat = payload.chat_id;
    const {result, code, description, delay} = await call('sendMessage', payload);
    if (Number.isSafeInteger(result?.message_id) && result.message_id > 0 &&
        (!result.chat || result.chat.id === chat)) return {status: 'sent'};
    if (code === 403 || (code === 400 && /chat not found/i.test(description || ''))) {
      return {status: 'blocked'};
    }
    // Only an explicit Telegram flood-control rejection may be retried.
    if (code === 429) {
      const seconds = Number.isSafeInteger(delay) ? Math.min(3600, Math.max(1, delay)) : 60;
      return {status: 'retry', retryAfter: seconds};
    }
    if ([400, 401, 404].includes(code)) return {status: 'rejected'};
    return {status: 'unknown'};
  }

  return {check, send};
}
