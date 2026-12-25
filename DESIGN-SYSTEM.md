# Brigade Verte – Amiens : repères de design (v8.0)

**Direction : « Amiens, affiche et émail ».** Une affiche imprimée en encres plates, et les plaques émaillées des rues françaises.

| Encre | Valeur | Rôle |
|---|---|---|
| Vert wagon | `#0b3d2b` (action `#0f6b4a`) | fond de ville, action, choix retenu |
| Bleu émail | `#1f449c` | une adresse, un titre posé sur la rue |
| Jaune bac | `#f7bd16` | là où je suis (onglet, filtre), action reine de l'Accueil |
| Brique | `#b8503a`, compteur `#b8431c` | le bâti, les compteurs |
| Eau, pierre | `#7cbab1`, `#dfe5d8` | la Somme, le quai |

Trois matières : **la plaque** (ce qui se touche : filet d'émail à coins rentrants, tranche, s'enfonce),
**la liasse** (ce qui s'écrit : feuillets, souche perforée, numéro de maison), **la rue** (un décor par écran, toujours lié à sa fonction).

## Règles
1. **Un écran, une action principale** : un seul bouton plein, en bas de l'écran sur téléphone (jaune sur l'Accueil, vert ailleurs).
2. **La couleur a un sens** : vert = action, couleurs de secteur = lieu, jaune = position, orange = attention, rouge = effacer.
   Jamais la couleur seule : le nom ou un pictogramme l'accompagne.
3. **On montre ce qui sert maintenant** : la recherche de rue disparaît quand la rue est choisie, les outils
   de tri n'apparaissent qu'au-delà de 5 bons, les actions rares sont dans le détail du bon.
4. **Annuler plutôt que confirmer**. Une confirmation ne reste que pour clôturer la tournée (et elle s'annule aussi).
5. **Ne rien inventer** : pas d'heure supposée, pas d'envoi présumé, pas de jour de collecte sans source.
6. **Au doigt, avec des gants** : 44 px minimum, 48 et plus pour l'essentiel.
7. Une animation dit d'où vient un élément ; elle ne se rejoue jamais à chaque appui. `prefers-reduced-motion` respecté.

## La maquette et les blocs
- `js/sectorMap.js` : SVG calculé à partir des contours officiels, sans bibliothèque 3D. Un secteur relevé se soulève
  et prend sa couleur ; un nouveau dépôt tombe à sa place au retour sur l'Accueil. Toucher un secteur ouvre ses bons.
- Tout ce qui se touche est un bloc : une tranche (`--edge`, couleur `--edge-c`), et il s'enfonce sous le doigt.
  Un choix retenu **reste enfoncé**. Styles communs dans `theme.css`, section « Blocs ».
- `js/motion.js` : nombre qui roule, avion qui part, appui maintenu pour clôturer.

## Inspirations
- [UI Moments](https://github.com/guanmo-ai/ui-moments) (MIT) : Odometer, Paper Plane, Hold to Confirm, Stroke Checklist, adaptés ici.
- [Design Style](https://github.com/guanmo-ai/design-style) : idées seulement (Risographie : encres plates ; Diorama : la maquette est la commande ; Swiss : une police, forts contrastes de taille).
- [Three Atlas](https://github.com/guanmo-ai/three-atlas) : idées seulement (une animation doit avoir un sens). Pas de licence globale : aucun code repris.

## Jetons (`css/tokens.css`)
- Police unique : [Encode Sans](https://github.com/thundernixon/Encode-Sans) variable (licence OFL) ; titres resserrés par `--serre`.
- Filets d'émail : `--filet-blanc`, `--filet-vert`, `--filet-encre` (`border-image`). Seconde encre des pictogrammes : `--ic2`.
- Seuils : barre du bas jusqu'à 767 px, rail à partir de 768, menu complet et vues côte à côte à partir de 1024.

## Dessins (`assets/dessins/`)
Horizon d'Amiens, rue de maisons amiénoises, dépôt, bacs, mur de brique, eau, barque, 17 vignettes de déchets et filets :
tous produits par `python3 tools/dessins.py`, à relancer après une retouche. Aucune image extérieure.

## Feuilles de style
`tokens → base → theme → layout → components → animations`, puis une par vue :
`dashboard`, `terrain`, `rapport`, `collecte`, `map`. `identite.css`, chargée en dernier, porte l'habillage commun.

## Construire et vérifier
- Le site marche tel quel en local (`python3 -m http.server` dans `brigade-verte-v3`).
- À la publication, `build.mjs` regroupe tout en `js/app.js` + `css/app.css` **dans le dossier donné** : en local, travailler sur une copie.
- Tests (Playwright requis) : `node tests/parcours.cjs`, `donnees.cjs`, `ecrans.cjs`, `telephone.cjs`, `gps.cjs`,
  et `miseajour.cjs <site construit> [ancien site construit]`. Un dossier de site peut être passé en argument.
  `AXE=<chemin de axe.min.js>` ajoute le contrôle d'accessibilité à `ecrans.cjs`.
