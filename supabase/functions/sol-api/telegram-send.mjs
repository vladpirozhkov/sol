const reminder = [
  '¡Hola! ☀️ ¿Qué tal?',
  'Самое время уделить несколько минут испанскому: выучить новые слова, повторить знакомые или пройти небольшой урок.',
  'Даже маленький шаг сегодня приближает тебя к свободному общению.',
  '¡Vamos! — Вперёд!'
].join('\n\n');

const comeback = [
  '¡Hola! ☀️ ¿Volvemos?',
  'Давно не виделись в Sol. Пора немного потренироваться!',
  'Начнём с пяти карточек? Попробуй перевести слова на русский и обратно на испанский.'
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

const dailyId = /^m[0-9]-(?:0|[1-9][0-9]{0,2})$/;
function practiceButton(url, id) {
  return {text: 'Составить предложение', web_app: {url: url + '?word=' + id + '&practice=1'}};
}

// The scheduled sender and private Telegram previews share the entire payload.
// The destination always belongs to the configured site.
export function dailyPayload(chatId, origin, word) {
  const chat = privateId(chatId), url = appUrl(origin);
  if (!chat || !url) return null;
  if (word && (!dailyId.test(word.id) || !word.text || word.text.length > 4096)) return null;
  const button = !word ? {text: '¡Vamos!', web_app: {url}} :
    word.saved ? practiceButton(url, word.id) :
    {text: '+ добавить в словарь', callback_data: 'save_word:' + word.id};
  return {
    chat_id: chat, text: word ? word.text : reminder,
    ...(word ? {parse_mode: 'HTML'} : {}),
    reply_markup: {inline_keyboard: [[button]]}
  };
}

export function comebackPayload(chatId, origin) {
  const chat = privateId(chatId), url = appUrl(origin);
  if (!chat || !url) return null;
  return {
    chat_id: chat, text: comeback,
    reply_markup: {inline_keyboard: [[{text: '¡Vamos!', web_app: {url: url + '?warmup=1'}}]]}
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

  const send = (chatId, word) => deliver(dailyPayload(chatId, url, word));
  const sendComeback = chatId => deliver(comebackPayload(chatId, url));
  async function deliver(payload) {
    if (!verified || !payload) return {status: 'rejected'};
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

  // Only for authenticated callbacks on this bot's own private messages.
  async function showPractice(chatId, messageId, id) {
    if (!bot || !secret.startsWith(bot + ':') || !/^\d+:[A-Za-z0-9_-]{20,}$/.test(secret) ||
        !url || !privateId(chatId) || !Number.isSafeInteger(messageId) || messageId <= 0 ||
        !dailyId.test(id)) return false;
    const {result} = await call('editMessageReplyMarkup', {
      chat_id: chatId, message_id: messageId,
      reply_markup: {inline_keyboard: [[practiceButton(url, id)]]}
    });
    return !!result;
  }

  return {check, send, sendComeback, showPractice};
}
