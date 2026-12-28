'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {issue,urlFor}=require('../app/issues.js');
const bug={kind:'Bug',area:'Workbench',summary:'  Can’t select #2 & #3  ',details:'Try to log 50% blue + grey.\nExpected <two> riders 🐺.'};

test('The issue form identifies its public audience before entry and at review',()=>{
  const text=require('node:fs').readFileSync(require.resolve('../app/issues.js'),'utf8');
  const intro=text.slice(text.indexOf('class="issueSource"'),text.indexOf('name="summary"'));
  assert.match(intro,/<span>Public<\/span>/);
  assert.match(intro,/Anyone can read published issues/);
  assert.match(intro,/owner codes, passwords and personal details/);
  assert.match(text,/id="issueAudience">[^<]*Create[^<]*public/);
  assert.match(text,/id="sendIssue" aria-describedby="issueAudience">Review on GitHub/);
});
test('Only authored issue fields go to the fixed public tracker',()=>{
  const url=new URL(urlFor({...bug,photo:'secret',url:'https://example.org',db:{},notes:'private'}));
  assert.equal(url.origin+url.pathname,'https://github.com/DimaTheMongol/patient-hunter/issues/new');
  assert.equal(url.hash,'');
  assert.deepEqual(Object.fromEntries(url.searchParams),{
    title:'[Bug] Can’t select #2 & #3',body:'**Area** · Workbench\n\n'+bug.details,labels:'bug'
  });
});
test('Suggestions are tagged and special characters cannot create extra fields',()=>{
  const url=new URL(urlFor({...bug,kind:'Idea',area:'Paint rack',details:'A &labels=bug&assignee=someone'}));
  assert.equal(url.searchParams.get('labels'),'enhancement');
  assert.ok(url.searchParams.get('title').startsWith('[Idea]'));
  assert.equal(url.searchParams.has('assignee'),false);
  assert.equal(url.searchParams.get('body'),'**Area** · Paint rack\n\nA &labels=bug&assignee=someone');
});
test('Incomplete and oversized reports keep the author on the form',()=>{
  for(const change of [{summary:' '},{summary:'a'.repeat(121)},{area:'unknown'},{kind:'wrong'},{details:'\n '},{details:'x'.repeat(2401)}]){
    assert.throws(()=>issue({...bug,...change}));
  }
  assert.throws(()=>urlFor({...bug,details:'狼'.repeat(1000)}),/too long/);
});
