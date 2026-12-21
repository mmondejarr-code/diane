// The 22 Major Arcana of the Tarot de Marseille, with Marseille numbering:
// Justice is VIII, Strength is XI, XIII has no name, and Le Mat carries no number.
export const MAJORS: { n: number; roman: string; fr: string; en: string; es: string }[] = [
  { n: 0, roman: "", fr: "Le Mat", en: "The Fool", es: "El Loco" },
  { n: 1, roman: "I", fr: "Le Bateleur", en: "The Juggler", es: "El Mago" },
  { n: 2, roman: "II", fr: "La Papesse", en: "The Popess", es: "La Papisa" },
  { n: 3, roman: "III", fr: "L'Impératrice", en: "The Empress", es: "La Emperatriz" },
  { n: 4, roman: "IIII", fr: "L'Empereur", en: "The Emperor", es: "El Emperador" },
  { n: 5, roman: "V", fr: "Le Pape", en: "The Pope", es: "El Papa" },
  { n: 6, roman: "VI", fr: "L'Amoureux", en: "The Lover", es: "El Enamorado" },
  { n: 7, roman: "VII", fr: "Le Chariot", en: "The Chariot", es: "El Carro" },
  { n: 8, roman: "VIII", fr: "La Justice", en: "Justice", es: "La Justicia" },
  { n: 9, roman: "VIIII", fr: "L'Hermite", en: "The Hermit", es: "El Ermitaño" },
  { n: 10, roman: "X", fr: "La Roue de Fortune", en: "The Wheel of Fortune", es: "La Rueda de la Fortuna" },
  { n: 11, roman: "XI", fr: "La Force", en: "Strength", es: "La Fuerza" },
  { n: 12, roman: "XII", fr: "Le Pendu", en: "The Hanged Man", es: "El Colgado" },
  { n: 13, roman: "XIII", fr: "", en: "The Nameless Arcanum", es: "El Arcano sin nombre" },
  { n: 14, roman: "XIIII", fr: "Tempérance", en: "Temperance", es: "La Templanza" },
  { n: 15, roman: "XV", fr: "Le Diable", en: "The Devil", es: "El Diablo" },
  { n: 16, roman: "XVI", fr: "La Maison Dieu", en: "The House of God", es: "La Casa de Dios" },
  { n: 17, roman: "XVII", fr: "L'Étoile", en: "The Star", es: "La Estrella" },
  { n: 18, roman: "XVIII", fr: "La Lune", en: "The Moon", es: "La Luna" },
  { n: 19, roman: "XVIIII", fr: "Le Soleil", en: "The Sun", es: "El Sol" },
  { n: 20, roman: "XX", fr: "Le Jugement", en: "Judgement", es: "El Juicio" },
  { n: 21, roman: "XXI", fr: "Le Monde", en: "The World", es: "El Mundo" },
];
export const cardName = (n: number, lang: string) => {
  const c = MAJORS[n]; if (!c) return "";
  return lang.startsWith("es") ? c.es : c.en;
};
