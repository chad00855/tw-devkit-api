import { Converter } from 'opencc-js/cn2t';

/**
 * 簡體 → 繁體轉換，底層使用 OpenCC（opencc-js, MIT）。
 *  - tw:  僅轉字形（软件 → 軟件）
 *  - twp: 轉字形並轉為台灣慣用詞（软件 → 軟體、鼠标 → 滑鼠）← 預設
 *  - hk:  香港字形
 */
export type Target = 'tw' | 'twp' | 'hk';
export const TARGETS: Target[] = ['tw', 'twp', 'hk'];
export const MAX_TEXT_LENGTH = 20_000;

const cache = new Map<Target, (s: string) => string>();

function converter(to: Target): (s: string) => string {
  let c = cache.get(to);
  if (!c) {
    c = Converter({ from: 'cn', to }) as (s: string) => string;
    cache.set(to, c);
  }
  return c;
}

export function convert(text: string, to: Target = 'twp'): string {
  return converter(to)(text);
}
