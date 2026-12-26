---
version: alpha
name: Brigade Verte Amiens
description: La carte. La ville est l'écran, un panneau blanc glisse par-dessus.
colors:
  primary: "#0b7a4b"
  primary-hover: "#096a41"
  secondary: "#111111"
  tertiary: "#dff3e8"
  neutral: "#f2f2f3"
  surface: "#ffffff"
  on-dark: "#ffffff"
  text: "#111111"
  text-secondary: "#5f6368"
  border: "#7b8086"
  canvas: "#eceef0"
  signal: "#8edcb4"
  danger: "#c5221f"
  sector-centre: "#7445ee"
  sector-ouest: "#2563eb"
  sector-nord: "#0b8040"
  sector-est: "#d93822"
  sector-sud: "#f5a300"
typography:
  title:
    fontFamily: Geist
    fontSize: 30px
    fontWeight: 600
    lineHeight: 1.1
  body:
    fontFamily: Geist
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: Geist
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.3
rounded:
  small: 12px
  control: 16px
  field: 16px
  block: 20px
  sheet: 28px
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
    duration: 360ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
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
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.text}"
  row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-secondary}"
  chosen:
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

# Brigade Verte – Amiens : repères de design (v11)

**Direction : « La carte ».** La ville est l'écran ; tout ce qu'on lit ou saisit est sur un panneau blanc qui passe par-dessus.

| Teinte | Valeur | Rôle |
|---|---|---|
| Fond | `#eceef0` | derrière la carte, l'en-tête et le panneau |
| Blanc | `#ffffff` | le panneau, la barre d'en-tête, ce qui flotte |
| Gris clair | `#f2f2f3` | les choix au repos |
| Encre | `#111111`, `#5f6368` | texte, texte secondaire, dépôts sur la carte |
| Vert | `#0b7a4b`, clair `#dff3e8` | l'action qui fait avancer ; le choix retenu |
| Cinq secteurs | violet, bleu, vert, rouge, ambre | un lieu, et rien d'autre |

## Cinq éléments, sur tous les écrans
- **La carte** : les vrais contours des secteurs et les vraies rues. Pâle sans dépôt, pleine couleur dès le premier.
- **Le panneau** : blanc, grands arrondis, il recouvre la carte de 28 px. Sur ordinateur, il est posé sur le fond.
- **Le secteur** : une couleur **et** une silhouette (`--sec`, `--forme`, posées par `secStyle()`). Aplat plein sur la carte et les numéros de bon, teinte claire (14 à 18 %) partout ailleurs. Sur l'ambre du Sud, le texte est foncé (`--sec-on`).
- **La pastille qui glisse** : Lieu / Déchets, Message / Bons.
- **Le titre** : Geist, graisse 600, lettres resserrées (−0,04 em). Un seul gros contraste par écran.

## Ce qu'on ne fait pas
Volumes isométriques, barres de couleur sur le côté, petites capitales espacées, flèches ajoutées aux boutons, pastilles partout, ombres sous les cartes, verre dépoli, dégradés, pointillés, rebonds. Une ombre ne sert qu'à ce qui flotte vraiment (en-tête, panneau sur la carte, message, liste de choix).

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
`tools/parcelles.py` part des contours officiels des quartiers, les sépare d'un filet et écrit
`js/parcelles.js`, le plan des rues `assets/dessins/plan.svg` et les silhouettes de `css/tokens.css` : `pip install shapely && python3 tools/parcelles.py`.
`js/sectorMap.js` pose les noms et les dépôts ; les nombres sont dans la rangée de secteurs du panneau.

## Doigt et texte agrandi
- Les effets de survol sont toujours dans `@media (hover: hover)` : au doigt, ils restaient collés après l'appui.
- Le contenu réel le plus long doit tenir : « Esplanade Madeleine Cinquin dite "Soeur Emmanuelle" », « 128 bis », 10 déchets, 320 px, texte à 150 %. `tests/extremes.cjs` le vérifie.
- Une étiquette est écrite comme le texte : ni capitales, ni lettres espacées.

## Références étudiées (aucun code repris)
[frontend-design](https://github.com/anthropics/skills), [Impeccable](https://github.com/pbakaus/impeccable), [Taste](https://github.com/Leonxlnx/taste-skill), [Hallmark](https://github.com/Nutlope/hallmark),
[no-slop-design](https://github.com/agshinrajabov/no-slop-design), [no-slop-ui](https://github.com/LeoStehlik/no-slop-ui), [design-anti-slop](https://github.com/prathameshagrawal/design-anti-slop) (tics d'interface générée, à éviter),
[Sonner](https://github.com/emilkowalski/sonner) (message que l'on écarte du doigt), [StreetComplete](https://github.com/streetcomplete/StreetComplete) (relevé de terrain).

## Jetons (`css/tokens.css`)
- Police unique : [Geist](https://github.com/vercel/geist-font) variable (OFL). Pictogrammes : [Lucide](https://lucide.dev) (ISC). Licences dans `assets/fonts/licenses/`.
- Arrondis : plus l'élément est petit, plus l'arrondi l'est (12, 16, 20, 28 px).
- Seuils : barre basse jusqu'à 767 px, rail dès 768, menu complet dès 1024.

## Dessins (`assets/dessins/`)
`familles.svg` : 17 vignettes en gris et vert pour les familles de déchets. Aucune image extérieure.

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
