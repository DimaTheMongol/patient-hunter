'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const folder=path.resolve(__dirname,'../output/patient-hunter.space');
const configDir=path.resolve(__dirname,'../hosting/cloudflare');
const config=JSON.parse(fs.readFileSync(path.join(configDir,'wrangler.jsonc'),'utf8'));

test('GoDaddy hostname filter admits only the actual domain',()=>{
  const rule=fs.readFileSync(path.join(__dirname,'../hosting/godaddy/.htaccess'),'utf8');
  const pattern=rule.match(/RewriteCond %\{HTTP_HOST\} !(\S+) \[NC\]/)[1];
  const allowed=new RegExp(pattern,'i');
  assert.match(rule,/RewriteRule \^ - \[F,L\]/);
  for(const name of ['patient-hunter.space','PATIENT-HUNTER.SPACE:443','patient-hunter.space:80'])assert.ok(allowed.test(name));
  for(const name of ['www.patient-hunter.space','patient-hunter.space.example.com','patient-hunterXspace','preview.example.org',''])assert.ok(!allowed.test(name));
});

test('The Worker serves only the owner’s domain and binds its journal database',()=>{
  assert.equal(config.main,'journal.mjs');
  assert.equal(config.assets.binding,'ASSETS');
  assert.deepEqual(config.assets.run_worker_first,['/api/*','/workbench','/workbench/','/collection','/collection/','/paint-rack','/paint-rack/']);
  assert.deepEqual(config.durable_objects.bindings,[{name:'JOURNAL',class_name:'Journal'}]);
  assert.ok(config.migrations.some(m=>m.new_sqlite_classes?.includes('Journal')));
  assert.equal(config.workers_dev,false);
  assert.equal(config.preview_urls,false);
  assert.deepEqual(config.routes,[{pattern:'patient-hunter.space',custom_domain:true}]);
  assert.equal(path.resolve(configDir,config.assets.directory),folder);
  assert.equal(config.route,undefined);
});
test('Only the journal, its catalogue, font, icons and credits are packaged',()=>{
  const expected=['core.js','desk.css','desk.js','Oxanium.woff2','index.html','manifest.webmanifest',
    'mark-192.png','mark-512.png','mark.svg','Oxanium-OFL.txt','paints.js','storage.js','issues.js',
    'products.js','ranges.js','choices.js','scan.js','formation.js','navigation.js','zxing.js','zxing-licenses.txt'];
  assert.deepEqual(fs.readdirSync(folder).sort(),expected.sort());
  for(const name of expected){
    const file=path.join(folder,name);
    assert.ok(fs.lstatSync(file).isFile());
    assert.ok(fs.readFileSync(file).equals(fs.readFileSync(path.resolve(__dirname,'../app',name))),name);
  }
});
