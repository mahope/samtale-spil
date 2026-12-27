/** Who plays Trappen, and the decks each group draws from. The page sends exactly these decks to the browser. */
export const GROUPS = [
  { id: "par", deck: "parforhold", title: "Til jer to", text: "Kort fra parforhold, drømme og fremtid.", decks: ["parforhold", "droemme", "fremtid", "fortid"] },
  { id: "nye", deck: "foerste-date", title: "Til nye bekendtskaber", text: "Til en første date eller en ny ven.", decks: ["foerste-date", "venner", "barndom", "fortid"] },
  { id: "alle", deck: "dybe", title: "Til alle", text: "Store og små spørgsmål om livet.", decks: ["dybe", "filosofiske", "selvindsigt", "droemme"] },
];

export const TRAPPEN_DECKS = [...new Set(GROUPS.flatMap((g) => g.decks))];
