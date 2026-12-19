'use strict';
(function(root){
 const normalize = value => String(value??'').normalize('NFKD').toLocaleLowerCase('en')
   .replace(/[\p{M}\u0640]/gu,'').replace(/ٱ/gu,'ا')
   .replace(/[ىی]/gu,'ي').replace(/ک/gu,'ك').replace(/ة/gu,'ه')
   .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const index=words=>words.map((w,order)=>{
  const en=normalize(w.word_en),ar=normalize(w.meaning_ar);
  return {w,order,en,ar,tokens:[...en.split(' '),...ar.split(' ')]};
 });
 function search(entries,{query='',grade='',savedOnly=false,saved={},limit=35}={}){
  const q=normalize(query),terms=[...new Set(q.split(' ').filter(Boolean))],hits=[];
  for(const i of entries){
   if((grade&&String(i.w.grade)!==grade)||(savedOnly&&saved[String(i.w.id)]!==true))continue;
   let score=0;
   if(q){
    // Preserve the learner's exact phrase before broader bilingual matches.
    if(i.en===q||i.ar===q)score=10;
    else if(i.en.startsWith(q)||i.ar.startsWith(q)||i.en.includes(' '+q)||i.ar.includes(' '+q))score=7;
    else if(i.en.includes(q)||i.ar.includes(q))score=5;
    else {
     let matched=0;
     for(const t of terms){
      if(i.tokens.includes(t))matched+=4;
      else if(i.tokens.some(token=>token.startsWith(t)))matched+=2;
      else if(i.tokens.some(token=>token.includes(t)))matched++;
      else {matched=0;break;}
     }
     if(!matched)continue;
     score=matched/terms.length;
    }
   }
   hits.push({i,score});
  }
  hits.sort((a,b)=>b.score-a.score||a.i.order-b.i.order);
  return {total:hits.length,results:hits.slice(0,limit).map(h=>h.i.w)};
 }
 function resultCards(doc,words,{saved={},gradeName=String}={}){
  const children=doc.createDocumentFragment();
  const node=(tag,cls,text,attributes={})=>{
   const el=doc.createElement(tag);
   if(cls)el.className=cls;
   if(text!==undefined)el.textContent=text;
   for(const [key,value] of Object.entries(attributes))el.setAttribute(key,String(value));
   return el;
  };
  if(!words.length){children.append(node('div','empty','لا توجد نتائج مطابقة'));return children;}
  for(const w of words){
   const card=node('div','card'),row=node('div','row space'),known=saved[String(w.id)]===true;
   row.append(node('button','btn alt ltr',w.word_en+' 🔊',{type:'button',lang:'en','data-speak':w.word_en}));
   row.append(node('span','chip',gradeName(String(w.grade))));
   card.append(row,node('button','btn dict-action','إظهار المعنى',{type:'button','data-toggle-next':'','aria-expanded':'false'}),
     node('div','meaning hidden',w.meaning_ar),
     node('button','btn alt dict-action',known?'محفوظة ✓':'حفظ الكلمة',{type:'button','data-dict-save':w.id,'aria-pressed':known}));
   children.append(card);
  }
  return children;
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
 const api={normalize,index,search,ownStorageKey,reviewDeck,resultCards};
 if(typeof module==='object')module.exports=api;else root.DictionarySearch=api;
})(globalThis);
