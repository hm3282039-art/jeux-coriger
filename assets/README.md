# Fond d'arène — Idle RPG (combats auto infinis)

## ⭐ Version actuelle : Dark Fantasy (recommandée)

Arène épique en ruines au crépuscule — piliers brisés, bannières rouges,
montagnes et cité détruite au fond, plateforme en pierre pour les combats.
Style dark fantasy / anime épique, **sans rapport avec Legend of Mushroom**
(pas de champignons ni de village mignon).

| Fichier | Taille | Usage |
|---|---|---|
| `idle-rpg-background-dark.png` | 1280×720 | Image d'origine, fond fixe d'un stage |
| `idle-rpg-background-dark-loop.png` | 2560×720 | **Version boucle infinie** (image + son miroir) |
| `idle-rpg-background-dark.jpg` | 1280×720 | Version web légère (~231 Ko) du fond fixe |
| `idle-rpg-background-dark-loop.jpg` | 2560×720 | **Version boucle infinie pour le web** (~461 Ko) |

C'est cette version (`-dark-`) qu'utilise la démo `../demo.html`.

### Placement des personnages

Les pieds des sprites doivent toucher le sol de la plateforme en pierre,
environ à **87 % de la hauteur** de l'image (donc `bottom: 13%` en CSS,
ou `y = hauteur * 0.87` dans un moteur de jeu).

- Héros : côté gauche
- Monstre : côté droit

## Ancienne version (v1, style champignon)

Conservée dans les fichiers `idle-rpg-background.*` et
`idle-rpg-background-loop.*` (mêmes formats/tailles), au cas où.
Pour cette version-là, le sol est à ~84 % de la hauteur (`bottom: 16%`).

## ⭐ Personnages style animé (heroes/ et enemies/)

Sprites **2D style animé japonais** (cel shading, couleurs vives), fond vert
détouré en **transparence** : des PNG prêts à coller dans le jeu, normalisés
à 1000 px de hauteur, toujours en PNG (le transparent ne marche pas en JPG).

### Équipe de 4 héros — `heroes/` (ils regardent à droite)

