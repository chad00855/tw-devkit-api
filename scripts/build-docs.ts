/**
 * 產生 GitHub Pages 靜態網站（docs/）：
 *   - index.html                 產品落地頁（中英）
 *   - holidays/{year}.html       「{year} 台灣國定假日與補班日」SEO 頁（由資料自動生成）
 *   - tax-id.html                統一編號驗證規則說明
 *   - sitemap.xml / robots.txt
 *
 * 用法：npx tsx scripts/build-docs.ts
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CALENDAR, DATA_MODIFIED } from '../src/data/calendar.generated.js';
import { countBusinessDays, parseDate } from '../src/lib/businessDays.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'docs');
export const SITE = 'https://chad00855.github.io/tw-devkit-api';
/** RapidAPI 上架後更新此網址 */
export const RAPIDAPI_URL = process.env.RAPIDAPI_URL ?? 'https://rapidapi.com/search/tw-devkit-api';
const REPO = 'https://github.com/chad00855/tw-devkit-api';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function layout(opts: { title: string; description: string; path: string; body: string; jsonLd?: object }) {
  return `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(opts.title)}</title>
<meta name="description" content="${esc(opts.description)}">
<link rel="canonical" href="${SITE}${opts.path}">
<meta property="og:title" content="${esc(opts.title)}">
<meta property="og:description" content="${esc(opts.description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${opts.path}">
${opts.jsonLd ? `<script type="application/ld+json">${JSON.stringify(opts.jsonLd)}</script>` : ''}
<style>
:root{--fg:#1a1a1a;--muted:#5b6470;--accent:#0b6bcb;--bg:#fff;--card:#f5f7fa;--hol:#fdecec;--work:#e8f4ea}
@media (prefers-color-scheme:dark){:root{--fg:#e8eaed;--muted:#9aa0a6;--accent:#6cb2ff;--bg:#121417;--card:#1d2026;--hol:#3a2224;--work:#1f3324}}
*{box-sizing:border-box}body{margin:0;font:16px/1.65 -apple-system,"Segoe UI","Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;color:var(--fg);background:var(--bg)}
main{max-width:880px;margin:0 auto;padding:24px 20px 64px}a{color:var(--accent)}
header.site{display:flex;justify-content:space-between;align-items:center;max-width:880px;margin:0 auto;padding:16px 20px;border-bottom:1px solid var(--card)}
header.site a{text-decoration:none;font-weight:600}
h1{font-size:1.9rem;line-height:1.3;margin:.6em 0 .3em}h2{margin-top:2em}
.muted{color:var(--muted)}.cta{display:inline-block;background:var(--accent);color:#fff!important;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;margin:8px 8px 8px 0}
.cta.alt{background:transparent;color:var(--accent)!important;border:1px solid var(--accent)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}.card{background:var(--card);border-radius:10px;padding:16px}
table{width:100%;border-collapse:collapse;margin:12px 0}th,td{padding:8px 10px;border-bottom:1px solid var(--card);text-align:left}
tr.holiday td{background:var(--hol)}tr.makeup_workday td{background:var(--work)}
pre{background:var(--card);padding:14px;border-radius:8px;overflow:auto;font-size:.9rem}code{font-family:ui-monospace,Menlo,Consolas,monospace}
footer{max-width:880px;margin:0 auto;padding:24px 20px;color:var(--muted);font-size:.85rem;border-top:1px solid var(--card)}
</style>
</head>
<body>
<header class="site"><a href="${SITE}/">🇹🇼 TW DevKit API</a><a href="${RAPIDAPI_URL}">取得 API Key →</a></header>
<main>
${opts.body}
</main>
<footer>
資料來源：行政院人事行政總處「中華民國政府行政機關辦公日曆表」（政府資料開放平台，資料更新 ${esc(DATA_MODIFIED)}）。
本站內容依政府資料開放授權條款使用。 · <a href="${REPO}">GitHub</a> · <a href="${SITE}/">首頁</a>
</footer>
</body>
</html>
`;
}

function apiCta(context: string) {
  return `<div class="card">
<strong>🧑‍💻 開發者：${context}</strong>
<p class="muted" style="margin:.4em 0">用一行 API 呼叫取得假日、補班、工作天計算結果，資料隨政府公告自動更新。免費方案每月 500 次。</p>
<a class="cta" href="${RAPIDAPI_URL}">免費取得 API Key</a><a class="cta alt" href="${SITE}/">查看所有功能</a>
</div>`;
}

