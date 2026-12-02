/**
 * Fetches the official Hungarian names of the archive's dance dialects and dance types.
 *
 * The app data comes from the English catalogue (https://neptanctudastar.abtk.hu/en/dances).
 * The Hungarian catalogue (/hu/dances) serves the same records with the same taxonomy ids but
 * Hungarian names, so listing pages are loaded in both languages and the names paired up by id
 * until every dialect and type used in public/data/villages.json has its Hungarian name.
 * Output: src/data/archive-names.json
 */
import { chromium, type Page } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Village } from '../src/types';
import type { ArchiveSearchResponse } from './lib/normalize';

const PAGE_SIZE = 36;
const MAX_PAGES = 200;
type Term = { id: number; name: string };
type Level = { level_1?: Term[] | null } | null | undefined;
type Kind = 'dialects' | 'types';
const TAXONOMY: Record<Kind, 'taxonomy_1' | 'taxonomy_2'> = { dialects: 'taxonomy_1', types: 'taxonomy_2' };

const villages = JSON.parse(readFileSync('public/data/villages.json', 'utf8')) as Village[];
const needed: Record<Kind, Set<string>> = {
  dialects: new Set(villages.flatMap((v) => v.dances.map((d) => d.dialect).filter((x): x is string => !!x))),
  types: new Set(villages.flatMap((v) => v.dances.map((d) => d.type).filter((x): x is string => !!x))),
};

/** taxonomy id → name, per language and kind. */
const names = {
  en: { dialects: new Map<number, string>(), types: new Map<number, string>() },
  hu: { dialects: new Map<number, string>(), types: new Map<number, string>() },
};
let total = 0;

function listen(page: Page, lang: 'en' | 'hu') {
  page.on('response', async (res) => {
    if (!res.url().includes('_msearch') || !(res.request().postData() ?? '').includes('"SearchResult"')) return;
    try {
      const body = (await res.json()) as ArchiveSearchResponse<Partial<Record<'taxonomy_1' | 'taxonomy_2', Level>>>;
      for (const r of body.responses) {
        total = r.hits.total.value;
        for (const h of r.hits.hits) {
          for (const kind of ['dialects', 'types'] as const) {
            for (const t of h._source[TAXONOMY[kind]]?.level_1 ?? []) names[lang][kind].set(t.id, t.name);
          }
        }
      }
    } catch {
      /* ignore aborted responses */
    }
  });
}

/** Pairs English → Hungarian names for the needed terms; returns how many are still missing. */
function pair() {
  const out: Record<Kind, Record<string, string>> = { dialects: {}, types: {} };
  let missing = 0;
  for (const kind of ['dialects', 'types'] as const) {
    for (const [id, en] of names.en[kind]) {
      const hu = names.hu[kind].get(id);
      if (needed[kind].has(en) && hu) out[kind][en] = hu;
    }
    missing += [...needed[kind]].filter((n) => !(n in out[kind])).length;
  }
  return { out, missing };
}

const browser = await chromium.launch();
const pages = { en: await browser.newPage(), hu: await browser.newPage() };
listen(pages.en, 'en');
listen(pages.hu, 'hu');

async function load(page: Page, lang: string, n: number) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await page.goto(`https://neptanctudastar.abtk.hu/${lang}/dances?SearchResult=${n}`, {
        waitUntil: 'networkidle',
        timeout: 60_000,
      });
      return;
    } catch (e) {
      console.error(`${lang} page ${n} attempt ${attempt} failed: ${(e as Error).message}`);
    }
  }
}

for (let n = 1; n <= MAX_PAGES; n++) {
  await Promise.all([load(pages.en, 'en', n), load(pages.hu, 'hu', n)]);
  const { missing } = pair();
  if (n % 10 === 0) console.log(`page ${n}: ${missing} names still missing`);
  if (missing === 0 || n >= Math.ceil(total / PAGE_SIZE)) break;
}
await browser.close();

const { out, missing } = pair();
const sorted = (o: Record<string, string>) =>
  Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b, 'hu')));
mkdirSync('src/data', { recursive: true });
writeFileSync(
  'src/data/archive-names.json',
  `${JSON.stringify({ dialects: sorted(out.dialects), types: sorted(out.types) }, null, 2)}\n`,
);
console.log(`saved ${Object.keys(out.dialects).length} dialect and ${Object.keys(out.types).length} type names`);
if (missing) {
  for (const kind of ['dialects', 'types'] as const)
    for (const n of needed[kind])
      if (!(n in out[kind])) console.error(`no Hungarian name for ${kind.slice(0, -1)} "${n}"`);
  process.exitCode = 1;
}
