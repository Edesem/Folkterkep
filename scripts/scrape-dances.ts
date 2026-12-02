/**
 * Downloads the dance catalogue of Néptánc Tudástár (https://neptanctudastar.abtk.hu/en/dances)
 * by opening each listing page in headless Chromium, exactly as a visitor's browser would,
 * and keeping the result records that page loads. Output: data/raw/dances.json
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { ArchiveSearchResponse } from './lib/normalize';

const PAGE_SIZE = 36;
const BASE = 'https://neptanctudastar.abtk.hu/en/dances';

const browser = await chromium.launch();
const page = await browser.newPage();
const records = new Map<string, ArchiveSearchResponse['responses'][number]['hits']['hits'][number]['_source']>();
let total = 0;

page.on('response', async (res) => {
  if (!res.url().includes('_msearch') || !(res.request().postData() ?? '').includes('"SearchResult"')) return;
  try {
    const body = (await res.json()) as ArchiveSearchResponse;
    for (const r of body.responses) {
      total = r.hits.total.value;
      for (const h of r.hits.hits) records.set(h._id, h._source);
    }
  } catch {
    /* ignore aborted responses */
  }
});

async function load(n: number) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await page.goto(`${BASE}?SearchResult=${n}`, { waitUntil: 'networkidle', timeout: 60_000 });
      return;
    } catch (e) {
      console.error(`page ${n} attempt ${attempt} failed: ${(e as Error).message}`);
    }
  }
}

await load(1);
const pages = Math.ceil(total / PAGE_SIZE);
for (let n = 2; n <= pages; n++) {
  await load(n);
  if (n % 10 === 0) console.log(`page ${n}/${pages}: ${records.size} records`);
}
await browser.close();

mkdirSync('data/raw', { recursive: true });
writeFileSync('data/raw/dances.json', JSON.stringify([...records.values()]));
console.log(`saved ${records.size} of ${total} dance records`);
if (records.size < total) process.exitCode = 1;
