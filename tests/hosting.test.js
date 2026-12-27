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

test('The static hosting configuration maps only the owner’s domain',()=>{
  assert.equal(config.workers_dev,false);
  assert.equal(config.preview_urls,false);
  assert.deepEqual(config.routes,[{pattern:'patient-hunter.space',custom_domain:true}]);
  assert.equal(path.resolve(configDir,config.assets.directory),folder);
  assert.equal(config.route,undefined);
});
test('Only the journal, its catalogue, font, icons and credits are packaged',()=>{
  const expected=['core.js','desk.css','desk.js','Oxanium.woff2','index.html','manifest.webmanifest',
    'mark-192.png','mark-512.png','mark.svg','Oxanium-OFL.txt','paints.js','storage.js','issues.js'];
  assert.deepEqual(fs.readdirSync(folder).sort(),expected.sort());
  for(const name of expected){
    const file=path.join(folder,name);
    assert.ok(fs.lstatSync(file).isFile());
    assert.ok(fs.readFileSync(file).equals(fs.readFileSync(path.resolve(__dirname,'../app',name))),name);
  }
});
