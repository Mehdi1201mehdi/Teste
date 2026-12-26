// Moteur de recherche générique (utilisé par la recherche de rue et de déchets) :
// d'abord ce qui commence par la saisie, puis ce qui la contient, puis ce qui en
// contient tous les mots dans un autre ordre (« barni jules »).

import { norm } from "./utils.js";

/**
 * @param {Array<T>} items
 * @param {string} query
 * @param {(item:T) => string} keyFn texte à comparer pour chaque item
 * @param {number} limit
 * @returns {Array<T>}
 */
export function fuzzySearch(items, query, keyFn, limit = 12) {
  const nq = norm(query);
  if (!nq) return [];
  const words = nq.split(" ");
  const tiers = [[], [], []];
  for (const item of items) {
    const key = norm(keyFn(item));
    if (key.startsWith(nq)) tiers[0].push(item);
    else if (key.includes(nq)) tiers[1].push(item);
    else if (words.length > 1 && words.every((w) => key.includes(w))) tiers[2].push(item);
  }
  return tiers.flat().slice(0, limit);
}
