'use strict';
(function(root){
 const normalize = value => String(value??'').normalize('NFKC').toLocaleLowerCase('en')
   .replace(/[\u0640\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/gu,'')
   .replace(/[إأآٱ]/gu,'ا').replace(/ى/gu,'ي').trim().replace(/\s+/gu,' ');
 const index=words=>words.map((w,order)=>({w,order,en:normalize(w.word_en),ar:normalize(w.meaning_ar)}));
 function search(entries,{query='',grade='',savedOnly=false,saved={},limit=35}={}){
  const q=normalize(query),hits=[];
  for(const i of entries){
   if((grade&&String(i.w.grade)!==grade)||(savedOnly&&saved[String(i.w.id)]!==true))continue;
   let score=0;
   if(q){
    if(i.en===q||i.ar===q)score=3;
    else if(i.en.startsWith(q)||i.ar.startsWith(q)||i.en.includes(' '+q)||i.ar.includes(' '+q))score=2;
    else if(i.en.includes(q)||i.ar.includes(q))score=1;
    else continue;
   }
   hits.push({i,score});
  }
  hits.sort((a,b)=>b.score-a.score||a.i.order-b.i.order);
  return {total:hits.length,results:hits.slice(0,limit).map(h=>h.i.w)};
 }
 const allowed=new Set(['qamoosi_school_pwa_v2','qamoosi_ios_card_history_v1','qamoosi_last_import',
  'qamoosi_v2_last_progress','qamoosi_v2_quiz_review_words','qamoosi_v340_studied_words','qamoosi_v340_wrong_words']);
 const ownStorageKey=k=>allowed.has(k);
 function reviewDeck(words){
  if(!words.length||words.length>500)throw Error(words.length?'ضيّق البحث إلى 500 كلمة أو أقل.':'احفظ كلمات مطابقة أولًا.');
  const pairs=new Map();
  for(const w of words){
   const en=String(w.word_en??'').normalize('NFC').trim(),ar=String(w.meaning_ar??'').normalize('NFC').trim();
   if(!en||!ar||en.length>100||ar.length>180||/[\u0000-\u001F\u007F]/u.test(en+ar))throw Error('إحدى الكلمات المحفوظة غير صالحة للنقل.');
   pairs.set(JSON.stringify([en.toLowerCase(),ar.toLowerCase()]),[en,ar]);
  }
  return {format:'repetdic-decks-v1',decks:[{title:'محفوظاتي من قاموسي',words:[...pairs.values()],rated:{}}]};
 }
 const api={normalize,index,search,ownStorageKey,reviewDeck};
 if(typeof module==='object')module.exports=api;else root.DictionarySearch=api;
})(globalThis);