function holidayPage(year: number) {
  const cal = CALENDAR[year]!;
  const holidays = cal.entries.filter((e) => e.type === 'holiday');
  const makeup = cal.entries.filter((e) => e.type === 'makeup_workday');
  const weekdayOff = holidays.filter((e) => e.weekday !== '六' && e.weekday !== '日');
  const biz = countBusinessDays(parseDate(`${year}-01-01`), parseDate(`${year}-12-31`)).businessDays;

  const rows = cal.entries
    .map(
      (e) =>
        `<tr class="${e.type}"><td>${e.date}</td><td>週${esc(e.weekday)}</td><td>${esc(e.name ?? '')}</td><td>${
          e.type === 'holiday' ? '放假' : e.type === 'makeup_workday' ? '補行上班' : '照常上班'
        }</td></tr>`,
    )
    .join('\n');

  const title = `${year} 台灣國定假日與補班日一覽（民國 ${year - 1911} 年行事曆）`;
  const description = `${year} 年（民國 ${year - 1911} 年）台灣政府行政機關辦公日曆：共 ${holidays.length} 個放假日、${makeup.length} 個補班日，全年工作天 ${biz} 天。含春節、清明、端午、中秋、國慶連假與補假。`;

  const faq = [
    { q: `${year} 年有幾天補班？`, a: makeup.length ? `${makeup.length} 天：${makeup.map((m) => m.date).join('、')}。` : `${year} 年沒有補班日。` },
    { q: `${year} 年全年有幾個工作天？`, a: `依行政機關辦公日曆，${year} 年共有 ${biz} 個工作天。` },
    { q: `${year} 年平日放假有幾天？`, a: `落在週一至週五的放假日共 ${weekdayOff.length} 天。` },
  ];

  return layout({
    title,
    description,
    path: `/holidays/${year}.html`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
    body: `
<h1>${esc(title)}</h1>
<p class="muted">依據：${esc(cal.source)}</p>
<div class="grid">
  <div class="card"><div class="muted">放假日（含週末遇假日）</div><div style="font-size:1.8rem;font-weight:700">${holidays.length}</div></div>
  <div class="card"><div class="muted">補班日</div><div style="font-size:1.8rem;font-weight:700">${makeup.length}</div></div>
  <div class="card"><div class="muted">全年工作天</div><div style="font-size:1.8rem;font-weight:700">${biz}</div></div>
</div>
<h2>完整清單</h2>
<table><thead><tr><th>日期</th><th>星期</th><th>名稱</th><th>上班 / 放假</th></tr></thead>
<tbody>
${rows}
</tbody></table>
<p class="muted">未列出的日期：週一至週五上班，週六、週日放假。</p>
${apiCta(`要在系統裡計算 ${year} 年的工作天？`)}
<h2>用 API 查詢 ${year} 年假日</h2>
<pre><code>curl "https://tw-devkit-api.p.rapidapi.com/v1/holidays?year=${year}" \\
  -H "X-RapidAPI-Key: YOUR_KEY" \\
  -H "X-RapidAPI-Host: tw-devkit-api.p.rapidapi.com"</code></pre>
<h2>常見問題</h2>
${faq.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('\n')}
<h2>其他年份</h2>
<p>${Object.keys(CALENDAR)
      .map((y) => (Number(y) === year ? `<strong>${y}</strong>` : `<a href="${SITE}/holidays/${y}.html">${y}</a>`))
      .join(' · ')}</p>
`,
  });
}

function taxIdPage() {
  return layout({
    title: '統一編號驗證規則（含 2023 新制 ÷5）與程式範例',
    description: '統一編號檢查碼怎麼算？說明邏輯乘數 1,2,1,2,1,2,4,1、2023 年起改為可被 5 整除的新制、第 7 碼為 7 的特例，並提供 JavaScript 範例與免費驗證 API。',
    path: '/tax-id.html',
    body: `
<h1>統一編號驗證規則（含 2023 新制）</h1>
<p>統一編號（營利事業統一編號）為 8 位數字，最後一碼不是單純的檢查碼，而是整組號碼需符合下列加權規則。</p>
<h2>計算步驟</h2>
<ol>
<li>8 個數字分別乘以邏輯乘數 <code>1, 2, 1, 2, 1, 2, 4, 1</code>。</li>
<li>每個乘積若為兩位數，將十位數與個位數相加（例：18 → 1 + 8 = 9）。</li>
<li>把 8 個結果加總，得到 Z。</li>
<li><strong>新制</strong>：Z 可被 <strong>5</strong> 整除即為有效（因統編號碼即將用罄，財政部自 2023 年起放寬，舊制為被 10 整除）。</li>
<li><strong>特例</strong>：第 7 碼為 7 時，7 × 4 = 28 → 2 + 8 = 10，此 10 可再視為 1 或 0，任一種算法符合即有效。</li>
</ol>
<h2>範例：22099131</h2>
<pre><code>數字   2  2  0  9  9  1  3  1
乘數   1  2  1  2  1  2  4  1
乘積   2  4  0 18  9  2 12  1
位數和 2  4  0  9  9  2  3  1   → Z = 30，可被 5 整除 ✔</code></pre>
<h2>JavaScript 實作</h2>
<pre><code>function isValidTaxId(id) {
  if (!/^\\d{8}$/.test(id)) return false;
  const w = [1, 2, 1, 2, 1, 2, 4, 1];
  let sum = 0;
  for (let i = 0; i &lt; 8; i++) {
    const p = Number(id[i]) * w[i];
    sum += Math.floor(p / 10) + (p % 10);
  }
  return sum % 5 === 0 || (id[6] === '7' &amp;&amp; (sum - 9) % 5 === 0);
}</code></pre>
<p class="muted">注意：部分舊系統仍使用 ÷10 規則，會誤判新發出的統編。API 回應同時提供 <code>valid</code>（新制）與 <code>validLegacy</code>（舊制）方便比對。</p>
${apiCta('不想自己維護驗證規則？')}
`,
  });
}

