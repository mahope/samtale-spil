/**
 * A card as a picture (1080x1350, the portrait format of stories and feeds) for "Del som billede".
 * Drawn on a canvas in the browser: the deck's colour and pattern, the card with its question, and
 * the site's address. wrapText and fitText are pure, so the tests can prove that nothing is cut off.
 */
import { getDeck, markColorOnWhite, type DeckPattern } from "@/data/decks";
import { site } from "@/locale/site";
import { addRoundRectPolyfill } from "@/utils/canvasPolyfill";

export const IMAGE_WIDTH = 1080;
export const IMAGE_HEIGHT = 1350;

const CARD = { x: 90, y: 80, width: 900, height: 1050, radius: 56 };
const FOOTER = { y: 1210, height: 140 };
/** Where the question goes on the card */
export const TEXT_BOX = { x: 150, y: 290, width: 780, height: 680 };
/** Below `breakWords` a word that is wider than the card may be split; `min` is only reached by extreme texts */
export const TEXT_SIZE = { max: 92, breakWords: 44, min: 8 };

const LINE_HEIGHT = 1.18;
const INK = "#15201b";
const INK_SOFT = "#4b5a53";

type Measure = (text: string) => number;

/** Breaks a text into lines no wider than maxWidth; `broken` tells that a word had to be split */
export function wrapText(text: string, maxWidth: number, measure: Measure): { lines: string[]; broken: boolean } {
  const lines: string[] = [];
  let line = "";
  let broken = false;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (measure(candidate) <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    if (measure(word) <= maxWidth) {
      line = word;
      continue;
    }
    broken = true;
    for (const char of Array.from(word)) {
      if (line && measure(line + char) > maxWidth) {
        lines.push(line);
        line = "";
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  return { lines, broken };
}

/** The largest size at which the whole text fits the box */
export function fitText(
  text: string,
  width: number,
  height: number,
  size: { max: number; breakWords: number; min: number },
  measureAt: (size: number) => Measure
): { size: number; lineHeight: number; lines: string[] } {
  for (let s = size.max; ; s -= 2) {
    const { lines, broken } = wrapText(text, width, measureAt(s));
    const fits = lines.length * s * LINE_HEIGHT <= height && (!broken || s <= size.breakWords);
    if (fits || s - 2 < size.min) return { size: s, lineHeight: s * LINE_HEIGHT, lines };
  }
}

/** The .monster-* patterns of globals.css as one path, in CSS pixels */
const PATTERNS: Record<DeckPattern, (ctx: CanvasRenderingContext2D, width: number, height: number) => void> = {
  prikker: (ctx, width, height) => {
    ctx.beginPath();
    for (let y = 7; y < height + 14; y += 14)
      for (let x = 7; x < width + 14; x += 14) {
        ctx.moveTo(x + 2.75, y);
        ctx.arc(x, y, 2.75, 0, Math.PI * 2);
      }
    ctx.fill();
  },
  striber: (ctx, width, height) => {
    const step = 12 * Math.SQRT2;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x < width + height + step; x += step) {
      ctx.moveTo(x + 10, -10);
      ctx.lineTo(x - height - 10, height + 10);
    }
    ctx.stroke();
  },
  tern: (ctx, width, height) => {
    ctx.beginPath();
    for (let row = 0; row * 8 <= height + 8; row++)
      for (let x = (row % 2) * 8; x <= width + 8; x += 16) {
        const y = row * 8;
        ctx.moveTo(x, y);
        ctx.lineTo(x + 8, y);
        ctx.lineTo(x, y - 8);
        ctx.closePath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 8, y);
        ctx.lineTo(x, y + 8);
        ctx.closePath();
      }
    ctx.fill();
  },
  zigzag: (ctx, width, height) => {
    ctx.beginPath();
    for (let y = 0; y < height; y += 16)
      for (let x = 0; x <= width; x += 16) {
        ctx.moveTo(x - 8, y);
        ctx.lineTo(x + 8, y);
        ctx.lineTo(x, y + 8);
        ctx.closePath();
      }
    ctx.fill();
  },
  buer: (ctx, width, height) => {
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let y = 12; y < height + 12; y += 12)
      for (let x = 10; x < width + 20; x += 20) {
        ctx.moveTo(x - 8, y);
        ctx.arc(x, y, 8, Math.PI, Math.PI * 2);
      }
    ctx.stroke();
  },
  ruder: (ctx, width, height) => {
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = -Math.ceil(height / 18) * 18; x < width; x += 18) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height, height);
      ctx.moveTo(x + height, 0);
      ctx.lineTo(x, height);
    }
    ctx.stroke();
  },
};

const PATTERN_SCALE = 3;

export interface CardImage {
  categoryId: string;
  categoryName: string;
  text: string;
  /** Card type shown above the question ("Dilemma"); plain questions have none */
  label?: string;
}

