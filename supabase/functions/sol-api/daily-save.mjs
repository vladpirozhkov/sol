import {dictionaryEntry, appendDailyWord, emptyProfile} from './daily-cards.mjs';
import {dailyWordById} from './daily-word.mjs';
import {validState} from './validate.mjs';

// Match the Mini App's dictionary, including entries initStudy restores from
// the placement test or a different lesson with the same Spanish spelling.
export function hasDailyWord(state,card){
 if(!state)return false;
 if(state.lex&&dictionaryEntry(state,card.es))return true;
 if(state.seen?.[card.id]===true)return true;
 return card.aliases?.some(id=>id.startsWith('v')
  ?state.marks?.[Number(id.slice(1))]===2
  :state.seen?.[id]===true)??false
}

// Always write only the canonical course entry. A callback can race a second
// tap or a Mini App save. On conflict, re-check the latest snapshot before
// allocating a dictionary ID. Never replay a stale write across a reset.
export async function saveDailyWord(sync,key,card,day){
 const word=dailyWordById(card?.id);
 if(!word||!Number.isSafeInteger(day)||day<0||day>99999)throw Error('invalid_daily_word');
 let row=await sync(key,null,null);
 const generation=row?.state?.resetId||'';
 for(let attempt=0;attempt<=3;attempt++){
  const {rev,state}=row;
  if(!Number.isSafeInteger(rev)||rev<0||(rev===0?state!==null:!validState(state))||
     (state?.resetId||'')!==generation)throw Error('invalid_daily_snapshot');
  if(hasDailyWord(state,word))return 'exists';
  if(attempt===3)throw Error('daily_save_conflict');
  const next=state?structuredClone(state):emptyProfile(day);
  appendDailyWord(next,word,day);
  if(!validState(next))throw Error('invalid_daily_save');
  row=await sync(key,rev,next);
  if(row?.saved===true&&row.rev===rev+1)return 'added';
  if(row?.conflict!==true||!(row.rev>rev))throw Error('daily_save_failed')
 }
}
