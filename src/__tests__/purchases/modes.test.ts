import { describe, expect, it } from "vitest";
import { getQuestionById } from "@/data/categories";
import { aftensmadAldre } from "@/data/aftensmad";
import { AAR_KORT } from "@/data/aaretDerGik";
import { FREE_DECK_IDS, isDeckLocked } from "@/purchases/entitlements";

const NEW_USER = { selling: true, owned: false, legacy: false };

/** Every game mode is free (Aftensmad, Året der gik ...): none of them may need a paid deck */
describe("the game modes need no paid deck", () => {
  it("Aftensmad draws only cards from free decks", () => {
    const ids = aftensmadAldre.flatMap((a) => a.questionIds);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      const found = getQuestionById(id);
      expect(found, id).not.toBeNull();
      expect(isDeckLocked(found!.category.id, NEW_USER), `${id} is in ${found!.category.id}`).toBe(false);
    }
  });

  it("Året der gik has its own cards, none of them in a paid deck", () => {
    expect(AAR_KORT.length).toBeGreaterThan(0);
    for (const q of AAR_KORT) expect(isDeckLocked(q.categoryId, NEW_USER), q.id).toBe(false);
  });

  it("the free decks include the ones Gæt svaret and Trappen start from", () => {
    for (const id of ["kend-din-partner", "parforhold", "foerste-date", "dybe", "venner"]) expect(FREE_DECK_IDS as readonly string[]).toContain(id);
  });
});
