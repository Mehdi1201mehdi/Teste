---
version: alpha
name: Brigade Verte Amiens
description: Les parcelles. Cinq secteurs comme cinq parcelles des hortillonnages, séparées par l'eau.
colors:
  primary: "#0d5c45"
  primary-hover: "#08402f"
  secondary: "#0b2a23"
  tertiary: "#f4b324"
  neutral: "#eaf3f3"
  surface: "#ffffff"
  on-dark: "#ffffff"
  text: "#0b2a23"
  text-secondary: "#4c6661"
  border: "#6a8286"
  water: "#cde5e6"
  signal: "#8fd3c1"
  danger: "#b3261e"
  sector-centre: "#7443c4"
  sector-ouest: "#1f5fd0"
  sector-nord: "#1b8453"
  sector-est: "#cf3a28"
  sector-sud: "#f4b324"
typography:
  title:
    fontFamily: Mona Sans
    fontSize: 32px
    fontWeight: 800
    lineHeight: 1
  body:
    fontFamily: Mona Sans
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: Mona Sans
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.3
rounded:
  small: 8px
  control: 10px
  field: 12px
  block: 14px
  sheet: 20px
spacing:
  s1: 4px
  s2: 8px
  s3: 12px
  s4: 16px
  s6: 24px
  s7: 32px
  tap: 48px
motion:
  fast:
    duration: 120ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
  slow:
    duration: 220ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
components:
  action:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-dark}"
    rounded: "{rounded.block}"
    height: 60px
  action-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-dark}"
  plate:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-dark}"
  page:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.text}"
  band:
    backgroundColor: "{colors.water}"
    textColor: "{colors.text}"
  row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-secondary}"
  deposit:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.text}"
  position:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.text}"
  delete:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.danger}"
  sector-centre:
    backgroundColor: "{colors.sector-centre}"
    textColor: "{colors.on-dark}"
  sector-ouest:
    backgroundColor: "{colors.sector-ouest}"
    textColor: "{colors.on-dark}"
  sector-nord:
    backgroundColor: "{colors.sector-nord}"
    textColor: "{colors.on-dark}"
  sector-est:
    backgroundColor: "{colors.sector-est}"
    textColor: "{colors.on-dark}"
  sector-sud:
    backgroundColor: "{colors.sector-sud}"
    textColor: "{colors.text}"
---

# Brigade Verte – Amiens : repères de design (v10)

**Direction : « Les parcelles ».** Amiens a ses hortillonnages : des parcelles de terre, l'eau entre elles. Les cinq secteurs sont cinq parcelles.

| Teinte | Valeur | Rôle |
|---|---|---|
| Eau | `#cde5e6`, claire `#eaf3f3` | le cadre (en-tête, menu, bandeaux) ; les choix au repos |
| Blanc | `#ffffff` | là où on lit et où on écrit |
| Encre | `#0b2a23`, `#4c6661` | texte, texte secondaire, onglet ouvert, repères de carte |
| Vert profond | `#0d5c45` | l'action qui fait avancer, le choix retenu |
| Cinq secteurs | violet, bleu, vert, rouge, jaune | un lieu, et rien d'autre |

## Quatre éléments, sur tous les écrans
- **La parcelle** : un secteur, c'est une couleur **et** une silhouette (`--sec`, `--forme`, posées par `secStyle()`). La même sur la carte d'accueil, la plaque d'adresse, les bons, les suggestions et `/suivi/`. Sur le jaune du Sud, le texte est foncé (`--sec-on`).
- **Le canal** : les blocs voisins sont séparés par 4 à 6 px de vide, pas par un trait. Un filet fin ne sert qu'entre deux lignes d'une liste.
- **L'eau** : elle va bord à bord derrière l'en-tête et le titre, puis s'arrête net.
- **Le titre** : Mona Sans resserrée (82 à 92 %), graisse 800. Un seul gros contraste par écran.

## Ce qu'on ne fait pas
Volumes isométriques, barres de couleur sur le côté, petites capitales espacées, icônes dans une tuile, flèches ajoutées aux boutons, pastilles partout, ombres sous les cartes, verre dépoli, dégradés, pointillés, rebonds. Une ombre ne sert qu'à ce qui flotte vraiment (carte, message, liste de choix).

## Règles
1. **Un écran, une action principale** : un seul aplat vert, en bas de l'écran sur téléphone.
2. **La couleur a un sens** : vert = action, couleurs de secteur = lieu, encre = dépôt sur la carte, rouge franc sur blanc = effacer.
   Jamais la couleur seule : le nom ou un pictogramme l'accompagne.
