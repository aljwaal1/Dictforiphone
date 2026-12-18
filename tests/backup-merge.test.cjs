'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../backup-tools.js'), 'utf8');
const env = {window:{}, document:{addEventListener(){}}, setTimeout(){}};
vm.runInNewContext(source.replace(/\}\)\(\);\s*$/, 'globalThis.merge = mergeAppState;})();'), env);
const word = (id, meaning = 'مذكرة') => ({id, grade: 8, word_en:'memo', meaning_ar:meaning});
const profile = (name, props) => ({name, ...props});
const merge = (local, incoming) => JSON.parse(JSON.stringify(env.merge(local, incoming)));
test('merge keeps current word identity and imports incoming progress on the same word', () => {
  const before = {customWords:[word('c1')],profiles:[profile('A',{savedWords:{c1:true}, wrong:{c1:4}})]};
  const incoming = {customWords:[word('c2')],profiles:[profile('A',{mastered:{c2:true},wrong:{c2:2}}), profile('B',{savedWords:{c2:true}})],profile:1};
  const merged = merge(before, incoming);
  assert.deepEqual(merged.customWords.map(w=>w.id), ['c1']);
  assert.deepEqual(merged.profiles[0].savedWords,{c1:true});
  assert.deepEqual(merged.profiles[0].mastered,{c1:true});
  assert.deepEqual(merged.profiles[0].wrong,{c1:4});
  assert.deepEqual(merged.profiles[1].savedWords,{c1:true});
  assert.equal(merged.profile,1);
});
test('merge does not silently overwrite a different translation or mix two words with a conflicting ID', () => {
  const local={customWords:[word('c1')],profiles:[]};
  assert.equal(merge(local,{customWords:[word('c2','إشعار')],profiles:[]}).customWords.length,2);
  assert.throws(()=>merge(local,{customWords:[{...word('c1'),word_en:'notice'}],profiles:[]}), /معرّف/);
});
test('more than three profiles is rejected without silently dropping a profile', () => {
  const local={profiles:['A','B','C'].map(name=>profile(name))};
  assert.throws(()=>merge(local,{profiles:[profile('D')]}),/3/);
});
