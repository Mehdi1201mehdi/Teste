---
version: alpha
name: Brigade Verte Amiens
description: Relevé urbain. Plan de ville, signalétique municipale, instrument de relevé.
colors:
  primary: "#0a7a50"
  primary-hover: "#075f3d"
  secondary: "#123833"
  tertiary: "#f2a51e"
  neutral: "#f0f2ef"
  surface: "#ffffff"
  on-dark: "#ffffff"
  text: "#1a2427"
  text-secondary: "#546367"
  border: "#728187"
  stone: "#cfd8d5"
  signal: "#35b880"
  danger: "#b3261e"
  sector-centre: "#6b4fc8"
  sector-ouest: "#2563a8"
  sector-nord: "#2e7d4f"
  sector-est: "#b8412f"
  sector-sud: "#9a6210"
typography:
  title:
    fontFamily: National Park
    fontSize: 28px
    fontWeight: 700
    lineHeight: 1.15
  body:
    fontFamily: National Park
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: National Park
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.3
rounded:
  none: 0px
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
    rounded: "{rounded.none}"
    height: 56px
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
    backgroundColor: "{colors.stone}"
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
    textColor: "{colors.on-dark}"
---

# Brigade Verte – Amiens : repères de design (v9.1)

**Direction : « Relevé urbain ».** Un plan de ville, la signalétique municipale et un instrument de relevé. Angles vifs, filets, aucune ombre molle.

| Teinte | Valeur | Rôle |
|---|---|---|
| Pierre | `#f0f2ef`, table `#cfd8d5` | les fonds |
| Anthracite | `#1a2427` | texte, filets, structure |
| Ardoise | `#546367`, `#728187` | texte secondaire, contours |
| Vert profond | `#123833` | identité, plaque d'adresse, choix retenu |
| Vert action | `#0a7a50` | l'action qui fait avancer |
| Vert signal | `#35b880` | là où je suis, champ actif (jamais du texte sur clair) |
| Ambre | `#f2a51e` | un dépôt (cube, repère de carte), une alerte |

## Quatre éléments, sur tous les écrans
- **La règle graduée** (la signature) : échelle d'un plan, deux rangs décalés. Sous un titre, étape en cours, écran ouvert, chargement.
- **Le panneau** : l'action principale est un panneau de direction, sa pointe montre la suite. Dessinée en `background`, le contour de focus n'est pas rogné.
- **Le relevé** : les listes sont des tableaux réglés, pas des cartes. Un carré numéroté à la couleur du secteur.
- **Le plan** : les vraies rues d'Amiens (IGN BD TOPO, Licence Ouverte 2.0), en masque CSS sur le démarrage, la barre latérale et les bandeaux.

## Règles
1. **Un écran, une action principale** : un seul panneau vert, en bas de l'écran sur téléphone.
2. **La couleur a un sens** : vert = action, couleurs de secteur = lieu, vert signal = position, ambre = dépôt ou attention, rouge = effacer.
   Jamais la couleur seule : le nom ou un pictogramme l'accompagne.
3. **On montre ce qui sert maintenant** : la recherche de rue disparaît quand la rue est choisie, les outils
   de tri n'apparaissent qu'au-delà de 5 bons, les actions rares sont dans le détail du bon.
4. **Annuler plutôt que confirmer**. Une confirmation ne reste que pour clôturer la tournée (et elle s'annule aussi).
5. **Ne rien inventer** : pas d'heure supposée, pas d'envoi présumé, pas de jour de collecte sans source.
6. **Au doigt, avec des gants** : 44 px minimum, 48 et plus pour l'essentiel.
7. Une animation dit d'où vient un élément ; elle ne se rejoue jamais à chaque appui. `prefers-reduced-motion` respecté.

## La maquette
`js/sectorMap.js` calcule la maquette à partir des contours officiels. `tools/plan.py` projette les rues **avec la même formule** :
elles se gravent sur les secteurs par des motifs SVG (`#mqBlanc`, `#mqCentre`… dans `index.html`). Les lignes d'écho autour de la ville
sont calculées pareil. Si la projection de `sectorMap.js` change, relancer le script. Apparences dans `dashboard.css`.

## Doigt et texte agrandi
- Les effets de survol sont toujours dans `@media (hover: hover)` : au doigt, ils restaient collés après l'appui.
- Le contenu réel le plus long doit tenir : « Esplanade Madeleine Cinquin dite "Soeur Emmanuelle" », « 128 bis », 10 déchets, 320 px, texte à 150 %. `tests/extremes.cjs` le vérifie.
- Une étiquette est écrite comme le texte : ni capitales, ni lettres espacées.

## Références étudiées (aucun code repris)
[Segnaletica](https://github.com/Nirleka-Studio/segnaletica) (fléchage), [Swiss Style Theme](https://github.com/rampstackco/swiss-style-theme) (filets, tableaux),
[Amsterdam Design System](https://github.com/Amsterdam/design-system) (aplats municipaux), [Leaflet GraphicScale](https://github.com/kalisio/leaflet-graphicscale) (échelle alternée),
[contour-gen](https://github.com/birdjc/contour-gen) (courbes), [StreetComplete](https://github.com/streetcomplete/StreetComplete) (relevé de terrain).

## Jetons (`css/tokens.css`)
- Police unique : [National Park](https://github.com/national-park-service/fonts) variable (OFL), née des panneaux gravés des parcs américains. Licence dans `assets/fonts/licenses/`.
- Seconde encre des pictogrammes : `--ic2` (24 % de la couleur du trait). Seuils : barre basse jusqu'à 767 px, rail dès 768, menu complet dès 1024.

## Dessins (`assets/dessins/`)
`plan.svg`, `echo.svg` et les tracés de la maquette : `pip install shapely && python3 tools/plan.py`. `familles.svg` : 17 vignettes à deux encres. Aucune image extérieure.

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
