import {courseCardCount, isCourseCard} from './progress.mjs';

// Preserve the full legacy dictionary allowance in addition to the course.
export const maxDictionary = 2000 + courseCardCount + 20;
// Validate the parsed JSON value before sending it to PostgreSQL.
// The HTTP layer separately limits the number of bytes in a request.
const stateKeys = new Set([
  'schema', 'demo', 'marks', 'xp', 'history', 'earned', 'quiz', 'attempt',
  'last', 'seen', 'solved', 'lex', 'legacy', 'serial', 'resetId', 'records', 'courseVersion'
]);
const recordLimits = {personal: 2000, known: maxDictionary, dictionary: maxDictionary, round: 1000000, written: 1000000};
const wordKeys = new Set([
  'id', 'es', 'ru', 'ex', 'tr', 'extraExamples', 'origins', 'added', 'status', 'forms', 'accept', 'manual'
]);

const record = x => x !== null && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype;
const fields = (x, allowed) => record(x) && Object.keys(x).every(k => allowed.has(k));
const uint = (x, max) => Number.isSafeInteger(x) && x >= 0 && x <= max;
const day = n => uint(n, 99999);
const rating = n => uint(n, 2);
const unique = a => new Set(a).size === a.length;
const list = (a, max, predicate) => Array.isArray(a) && a.length <= max && a.every(predicate);
const text = (v, length) => typeof v === 'string' && v.length <= length &&
  !/[<>\p{Cc}\p{Cs}]/u.test(v);
const nonempty = (v, length) => text(v, length) && v.trim().length > 0;
const origin = x => typeof x === 'string' && /^(test|u[0-9])$/.test(x);
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const phrase = /^[0-9]-[0-5]$/;
const serialId = /^d[1-9][0-9]{0,8}$/;
const lexId = (id, serial) => typeof id === 'string' && serialId.test(id) && Number(id.slice(1)) <= serial;

function dictionary(lex, serial) {
  const ids = new Set(), words = new Set();
  return list(lex, maxDictionary, w => {
    if (!fields(w, wordKeys) || !lexId(w.id, serial) || ids.has(w.id) ||
        !day(w.added) || !rating(w.status) ||
        !nonempty(w.es, 90) || !nonempty(w.ru, 90) ||
        !text(w.ex, 180) || !text(w.tr, 180) || Boolean(w.ex) !== Boolean(w.tr) ||
        ('extraExamples' in w && (w.manual !== true || !nonempty(w.ex,180) || !nonempty(w.tr,180) ||
          !list(w.extraExamples, 2, pair => list(pair, 2, v => nonempty(v,180)) && pair.length === 2) ||
          w.extraExamples.length === 0)) ||
        !list(w.origins, 11, origin) || !unique(w.origins) ||
        ('manual' in w && typeof w.manual !== 'boolean') ||
        ('forms' in w && !(list(w.forms, 6, v => nonempty(v, 90)) && w.forms.length === 6)) ||
        ('accept' in w && !list(w.accept, 16, v => nonempty(v, 90)))) return false;

    // Same comparison as clean() in the study engine, including punctuation.
    const normalized = w.es.normalize('NFC').toLowerCase().replace(/ё/g, 'е')
      .replace(/[¿¡?!.,…«»"“”]/g, '').trim().replace(/\s+/g, ' ');
    if (!normalized || words.has(normalized)) return false;
    ids.add(w.id);
    words.add(normalized);
    return true;
  });
}

function map(x, max, validEntry) {
  if (!record(x)) return false;
  const keys = Object.keys(x);
  return keys.length <= max && keys.every(k => validEntry(k, x[k]));
}

export function validState(s) {
  return fields(s, stateKeys) && s.demo === false && s.schema === 2 &&
    (!('courseVersion' in s) || s.courseVersion === 2) &&
    (!('resetId' in s) || s.resetId === '' || (typeof s.resetId === 'string' && uuid.test(s.resetId))) &&
    (!('records' in s) || map(s.records, 5, (k, v) => Object.hasOwn(recordLimits, k) && uint(v, recordLimits[k]))) &&
    uint(s.serial, 999999999) && uint(s.xp, 1000000000) && day(s.last) &&
    list(s.marks, 20, rating) && (s.marks.length === 0 || s.marks.length === 20) &&
    list(s.attempt, 19, rating) &&
    list(s.legacy, 10, n => uint(n, 9)) && unique(s.legacy) &&
    map(s.history, 20000, (k, v) => /^(?:0|[1-9][0-9]{0,4})$/.test(k) && uint(v, 1000000)) &&
    map(s.quiz, 10, (k, v) => /^[0-9]$/.test(k) && uint(v, 3)) &&
    map(s.seen, courseCardCount, (k, v) => isCourseCard(k) && v === true) &&
    map(s.solved, 60, (k, v) => phrase.test(k) && v === true) &&
    map(s.earned, 5000, (k, v) => k.startsWith('card:')
      ? v === 2 && lexId(k.slice(5), s.serial)
      : v === 5 && /^(?:phrase:[0-9]-[0-5]|q:[0-9]-[0-2])$/.test(k)) &&
    dictionary(s.lex, s.serial);
}
