const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const sandbox = {window:{}};
for (const name of ['tarot-data.js','tarot-lore-en.js','tarot-lore.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(root,'web',name),'utf8'),sandbox);
}
const deck=sandbox.window.TAROT_DECK_DATA;
test('78 distinct bilingual cards and all media files',()=>{
  assert.equal(deck.length,78);
  assert.equal(new Set(deck.map(c=>c.id)).size,78);
  assert.equal(new Set(deck.map(c=>c.file)).size,78);
  assert.equal(deck.filter(c=>c.arcana==='major').length,22);
  for(const suit of ['cups','swords','wands','pentacles']) assert.equal(deck.filter(c=>c.suit===suit).length,14);
  for(const c of deck){
    assert.ok(c.name && c.nameEn && c.upright.length && c.reversed.length && c.uprightEn.length && c.reversedEn.length,c.id);
    assert.ok(fs.statSync(path.join(root,'assets','cards',c.file)).size>0,c.file);
    assert.equal(sandbox.window.TAROT_LORE_EN[c.id].length,4,c.id);
    for (const lang of ['zh','en']) {
      const lore=sandbox.window.TarotLore.getLore(c.id,lang);
      assert.ok(lore.uprightDetail && lore.reversedDetail,c.id);
    }
  }
});
