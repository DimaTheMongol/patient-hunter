'use strict';

// Read-only production check. No redirects are followed. The optional DNS
// lookup leaves the hostname, TLS verification and computer settings intact.
const {Resolver, resolve4} = require('node:dns/promises');
const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const domain = 'patient-hunter.space';
const dir = path.join(__dirname, '..', 'output', domain);

function request(transport, pathname, address) {
  return new Promise((resolve, reject) => {
    const req = transport.get({
      hostname: address || domain,
      path: pathname,
      headers: {Host: domain, 'Accept-Encoding': 'identity'},
      ...(transport === https ? {servername: domain} : {}),
      signal: AbortSignal.timeout(12000)
    }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => resolve({status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks)}));
    });
    req.on('error', reject);
  });
}

async function check() {
  let address;
  const mode = process.argv[2];
  const publicDns = new Map([['--public', '8.8.8.8'], ['--quad9', '9.9.9.9']]);
  if (mode) {
    assert.ok(mode === '--authoritative' || publicDns.has(mode), 'Expected --authoritative, --public or --quad9');
    const resolver = new Resolver({timeout: 3500, tries: 2});
    resolver.setServers(publicDns.has(mode) ? [publicDns.get(mode)] : await resolve4('lars.ns.cloudflare.com'));
    [address] = await resolver.resolve4(domain);
    assert.ok(address, 'Waiting for the Cloudflare zone');
    const delegation = await resolver.resolveNs(domain);
    assert.deepEqual(delegation.sort(), ['lars.ns.cloudflare.com', 'molly.ns.cloudflare.com']);
    const policy = await resolver.resolveTxt('_dmarc.' + domain);
    const original = fs.readFileSync(path.join(__dirname, '../hosting/cloudflare/dmarc.txt'), 'utf8').match(/"([^"]+)"/)[1];
    assert.deepEqual(policy.map(parts => parts.join('')), [original]);
    console.log('DNS delegation and email policy verified', mode);
  }
  console.log('Testing', domain, address || 'using local DNS');
  const redirect = await request(http, '/', address);
  console.log('HTTP', redirect.status, redirect.headers.location || '');
  const files = fs.readdirSync(dir);
  assert.equal(files.length, 37);
  for (const file of ['index.html', ...files.filter(name => name !== 'index.html')]) {
    const pathname = file === 'index.html' ? '/' : '/' + file;
    const result = await request(https, pathname, address);
    assert.equal(result.status, 200, pathname + ' returned ' + result.status);
    assert.ok(result.body.equals(fs.readFileSync(path.join(dir, file))), 'Unexpected response for ' + pathname);
    console.log('HTTPS', result.status, pathname, result.body.length);
  }
  for(const pathname of ['/workbench','/collection?view=list','/paint-rack?stock=Ready']){
    const page=await request(https,pathname,address);
    assert.equal(page.status,200,pathname);
    assert.ok(page.body.equals(fs.readFileSync(path.join(dir,'index.html'))),pathname);
  }
  assert.ok([301, 302, 307, 308].includes(redirect.status), 'Missing HTTPS redirect');
  assert.equal(redirect.headers.location, 'https://' + domain + '/');
  console.log('Valid TLS, same-domain redirect and all', files.length, 'production files verified.');
  const journal = await request(https, '/api/journal', address);
  assert.equal(journal.status, 200);
  assert.match(journal.headers['cache-control'], /no-store/);
  const payload = JSON.parse(journal.body);
  assert.ok(payload.editor === false && payload.draft === null, 'Unexpected anonymous permissions');
  assert.ok(Array.isArray(payload.db.units) && Array.isArray(payload.db.pots));
  assert.equal((await request(https, '/api/backups', address)).status, 403);
  console.log('Public journal available. Drafts and restore history protected.');
}

check().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
