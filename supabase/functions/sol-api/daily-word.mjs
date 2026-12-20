import {current} from './progress.mjs';
import {cards} from './daily-cards.mjs';

const kinds=['verb','noun','adj','phrase'];
const key=es=>es.normalize('NFC').toLowerCase().replace(/[¿¡?!.,…]/g,'').trim();
const byId=new Map(cards.map(w=>[w.id,w]));
export const dailyWordById=id=>byId.get(id);
const start=Date.UTC(2026,11,19);
const dayLength=86400000;

// The queue supplies a local calendar date, never the server's UTC date.
// Choose deterministically so Telegram throttling never rerolls the exercise.
export function chooseWord({day,progress={},recent=[]}){
 const elapsed=(Date.parse(day+'T00:00:00Z')-start)/dayLength;
 if(!Number.isInteger(elapsed)||elapsed<0)throw Error('invalid daily word date');
 const state={seen:{},solved:{},quiz:{},legacy:[],...progress};
 const unit=current(state);
 const previous=recent.map(id=>byId.get(id)).filter(Boolean);
 const blocked=new Set(previous.map(w=>key(w.es)));
 const available=cards.filter(w=>!blocked.has(key(w.es)));
 const last=previous[0]?.kind;
 const kind=kinds[last?(kinds.indexOf(last)+1)%kinds.length:elapsed%kinds.length];
 // Every seventh calendar day, prefer a card already studied in Sol.
 // Otherwise, prefer a new word in the current module. Some early modules
 // have no adjectives, so take the nearest available module for that part of speech.
 const review=elapsed%7===6;
 const studied=w=>state.seen[w.id]===true;
 const category=available.filter(w=>w.kind===kind);
 const reviewPool=review?available.filter(w=>studied(w)&&w.kind!==last):[];
 const matching=reviewPool.filter(w=>w.kind===kind);
 const pool=matching.length?matching:reviewPool.length?reviewPool:category.length?category:available;
 const priority=w=>Math.abs(unit-w.unit)*4+Number(w.unit>unit)*2+Number(studied(w));
 const best=Math.min(...pool.map(priority));
 const options=pool.filter(w=>priority(w)===best);
 return options[Math.floor(elapsed/4)%options.length]
}

const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function formatWord(w,saved=false){
 const hint=w.hints?'\nPresente · '+escape(w.hints):'';
 return [
  '☀️ <b>Palabra del día — Слово дня</b>',
  '🇪🇸 <b>'+escape(w.es)+'</b> — '+escape(w.ru)+hint,
  '💬 <b>Ejemplo — Пример</b>\n<i>'+escape(w.ex)+'</i>\n'+escape(w.tr),
  '🧠 <b>Practica — Практика</b>\nСкажи по-испански и открой ответ для проверки.\n'+escape(w.task)+'\n<tg-spoiler>'+escape(w.answer)+'</tg-spoiler>',
  saved?'Слово уже в твоём словаре. Повтори его — составь с ним предложение в Sol!':
   '¿Seguimos? Продолжим изучать испанский в Sol!'
 ].join('\n\n')
}

export function dailyCard(row,known){
 const card=chooseWord(row);
 const saved=known?.(card)===true;
 return {id:card.id,text:formatWord(card,saved),saved}
}
