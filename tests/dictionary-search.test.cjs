const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const s=require('../dictionary-search.js');
const data=[{id:1,word_en:'camping',meaning_ar:'تَخْيِيم',grade:'8'},{id:2,word_en:'camp',meaning_ar:'مُخَيَّم',grade:'5'},{id:3,word_en:'saw a camp',meaning_ar:'معسكر',grade:'4'},{id:4,word_en:'impact',meaning_ar:'أَثَر',grade:'3'}];
test('Arabic diacritics, tatweel and alefs; ranks exact before word-start and phrase matches',()=>{
 const i=s.index(data);
 a.equal(s.search(i,{query:' اثر '}).results[0].id,4);
 a.equal(s.search(i,{query:'تخـييم'}).results[0].id,1);
 a.deepEqual(s.search(i,{query:' CAMP '}).results.map(w=>w.id),[2,1,3]);
 a.equal(s.search(i,{query:'camp',grade:'8'}).total,1);
});
test('saved words and pagination compose with current grade without mutating the corpus',()=>{
 const i=s.index(data),o=s.search(i,{savedOnly:true,saved:{'2':true,'3':true},limit:1});
 a.equal(o.total,2);a.equal(o.results.length,1);a.equal(s.search(i,{savedOnly:true,saved:{'2':true},grade:'8'}).total,0);
 a.equal(data[1].meaning_ar,'مُخَيَّم');
});
test('backup excludes any key outside the dictionary allowlist; saved words merge by profile',()=>{
 const src=fs.readFileSync('backup-tools.js','utf8');
 a.match(src,/ownStorageKey\(key\)/);
 a.match(src,/savedWords: mergeMaps\(old.savedWords, p.savedWords\)/);
 a.equal(s.ownStorageKey('repetdic.custom-decks.v1'),false);
 a.equal(s.ownStorageKey('qamoosi_school_pwa_v2'),true);
 a.equal(s.ownStorageKey('qamoosi_generic_secret'),false);
});
test('portable practice handoff matches the Repetdic contract without exporting profile details',()=>{
 const pack=s.reviewDeck(data.filter(w=>['5','8'].includes(w.grade)));
 a.deepEqual(pack,{format:'repetdic-decks-v1',decks:[{title:'محفوظاتي من قاموسي',words:[['camping','تَخْيِيم'],['camp','مُخَيَّم']],rated:{}}]});
 a.throws(()=>s.reviewDeck([]));
 a.throws(()=>s.reviewDeck([{word_en:'x'.repeat(101),meaning_ar:'م'}]));
});
