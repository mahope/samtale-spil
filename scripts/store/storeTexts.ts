// Checks the store texts under store/ (docs/app-butikker.md, "Butikstekster som filer"):
// every app language has every file, within the App Store and Google Play limits, and the texts
// obey the product rules (no price, no AI vendor, no unprovable claim, no dash or emoji).
// Run: node scripts/store/check-store-texts.ts (or bun run check:store). The vitest test reuses checkStoreTexts().
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface StoreLocale {
  code: string;
  appName: string;
}

/** Characters as the stores count them (code points, not UTF-16 units) */
export const len = (s: string): number => [...s].length;

export const LIMITS = {
  ios: { name: 30, subtitle: 30, keywords: 100, promotional_text: 170, description: 4000, release_notes: 4000 },
  android: { title: 30, short_description: 80, full_description: 4000, release_notes: 500 },
  iap: { ios: { name: 30, description: 45 }, play: { name: 55, description: 80 } },
} as const;

export const SCREENSHOT_COUNT = 6;
export const HEADLINE_MAX = 48;

export const IOS_FILES = Object.keys(LIMITS.ios) as (keyof typeof LIMITS.ios)[];
export const ANDROID_FILES = Object.keys(LIMITS.android) as (keyof typeof LIMITS.android)[];

const PRICE = /(\d[\d.,\s]*\s?(kr\b|kr\.|dkk|eur|euro|usd|nok|sek|chf|gbp|dollar)|[€$£]|\b(kr|dkk|eur|usd|nok|sek)\s?\d)/i;
const AI_VENDOR = /\b(claude|anthropic|openai|chatgpt|gpt-?\d*|gemini|copilot|llama|mistral|deepseek|midjourney|perplexity)\b/i;
const CLAIM =
  /(mest populære|mest populära|most popular|beliebteste|populairste|plus populaire|más popular|nummer\s?1|number one|\bno\.?\s?1\b|#1|n°\s?1|bedst i test|best-?sell|bestseller|bedste app|best app|beste app|bästa appen|best rated|top rated|højest vurderede|award)/i;
const DASH = /[—–]|→/;
const EMOJI = /\p{Extended_Pictographic}/u;

const words = (s: string): string[] =>
  s
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

function read(root: string, rel: string, errors: string[]): string | null {
  const p = join(root, rel);
  if (!existsSync(p)) {
    errors.push(`${rel}: missing`);
    return null;
  }
  return readFileSync(p, "utf8").replace(/\n$/, "");
}

/** Returns one message per problem; empty means all store texts are fine. */
export function checkStoreTexts(root: string, locales: StoreLocale[]): string[] {
  const errors: string[] = [];
  const textsOf = new Map<string, string>();

  for (const { code, appName } of locales) {
    const ios: Record<string, string> = {};
    const android: Record<string, string> = {};
    for (const f of IOS_FILES) {
      const t = read(root, `store/ios/${code}/${f}.txt`, errors);
      if (t === null) continue;
      ios[f] = t;
      textsOf.set(`store/ios/${code}/${f}.txt`, t);
      if (len(t) === 0) errors.push(`store/ios/${code}/${f}.txt: empty`);
      if (len(t) > LIMITS.ios[f]) errors.push(`store/ios/${code}/${f}.txt: ${len(t)} > ${LIMITS.ios[f]}`);
    }
    for (const f of ANDROID_FILES) {
      const t = read(root, `store/android/${code}/${f}.txt`, errors);
      if (t === null) continue;
      android[f] = t;
      textsOf.set(`store/android/${code}/${f}.txt`, t);
      if (len(t) === 0) errors.push(`store/android/${code}/${f}.txt: empty`);
      if (len(t) > LIMITS.android[f]) errors.push(`store/android/${code}/${f}.txt: ${len(t)} > ${LIMITS.android[f]}`);
    }

    // The store name fits the home screen name (CLAUDE.md: appName per language)
    if (ios.name && !ios.name.startsWith(appName)) errors.push(`store/ios/${code}/name.txt: must start with the home screen name "${appName}"`);
    if (android.title && !android.title.startsWith(appName)) errors.push(`store/android/${code}/title.txt: must start with the home screen name "${appName}"`);

    // Keywords: comma separated, no space after the comma, no repeats, no word already in the name or subtitle
    if (ios.keywords) {
      const kw = ios.keywords;
      if (/,\s|\s,|^,|,$|,,/.test(kw)) errors.push(`store/ios/${code}/keywords.txt: no space around commas, no empty keyword`);
      const seen = new Set<string>();
      for (const k of kw.split(",")) {
        if (seen.has(k.toLowerCase())) errors.push(`store/ios/${code}/keywords.txt: "${k}" is repeated`);
        seen.add(k.toLowerCase());
      }
      const taken = new Set([...words(ios.name ?? ""), ...words(ios.subtitle ?? "")]);
      for (const w of words(kw)) {
        if (taken.has(w)) errors.push(`store/ios/${code}/keywords.txt: "${w}" is already in the name or subtitle`);
      }
    }

    // What is new in 2.3.0 is in the notes and the description, on both platforms
    for (const [rel, t] of [
      [`store/ios/${code}/release_notes.txt`, ios.release_notes],
      [`store/android/${code}/release_notes.txt`, android.release_notes],
    ] as const) {
      if (t !== undefined && !t.includes("2.3.0")) errors.push(`${rel}: must name version 2.3.0`);
      if (t !== undefined && !t.includes("36")) errors.push(`${rel}: must mention the 36 questions`);
    }
    for (const [rel, t] of [
      [`store/ios/${code}/description.txt`, ios.description],
      [`store/android/${code}/full_description.txt`, android.full_description],
      [`store/ios/${code}/promotional_text.txt`, ios.promotional_text],
    ] as const) {
      if (t !== undefined && !t.includes("36")) errors.push(`${rel}: must mention the 36 questions`);
    }
    if (ios.description && android.full_description && ios.description !== android.full_description) {
      errors.push(`store/*/${code}: the App Store and Google Play descriptions must be the same text`);
    }

    // The one-time purchase
    const iapRel = `store/iap/${code}.json`;
    const iapRaw = read(root, iapRel, errors);
    if (iapRaw !== null) {
      textsOf.set(iapRel, iapRaw);
      const iap = JSON.parse(iapRaw) as { productId: string; name: string; descriptionAppStore: string; descriptionPlay: string };
      if (iap.productId !== "snakkespil_alle") errors.push(`${iapRel}: productId must be snakkespil_alle`);
      if (len(iap.name) > LIMITS.iap.ios.name || len(iap.name) === 0) errors.push(`${iapRel}: name ${len(iap.name)} not in 1..${LIMITS.iap.ios.name}`);
      if (len(iap.descriptionAppStore) > LIMITS.iap.ios.description) errors.push(`${iapRel}: App Store description ${len(iap.descriptionAppStore)} > ${LIMITS.iap.ios.description}`);
      if (len(iap.descriptionPlay) > LIMITS.iap.play.description) errors.push(`${iapRel}: Play description ${len(iap.descriptionPlay)} > ${LIMITS.iap.play.description}`);
      if (len(iap.name) > LIMITS.iap.play.name) errors.push(`${iapRel}: Play title ${len(iap.name)} > ${LIMITS.iap.play.name}`);
    }
  }

  // Screenshot headlines: six per language, short enough for two lines
  const headRel = "store/screenshots/headlines.json";
  const headRaw = read(root, headRel, errors);
  if (headRaw !== null) {
    const heads = JSON.parse(headRaw) as Record<string, string[]>;
    for (const { code } of locales) {
      const list = heads[code];
      if (!list || list.length !== SCREENSHOT_COUNT) {
        errors.push(`${headRel}: ${code} needs ${SCREENSHOT_COUNT} headlines`);
        continue;
      }
      list.forEach((h, i) => {
        if (len(h) === 0 || len(h) > HEADLINE_MAX) errors.push(`${headRel}: ${code}[${i}] is ${len(h)} characters, max ${HEADLINE_MAX}`);
        textsOf.set(`${headRel}#${code}[${i}]`, h);
      });
    }
  }

  // Rules for every text in every language
  for (const [rel, t] of textsOf) {
    if (PRICE.test(t)) errors.push(`${rel}: mentions a price`);
    if (AI_VENDOR.test(t)) errors.push(`${rel}: names an AI vendor`);
    if (CLAIM.test(t)) errors.push(`${rel}: unprovable claim`);
    if (DASH.test(t)) errors.push(`${rel}: dash or arrow`);
    if (EMOJI.test(t)) errors.push(`${rel}: emoji`);
    if (/\s+$/m.test(t.replace(/\n/g, "")) || /[ \t]+\n/.test(t)) errors.push(`${rel}: trailing whitespace`);
  }
  return errors;
}
