import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { decodeCsv, parseCsv, pickResources } from '../scripts/update-holidays.js';

describe('API', () => {
  const open = createApp({ getProxySecret: () => undefined });
  const guarded = createApp({ getProxySecret: () => 's3cret' });

  it('serves index and health without auth', async () => {
    expect((await guarded.request('/')).status).toBe(200);
    expect((await guarded.request('/health')).status).toBe(200);
  });

  it('rejects /v1 calls without the RapidAPI proxy secret', async () => {
    expect((await guarded.request('/v1/holidays?year=2027')).status).toBe(401);
    expect(
      (await guarded.request('/v1/holidays?year=2027', { headers: { 'X-RapidAPI-Proxy-Secret': 'wrong' } })).status,
    ).toBe(401);
    const ok = await guarded.request('/v1/holidays?year=2027', { headers: { 'X-RapidAPI-Proxy-Secret': 's3cret' } });
    expect(ok.status).toBe(200);
    expect(ok.headers.get('Cache-Control')).toContain('max-age');
  });

  it('returns structured 400 errors', async () => {
    const r = await open.request('/v1/business-days?from=2027-01-01&to=bad');
    expect(r.status).toBe(400);
    expect(await r.json()).toMatchObject({ error: { code: 'invalid_date' } });
    expect((await open.request('/v1/holidays?year=2099')).status).toBe(400);
    expect((await open.request('/v1/validate/tax-id')).status).toBe(400);
  });

  it('computes business days end-to-end', async () => {
    const r = await open.request('/v1/business-days/add?date=2027-02-03&n=1');
    expect(await r.json()).toMatchObject({ result: '2027-02-11' });
  });

  it('validates IDs end-to-end', async () => {
    expect(await (await open.request('/v1/validate/tax-id?id=22099131')).json()).toMatchObject({ valid: true });
    expect(await (await open.request('/v1/validate/national-id?id=A123456789')).json()).toMatchObject({ valid: true });
  });

  it('converts via POST and GET', async () => {
    const post = await open.request('/v1/convert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: '打印机' }),
    });
    expect(await post.json()).toEqual({ to: 'twp', result: '印表機' });
    expect((await open.request('/v1/convert?text=x&to=jp')).status).toBe(400);
    expect((await open.request('/v1/convert', { method: 'POST', body: 'nope' })).status).toBe(400);
  });

  it('404s unknown routes as JSON', async () => {
    const r = await open.request('/nope');
    expect(r.status).toBe(404);
  });
});

describe('holiday updater', () => {
  it('parses DGPA CSV and keeps only special days', () => {
    const csv =
      '\uFEFF西元日期,星期,是否放假,備註\r\n' +
      '20250101,三,2,開國紀念日\r\n' +
      '20250102,四,0,\r\n' +
      '20250104,六,2,\r\n' +
      '20250208,六,0,補行上班\r\n';
    expect(parseCsv(csv)).toEqual([
      { date: '2025-01-01', weekday: '三', isHoliday: true, name: '開國紀念日', type: 'holiday' },
      { date: '2025-02-08', weekday: '六', isHoliday: false, name: '補行上班', type: 'makeup_workday' },
    ]);
  });

  it('throws on garbled weekday (wrong encoding)', () => {
    expect(() => parseCsv('h\n20250101,\uFFFD\uFFFD,2,x\n')).toThrow(/encoding/);
  });

  it('decodes Big5 files', () => {
    // 「星期」 in Big5 = AC 50 B4 C1
    expect(decodeCsv(new Uint8Array([0xac, 0x50, 0xb4, 0xc1]).buffer)).toBe('星期');
  });

  it('prefers updated files and skips Google Calendar variants', () => {
    const mk = (desc: string) => ({ resourceDescription: desc, resourceFormat: 'CSV', resourceDownloadUrl: desc });
    const picked = pickResources([
      mk('114年中華民國政府行政機關辦公日曆表'),
      mk('114年中華民國政府行政機關辦公日曆表_Google行事曆專用'),
      mk('114年中華民國政府行政機關辦公日曆表(1141020更新)'),
      mk('115年中華民國政府行政機關辦公日曆表'),
    ]);
    expect(picked.get(2025)?.resourceDescription).toContain('更新');
    expect(picked.get(2026)?.resourceDescription).toBe('115年中華民國政府行政機關辦公日曆表');
  });
});
