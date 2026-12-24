# Brigade Verte – Amiens : repères de design (v7)

**Idée directrice** : la ville, pas un tableau de bord. Trois signes propres à l'application :
la **silhouette des 5 secteurs** qui s'allument (Accueil), la **plaque de rue bleue** une fois
l'adresse trouvée (Terrain), le **numéro de bon** dans la couleur de son secteur (partout).

## Règles
1. **Un écran, une action principale** : un seul bouton vert plein, en bas de l'écran sur téléphone.
2. **La couleur a un sens** : vert = action, couleurs de secteur = lieu, orange = attention, rouge = effacer.
   Jamais la couleur seule : le nom ou un pictogramme l'accompagne.
3. **On montre ce qui sert maintenant** : la recherche de rue disparaît quand la rue est choisie, les outils
   de tri n'apparaissent qu'au-delà de 5 bons, les actions rares sont dans le détail du bon.
4. **Annuler plutôt que confirmer**. Une confirmation ne reste que pour clôturer la tournée (et elle s'annule aussi).
5. **Ne rien inventer** : pas d'heure supposée, pas d'envoi présumé, pas de jour de collecte sans source.
6. **Au doigt, avec des gants** : 44 px minimum, 48 et plus pour l'essentiel.
7. Une animation dit d'où vient un élément ; elle ne se rejoue jamais à chaque appui. `prefers-reduced-motion` respecté.

## Jetons (`css/tokens.css`)
- Verts `#0b3d2b` (en-têtes), `#0d5236`, `#11663f` (action) ; plaque `#173f8f`.
- Police unique : Instrument Sans, chiffres tabulaires pour les numéros.
- Seuils : barre du bas jusqu'à 767 px, rail à partir de 768, menu complet et vues côte à côte à partir de 1024.

## Feuilles de style
`tokens → base → theme → layout → components → animations`, puis une par vue :
`dashboard`, `terrain`, `rapport`, `collecte`, `map`. Une vue ne corrige pas une autre vue.

## Construire et vérifier
- Le site marche tel quel en local (`python3 -m http.server` dans `brigade-verte-v3`).
- À la publication, `build.mjs` regroupe tout en `js/app.js` + `css/app.css` **dans le dossier donné** : en local, travailler sur une copie.
- Tests (Playwright requis) : `node tests/parcours.cjs`, `donnees.cjs`, `ecrans.cjs`, `telephone.cjs`, `gps.cjs`,
  et `miseajour.cjs <site construit> [ancien site construit]`. Un dossier de site peut être passé en argument.
  `AXE=<chemin de axe.min.js>` ajoute le contrôle d'accessibilité à `ecrans.cjs`.
