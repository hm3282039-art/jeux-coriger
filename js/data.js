/* ============================================================
   data.js — Données statiques du jeu (zones, ennemis, boutique)
   ============================================================ */

"use strict";

/** Types d'ennemis de base (stats au niveau 1, avant scaling). */
const ENEMIES = {
  slime:    { name: "Slime",    img: "assets/images/enemy-slime-v2.png",    hp: 30,  atk: 4,  xp: 12, gold: 8 },
  goblin:   { name: "Goblin",   img: "assets/images/enemy-goblin-v2.png",   hp: 45,  atk: 7,  xp: 18, gold: 14 },
  skeleton: { name: "Squelette",img: "assets/images/enemy-skeleton-v2.png", hp: 65,  atk: 11, xp: 26, gold: 22 },
  dragon:   { name: "Dragon",   img: "assets/images/enemy-dragon-v2.png",   hp: 140, atk: 18, xp: 55, gold: 60 },
};

/** Zones : chaque zone couvre une plage de niveaux d'ennemi. */
const ZONES = [
  { name: "🌲 Forêt Verte",    from: 1,  to: 9,  pool: ["slime", "goblin"] },
  { name: "⚰️ Cimetière",      from: 10, to: 19, pool: ["skeleton", "goblin"] },
  { name: "🏰 Donjon Oublié",  from: 20, to: 29, pool: ["skeleton", "goblin", "dragon"] },
  { name: "🌋 Volcan",         from: 30, to: Infinity, pool: ["dragon", "skeleton"] },
];

/** Améliorations de la boutique. `cost(lvl)` = prix pour passer de lvl → lvl+1. */
const UPGRADES = [
  {
    id: "sword", icon: "🗡️", name: "Épée",
    desc: "+5 Attaque par niveau",
    max: Infinity,
    cost: (lvl) => Math.round(25 * Math.pow(1.55, lvl)),
  },
  {
    id: "armor", icon: "🛡️", name: "Armure",
    desc: "+25 PV max et +2 Défense",
    max: Infinity,
    cost: (lvl) => Math.round(30 * Math.pow(1.55, lvl)),
  },
  {
    id: "boots", icon: "🥾", name: "Bottes",
    desc: "+2% Chance de critique (max 50%)",
    max: 22,
    cost: (lvl) => Math.round(40 * Math.pow(1.7, lvl)),
  },
  {
    id: "regen", icon: "💚", name: "Régénération",
    desc: "+2 PV régénérés par seconde",
    max: Infinity,
    cost: (lvl) => Math.round(35 * Math.pow(1.6, lvl)),
  },
  {
    id: "amulet", icon: "🔮", name: "Amulette",
    desc: "+8% XP et or gagnés",
    max: Infinity,
    cost: (lvl) => Math.round(50 * Math.pow(1.65, lvl)),
  },
];

/** Coût de la potion de soin complet. */
const HEAL_COST = 20;

/** Constantes de progression. */
const BALANCE = {
  hpGrowth: 1.2,       // multiplicateur PV ennemi par niveau
  atkGrowth: 1.1,      // multiplicateur ATK ennemi par niveau
  xpGrowth: 1.28,      // multiplicateur XP ennemi par niveau
  goldGrowth: 1.25,    // multiplicateur or ennemi par niveau
  bossEvery: 10,       // un boss tous les N niveaux
  bossHpMul: 5,
  bossAtkMul: 2,
  bossRewardMul: 5,
  xpCurve: (level) => Math.round(50 * Math.pow(level, 1.45)), // XP pour passer au niveau suivant
};
