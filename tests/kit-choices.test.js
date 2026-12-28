'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const C=require('../app/core'),Ranges=require('../app/ranges'),Products=require('../app/products');
const boss='Warboss',riders='Goblin Wolf Riders',bossCode='5011921267118',riderCode='5011921206322';

// Exercise the actual form handlers without saving anything to a browser journal.
function form(units=[]){
  const db={units},name={value:'',focus(){}},elements={'#name':name,'#organisation':{},'#unitSuggestions':{}};
  const choices=vm.runInNewContext(fs.readFileSync(require.resolve('../app/choices'),'utf8')+'\nChoices',{
    C,Ranges,Products,db,structuredClone,document:{createElement:()=>({}),body:{append(){}}},
    $:key=>elements[key],btn:()=>'',icon:()=>'',esc:String,sub:String,refreshCharacterTypes(){}
  });
  choices.form();
  function pick(product){
    name.value=product;
    choices.suggest();
    choices.select(0);
    assert.equal(name.value,product);
    return choices.read();
  }
  return {choices,name,pick};
}
test('Replacing Warboss with riders across games matches the clean recipe in either direction',()=>{
  const {choices,pick}=form();
  const start=pick(boss);
  choices.quickTribe('Goffs');
  const end=pick(riders);
  assert.deepEqual(end,{game:'The Old World',army:'Orc & Goblin Tribes',faction:'Ravening Hordes',
    tribe:'',tags:['Cavalry','Goblins','Wolves']});
  const clean=C.unit(riders,2,form().pick(riders)),corrected=C.unit(riders,1,end);
  assert.equal(C.peers({units:[clean,corrected]},clean).length,2);
  assert.deepEqual(pick(boss),start);
});
test('Explicit choices survive replacement, including a manually reclaimed suggestion',()=>{
  const {choices,pick}=form();
  choices.tag('Paint queue');
  pick(boss);
  choices.drop(1); // Remove Character.
  choices.drop(1); // Remove Infantry, then deliberately add it back.
  choices.tag('Infantry');
  assert.deepEqual(pick(riders).tags,['Paint queue','Infantry','Cavalry','Goblins','Wolves']);
  assert.deepEqual(pick(boss).tags,['Paint queue','Infantry']);
  choices.form();
  assert.deepEqual(pick(boss).tags,['Character','Infantry']);
});
test('Scanned codes are replaced by a rescan and detached when the product changes',()=>{
  const {choices,pick,name}=form();
  choices.kit(bossCode);
  assert.equal(pick(boss).barcode,bossCode);
  choices.kit(riderCode);
  assert.equal(choices.read().barcode,riderCode);
  assert.deepEqual(choices.read().tags,['Cavalry','Goblins','Wolves']);
  assert.equal(pick(boss).barcode,undefined);
  choices.kit('4006381333931');
  assert.equal(name.value,'');
  assert.deepEqual(choices.read().tags,[]);
  assert.equal(choices.read().army,'');
  assert.equal(pick(riders).barcode,'4006381333931');
  name.value='Unlisted product';
  choices.suggest();
  assert.equal(choices.read().barcode,undefined);
});
test('A saved tribe suggestion retires with its kit, an explicit one stays in the same army',()=>{
  const old=C.unit(boss,1,{...form().pick(boss),tribe:'Goffs'});
  const {choices,pick}=form([old]);
  assert.equal(pick(boss).tribe,'Goffs');
  assert.equal(pick('Nobz').tribe,'');
  choices.quickTribe('');
  assert.equal(pick(boss).tribe,'');
  choices.quickTribe('Shiny Claws');
  assert.equal(pick(boss).tribe,'Shiny Claws');
  assert.equal(pick(riders).tribe,'');
});
test('Edit unit replaces known defaults and keeps unrelated tags without mutating the original',()=>{
  const old=C.unit(boss,1,{...form().pick(boss),barcode:bossCode});
  old.tags.push('Campaign');
  const {choices,pick,name}=form([old]);
  name.value=old.name;
  choices.form(old);
  const edited=pick(riders);
  assert.deepEqual(edited.tags,['Campaign','Cavalry','Goblins','Wolves']);
  assert.equal(edited.barcode,undefined);
  assert.deepEqual(old.tags,['Character','Infantry','Campaign']);
});