| Fichier | Personnage |
|---|---|
| `hero1-knight.png` | 🛡️ Chevalier — épée + bouclier lion, cape rouge |
| `hero2-mage.png` | 🔮 Mage — robe bleu/violet, bâton à cristal bleu |
| `hero3-archer.png` | 🏹 Archère elfe — arc prêt à tirer vers la droite |
| `hero4-healer.png` | ✨ Prêtresse — robe blanche/dorée, bâton soleil (soigne l'équipe) |

### Ennemis — `enemies/` (ils regardent à gauche)

| Fichier | Personnage |
|---|---|
| `enemy1-skeleton.png` | Squelette maudit — épée rouillée + bouclier crâne |
| `enemy2-orc.png` | Orc brute — peau grise, énorme hache double |
| `enemy3-wyvern.png` | Dragon rouge — ailes déployées, souffle de feu à gauche |
| `enemy4-demon.png` | Démon cornu — boss, griffes géantes, ailes de chauve-souris |

### Poses d'attaque (`*-attack.png`)

Chaque personnage a une deuxième version **pose d'attaque dessinée**
(même perso, même style, transparente elle aussi) :
`hero1-knight-attack.png`, `hero2-mage-attack.png`,
`hero3-archer-attack.png`, `hero4-healer-attack.png` côté héros, et
`enemy1-skeleton-attack.png`, `enemy2-orc-attack.png`,
`enemy3-wyvern-attack.png`, `enemy4-demon-attack.png` côté ennemis.
En jeu : sprite normal au repos, puis **bascule sur la pose d'attaque
pendant la frappe** — la démo le fait pour les attaques normales comme
pour les ultimes, héros et ennemis. Plans contacts :
`attack-poses-preview.jpg` dans chaque dossier.

### Utilisation

Place les sprites les pieds sur le sol de l'arène (comme le fond : à ~87 %
de la hauteur du fond dark fantasy). Les héros à gauche de l'écran, face aux
ennemis à droite. La démo `../demo.html` montre un combat complet façon jeu :
UI avec cartes d'équipe (PV), stage, or, XP/niveau ; chaque héros a sa propre
attaque animée (dash + slash du chevalier, boule de feu de la mage, flèche de
l'archère, rayon de soin de la prêtresse), les ennemis ripostent selon leur
type (jet de flammes du dragon, orbe sombre du démon, charges de l'orque et
du squelette), avec impacts, particules, secousses d'écran, critiques,
combo, flash de dégâts et knockback. Jauge violette sous chaque carte :
quand elle est pleine, le héros déclenche son **ultime** (Lame du Lion,
Pluie de Météores, Volée Perforante, Lumière Divine). Sons de jeu en
WebAudio intégrés (bouton 🔊, aucun fichier audio) : impacts, explosions,
soins, or, niveau. Boutons Pause et vitesse x1/x2/x3 en haut à droite.
Boucle de jeu complète façon idle RPG : chaque stage = **3 ennemis puis un
BOSS** (gros sprite, x4 PV, x3 or, points ●○○ sous le numéro de stage),
**ennemi doré** rare qui rapporte x6 or, bonus d'or tous les 5 stages, et
une **boutique** en bas d'écran pour dépenser l'or : Épées (+15% dégâts),
Boucliers (+20 PV max), Amulettes (+12% charge ultime et soin de la
prêtresse). La partie (or, stage, améliorations, PV) est **sauvegardée
automatiquement** dans le navigateur (localStorage) et retrouvée au retour ;
le bouton 🗑️ Reset (double clic) repart de zéro. **Amélioration continue
autonome** : tous les 5 stages, le boss devient un **BOSS FINAL** géant
(x10 PV, x10 or, soigne l'équipe et remplit les ultimes à la victoire) ;
**coffre cadeau** 🎁 toutes les 5 victoires (or, soin ou ultimes) ;
**quêtes** 🎯 affichées sous le stage avec récompenses en or ; **gains
hors ligne** 🌙 à chaque retour (or gagné pendant l'absence, max 8 h) ;
bouton plein écran ⛶. La roadmap des prochaines améliorations (zones,
équipement par héros, prestige…) est dans `../AMELIORATIONS.md` : le jeu
continue d'être amélioré à chaque session, sans avoir à redemander.
**v5** : **zones** qui changent tous les 10 stages (Nuit Étoilée, Donjon
de Lave, Désert d'Aube, Plaines de Neige…) avec bannière d'entrée de zone,
**équipement individuel** des 4 héros dans la boutique (+15% perso/niv),
**Prestige** 🌟 dès le stage 10 (reboot contre des dégâts permanents
+3%/point) et **musique d'ambiance** 🎵 synthétisée (bouton on/off).
La roadmap continue dans `../AMELIORATIONS.md` : à chaque session, la
prochaine salve de la liste est implémentée automatiquement.
**v6** : **succès 🏆** débloquables (panneau en haut à droite), **réglage
qualité** particules on/off, **tutoriel contextuel** en bas d'écran.
**Boucle automatique** : `scripts/auto-continue.py` tourne en continu
sans s'arrêter (il suffit de créer un fichier `STOP` pour l'arrêter) :
il vérifie le jeu, écrit la prochaine tâche dans `NEXT-TASK.md` et tient
le journal `AUTO-LOG.md` — l'agent reprend la liste à chaque session.
**v7** : **vrais fonds de zones générés** (Nuit Étoilée, Donjon de Lave,
Désert d'Aube, Plaines de Neige — fichiers `zone-night.*`, `zone-lava.*`,
`zone-desert.*`, `zone-snow.*` et leurs versions `-loop` pour le défilement
infini, bascule tous les 10 stages avec fondu) et **mini-carte** des
15 prochains stages sous le panneau de stage.

Astuce : `team-preview.jpg` et `enemies-preview.jpg` sont des planches contact
pour voir tous les sprites d'un coup, pas à utiliser en jeu.

## Défilement infini (web)

La version `-loop` est faite pour défiler sans raccord visible : on répète
l'image côte à côte et on translate le fond (voir `../demo.html` pour un
exemple complet avec combat automatique).

En CSS, le principe :

```css
.strip { display: flex; width: max-content; animation: slide 36s linear infinite; }
@keyframes slide { to { transform: translateX(-50%); } }
```

## Défilement infini (moteur type Godot / Unity / JS canvas)

Déplace une caméra (ou la position du fond) vers la droite en répétant
l'image `-loop` en tuile horizontale : comme l'image contient son propre
miroir, la jonction entre deux tuiles est invisible.
