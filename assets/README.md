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
