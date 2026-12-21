# Fond d'arène — Idle RPG (combats auto infinis)

Fond en vue latérale façon arène de village champignon : plateforme en pierre
pour les combats, maisons champignons à gauche et à droite, centre libre pour
placer le héros (à gauche) et le monstre (à droite).

## Fichiers

| Fichier | Taille | Usage |
|---|---|---|
| `idle-rpg-background.png` | 1280×720 | Image d'origine, fond fixe d'un stage |
| `idle-rpg-background-loop.png` | 2560×720 | **Version spéciale boucle infinie** (image + son miroir) |
| `idle-rpg-background.jpg` | 1280×720 | Version web légère (~235 Ko) du fond fixe |
| `idle-rpg-background-loop.jpg` | 2560×720 | **Version boucle infinie pour le web** (~469 Ko) |

## Placement des personnages

Les pieds des sprites doivent toucher le sol de la plateforme en pierre,
environ à **84 % de la hauteur** de l'image (donc `bottom: 16%` en CSS,
ou `y = hauteur * 0.84` dans un moteur de jeu).

- Héros : côté gauche
- Monstre : côté droit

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
`idle-rpg-background-loop.*` en tuile horizontale : comme l'image contient
son propre miroir, la jonction entre deux tuiles est invisible.