/** The page's own display typeface; next/font gives the family a generated name */
function displayFamily(): string {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim();
  return family ? `${family}, system-ui, sans-serif` : "system-ui, sans-serif";
}

function drawCard(ctx: CanvasRenderingContext2D, { categoryId, categoryName, text, label }: CardImage, family: string) {
  const deck = getDeck(categoryId);
  const mark = markColorOnWhite(deck);
  const font = (weight: number) => (size: number) => `${weight} ${size}px ${family}`;
  const measureAt = (weight: number) => (size: number) => (s: string) => {
    ctx.font = font(weight)(size);
    return ctx.measureText(s).width;
  };
  /** One line that shrinks until it fits */
  const oneLine = (s: string, weight: number, max: number, width: number) => {
    let size = max;
    while (size > 12 && measureAt(weight)(size)(s) > width) size -= 2;
    ctx.font = font(weight)(size);
  };

  ctx.fillStyle = deck.bg;
  ctx.fillRect(0, 0, IMAGE_WIDTH, IMAGE_HEIGHT);
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = deck.ink;
  ctx.strokeStyle = deck.ink;
  ctx.scale(PATTERN_SCALE, PATTERN_SCALE);
  PATTERNS[deck.pattern](ctx, IMAGE_WIDTH / PATTERN_SCALE, IMAGE_HEIGHT / PATTERN_SCALE);
  ctx.restore();

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.28)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(CARD.x, CARD.y, CARD.width, CARD.height, CARD.radius);
  ctx.fill();
  ctx.restore();

  ctx.textBaseline = "middle";
  const markY = CARD.y + 85;
  ctx.fillStyle = mark;
  ctx.textAlign = "left";
  ctx.font = font(800)(64);
  ctx.fillText(deck.mark, TEXT_BOX.x, markY);
  ctx.fillStyle = INK_SOFT;
  ctx.textAlign = "right";
  oneLine(categoryName, 600, 40, 600);
  ctx.fillText(categoryName, TEXT_BOX.x + TEXT_BOX.width, markY);

  // The same mark upside down in the opposite corner, like a playing card
  ctx.save();
  ctx.translate(TEXT_BOX.x + TEXT_BOX.width, CARD.y + CARD.height - 85);
  ctx.rotate(Math.PI);
  ctx.fillStyle = mark;
  ctx.textAlign = "left";
  ctx.font = font(800)(64);
  ctx.fillText(deck.mark, 0, 0);
  ctx.restore();

  if (label) {
    ctx.textAlign = "left";
    oneLine(label, 700, 34, TEXT_BOX.width - 56);
    const width = ctx.measureText(label).width + 56;
    ctx.fillStyle = deck.bg;
    ctx.beginPath();
    ctx.roundRect(TEXT_BOX.x, 218, width, 60, 30);
    ctx.fill();
    ctx.fillStyle = deck.ink;
    ctx.fillText(label, TEXT_BOX.x + 28, 249);
  }

  const question = fitText(text, TEXT_BOX.width, TEXT_BOX.height, TEXT_SIZE, measureAt(600));
  ctx.fillStyle = INK;
  ctx.textAlign = "left";
  ctx.font = font(600)(question.size);
  const top = TEXT_BOX.y + (TEXT_BOX.height - question.lines.length * question.lineHeight) / 2;
  question.lines.forEach((line, i) => ctx.fillText(line, TEXT_BOX.x, top + (i + 0.5) * question.lineHeight));

  // Solid deck colour behind the address: the pattern would lower the contrast of bg and ink
  ctx.fillStyle = deck.bg;
  ctx.fillRect(0, FOOTER.y, IMAGE_WIDTH, FOOTER.height);
  ctx.fillStyle = deck.ink;
  ctx.textAlign = "center";
  ctx.font = font(700)(52);
  ctx.fillText(new URL(site.url).hostname, IMAGE_WIDTH / 2, FOOTER.y + FOOTER.height / 2);
}

/** "snakkespil-parforhold.png"; other languages use the deck's name, because the ids are Danish ("goodtalk-funny.png") */
export function imageFileName({ categoryId, categoryName }: Pick<CardImage, "categoryId" | "categoryName">, { name, lang } = site as { name: string; lang: string }): string {
  const slug = categoryName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `${name.toLowerCase()}-${lang === "da" ? categoryId : slug || "card"}.png`;
}

/** Draws the card and returns it as a PNG file */
export async function renderCardImage(card: CardImage): Promise<File> {
  const family = displayFamily();
  // The canvas does not wait for web fonts; if they fail to load the system typeface is measured and drawn instead
  await Promise.all([600, 700, 800].map((w) => document.fonts?.load(`${w} 64px ${family}`, card.text))).catch(() => {});
  addRoundRectPolyfill();
  const canvas = document.createElement("canvas");
  canvas.width = IMAGE_WIDTH;
  canvas.height = IMAGE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");
  drawCard(ctx, card, family);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The canvas gave no image");
  return new File([blob], imageFileName(card), { type: "image/png" });
}
