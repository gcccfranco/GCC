// L'ordre alphabétique des chants, le même dans GCC (page Chants) et dans GCC Louange (panneau Chants) : un chant chinois
// se range par son pinyin, parmi les titres français, sous A à Z.

import type { SongIndexEntry } from "@/types/song";

type ChantTrie = Pick<SongIndexEntry, "slug" | "title" | "titlePinyin" | "language">;

export const cleDeTri = (song: ChantTrie) => {
  const key = song.language === "zh" && song.titlePinyin ? song.titlePinyin : song.title;
  return key
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");
};

export const comparerChants = (a: ChantTrie, b: ChantTrie) => {
  const keyA = cleDeTri(a);
  const keyB = cleDeTri(b);

  if (keyA < keyB) return -1;
  if (keyA > keyB) return 1;
  return a.slug.localeCompare(b.slug);
};

/** La lettre sous laquelle un chant se range : A à Z, « # » pour un titre qui commence par un chiffre. */
export const lettreDeTri = (song: ChantTrie) => {
  const c = cleDeTri(song).charAt(0).toUpperCase();
  return c >= "A" && c <= "Z" ? c : "#";
};