3. **On montre ce qui sert maintenant** : la recherche de rue disparaît quand la rue est choisie, les outils
   de tri n'apparaissent qu'au-delà de 5 bons, les actions rares sont dans le détail du bon.
4. **Annuler plutôt que confirmer**. Une confirmation ne reste que pour clôturer la tournée (et elle s'annule aussi).
5. **Ne rien inventer** : pas d'heure supposée, pas d'envoi présumé, pas de jour de collecte sans source.
6. **Au doigt, avec des gants** : 44 px minimum, 48 et plus pour l'essentiel.
7. Une animation dit d'où vient un élément ; elle ne se rejoue jamais à chaque appui. `prefers-reduced-motion` respecté.

## La carte des secteurs
`tools/parcelles.py` part des contours officiels des quartiers, les lisse, creuse les canaux, agrandit le Centre (trop petit pour être touché) et écrit
`js/parcelles.js` ainsi que les silhouettes de `css/tokens.css` : `pip install shapely && python3 tools/parcelles.py`.
C'est un schéma : les positions sont justes, les surfaces ne le sont pas. La vraie carte est dans Terrain. `js/sectorMap.js` pose les noms, les nombres et les dépôts.

## Doigt et texte agrandi
- Les effets de survol sont toujours dans `@media (hover: hover)` : au doigt, ils restaient collés après l'appui.
- Le contenu réel le plus long doit tenir : « Esplanade Madeleine Cinquin dite "Soeur Emmanuelle" », « 128 bis », 10 déchets, 320 px, texte à 150 %. `tests/extremes.cjs` le vérifie.
- Une étiquette est écrite comme le texte : ni capitales, ni lettres espacées.

## Références étudiées (aucun code repris)
[frontend-design](https://github.com/anthropics/skills), [Impeccable](https://github.com/pbakaus/impeccable), [Taste](https://github.com/Leonxlnx/taste-skill), [Hallmark](https://github.com/Nutlope/hallmark),
[no-slop-design](https://github.com/agshinrajabov/no-slop-design), [no-slop-ui](https://github.com/LeoStehlik/no-slop-ui), [design-anti-slop](https://github.com/prathameshagrawal/design-anti-slop) (tics d'interface générée, à éviter),
[Sonner](https://github.com/emilkowalski/sonner) (message que l'on écarte du doigt), [StreetComplete](https://github.com/streetcomplete/StreetComplete) (relevé de terrain).

## Jetons (`css/tokens.css`)
- Police unique : [Mona Sans](https://github.com/github/mona-sans) variable (OFL). Licence dans `assets/fonts/licenses/`.
- Arrondis : plus l'élément est petit, plus l'arrondi l'est (8, 10, 12, 14, 20 px).
- Seuils : barre basse jusqu'à 767 px, rail dès 768, menu complet dès 1024.

## Dessins (`assets/dessins/`)
`familles.svg` : 17 vignettes à deux encres pour les familles de déchets. Aucune image extérieure.

## Feuilles de style
`tokens → base → theme → layout → components → animations`, puis une par vue :
`dashboard`, `terrain`, `rapport`, `collecte`, `map`. `identite.css`, chargée en dernier, porte l'habillage commun. `suivi/index.html` porte son propre style, avec les mêmes éléments.

## Construire et vérifier
- Le site marche tel quel en local (`python3 -m http.server` dans `brigade-verte-v3`).
- À la publication, `build.mjs` regroupe tout en `js/app.js` + `css/app.css` **dans le dossier donné** : en local, travailler sur une copie.
- Tests (Playwright requis) : `node tests/parcours.cjs`, `donnees.cjs`, `ecrans.cjs`, `telephone.cjs`, `gps.cjs`,
  `extremes.cjs` (contenu long, petits écrans, texte agrandi),
  et `miseajour.cjs <site construit> [ancien site construit]`. Un dossier de site peut être passé en argument.
  `AXE=<chemin de axe.min.js>` ajoute le contrôle d'accessibilité à `ecrans.cjs`.
- Deux contrôles facultatifs, sans installation dans le projet : `npx impeccable detect http://localhost:8000/` (défauts visuels)
  et `npx -p @google/design.md designmd lint DESIGN.md` (cohérence et contrastes des jetons ci-dessus).
