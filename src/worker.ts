/** Cloudflare Workers 進入點 */
import { createApp } from './app.js';

type Env = { RAPIDAPI_PROXY_SECRET?: string };

export default createApp({
  getProxySecret: (c) => (c.env as Env | undefined)?.RAPIDAPI_PROXY_SECRET,
});
