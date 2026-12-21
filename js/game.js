/* ============================================================
   game.js — Logique du jeu (stats, combat auto, progression)
   Aucune dépendance à l'affichage : testable et propre.
   ============================================================ */

"use strict";

/* ---------- Stats dérivées du héros ---------- */

/** Calcule les stats totales du héros à partir de son niveau + améliorations. */
function heroStats(hero) {
  const u = hero.upgrades;
  const maxHp = 100 + (hero.level - 1) * 15 + u.armor * 25;
  const atk = 10 + (hero.level - 1) * 3 + u.sword * 5;
  const def = 2 + (hero.level - 1) * 1 + u.armor * 2;
  const crit = Math.min(50, 5 + u.boots * 2);          // en %
  const regen = u.regen * 2;                             // PV / seconde
  const attackInterval = Math.max(0.6, 1.2 - (hero.level - 1) * 0.01); // secondes
  const bonus = 1 + u.amulet * 0.08;                     // multiplicateur XP/or
  const dps = (atk * (1 + crit / 100)) / attackInterval; // dégâts moyens / seconde
  return { maxHp, atk, def, crit, regen, attackInterval, bonus, dps };
}

/* ---------- Ennemis ---------- */

/** Zone correspondant à un niveau d'ennemi. */
function zoneForLevel(level) {
  return ZONES.find((z) => level >= z.from && level <= z.to) || ZONES[ZONES.length - 1];
}

/** Génère un ennemi pour un niveau donné (boss tous les 10 niveaux). */
function spawnEnemy(level) {
  const zone = zoneForLevel(level);
  const isBoss = level % BALANCE.bossEvery === 0;
  const typeId = isBoss ? zone.pool[zone.pool.length - 1] : zone.pool[Math.floor(Math.random() * zone.pool.length)];
  const base = ENEMIES[typeId];
  const l = level - 1;

  const hp = Math.round(base.hp * Math.pow(BALANCE.hpGrowth, l) * (isBoss ? BALANCE.bossHpMul : 1));
  const atk = Math.round(base.atk * Math.pow(BALANCE.atkGrowth, l) * (isBoss ? BALANCE.bossAtkMul : 1));
  const xp = Math.round(base.xp * Math.pow(BALANCE.xpGrowth, l) * (isBoss ? BALANCE.bossRewardMul : 1));
  const gold = Math.round(base.gold * Math.pow(BALANCE.goldGrowth, l) * (isBoss ? BALANCE.bossRewardMul : 1));

  return {
    typeId,
    name: (isBoss ? "👑 Boss — " : "") + base.name,
    img: base.img,
    level,
    isBoss,
    maxHp: hp,
    hp,
    atk,
    xp,
    gold,
  };
}

/* ---------- Combat ---------- */

/** Une attaque du héros. Retourne { dmg, crit }. */
function heroAttack(stats) {
  const crit = Math.random() * 100 < stats.crit;
  const variance = 0.9 + Math.random() * 0.2; // ±10 %
  const dmg = Math.max(1, Math.round(stats.atk * variance * (crit ? 2 : 1)));
  return { dmg, crit };
}

/** Une attaque de l'ennemi sur le héros (la défense réduit les dégâts). */
function enemyAttack(enemy, stats) {
  const variance = 0.9 + Math.random() * 0.2;
  const raw = enemy.atk * variance;
  const reduced = raw - stats.def * 0.6;
  return Math.max(1, Math.round(reduced));
}

/** Applique l'XP gagné. Retourne le nombre de niveaux gagnés. */
function gainXp(hero, amount) {
  hero.xp += amount;
  let levels = 0;
  while (hero.xp >= BALANCE.xpCurve(hero.level)) {
    hero.xp -= BALANCE.xpCurve(hero.level);
    hero.level += 1;
    levels += 1;
  }
  return levels;
}

/* ---------- Boutique ---------- */

/** Prix actuel d'une amélioration (ou null si au maximum). */
function upgradeCost(upgrade, level) {
  return level >= upgrade.max ? null : upgrade.cost(level);
}

/** Achète une amélioration si possible. Retourne true si acheté. */
function buyUpgrade(hero, upgrade) {
  const lvl = hero.upgrades[upgrade.id];
  const cost = upgradeCost(upgrade, lvl);
  if (cost === null || hero.gold < cost) return false;
  hero.gold -= cost;
  hero.upgrades[upgrade.id] = lvl + 1;
  // L'armure augmente les PV max : on soigne de la différence.
  if (upgrade.id === "armor") hero.hp = Math.min(heroStats(hero).maxHp, hero.hp + 25);
  return true;
}

/** Potion : soin complet contre de l'or. */
function buyHeal(hero) {
  const stats = heroStats(hero);
  if (hero.gold < HEAL_COST || hero.hp >= stats.maxHp) return false;
  hero.gold -= HEAL_COST;
  hero.hp = stats.maxHp;
  return true;
}

/* ---------- Progression hors-ligne ---------- */

/**
 * Estime les gains pendant l'absence (en secondes).
 * Modèle simple : DPS du héros vs PV moyen de l'ennemi actuel.
 */
function offlineGains(state, seconds) {
  if (seconds < 60) return null; // on ignore les micro-absences
  const stats = heroStats(state.hero);
  const enemy = spawnEnemy(state.enemyLevel);
  const kills = Math.floor((seconds * stats.dps) / Math.max(1, enemy.maxHp));
  if (kills <= 0) return null;

  const xp = Math.round(kills * enemy.xp * stats.bonus);
  const gold = Math.round(kills * enemy.gold * stats.bonus);
  const levels = gainXp(state.hero, xp);
  state.hero.gold += gold;
  state.hero.kills += kills;
  state.hero.hp = Math.min(heroStats(state.hero).maxHp, state.hero.hp + kills * 2);
  state.enemyLevel += Math.floor(kills / 5); // progression lente hors-ligne

  return { seconds, kills, xp, gold, levels };
}

/** Formate une durée en texte lisible (ex : "2 h 15 min"). */
function formatDuration(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h} h ${m} min`;
  return `${m} min`;
}
