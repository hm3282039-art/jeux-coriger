# ⚔️ Idle Legends — RPG Auto-Combat

Un **Idle RPG** web : ton héros se bat **tout seul en continu**, sans que tu aies à lancer les combats.
Tu gagnes de l'or et de l'XP, tu achètes des améliorations, tu avances de zone en zone et tu affrontes des boss tous les 10 niveaux.

## 🎮 Comment jouer

1. Ouvre `index.html` dans ton navigateur (double-clic, ou `python3 -m http.server` puis http://localhost:8000).
2. Le combat est **100 % automatique** : ton héros attaque, l'ennemi contre-attaque.
3. Dépense ton **or** dans la boutique (épée, armure, bottes, régénération, amulette).
4. Achète une **potion** quand tes PV sont bas.
5. Utilise **Pause** et **×1 / ×2 / ×3** pour contrôler la vitesse.
6. Ferme l'onglet : la partie est **sauvegardée automatiquement** et ton héros continue de se battre **hors-ligne** !

## ✨ Fonctionnalités

- Combat auto en continu (aucun clic nécessaire pour se battre)
- 4 zones progressives : Forêt Verte → Cimetière → Donjon Oublié → Volcan
- Boss tous les 10 niveaux (PV ×5, récompenses ×5)
- 5 améliorations avec coûts croissants
- Critiques (×2 dégâts), régénération, bonus XP/or
- Dégâts flottants, animations de combat, journal de combat
- Sauvegarde auto (localStorage) + gains hors-ligne
- Responsive (mobile, tablette, desktop)

## 📁 Structure du projet

```
jeux-coriger/
├── index.html            # Page principale (structure)
├── README.md             # Ce fichier
├── assets/
│   └── images/           # Assets du jeu
│       ├── hero-v2.png
│       ├── enemy-slime-v2.png
│       ├── enemy-goblin-v2.png
│       ├── enemy-skeleton-v2.png
│       └── enemy-dragon-v2.png
├── css/
│   └── style.css         # Tous les styles
└── js/
    ├── data.js           # Données : ennemis, zones, boutique, équilibrage
    ├── state.js          # État du jeu + sauvegarde localStorage
    ├── game.js           # Logique pure : stats, combat, progression
    ├── ui.js             # Affichage : barres, boutique, animations
    └── main.js           # Boucle de jeu + événements
```

## 🛠 Techno

HTML + CSS + JavaScript vanilla — **zéro dépendance**, fonctionne hors-ligne, aucun build nécessaire.

## 💡 Pour aller plus loin

- Ajouter des armes/équipements avec rareté (commun → légendaire)
- Ajouter un système de prestige (recommencer plus fort)
- Ajouter des quêtes quotidiennes
- Ajouter des sons (Web Audio API)
