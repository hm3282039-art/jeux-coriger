/* ============================================================
   main.js — Point d'entrée : boucle de jeu, événements, sauvegarde
   ============================================================ */

"use strict";

/* ---------- État global ---------- */
const state = loadState();
let enemy = spawnEnemy(state.enemyLevel);
let paused = false;
let speed = 1; // multiplicateur de vitesse (1, 2, 3)
let heroTimer = 0;   // temps écoulé depuis la dernière attaque du héros (s)
let enemyTimer = 0;  // temps écoulé depuis la dernière attaque de l'ennemi (s)
const ENEMY_INTERVAL = 1.5; // l'ennemi attaque toutes les 1,5 s
let saveTimer = 0;

/* ---------- Boucle de jeu ---------- */

function tick(dt) {
  if (paused) return;
  dt *= speed;

  const hero = state.hero;
  const stats = heroStats(hero);

  // Régénération
  if (stats.regen > 0 && hero.hp > 0) {
    hero.hp = Math.min(stats.maxHp, hero.hp + stats.regen * dt);
  }

  // Mort du héros : il respawn avec 50 % de PV (pénalité douce, idle-friendly)
  if (hero.hp <= 0) {
    hero.hp = Math.round(stats.maxHp * 0.5);
    state.enemyLevel = Math.max(1, state.enemyLevel - 1);
    enemy = spawnEnemy(state.enemyLevel);
    log(`💀 Ton héros est tombé ! Il se relève… (ennemi niveau ${state.enemyLevel})`, "danger");
    setStatus("Ton héros se relève et repart au combat…");
    return;
  }

  // Attaque du héros
  heroTimer += dt;
  if (heroTimer >= stats.attackInterval) {
    heroTimer = 0;
    const { dmg, crit } = heroAttack(stats);
    enemy.hp -= dmg;
    playHeroAttack(dmg, crit);
    setStatus(crit ? `💥 Coup critique de ${dmg} !` : `⚔️ Tu infliges ${dmg} dégâts.`);

    if (enemy.hp <= 0) {
      onEnemyKilled(stats);
      return;
    }
  }

  // Attaque de l'ennemi
  enemyTimer += dt;
  if (enemyTimer >= ENEMY_INTERVAL) {
    enemyTimer = 0;
    const dmg = enemyAttack(enemy, stats);
    hero.hp -= dmg;
    playEnemyAttack(dmg);
    setStatus(`🛡️ ${enemy.name} t'inflige ${dmg} dégâts.`);
  }

  render(state, enemy);
}

/** Gère la mort d'un ennemi : récompenses, niveau suivant, respawn. */
function onEnemyKilled(stats) {
  const hero = state.hero;
  const wasBoss = enemy.isBoss;
  const xpGain = Math.round(enemy.xp * stats.bonus);
  const goldGain = Math.round(enemy.gold * stats.bonus);

  hero.gold += goldGain;
  hero.kills += 1;
  const levels = gainXp(hero, xpGain);

  log(
    `${wasBoss ? "👑" : "✅"} <strong>${enemy.name}</strong> vaincu ! +${xpGain} XP · +${goldGain} 🪙`,
    wasBoss ? "loot" : "win"
  );
  floatDamage(`+${goldGain} 🪙`, "hero", 50, 22, "loot");
  if (levels > 0) {
    hero.hp = heroStats(hero).maxHp; // level up = soin complet
    log(`🎉 <strong>Niveau ${hero.level} atteint !</strong> PV restaurés.`, "loot");
    setStatus(`🎉 Niveau ${hero.level} ! Ton héros est plus fort.`);
  }

  playEnemyDeath();
  state.enemyLevel += 1;
  setTimeout(() => {
    enemy = spawnEnemy(state.enemyLevel);
    render(state, enemy);
  }, 480);
}

/* ---------- Événements ---------- */

function bindEvents() {
  // Boutique (délégation d'événements)
  $("shop").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-upgrade]");
    if (!btn) return;
    const upgrade = UPGRADES.find((u) => u.id === btn.dataset.upgrade);
    if (buyUpgrade(state.hero, upgrade)) {
      log(`🛒 <strong>${upgrade.name}</strong> amélioré au niveau ${state.hero.upgrades[upgrade.id]}.`, "loot");
      render(state, enemy);
      saveState(state);
    }
  });

  $("btn-heal").addEventListener("click", () => {
    if (buyHeal(state.hero)) {
      floatDamage("💚 Soin complet !", "hero", 30, 22, "heal");
      log("🧪 Potion utilisée : PV restaurés.", "win");
      render(state, enemy);
      saveState(state);
    }
  });

  $("btn-pause").addEventListener("click", (e) => {
    paused = !paused;
    e.currentTarget.textContent = paused ? "▶ Reprendre" : "⏸ Pause";
    setStatus(paused ? "⏸ Jeu en pause." : "⚔️ Le combat reprend !");
  });

  $("btn-speed").addEventListener("click", (e) => {
    speed = speed >= 3 ? 1 : speed + 1;
    e.currentTarget.textContent = `▶ ×${speed}`;
  });

  $("btn-reset").addEventListener("click", () => {
    if (confirm("Réinitialiser complètement la partie ?")) {
      wipeState();
      location.reload();
    }
  });

  window.addEventListener("beforeunload", () => saveState(state));
}

/* ---------- Démarrage ---------- */

function start() {
  initUI();
  bindEvents();

  // Gains hors-ligne
  const awaySeconds = Math.floor((Date.now() - (state.lastSeen || Date.now())) / 1000);
  const gains = offlineGains(state, awaySeconds);
  if (gains) showOffline(gains);

  // Sécurité : PV dans les limites
  const stats = heroStats(state.hero);
  state.hero.hp = Math.max(1, Math.min(stats.maxHp, state.hero.hp));

  log("⚔️ Bienvenue dans <strong>Idle Legends</strong> ! Ton héros se bat tout seul.", "win");
  render(state, enemy);

  // Boucle principale : 10 ticks / seconde pour des animations fluides
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    tick((now - last) / 1000);
    last = now;

    // Sauvegarde automatique toutes les 5 secondes
    saveTimer += 1 / 10;
    if (saveTimer >= 5) {
      saveTimer = 0;
      saveState(state);
    }
  }, 100);
}

start();
