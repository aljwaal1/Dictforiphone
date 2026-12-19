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
test('backup excludes any key outside the dictionary allowlist',()=>{
 const src=fs.readFileSync('backup-tools.js','utf8');
 a.match(src,/ownStorageKey\(key\)/);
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
test('search accepts Arabic/English tokens together, punctuation, and Latin accents',()=>{
 const words=[
  {id:'a',word_en:'café au lait',meaning_ar:'قَهْوَةٌ بِالحَليب',grade:'8'},
  {id:'b',word_en:'cafe',meaning_ar:'مَقهًى',grade:'7'},
  {id:'c',word_en:'cafe menu',meaning_ar:'قائمة المقهى',grade:'8'},
 ];
 const entries=s.index(words);
 a.deepEqual(s.search(entries,{query:'cafe'}).results.map(w=>w.id),['b','a','c']);
 a.deepEqual(s.search(entries,{query:'قهـوه, CAFÉ'}).results.map(w=>w.id),['a']);
 a.deepEqual(s.search(entries,{query:'lait قهوه',grade:'8',savedOnly:true,saved:{a:true}}).results.map(w=>w.id),['a']);
 a.equal(s.search(entries,{query:'cafe مجهول'}).total,0);
});
test('unsafe values remain plain text in search cards and data attributes',()=>{
 const create=tag=>({tag,attrs:{},children:[],textContent:'',append(...items){this.children.push(...items)},setAttribute(name,val){this.attrs[name]=String(val);}});
 const doc={createElement:create,createDocumentFragment:()=>create('#fragment')};
 const raw='<img src=x onerror=alert(1)>';
 const view=s.resultCards(doc,[{id:'danger',word_en:raw,meaning_ar:raw,grade:'8'}],{saved:{danger:true},gradeName:grade=>'صف '+grade});
 const card=view.children[0], [row,toggle,meaning,save]=card.children;
 a.equal(row.children[0].textContent,raw+' 🔊');
 a.equal(row.children[0].attrs['data-speak'],raw);
 a.equal(row.children[1].textContent,'صف 8');
 a.equal(meaning.textContent,raw);
 a.equal(save.attrs['aria-pressed'],'true');
 a.equal(toggle.attrs['data-toggle-next'],'');
 a.equal(s.resultCards(doc,[],{}).children[0].textContent,'لا توجد نتائج مطابقة');
});
