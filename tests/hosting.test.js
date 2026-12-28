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
test('The shared page preloads Oxanium before styles and avoids late font swaps',()=>{
  const html=fs.readFileSync(path.join(folder,'index.html'),'utf8');
  const css=fs.readFileSync(path.join(folder,'desk.css'),'utf8');
  const head=html.split('<link rel="stylesheet"')[0];
  assert.match(head,/<link rel="preload" href="Oxanium\.woff2" as="font" type="font\/woff2" crossorigin>/);
  assert.match(css,/@font-face\{[^}]*url\(Oxanium\.woff2\)[^}]*font-display:optional/);
});
test('The site uses the supplied emblem with both PNG sizes for home screen icons',()=>{
  const logo=fs.readFileSync(path.join(folder,'mark.webp'));
  assert.equal(logo.toString('ascii',8,12),'WEBP');
  const manifest=JSON.parse(fs.readFileSync(path.join(folder,'manifest.webmanifest'),'utf8'));
  for(const size of [192,512]){
    const file=manifest.icons.find(icon=>icon.sizes===size+'x'+size);
    const png=fs.readFileSync(path.join(folder,file.src));
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[size,size]);
  }
});
test('Only the journal, its catalogue, font, artwork and credits are packaged',()=>{
  const expected=['contours.svg','core.js','desk.css','desk.js','Oxanium.woff2','index.html','manifest.webmanifest',
    'mooncap.png','mark-192.png','mark-512.png','mark.webp','Oxanium-OFL.txt','paint-library.js','paints.js','storage.js','issues.js',
    'products.js','ranges.js','choices.js','scan.js','formation.js','navigation.js','zxing.js','zxing-licenses.txt','history.js','history.css','supplies.js','pots.js','archive.js','imports.js','kits-old-world.js','versions.js','kits40k.js','labels.js','reader.js','ocr-engine.js','ocr-worker.js','ocr-core.js','eng.traineddata.gz','ocr-licenses.txt'];
  assert.deepEqual(fs.readdirSync(folder).sort(),expected.sort());
  for(const name of expected){
    const file=path.join(folder,name);
    assert.ok(fs.lstatSync(file).isFile());
    assert.ok(fs.readFileSync(file).equals(fs.readFileSync(path.resolve(__dirname,'../app',name))),name);
  }
});
