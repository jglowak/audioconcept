#!/usr/bin/env node
// Inventario de URLs desde los sitemaps de Rank Math y chequeo contra otro host.
// Uso:
//   node scripts/seo/inventario-urls.mjs > docs/seo/urls-actuales.csv
//   node scripts/seo/inventario-urls.mjs --check https://staging.ejemplo.workers.dev < docs/seo/urls-actuales.csv
// Respeta el Crawl-delay del sitio con una pausa entre pedidos (DELAY_MS, por defecto 2000).

const ORIGIN = process.env.ORIGIN || 'https://audioconcept.com.ar';
const DELAY_MS = Number(process.env.DELAY_MS || 2000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  const res = await fetch(url, { redirect: 'manual', headers: { 'user-agent': 'audioconcept-migracion/1.0' } });
  return { status: res.status, location: res.headers.get('location'), text: await res.text() };
}

const locs = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
const tipo = (sitemap) => sitemap.replace(/^.*\//, '').replace(/-?sitemap\d*\.xml$/, '') || 'otro';

async function inventario() {
  const index = await get(`${ORIGIN}/sitemap_index.xml`);
  console.log('tipo,url');
  for (const sm of locs(index.text)) {
    await sleep(DELAY_MS);
    const { text } = await get(sm);
    for (const u of locs(text)) console.log(`${tipo(sm)},${u}`);
  }
}

async function check(target) {
  const input = (await new Promise((r) => { let d = ''; process.stdin.on('data', (c) => (d += c)); process.stdin.on('end', () => r(d)); }))
    .split('\n').slice(1).filter(Boolean);
  console.log('url,status,location');
  let fallas = 0;
  for (const line of input) {
    const url = line.slice(line.indexOf(',') + 1);
    const path = new URL(url).pathname;
    const { status, location } = await get(target.replace(/\/$/, '') + path);
    if (!(status === 200 || status === 301 || status === 308)) fallas++;
    console.log(`${path},${status},${location ?? ''}`);
  }
  console.error(`${input.length} URLs, ${fallas} con error`);
  process.exitCode = fallas ? 1 : 0;
}

const i = process.argv.indexOf('--check');
if (i > -1) await check(process.argv[i + 1]); else await inventario();
