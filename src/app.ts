import { Hono, type Context } from 'hono';
import {
  CalendarError,
  MAX_YEAR,
  MIN_YEAR,
  addBusinessDays,
  countBusinessDays,
  dayInfo,
  holidaysOf,
  parseDate,
} from './lib/businessDays.js';
import { MAX_TEXT_LENGTH, TARGETS, convert, type Target } from './lib/convert.js';
import { validateNationalId } from './lib/nationalId.js';
import { validateTaxId } from './lib/taxId.js';
import { DATA_MODIFIED } from './data/calendar.generated.js';

export const VERSION = '0.1.0';

export interface AppOptions {
  /**
   * 取得 RapidAPI proxy secret。有設定時，/v1/* 必須帶正確的 X-RapidAPI-Proxy-Secret，
   * 防止有人繞過 RapidAPI 的計費直接呼叫後端。未設定（本機開發）時不檢查。
   */
  getProxySecret: (c: Context) => string | undefined;
}

class BadRequest extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function createApp(opts: AppOptions) {
  const app = new Hono();

  app.onError((err, c) => {
    if (err instanceof CalendarError || err instanceof BadRequest) {
      return c.json({ error: { code: err.code, message: err.message } }, 400);
    }
    console.error(err);
    return c.json({ error: { code: 'internal_error', message: 'unexpected error' } }, 500);
  });

  app.notFound((c) => c.json({ error: { code: 'not_found', message: 'see /' } }, 404));

  app.get('/', (c) =>
    c.json({
      name: 'Taiwan Developer Toolkit API',
      version: VERSION,
      docs: 'https://chad00855.github.io/tw-devkit-api/',
      calendar: { supportedYears: `${MIN_YEAR}-${MAX_YEAR}`, dataModified: DATA_MODIFIED },
      endpoints: [
        'GET  /v1/holidays?year=2027',
        'GET  /v1/day?date=2027-02-08',
        'GET  /v1/business-days?from=2027-02-01&to=2027-02-28',
        'GET  /v1/business-days/add?date=2027-02-03&n=5',
        'GET  /v1/validate/tax-id?id=22099131',
        'GET  /v1/validate/national-id?id=A123456789',
        'POST /v1/convert {"text":"软件","to":"twp"}',
      ],
    }),
  );

  app.get('/health', (c) => c.json({ ok: true }));

  app.use('/v1/*', async (c, next) => {
    const secret = opts.getProxySecret(c);
    if (secret) {
      const got = c.req.header('X-RapidAPI-Proxy-Secret') ?? '';
      if (!timingSafeEqual(got, secret)) {
        return c.json({ error: { code: 'unauthorized', message: 'subscribe via RapidAPI to get access' } }, 401);
      }
    }
    await next();
    if (c.req.method === 'GET' && c.res.status === 200) {
      c.header('Cache-Control', 'public, max-age=3600');
    }
  });

  // ---- 日曆 ----
  app.get('/v1/holidays', (c) => {
    const yearStr = c.req.query('year') ?? String(new Date().getUTCFullYear());
    if (!/^\d{4}$/.test(yearStr)) throw new BadRequest('invalid_year', 'year must be a 4-digit number');
    const type = c.req.query('type');
    if (type && !['holiday', 'makeup_workday', 'observance'].includes(type)) {
      throw new BadRequest('invalid_type', 'type must be holiday | makeup_workday | observance');
    }
    const includeWeekend = c.req.query('include_weekend') !== 'false';
    return c.json(holidaysOf(Number(yearStr), { type, includeWeekendHolidays: includeWeekend }));
  });

  app.get('/v1/day', (c) => c.json(dayInfo(parseDate(c.req.query('date')))));

  app.get('/v1/business-days', (c) => {
    const from = parseDate(c.req.query('from'), 'from');
    const to = parseDate(c.req.query('to'), 'to');
    return c.json(countBusinessDays(from, to));
  });

  app.get('/v1/business-days/add', (c) => {
    const date = parseDate(c.req.query('date'));
    const nStr = c.req.query('n') ?? '';
    if (!/^-?\d+$/.test(nStr)) throw new BadRequest('invalid_n', 'n must be an integer');
    const n = Number(nStr);
    return c.json({ date: c.req.query('date'), n, result: addBusinessDays(date, n) });
  });

  // ---- 驗證 ----
  app.get('/v1/validate/tax-id', (c) => {
    const id = c.req.query('id');
    if (!id) throw new BadRequest('missing_id', 'id is required');
    return c.json(validateTaxId(id));
  });

  app.get('/v1/validate/national-id', (c) => {
    const id = c.req.query('id');
    if (!id) throw new BadRequest('missing_id', 'id is required');
    return c.json(validateNationalId(id));
  });

  // ---- 簡繁轉換 ----
  const doConvert = (c: Context, text: unknown, to: unknown) => {
    if (typeof text !== 'string' || text.length === 0) throw new BadRequest('missing_text', 'text is required');
    if (text.length > MAX_TEXT_LENGTH) {
      throw new BadRequest('text_too_long', `text must be at most ${MAX_TEXT_LENGTH} characters`);
    }
    const target = (to ?? 'twp') as Target;
    if (!TARGETS.includes(target)) throw new BadRequest('invalid_target', `to must be one of ${TARGETS.join(', ')}`);
    return c.json({ to: target, result: convert(text, target) });
  };

  app.post('/v1/convert', async (c) => {
    let body: { text?: unknown; to?: unknown };
    try {
      body = await c.req.json();
    } catch {
      throw new BadRequest('invalid_json', 'body must be JSON: {"text": "...", "to": "twp"}');
    }
    return doConvert(c, body.text, body.to);
  });

  app.get('/v1/convert', (c) => {
    const text = c.req.query('text');
    if (text && text.length > 500) throw new BadRequest('text_too_long', 'use POST for text longer than 500 characters');
    return doConvert(c, text, c.req.query('to'));
  });

  return app;
}
