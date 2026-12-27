import { describe, expect, it } from "vitest";
import { APP_LOCALES } from "@/locales/appLocales";
import { AARET_KILDER } from "@/data/nytaarsquiz/aaret-2026";
import { AARET_DA, AARET_EN } from "@/data/nytaarsquiz/aaret-ids";
import { BOERN_IDS, PAR_IDS, quizIds } from "@/data/nytaarsquiz/ids";
import { SPOR, type QuizTexts } from "@/data/nytaarsquiz/types";
import { nytaarsquiz as da } from "@/locales/da/nytaarsquiz";
import { nytaarsquiz as en } from "@/locales/en/nytaarsquiz";
import {
  besvar,
  erFaerdig,
  erRigtigt,
  fill,
  gaetter,
  gem,
  iTur,
  kortFor,
  laes,
  naeste,
  nyRunde,
  vindere,
} from "@/lib/nytaarsquiz";

const antal = { aaret: 30, boern: 20, par: 20 };

describe("the quiz data", () => {
  it("has the fact-checked 2026 questions on both lists", () => {
    expect(AARET_DA).toHaveLength(30);
    expect(AARET_EN).toHaveLength(30);
    expect(new Set(AARET_DA).size).toBe(30);
    expect(Object.keys(da.aaret)).toEqual(AARET_DA);
    expect(Object.keys(en.aaret)).toEqual(AARET_EN);
  });

  it("gives every adult question at least one source with an https link", () => {
    for (const id of new Set([...AARET_DA, ...AARET_EN])) {
      const k = AARET_KILDER[id]?.kilder ?? [];
      expect(k.length, id).toBeGreaterThan(0);
      for (const kilde of k) {
        expect(kilde.url, id).toMatch(/^https:\/\//);
        expect(kilde.titel, id).not.toBe("");
        expect(kilde.dato, id).toMatch(/^(\d{4}(-\d{2}(-\d{2})?)?|u\.d\.)$/);
      }
    }
  });

  it("has exactly one right answer per question, and the right one is the one marked", () => {
    for (const texts of [da, en]) {
      for (const list of [texts.aaret, texts.boern]) {
        for (const [id, x] of Object.entries(list)) {
          expect(x.svar.length, id).toBeGreaterThanOrEqual(3);
          expect(x.svar.length, id).toBeLessThanOrEqual(4);
          expect(new Set(x.svar).size, `${id}: equal answers`).toBe(x.svar.length);
          expect(Number.isInteger(x.rigtig) && x.rigtig >= 0 && x.rigtig < x.svar.length, id).toBe(true);
          expect(x.forklaring.trim(), id).not.toBe("");
        }
      }
    }
  });

  it("has 20 children's cards and 20 couples' cards, no empty text and no dashes", () => {
    for (const texts of [da, en]) {
      expect(Object.keys(texts.boern)).toEqual(BOERN_IDS);
      expect(Object.keys(texts.par)).toEqual(PAR_IDS);
      for (const t of Object.values(texts.par)) expect(t.trim().length).toBeGreaterThan(10);
      const all = JSON.stringify(texts);
      expect(all).not.toMatch(/—/);
      expect(all).not.toMatch(/→/);
    }
  });

  it("has the 2026 corrections: GTA VI with games from before 2026, and no 'longest in history'", () => {
    const gta = da.aaret["v26-17"];
    expect(gta.svar[gta.rigtig]).toBe("Grand Theft Auto VI");
    expect(gta.svar).toEqual(expect.arrayContaining(["Red Dead Redemption 2", "Cyberpunk 2077", "Elden Ring"]));
    expect(en.aaret["v26-17"].svar).toEqual(gta.svar);
    expect(JSON.stringify(da.aaret["v26-08"])).not.toMatch(/længste|rekordlang/i);
  });

  it("keeps the right answer in every position across the adult list", () => {
    const positions = new Set(Object.values(da.aaret).map((x) => x.rigtig));
    expect(positions.size).toBe(4);
  });
});

describe("every language has the quiz", () => {
  for (const l of APP_LOCALES) {
    it(`${l.code}: the same cards as the reference list, with answers and no empty text`, async () => {
      const texts: QuizTexts = (await import(`../locales/${l.code}/nytaarsquiz.ts`)).nytaarsquiz;
      const ids = quizIds(l.code);
      for (const s of SPOR) {
        const own = s === "par" ? texts.par : texts[s];
        expect(Object.keys(own), `${l.code} ${s}`).toEqual(ids[s]);
      }
      // same number of answers and the same right answer as the English cards
      for (const s of ["aaret", "boern"] as const) {
        for (const id of ids[s]) {
          const ref = (l.code === "da" && s === "aaret" ? da : en)[s][id];
          const x = texts[s][id];
          expect(x.svar.length, `${l.code} ${id}`).toBe(ref.svar.length);
          expect(x.rigtig, `${l.code} ${id}`).toBe(ref.rigtig);
          for (const t of [x.spoergsmaal, x.forklaring, ...x.svar]) expect(t.trim(), `${l.code} ${id}`).not.toBe("");
        }
      }
      for (const t of Object.values(texts.par)) expect(t.trim()).not.toBe("");
      // every screen text is there, with its placeholders
      const ui = texts.ui;
      for (const [k, v] of Object.entries({ ...ui, ...Object.fromEntries(SPOR.flatMap((s) => [[`${s}.label`, ui.tracks[s].label], [`${s}.text`, ui.tracks[s].text]])) })) {
        if (k !== "tracks") expect(String(v).trim(), `${l.code} ui.${k}`).not.toBe("");
      }
      for (const k of ["questionOf", "playerName", "teamName", "turn", "parAnswers", "parGuesses", "points", "winner", "tie", "soloScore"] as const) {
        expect(ui[k], `${l.code} ui.${k}`).toMatch(/\{\w+\}/);
      }
      expect(ui.sharePath).toBe(l.code === "da" ? "/nytaarsquiz/" : "/new-years-quiz/");
      expect(JSON.stringify(texts)).not.toMatch(/—|→/);
      // only the websites have page and print texts
      expect(Boolean(texts.web), l.code).toBe(l.code === "da" || l.code === "en");
    });
  }

  it("keeps Danish out of the other languages (and English out of all but English)", async () => {
    const danish = /(?<!\p{L})(?:hvad|hvem|hvilken|hvordan|ikke|jeg|spørgsmål|nytårsquiz)(?!\p{L})/iu;
    const english = /(?<!\p{L})(?:the|and|you|your|what|which|would|with|have|about|this|that|from|when|where|play)(?!\p{L})/iu;
    for (const l of APP_LOCALES.filter((x) => x.code !== "da" && x.code !== "en")) {
      const texts: QuizTexts = (await import(`../locales/${l.code}/nytaarsquiz.ts`)).nytaarsquiz;
      // proper names such as "The Witcher" may stay; compare without answers that are shared with English
      const own = { ui: texts.ui, par: texts.par, q: Object.values(texts.aaret).concat(Object.values(texts.boern)).map((x) => [x.spoergsmaal, x.forklaring]) };
      // titles and names that stay as they are in every language
      const text = JSON.stringify(own).replace(/Church of England|Smart Play|Word of the Year|Album of the Year|The Witcher/gi, "");
      if (l.code !== "nb") expect(text.match(danish)?.[0], `${l.code} has Danish`).toBeUndefined();
      expect(text.match(english)?.[0], `${l.code} has English`).toBeUndefined();
    }
  });
});

describe("fill", () => {
  it("replaces known placeholders and leaves unknown ones", () => {
    expect(fill("Spørgsmål {n} af {total} {x}", { n: 2, total: 20 })).toBe("Spørgsmål 2 af 20 {x}");
  });
});

describe("the score board", () => {
  const kort = kortFor("boern", da, BOERN_IDS);
  const rigtig = (i: number) => kort[i].rigtig;
  const forkert = (i: number) => (kort[i].rigtig + 1) % kort[i].svar.length;

  it("gives a point to the player whose turn it is, only for a right answer", () => {
    let r = nyRunde("boern", 3);
    r = besvar(r, "boern", kort[0], rigtig(0));
    expect(r.point).toEqual([1, 0, 0]);
    expect(erRigtigt(r, "boern", kort[0])).toBe(true);
    r = naeste(r);
    expect(iTur(r)).toBe(1);
    r = besvar(r, "boern", kort[1], forkert(1));
    expect(r.point).toEqual([1, 0, 0]);
    expect(erRigtigt(r, "boern", kort[1])).toBe(false);
  });

  it("ignores a second answer to the same card", () => {
    let r = nyRunde("boern", 2);
    r = besvar(r, "boern", kort[0], forkert(0));
    r = besvar(r, "boern", kort[0], rigtig(0));
    expect(r.point).toEqual([0, 0]);
    expect(r.svaret).toBe(forkert(0));
  });

  it("couples: the guesser gets the point, and a run needs two players", () => {
    const par = kortFor("par", da, PAR_IDS);
    let r = nyRunde("par", 1);
    expect(r.spillere).toBe(2);
    expect(gaetter(r)).toBe(1);
    r = besvar(r, "par", par[0], 1);
    expect(r.point).toEqual([0, 1]);
    r = naeste(r);
    expect(iTur(r)).toBe(1);
    expect(gaetter(r)).toBe(0);
    r = besvar(r, "par", par[1], 0);
    expect(r.point).toEqual([0, 1]);
    r = naeste(r);
    r = besvar(r, "par", par[2], 1);
    expect(r.point).toEqual([0, 2]);
  });

  it("clamps the number of players and finishes after the last card", () => {
    expect(nyRunde("boern", 99).spillere).toBe(8);
    expect(nyRunde("boern", 0).spillere).toBe(1);
    let r = nyRunde("boern", 1);
    for (let i = 0; i < 20; i++) {
      expect(erFaerdig(r, 20)).toBe(false);
      r = naeste(besvar(r, "boern", kort[i], rigtig(i)));
    }
    expect(erFaerdig(r, 20)).toBe(true);
    expect(r.point).toEqual([20]);
  });

  it("finds the winners, and all of them on a tie", () => {
    expect(vindere([3, 5, 2])).toEqual([1]);
    expect(vindere([4, 4, 1])).toEqual([0, 1]);
    expect(vindere([0, 0])).toEqual([0, 1]);
  });
});

describe("the saved run", () => {
  it("survives a round trip", () => {
    const kort = kortFor("aaret", da, AARET_DA);
    const r = besvar(nyRunde("aaret", 2, true), "aaret", kort[0], kort[0].rigtig);
    const raw = gem("aaret", { aaret: r });
    expect(laes(raw, antal)).toEqual({ spor: "aaret", runder: { aaret: r } });
  });

  it("drops broken, outdated and hostile data", () => {
    expect(laes(null, antal)).toEqual({ spor: null, runder: {} });
    expect(laes("{not json", antal)).toEqual({ spor: null, runder: {} });
    const bad = JSON.stringify({ spor: "x", runder: { aaret: { spillere: 2, hold: false, indeks: 99, point: [0, 0], svaret: null }, boern: { spillere: 3, hold: false, indeks: 1, point: [0, 0], svaret: null }, par: { spillere: 1, hold: false, indeks: 0, point: [0], svaret: null } } });
    expect(laes(bad, antal)).toEqual({ spor: null, runder: {} });
  });
});
