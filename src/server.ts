/** Node.js 進入點（Cloud Run / 本機） */
import { serve } from '@hono/node-server';
import { createApp } from './app.js';

const app = createApp({ getProxySecret: () => process.env.RAPIDAPI_PROXY_SECRET });
const port = Number(process.env.PORT ?? 8080);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`tw-devkit-api listening on :${info.port}`);
});
