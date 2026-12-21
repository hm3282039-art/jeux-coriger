/* ============================================================
   ui.js — Affichage (DOM) : barres, boutique, dégâts flottants, journal
   ============================================================ */

"use strict";

const $ = (id) => document.getElementById(id);
const els = {}; // références DOM, initialisées dans initUI()

function initUI() {
  els.gold = $("gold");
  els.kills = $("kills");
  els.heroLevel = $("hero-level-badge");
  els.hpFill = $("hp-fill");
  els.hpText = $("hp-text");
  els.xpFill = $("xp-fill");
  els.xpText = $("xp-text");
  els.statAtk = $("stat-atk");
  els.statDef = $("stat-def");
  els.statCrit = $("stat-crit");
  els.statDps = $("stat-dps");
  els.statSpeed = $("stat-speed");
  els.statRegen = $("stat-regen");
  els.healCost = $("heal-cost");
  els.zoneName = $("zone-name");
  els.zoneProgress = $("zone-progress");
  els.enemyImg = $("enemy-img");
  els.enemyName = $("enemy-name");
  els.enemyLabel = $("enemy-label");
  els.enemyHpFill = $("enemy-hp-fill");
  els.enemyHpText = $("enemy-hp-text");
  els.enemyFighter = $("enemy-fighter");
  els.arenaHero = $("arena-hero");
  els.heroMiniFill = $("hero-mini-fill");
  els.enemyMiniFill = $("enemy-mini-fill");
  els.status = $("arena-status");
  els.log = $("log");
  els.shop = $("shop");
  els.fx = $("fx-layer");
  els.arena = $("arena");
}

/** Met à jour toutes les barres et stats (appelé à chaque tick). */
function render(state, enemy) {
  const hero = state.hero;
  const stats = heroStats(hero);
  const hpPct = Math.max(0, Math.min(100, (hero.hp / stats.maxHp) * 100));
  const xpNext = BALANCE.xpCurve(hero.level);
  const xpPct = Math.max(0, Math.min(100, (hero.xp / xpNext) * 100));
  const enemyPct = Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100));

  els.gold.textContent = hero.gold.toLocaleString("fr-FR");
  els.kills.textContent = hero.kills.toLocaleString("fr-FR");
  els.heroLevel.textContent = `Nv. ${hero.level}`;
  els.hpFill.style.width = `${hpPct}%`;
  els.hpText.textContent = `${Math.ceil(hero.hp)} / ${stats.maxHp}`;
  els.xpFill.style.width = `${xpPct}%`;
  els.xpText.textContent = `${hero.xp} / ${xpNext}`;

  els.statAtk.textContent = stats.atk;
  els.statDef.textContent = stats.def;
  els.statCrit.textContent = `${stats.crit}%`;
  els.statDps.textContent = Math.round(stats.dps);
  els.statSpeed.textContent = `${stats.attackInterval.toFixed(2)}s`;
  els.statRegen.textContent = `${stats.regen}/s`;

  els.healCost.textContent = `(${HEAL_COST} 🪙)`;
  $("btn-heal").disabled = hero.gold < HEAL_COST || hero.hp >= stats.maxHp;

  const zone = zoneForLevel(enemy.level);
  els.zoneName.textContent = zone.name;
  els.zoneProgress.textContent = `Ennemi niveau ${enemy.level}`;
  els.enemyImg.src = enemy.img;
  els.enemyName.textContent = enemy.name;
  els.enemyLabel.textContent = `${enemy.name} · Nv. ${enemy.level}`;
  els.enemyHpFill.style.width = `${enemyPct}%`;
  els.enemyHpText.textContent = `${Math.max(0, Math.ceil(enemy.hp))} / ${enemy.maxHp}`;
  els.enemyMiniFill.style.width = `${enemyPct}%`;
  els.heroMiniFill.style.width = `${hpPct}%`;
  els.enemyFighter.classList.toggle("boss-glow", enemy.isBoss);

  renderShop(state);
}

/** Reconstruit la boutique (boutons activés/désactivés selon l'or). */
function renderShop(state) {
  const hero = state.hero;
  els.shop.innerHTML = UPGRADES.map((u) => {
    const lvl = hero.upgrades[u.id];
    const cost = upgradeCost(u, lvl);
    const maxed = cost === null;
    const afford = !maxed && hero.gold >= cost;
    return `
      <div class="shop-item">
        <div class="shop-icon">${u.icon}</div>
        <div class="shop-info">
          <div class="shop-name">${u.name} <span class="shop-level">Nv. ${lvl}</span></div>
          <div class="shop-desc">${u.desc}</div>
        </div>
        <button class="btn btn-primary shop-buy" data-upgrade="${u.id}" ${afford ? "" : "disabled"}>
          ${maxed ? "MAX" : `${cost} 🪙`}
        </button>
      </div>`;
  }).join("");
}

/** Affiche un dégât flottant dans l'arène. side: "hero" (infligé) ou "enemy" (subi). */
function floatDamage(text, side, xPct, yPct, extraClass = "") {
  const el = document.createElement("div");
  el.className = `float-dmg ${side === "hero" ? "hero-dmg" : "enemy-dmg"} ${extraClass}`;
  el.textContent = text;
  el.style.left = `${xPct}%`;
  el.style.top = `${yPct}%`;
  els.fx.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

/** Joue l'animation d'attaque + dégâts flottants. */
function playHeroAttack(dmg, crit) {
  els.arenaHero.classList.remove("attacking");
  void els.arenaHero.offsetWidth; // relance l'animation
  els.arenaHero.classList.add("attacking");
  els.enemyFighter.classList.remove("hit");
  void els.enemyFighter.offsetWidth;
  els.enemyFighter.classList.add("hit");
  floatDamage(crit ? `${dmg} !` : `${dmg}`, "hero", 68, 38, crit ? "crit" : "");
}

function playEnemyAttack(dmg) {
  els.enemyFighter.classList.remove("enemy-attacking");
  void els.enemyFighter.offsetWidth;
  els.enemyFighter.classList.add("enemy-attacking");
  floatDamage(`-${dmg}`, "enemy", 30, 38);
}

/** Animation de mort de l'ennemi (appelée avant le respawn). */
function playEnemyDeath() {
  els.enemyFighter.classList.add("dying");
  setTimeout(() => els.enemyFighter.classList.remove("dying"), 480);
}

/** Ajoute une ligne au journal de combat (max 6 visibles). */
function log(html, cls = "") {
  const li = document.createElement("li");
  if (cls) li.className = cls;
  li.innerHTML = html;
  els.log.prepend(li);
  while (els.log.children.length > 6) els.log.lastChild.remove();
}

function setStatus(text) {
  els.status.textContent = text;
}

/** Affiche la modale de gains hors-ligne. */
function showOffline(gains) {
  const modal = $("offline-modal");
  $("offline-text").textContent =
    `Tu as été absent pendant ${formatDuration(gains.seconds)}.\n\n` +
    `⚔️ ${gains.kills} ennemis vaincus\n` +
    `✨ +${gains.xp.toLocaleString("fr-FR")} XP\n` +
    `🪙 +${gains.gold.toLocaleString("fr-FR")} or` +
    (gains.levels > 0 ? `\n🎉 ${gains.levels} niveau(x) gagné(s) !` : "");
  modal.classList.remove("hidden");
  $("offline-close").onclick = () => modal.classList.add("hidden");
}
