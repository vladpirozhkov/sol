import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTelegramSender} from '../supabase/functions/sol-api/telegram-send.mjs';

const botId = '9156294085', origin = 'https://sol.example', chat = 5055555555;
const token = botId + ':' + 'x'.repeat(35);
const ok = result => Response.json({ok: true, result});
const me = () => ok({id: Number(botId), is_bot: true, username: 'renamed_bot'});
const fail = (code, description = '', retry_after) => Response.json({
  ok: false, error_code: code, description, parameters: {retry_after}
}, {status: code});

function fixture(replies, config = {}) {
  const requests = [];
  const transport = async (url, init) => {
    requests.push({url, ...init});
    const next = replies.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  return {requests, ...createTelegramSender({botId, origin, token, ...config, transport})};
}

test('checks numeric bot identity and sends the exact private reminder with one launch button', async () => {
  const s = fixture([me(), ok({message_id: 57, chat: {id: chat, type: 'private'}})], {origin: origin + '/'});
  assert.deepEqual(await s.send(chat), {status: 'rejected'});
  assert.equal(await s.check(), 'ok');
  assert.deepEqual(await s.send(String(chat)), {status: 'sent'});
  assert.deepEqual(s.requests.map(r => r.url), ['getMe', 'sendMessage'].map(m => 'https://api.telegram.org/bot' + token + '/' + m));
  for (const r of s.requests) {
    assert.equal(r.redirect, 'error');
    assert.equal(r.method, 'POST');
    assert.equal(r.headers['Content-Type'], 'application/json');
    assert.ok(r.signal instanceof AbortSignal);
  }
  assert.deepEqual(JSON.parse(s.requests[1].body), {
    chat_id: chat,
    text: '¡Hola! ☀️ ¿Qué tal?\n\nСамое время уделить несколько минут испанскому: выучить новые слова, повторить знакомые или пройти небольшой урок.\n\nДаже маленький шаг сегодня приближает тебя к свободному общению.\n\n¡Vamos! — Вперёд!',
    reply_markup: {inline_keyboard: [[{text: '¡Vamos!', web_app: {url: origin + '/'}}]]}
  });
});

test('no request without a valid bot prefix, HTTPS destination and a positive private chat ID', async () => {
  for (const [config, status] of [
    [{token: undefined}, 'missing'], [{token: ''}, 'missing'], [{botId: 123}, 'wrong_bot'],
    [{token: token + '/getUpdates'}, 'unauthorized'], [{origin: 'http://sol.example'}, 'unavailable'],
    [{origin: 'https://user@sol.example'}, 'unavailable']
  ]) {
    const s = fixture([], config);
    assert.equal(await s.check(), status);
    assert.deepEqual(await s.send(chat), {status: 'rejected'});
    assert.equal(s.requests.length, 0);
  }
  const s = fixture([me()]);
  assert.equal(await s.check(), 'ok');
  for (const id of [0, -999, '-1001234', '@group', null, '', '1e2', '0x20', 4.2, 2 ** 53, [3]]) {
    assert.deepEqual(await s.send(id), {status: 'rejected'});
  }
  assert.equal(s.requests.length, 1);
});

test('a failed getMe revokes any earlier check without exposing private API errors', async () => {
  for (const [response, expected] of [
    [ok({id: 123}), 'wrong_bot'], [fail(401, token), 'unauthorized'],
    [fail(404), 'unauthorized'], [fail(503), 'unavailable'], [new Error(token), 'unavailable']
  ]) {
    const s = fixture([me(), response]);
    assert.equal(await s.check(), 'ok');
    assert.equal(await s.check(), expected);
    assert.deepEqual(await s.send(chat), {status: 'rejected'});
    assert.equal(s.requests.length, 2);
  }
});

test('only explicit throttling is retryable, with a bounded delay and no automatic resends', async () => {
  for (const [response, expected] of [
    [fail(429, '', 25), {status: 'retry', retryAfter: 25}],
    [fail(429, '', 0), {status: 'retry', retryAfter: 1}],
    [fail(429, '', 8000), {status: 'retry', retryAfter: 3600}],
    [fail(429), {status: 'retry', retryAfter: 60}],
    [fail(403), {status: 'blocked'}],
    [fail(400, 'Bad Request: chat not found'), {status: 'blocked'}],
    [fail(400, 'Bad Request: button invalid'), {status: 'rejected'}],
    [fail(502, token), {status: 'unknown'}],
    [new DOMException(token, 'TimeoutError'), {status: 'unknown'}],
    [new Response('not JSON: ' + token, {status: 429}), {status: 'unknown'}],
    [ok({message_id: 42, chat: {id: chat + 1}}), {status: 'unknown'}],
    [ok({}), {status: 'unknown'}]
  ]) {
    const s = fixture([me(), response]);
    assert.equal(await s.check(), 'ok');
    assert.deepEqual(await s.send(chat), expected);
    assert.equal(s.requests.length, 2);
  }
});