function indexPage() {
  const years = Object.keys(CALENDAR);
  const latest = years[years.length - 1];
  return layout({
    title: 'TW DevKit API — 台灣假日、補班、工作天、統編驗證、簡轉繁 API',
    description:
      '專為台灣打造的開發者 API：政府辦公日曆（含補班補假）、工作天計算、統一編號與身分證驗證、簡體轉繁體台灣用語。免費方案每月 500 次。',
    path: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebAPI',
      name: 'Taiwan Developer Toolkit API',
      description: 'Taiwan holidays, business days, UBN / national ID validation, Simplified→Traditional conversion.',
      documentation: `${SITE}/`,
      provider: { '@type': 'Person', name: 'chad00855' },
    },
    body: `
<h1>台灣開發者工具包 API</h1>
<p style="font-size:1.15rem">國際 API 搞不懂的台灣規則，一個 API 全部處理：<strong>補班日、補假、工作天、統一編號、身分證、台灣用語</strong>。</p>
<a class="cta" href="${RAPIDAPI_URL}">免費開始（每月 500 次）</a><a class="cta alt" href="${REPO}">GitHub</a>
<h2>功能</h2>
<div class="grid">
<div class="card"><h3>📅 政府辦公日曆</h3><p>${years[0]}–${latest} 年國定假日、補假、補班日，資料來自人事行政總處並自動更新。</p><code>GET /v1/holidays?year=${latest}</code></div>
<div class="card"><h3>🧮 工作天計算</h3><p>計算區間工作天、往後推 N 個工作天，正確處理春節連假與補班。</p><code>GET /v1/business-days/add?date=…&amp;n=5</code></div>
<div class="card"><h3>🏢 統一編號驗證</h3><p>支援 2023 年 ÷5 新制與第 7 碼特例，並回報舊制相容性。</p><code>GET /v1/validate/tax-id?id=22099131</code></div>
<div class="card"><h3>🪪 身分證 / 居留證</h3><p>身分證、新式（2021）與舊式居留證檢查碼，回傳性別與地區。輸入不記錄。</p><code>GET /v1/validate/national-id?id=…</code></div>
<div class="card"><h3>🔤 簡轉繁（台灣用語）</h3><p>软件 → 軟體、鼠标 → 滑鼠、内存 → 記憶體。基於 OpenCC。</p><code>POST /v1/convert</code></div>
</div>
<h2>方案</h2>
<table><thead><tr><th>方案</th><th>月費</th><th>每月請求數</th></tr></thead><tbody>
<tr><td>Basic</td><td>免費</td><td>500</td></tr>
<tr><td>Pro</td><td>US$9</td><td>20,000</td></tr>
<tr><td>Ultra</td><td>US$29</td><td>200,000</td></tr>
</tbody></table>
<h2>快速開始</h2>
<pre><code>curl "https://tw-devkit-api.p.rapidapi.com/v1/business-days?from=${latest}-02-01&amp;to=${latest}-02-28" \\
  -H "X-RapidAPI-Key: YOUR_KEY" \\
  -H "X-RapidAPI-Host: tw-devkit-api.p.rapidapi.com"</code></pre>
<h2>免費資源</h2>
<ul>
${years
  .slice()
  .reverse()
  .map((y) => `<li><a href="${SITE}/holidays/${y}.html">${y} 台灣國定假日與補班日一覽</a></li>`)
  .join('\n')}
<li><a href="${SITE}/tax-id.html">統一編號驗證規則（含 2023 新制）</a></li>
<li><a href="${REPO}/tree/main/data/holidays">假日 JSON 原始資料（GitHub）</a></li>
</ul>
<h2 lang="en">English</h2>
<p lang="en">Taiwan-specific developer utilities: official government calendar with make-up workdays, business-day math, Business Administration Number (UBN) and National ID validation, and Simplified→Traditional Chinese conversion with Taiwan phrasing. <a href="${RAPIDAPI_URL}">Get a free API key on RapidAPI</a>.</p>
`,
  });
}

async function main() {
  const files: Record<string, string> = {
    'index.html': indexPage(),
    'tax-id.html': taxIdPage(),
    '.nojekyll': '',
  };
  for (const y of Object.keys(CALENDAR)) files[`holidays/${y}.html`] = holidayPage(Number(y));

  const urls = Object.keys(files)
    .filter((f) => f.endsWith('.html'))
    .map((f) => `${SITE}/${f === 'index.html' ? '' : f}`);
  files['sitemap.xml'] =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n') +
    `\n</urlset>\n`;
  files['robots.txt'] = `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`;

  for (const [name, content] of Object.entries(files)) {
    const p = join(OUT, name);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, content);
  }
  console.log(`built ${Object.keys(files).length} files into docs/`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
