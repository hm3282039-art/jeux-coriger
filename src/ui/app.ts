// ============================================================
// Interface — hub immersif (fond fantasy + nav orné en bas)
// Rendu vanilla TS (templates + délégation d'événements)
// ============================================================
import type { GameState, CombatState, Tab, Combatant } from '../core/types'
import { heroDef } from '../data/heroes'
import { itemDef, artifactDef, RARITY_COLOR, upgradeCost } from '../data/items'
import { chapterOf, stageInChapter, playerXpFor, heroXpFor } from '../data/world'
import { heroStats, gainHeroXp, heroLevelCost } from '../core/state'
import { useSkill, nextCombat } from '../systems/combat'
import { summon, SINGLE_COST, TEN_COST, type SummonResult } from '../systems/gacha'

export interface UIState {
  tab: Tab
  selectedHero: string
  summonResults: SummonResult[] | null
  showOffline: { xp: number; gold: number; seconds: number } | null
  showHelp: boolean
}

export function newUI(): UIState {
  return { tab: 'combat', selectedHero: 'akira', summonResults: null, showOffline: null, showHelp: false }
}

function fmt(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 10_000) return (n / 1000).toFixed(1) + 'k'
  return Math.floor(n).toLocaleString('fr-FR')
}

function fmtTime(sec: number): string {
  if (sec < 3600) return `${Math.floor(sec / 60)} min`
  if (sec < 86400) return `${Math.floor(sec / 3600)} h ${Math.floor((sec % 3600) / 60)} min`
  return `${Math.floor(sec / 86400)} j ${Math.floor((sec % 86400) / 3600)} h`
}

function hpBar(c: Combatant): string {
  const pct = Math.max(0, (c.hp / c.maxHp) * 100)
  const color = pct > 50 ? 'bg-green-400' : pct > 25 ? 'bg-yellow-400' : 'bg-red-400'
  return `<div class="w-full h-2.5 bg-black/70 rounded-full overflow-hidden border border-white/25">
    <div class="hp-bar h-full ${color}" style="width:${pct}%"></div></div>`
}

function energyBar(c: Combatant): string {
  const pct = Math.max(0, (c.energy / c.maxEnergy) * 100)
  const ready = c.energy >= 100
  return `<div class="w-full h-1.5 bg-black/70 rounded-full overflow-hidden border border-white/15">
    <div class="energy-bar h-full ${ready ? 'bg-yellow-300' : 'bg-sky-400'}" style="width:${pct}%"></div></div>`
}

function floatersFor(c: CombatState, uidStr: string): string {
  return c.floaters
    .filter(f => f.targetUid === uidStr)
    .map(f => `<div class="float-dmg ${f.kind}">${f.text}</div>`)
    .join('')
}

function heroCard(c: CombatState, h: Combatant): string {
  const isAttacker = c.attackerUid === h.uid
  const isTarget = c.targetUid === h.uid
  const anim = isAttacker ? 'anim-lunge-right' : isTarget ? 'anim-hit' : ''
  const dead = !h.alive ? 'anim-dead' : ''
  const current = c.currentUid === h.uid && c.status === 'fighting' ? 'ring-2 ring-yellow-300 shadow-[0_0_18px_rgba(253,224,71,0.5)]' : ''
  return `<div class="relative flex flex-col items-center w-24 sm:w-28 ${anim} ${dead}">
    ${floatersFor(c, h.uid)}
    <div class="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-2 ${current} anim-bob bg-black/50" style="border-color:${h.color}">
      ${h.img ? `<img src="${h.img}" class="w-full h-full object-cover" alt="${h.name}" />` : `<div class="w-full h-full flex items-center justify-center text-4xl" style="background:${h.color}33">${h.icon ?? '⚔️'}</div>`}
      ${!h.alive ? '<div class="absolute inset-0 bg-black/60 flex items-center justify-center text-2xl">💀</div>' : ''}
    </div>
    <div class="mt-1 text-xs font-bold text-center leading-tight drop-shadow">${h.name}</div>
    <div class="w-full mt-1">${hpBar(h)}</div>
    <div class="w-full mt-0.5">${energyBar(h)}</div>
    <div class="text-[10px] text-white/80 mt-0.5 drop-shadow">${Math.max(0, h.hp)} / ${h.maxHp}</div>
  </div>`
}

function enemyCard(c: CombatState, e: Combatant): string {
  const isAttacker = c.attackerUid === e.uid
  const isTarget = c.targetUid === e.uid
  const anim = isAttacker ? 'anim-lunge-left' : isTarget ? 'anim-hit' : ''
  const dead = !e.alive ? 'anim-dead' : ''
  const current = c.currentUid === e.uid && c.status === 'fighting' ? 'ring-2 ring-red-400 shadow-[0_0_18px_rgba(248,113,113,0.5)]' : ''
  return `<div class="relative flex flex-col items-center w-24 sm:w-28 ${anim} ${dead}">
    ${floatersFor(c, e.uid)}
    <div class="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl flex items-center justify-center text-5xl border-2 ${current} anim-bob bg-black/50" style="border-color:${e.color};background:${e.color}26">
      ${e.icon ?? '👹'}
      ${e.isBoss ? '<div class="absolute -top-2 -right-2 bg-red-600 text-[10px] font-bold px-1.5 py-0.5 rounded">BOSS</div>' : ''}
      ${!e.alive ? '<div class="absolute inset-0 bg-black/60 flex items-center justify-center text-2xl rounded-2xl">💀</div>' : ''}
    </div>
    <div class="mt-1 text-xs font-bold text-center leading-tight drop-shadow">${e.name}</div>
    <div class="w-full mt-1">${hpBar(e)}</div>
    <div class="text-[10px] text-white/80 mt-0.5 drop-shadow">${Math.max(0, e.hp)} / ${e.maxHp}</div>
  </div>`
}

function combatView(s: GameState, c: CombatState): string {
  const chapter = chapterOf(s.stage)
  const inChap = stageInChapter(s.stage)
  const progress = ((inChap - 1) / 10) * 100
  const current = c.currentUid ? [...c.heroes, ...c.enemies].find(x => x.uid === c.currentUid) : null

  let skillButtons = ''
  if (c.waitingForPlayer && current && current.side === 'hero') {
    const def = heroDef(current.defId)
    skillButtons = `<div class="anim-slide glass rounded-2xl p-3">
      <div class="text-sm font-bold text-yellow-300 mb-2">Au tour de ${current.name} — choisis un skill :</div>
      <div class="flex flex-wrap gap-2">
        ${def.skills.map(sk => {
          const cd = current.cooldowns[sk.id] ?? 0
          const ready = current.energy >= sk.cost && cd <= 0
          return `<button data-action="skill" data-skill="${sk.id}" ${ready ? '' : 'disabled'}
            class="flex-1 min-w-[140px] px-3 py-2 rounded-xl font-bold text-sm transition ${ready ? 'bg-indigo-600 hover:bg-indigo-500' : 'bg-gray-800 text-gray-500 cursor-not-allowed'}">
            ${sk.icon} ${sk.name}
            <div class="text-[11px] font-normal opacity-80">${sk.desc}${sk.cost > 0 ? ` • ${sk.cost}⚡` : ''}${cd > 0 ? ` • CD ${cd}` : ''}</div>
          </button>`
        }).join('')}
      </div>
    </div>`
  }

  let rewardsBanner = ''
  if (c.status === 'victory' && c.rewards) {
    rewardsBanner = `<div class="anim-victory bg-gradient-to-r from-yellow-600/85 to-amber-500/85 border border-yellow-300 rounded-2xl p-4 text-center backdrop-blur">
      <div class="font-display text-2xl font-extrabold">🏆 VICTOIRE !</div>
      <div class="mt-1 text-sm">+${c.rewards.xp} XP • +${c.rewards.gold} or${c.rewards.items.length ? ' • 🎁 ' + c.rewards.items.map(id => id.startsWith('ART:') ? artifactDef(id.slice(4)).icon + ' ' + artifactDef(id.slice(4)).name : itemDef(id).icon + ' ' + itemDef(id).name).join(', ') : ''}</div>
      <button data-action="next" class="mt-3 px-6 py-2 bg-white text-black font-bold rounded-xl hover:scale-105 transition">Combat suivant →</button>
    </div>`
  } else if (c.status === 'defeat') {
    rewardsBanner = `<div class="anim-victory bg-gradient-to-r from-red-900/85 to-red-700/85 border border-red-400 rounded-2xl p-4 text-center backdrop-blur">
      <div class="font-display text-2xl font-extrabold">💔 DÉFAITE</div>
      <div class="text-sm opacity-80">Ton équipe est tombée... Améliore tes héros et réessaie !</div>
      <button data-action="next" class="mt-3 px-6 py-2 bg-white text-black font-bold rounded-xl hover:scale-105 transition">Réessayer</button>
    </div>`
  } else if (c.status === 'idle') {
    rewardsBanner = `<div class="glass rounded-2xl p-4 text-center">
      <button data-action="next" class="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 font-bold rounded-xl text-lg transition hover:scale-105">⚔️ Lancer le combat</button>
    </div>`
  }

  return `<div class="space-y-4">
    <div class="glass battle-bg rounded-3xl p-4 sm:p-6 relative overflow-hidden">
      <div class="flex items-center justify-between flex-wrap gap-2 mb-4">
        <div>
          <div class="font-display font-extrabold text-lg sm:text-xl drop-shadow">${chapter.name} — Stage ${s.stage}</div>
          <div class="text-xs text-white/70">Chapitre ${chapter.id}/6 • Stage ${inChap}/10 ${c.isBossFight ? '• ⚠️ BOSS' : ''} • Tour ${c.round}</div>
        </div>
        <div class="w-40">
          <div class="h-2 bg-black/70 rounded-full overflow-hidden border border-white/20"><div class="h-full bg-indigo-400" style="width:${progress}%"></div></div>
          <div class="text-[10px] text-white/60 mt-0.5">Progression chapitre</div>
        </div>
      </div>

      <div class="flex justify-between items-start gap-2 sm:gap-6">
        <div class="flex flex-wrap gap-2 sm:gap-3 justify-center flex-1">
          ${c.heroes.map(h => heroCard(c, h)).join('')}
        </div>
        <div class="font-display text-2xl font-extrabold text-white/50 self-center drop-shadow">VS</div>
        <div class="flex flex-wrap gap-2 sm:gap-3 justify-center flex-1">
          ${c.enemies.length ? c.enemies.map(e => enemyCard(c, e)).join('') : '<div class="text-white/60 text-sm">En attente...</div>'}
        </div>
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-2">
        <button data-action="toggle-auto" class="px-4 py-2 rounded-xl font-bold text-sm transition ${s.auto ? 'bg-green-600 hover:bg-green-500' : 'bg-gray-800 hover:bg-gray-700'}">
          ${s.auto ? '🤖 AUTO : ON' : '✋ MANUEL'}
        </button>
        ${[1, 2, 3].map(v => `<button data-action="speed" data-v="${v}" class="px-3 py-2 rounded-xl font-bold text-sm transition ${s.speed === v ? 'bg-yellow-500 text-black' : 'bg-gray-800 hover:bg-gray-700'}">${v}x</button>`).join('')}
        <span class="text-xs text-white/60 ml-auto">Sans stamina — farm en continu, gains offline inclus</span>
      </div>
    </div>

    ${skillButtons}
    ${rewardsBanner}

    <div class="glass-soft rounded-2xl p-3 max-h-40 overflow-y-auto">
      <div class="text-xs font-bold text-white/60 mb-1">JOURNAL DE COMBAT</div>
      ${c.log.slice(-8).map(l => `<div class="text-xs text-white/85 py-0.5">${l}</div>`).join('') || '<div class="text-xs text-white/40">En attente de combat...</div>'}
    </div>
  </div>`
}

function heroesView(s: GameState): string {
  return `<div class="space-y-4">
    <div class="flex items-center justify-between">
      <h2 class="font-display text-2xl font-extrabold drop-shadow">👥 Équipe (${s.heroes.length} héros)</h2>
      <span class="text-xs text-white/70">Niveau d'équipe : ${Math.round(s.heroes.reduce((a, h) => a + h.level, 0) / s.heroes.length)}</span>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      ${s.heroes.map(h => {
        const def = heroDef(h.defId)
        const st = heroStats(h)
        const xpNeed = heroXpFor(h.level)
        const cost = heroLevelCost(h.level)
        const canLevel = s.gold >= cost
        return `<div class="anim-slide glass rounded-3xl overflow-hidden" style="border-color:${def.color}66">
          <div class="relative h-44">
            <img src="${def.img}" class="w-full h-full object-cover object-top" alt="${def.name}" />
            <div class="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent"></div>
            <div class="absolute bottom-2 left-3">
              <div class="font-display font-extrabold text-xl drop-shadow">${def.name}</div>
              <div class="text-xs" style="color:${def.color}">${def.cls} • ${def.element} • ${def.rarity}</div>
            </div>
            <div class="absolute top-2 right-2 bg-black/70 rounded-full px-2 py-1 text-xs font-bold">Nv ${h.level}</div>
          </div>
          <div class="p-3 space-y-2">
            <div class="text-xs text-white/70">${def.desc}</div>
            <div class="grid grid-cols-5 gap-1 text-center text-xs">
              <div class="bg-black/50 rounded-lg p-1"><div class="font-bold">${st.hp}</div><div class="text-white/50">PV</div></div>
              <div class="bg-black/50 rounded-lg p-1"><div class="font-bold">${st.atk}</div><div class="text-white/50">ATK</div></div>
              <div class="bg-black/50 rounded-lg p-1"><div class="font-bold">${st.def}</div><div class="text-white/50">DEF</div></div>
              <div class="bg-black/50 rounded-lg p-1"><div class="font-bold">${st.spd}</div><div class="text-white/50">VIT</div></div>
              <div class="bg-black/50 rounded-lg p-1"><div class="font-bold">${st.crit}%</div><div class="text-white/50">CRIT</div></div>
            </div>
            <div>
              <div class="h-2 bg-black/60 rounded-full overflow-hidden"><div class="h-full bg-sky-400" style="width:${Math.min(100, (h.xp / xpNeed) * 100)}%"></div></div>
              <div class="text-[10px] text-white/60 mt-0.5">XP ${h.xp}/${xpNeed}</div>
            </div>
            <div class="space-y-1">
              ${def.skills.map(sk => `<div class="text-xs bg-black/40 rounded-lg px-2 py-1">${sk.icon} <b>${sk.name}</b> — ${sk.desc}${sk.cost ? ` (${sk.cost}⚡)` : ''}</div>`).join('')}
            </div>
            <div class="flex gap-2">
              <button data-action="levelup" data-hero="${h.defId}" ${canLevel ? '' : 'disabled'} class="flex-1 py-2 rounded-xl font-bold text-sm transition ${canLevel ? 'bg-amber-500 hover:bg-amber-400 text-black' : 'bg-gray-800 text-gray-500 cursor-not-allowed'}">
                ⬆️ Entraîner (${fmt(cost)} or)
              </button>
              <button data-action="select-hero" data-hero="${h.defId}" class="px-3 py-2 rounded-xl font-bold text-sm bg-gray-800 hover:bg-gray-700">Équiper</button>
            </div>
          </div>
        </div>`
      }).join('')}
    </div>
  </div>`
}

function equipView(s: GameState, ui: UIState): string {
  const sel = s.heroes.find(h => h.defId === ui.selectedHero) ?? s.heroes[0]
  const selDef = heroDef(sel.defId)
  const selStats = heroStats(sel)
  const ownedArts = s.artifactsOwned
  const assignedArts = new Set(s.heroes.flatMap(h => h.artifacts))

  return `<div class="space-y-4">
    <h2 class="font-display text-2xl font-extrabold drop-shadow">🎒 Équipement</h2>

    <div class="glass rounded-2xl p-4">
      <div class="flex items-center gap-3 flex-wrap">
        <img src="${selDef.img}" class="w-16 h-16 rounded-xl object-cover border-2" style="border-color:${selDef.color}" alt="${selDef.name}" />
        <div>
          <div class="font-bold text-lg">${selDef.name} <span class="text-sm text-white/60">Nv ${sel.level}</span></div>
          <div class="text-xs text-white/70">PV ${selStats.hp} • ATK ${selStats.atk} • DEF ${selStats.def} • VIT ${selStats.spd} • CRIT ${selStats.crit}%</div>
        </div>
        <div class="flex gap-1 ml-auto flex-wrap">
          ${s.heroes.map(h => `<button data-action="select-hero" data-hero="${h.defId}" class="w-10 h-10 rounded-lg overflow-hidden border-2 ${h.defId === sel.defId ? 'border-yellow-400' : 'border-white/20'}"><img src="${heroDef(h.defId).img}" class="w-full h-full object-cover" alt="" /></button>`).join('')}
        </div>
      </div>
      <div class="grid grid-cols-3 gap-2 mt-3">
        ${(['Arme', 'Armure', 'Accessoire'] as const).map(slot => {
          const itemUid = sel.equipped[slot]
          const inst = itemUid ? s.inventory.find(i => i.uid === itemUid) : null
          const d = inst ? itemDef(inst.defId) : null
          return `<div class="bg-black/50 rounded-xl p-3 text-center border border-white/10">
            <div class="text-xs text-white/60">${slot}</div>
            ${d && inst ? `<div class="text-3xl my-1">${d.icon}</div><div class="text-xs font-bold" style="color:${RARITY_COLOR[d.rarity]}">${d.name} +${inst.level}</div>
              <div class="text-[10px] text-white/60">ATK ${d.atk} • PV ${d.hp} • DEF ${d.def}</div>
              <button data-action="unequip" data-slot="${slot}" class="mt-1 text-[11px] px-2 py-1 bg-gray-800 rounded-lg hover:bg-gray-700">Retirer</button>`
            : '<div class="text-white/30 text-sm py-3">— vide —</div>'}
          </div>`
        }).join('')}
      </div>
      <div class="mt-3">
        <div class="text-xs font-bold text-white/60 mb-1">Artefacts (max 2) :</div>
        <div class="flex flex-wrap gap-2">
          ${sel.artifacts.map(aid => {
            const a = artifactDef(aid)
            return `<span class="bg-purple-900/60 border border-purple-400 rounded-xl px-2 py-1 text-xs">${a.icon} ${a.name} <button data-action="unassign-art" data-art="${aid}" class="text-red-300 font-bold ml-1">✕</button></span>`
          }).join('') || '<span class="text-xs text-white/40">Aucun</span>'}
        </div>
        <div class="flex flex-wrap gap-2 mt-2">
          ${ownedArts.filter(a => !sel.artifacts.includes(a)).map(aid => {
            const a = artifactDef(aid)
            const usedElsewhere = assignedArts.has(aid)
            return `<button data-action="assign-art" data-art="${aid}" ${sel.artifacts.length >= 2 || usedElsewhere ? 'disabled' : ''} class="px-2 py-1 rounded-xl text-xs font-bold ${sel.artifacts.length >= 2 || usedElsewhere ? 'bg-gray-800 text-gray-500' : 'bg-purple-700 hover:bg-purple-600'}">${a.icon} ${a.name} (${a.desc})</button>`
          }).join('') || '<span class="text-xs text-white/40">Aucun artefact possédé (gagne-les sur les boss)</span>'}
        </div>
      </div>
    </div>

    <div>
      <div class="text-sm font-bold text-white/80 mb-2">Inventaire (${s.inventory.length} objets)</div>
      ${s.inventory.length === 0 ? '<div class="glass-soft rounded-2xl p-6 text-center text-white/50 text-sm">Aucun objet. Gagne des équipements en combattant !</div>' : `
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        ${s.inventory.map(inst => {
          const d = itemDef(inst.defId)
          const cost = upgradeCost(inst.level, d.rarity)
          const equipped = Object.values(sel.equipped).includes(inst.uid)
          const equippedElsewhere = s.heroes.some(h => h.defId !== sel.defId && Object.values(h.equipped).includes(inst.uid))
          return `<div class="glass-soft border rounded-2xl p-3" style="border-color:${RARITY_COLOR[d.rarity]}55">
            <div class="flex items-start gap-3">
              <div class="text-4xl">${d.icon}</div>
              <div class="flex-1">
                <div class="font-bold text-sm" style="color:${RARITY_COLOR[d.rarity]}">${d.name} +${inst.level}</div>
                <div class="text-[11px] text-white/50">${d.slot} • ${d.rarity}</div>
                <div class="text-[11px] text-white/70">ATK ${d.atk} • PV ${d.hp} • DEF ${d.def} • VIT ${d.spd} • CRIT ${d.crit}%</div>
                <div class="text-[11px] text-white/40">${d.desc}</div>
              </div>
            </div>
            <div class="flex gap-1 mt-2">
              <button data-action="equip" data-uid="${inst.uid}" ${equipped || equippedElsewhere ? 'disabled' : ''} class="flex-1 py-1.5 rounded-lg text-xs font-bold ${equipped ? 'bg-green-700' : equippedElsewhere ? 'bg-gray-800 text-gray-500' : 'bg-indigo-600 hover:bg-indigo-500'}">${equipped ? '✓ Équipé' : equippedElsewhere ? 'Équipé ailleurs' : 'Équiper'}</button>
              <button data-action="upgrade-item" data-uid="${inst.uid}" ${inst.level >= 15 || s.gold < cost ? 'disabled' : ''} class="flex-1 py-1.5 rounded-lg text-xs font-bold ${inst.level >= 15 || s.gold < cost ? 'bg-gray-800 text-gray-500' : 'bg-amber-600 hover:bg-amber-500'}">⬆️ ${fmt(cost)} or</button>
              <button data-action="sell-item" data-uid="${inst.uid}" ${equipped || equippedElsewhere ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-900 hover:bg-red-800 ${equipped || equippedElsewhere ? 'opacity-40' : ''}">Vendre</button>
            </div>
          </div>`
        }).join('')}
      </div>`}
    </div>
  </div>`
}

function gachaView(s: GameState, ui: UIState): string {
  const canSingle = s.gems >= SINGLE_COST
  const canTen = s.gems >= TEN_COST
  return `<div class="space-y-4">
    <h2 class="font-display text-2xl font-extrabold drop-shadow">🔮 Invocation</h2>
    <div class="glass rounded-3xl p-6 text-center">
      <div class="text-5xl mb-2">🔮</div>
      <div class="font-display text-xl font-extrabold">Invoque de nouveaux héros !</div>
      <div class="text-sm text-white/70 mt-1">Taux : Rare 60% • Épique 30% • Légendaire 8% • Mythique 2%<br/>Doublons → +120 XP et +30 gemmes</div>
      <div class="flex justify-center gap-3 mt-4 flex-wrap">
        <button data-action="summon" data-n="1" ${canSingle ? '' : 'disabled'} class="px-6 py-3 rounded-2xl font-bold transition ${canSingle ? 'bg-indigo-600 hover:bg-indigo-500 hover:scale-105' : 'bg-gray-800 text-gray-500 cursor-not-allowed'}">×1 — ${SINGLE_COST} 💎</button>
        <button data-action="summon" data-n="10" ${canTen ? '' : 'disabled'} class="px-6 py-3 rounded-2xl font-bold transition ${canTen ? 'bg-gradient-to-r from-purple-600 to-pink-600 hover:scale-105' : 'bg-gray-800 text-gray-500 cursor-not-allowed'}">×10 — ${TEN_COST} 💎</button>
      </div>
      <div class="text-xs text-white/60 mt-2">Tu as ${s.gems} 💎 • ${s.totalSummons} invocations totales</div>
    </div>

    ${ui.summonResults ? `<div class="anim-slide">
      <div class="text-sm font-bold text-white/80 mb-2">Résultats :</div>
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        ${ui.summonResults.map(r => {
          const def = heroDef(r.defId)
          return `<div class="relative rounded-2xl overflow-hidden border-2 anim-slide" style="border-color:${RARITY_COLOR[def.rarity as keyof typeof RARITY_COLOR]}">
            <img src="${def.img}" class="w-full h-36 object-cover object-top" alt="${def.name}" />
            <div class="absolute inset-0 bg-gradient-to-t from-black/90 to-transparent"></div>
            <div class="absolute bottom-1 left-2 right-2">
              <div class="font-bold text-sm">${def.name}</div>
              <div class="text-[10px]" style="color:${RARITY_COLOR[def.rarity as keyof typeof RARITY_COLOR]}">${def.rarity} ${r.isNew ? '• NOUVEAU !' : '• doublon +XP'}</div>
            </div>
          </div>`
        }).join('')}
      </div>
    </div>` : ''}

    <div>
      <div class="text-sm font-bold text-white/80 mb-2">Collection (${s.heroes.length}/10)</div>
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        ${['akira', 'luna', 'kael', 'seraphine', 'nyx', 'rowan', 'aria', 'dante', 'yuna', 'zero'].map(id => {
          const def = heroDef(id)
          const owned = s.heroes.find(h => h.defId === id)
          return `<div class="rounded-2xl overflow-hidden border ${owned ? '' : 'opacity-40 grayscale'} bg-black/50" style="border-color:${owned ? def.color + '88' : '#333'}">
            <img src="${def.img}" class="w-full h-28 object-cover object-top" alt="${def.name}" />
            <div class="p-2 text-center">
              <div class="font-bold text-xs">${def.name}</div>
              <div class="text-[10px] text-white/50">${owned ? `Nv ${owned.level} • ${def.rarity}` : '??? • ' + def.rarity}</div>
            </div>
          </div>`
        }).join('')}
      </div>
    </div>
  </div>`
}

export function renderApp(s: GameState, c: CombatState, ui: UIState): string {
  const xpNeed = playerXpFor(s.playerLevel)
  const chapter = chapterOf(s.stage)
  const tabs: { id: Tab; label: string }[] = [
    { id: 'combat', label: 'CAMPAGNE' },
    { id: 'heros', label: 'HÉROS' },
    { id: 'equip', label: 'ÉQUIPEMENT' },
    { id: 'gacha', label: 'INVOCATION' },
  ]

  let body = ''
  if (ui.tab === 'combat') body = combatView(s, c)
  else if (ui.tab === 'heros') body = heroesView(s)
  else if (ui.tab === 'equip') body = equipView(s, ui)
  else body = gachaView(s, ui)

  const offlineModal = ui.showOffline ? `<div class="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
    <div class="anim-victory glass rounded-3xl p-6 max-w-sm w-full text-center">
      <div class="text-4xl mb-2">🌙</div>
      <div class="font-display text-xl font-extrabold">Gains hors-ligne !</div>
      <div class="text-sm text-white/70 mt-2">Pendant ton absence (${fmtTime(ui.showOffline.seconds)}) :</div>
      <div class="mt-3 space-y-1 text-sm">
        <div>✨ +${fmt(ui.showOffline.xp)} XP</div>
        <div>🪙 +${fmt(ui.showOffline.gold)} or</div>
      </div>
      <button data-action="close-offline" class="mt-4 px-8 py-2 bg-indigo-600 hover:bg-indigo-500 font-bold rounded-xl">Récupérer</button>
    </div>
  </div>` : ''

  const helpModal = ui.showHelp ? `<div class="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
    <div class="anim-slide glass rounded-3xl p-6 max-w-md w-full">
      <div class="font-display text-xl font-extrabold mb-3">📖 Comment jouer</div>
      <div class="text-sm space-y-2 text-white/85">
        <p>⚔️ <b>Campagne</b> : ton équipe combat en tour par tour. En mode <b>AUTO</b>, ça farm tout seul (idle). En mode <b>MANUEL</b>, tu choisis chaque skill.</p>
        <p>⚡ <b>Énergie</b> : frappe pour charger, puis déchaîne les skills puissants (30⚡) et l'ultime (100⚡).</p>
        <p>👥 <b>Héros</b> : entraîne-les avec de l'or pour monter en niveau.</p>
        <p>🎒 <b>Équipement</b> : équipe les butins, améliore-les, assigne les artefacts de boss.</p>
        <p>🔮 <b>Invocation</b> : dépense des gemmes pour débloquer Rowan, Aria, Dante, Yuna et Zero.</p>
        <p>🌙 <b>Idle</b> : pas de stamina ! Ferme le jeu, tes héros continuent de farmer.</p>
      </div>
      <button data-action="close-help" class="mt-4 w-full py-2 bg-indigo-600 hover:bg-indigo-500 font-bold rounded-xl">C'est parti !</button>
    </div>
  </div>` : ''

  return `<div class="min-h-screen relative">
    <img src="/images/hub-bg.jpg" class="hub-bg-img" alt="" />
    <div class="hub-bg-veil"></div>

    <header class="sticky top-0 z-40">
      <div class="max-w-6xl mx-auto px-3 py-2 flex items-center gap-3 flex-wrap">
        <div class="font-display font-extrabold text-lg sm:text-xl tracking-wide drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">AETHERIA <span class="text-indigo-300">IDLE</span></div>
        <div class="flex items-center gap-2 bg-black/60 backdrop-blur rounded-full px-3 py-1 border border-white/20">
          <span class="text-xs font-bold">Nv ${s.playerLevel}</span>
          <div class="w-24 h-2 bg-white/15 rounded-full overflow-hidden"><div class="h-full bg-sky-400" style="width:${Math.min(100, (s.playerXp / xpNeed) * 100)}%"></div></div>
        </div>
        <div class="flex items-center gap-2 ml-auto">
          <span class="bg-black/60 backdrop-blur rounded-full px-3 py-1 text-sm font-bold border border-amber-400/40">🪙 ${fmt(s.gold)}</span>
          <span class="bg-black/60 backdrop-blur rounded-full px-3 py-1 text-sm font-bold border border-sky-400/40">💎 ${fmt(s.gems)}</span>
          <span class="hidden sm:inline bg-black/60 backdrop-blur rounded-full px-3 py-1 text-sm font-bold border border-pink-400/40">📍 Stage ${s.stage}</span>
          <button data-action="help" class="w-8 h-8 rounded-full bg-black/60 backdrop-blur border border-white/30 hover:bg-black/80 font-bold">?</button>
        </div>
      </div>
    </header>

    <main class="max-w-6xl mx-auto px-3 pt-2 pb-32">${body}</main>

    <nav class="fixed bottom-0 left-0 right-0 z-40 pb-3 pt-6 bg-gradient-to-t from-black/80 via-black/50 to-transparent">
      <div class="max-w-3xl mx-auto px-3 flex justify-center gap-2 sm:gap-3 flex-wrap">
        ${tabs.map(t => `<button data-action="tab" data-tab="${t.id}" class="nav-btn ${ui.tab === t.id ? 'active' : ''}">${t.label}<span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span></button>`).join('')}
      </div>
      <div class="text-center text-[10px] text-white/40 mt-2">AETHERIA IDLE — ${chapter.name} • ${s.totalKills} ennemis vaincus • Sauvegarde auto</div>
    </nav>

    ${offlineModal}
    ${helpModal}
  </div>`
}

// ---------- Actions ----------
export function handleAction(action: string, el: HTMLElement, s: GameState, c: CombatState, ui: UIState, rerender: () => void) {
  switch (action) {
    case 'tab':
      ui.tab = el.dataset.tab as Tab
      break
    case 'toggle-auto':
      s.auto = !s.auto
      if (s.auto) c.waitingForPlayer = false
      break
    case 'speed':
      s.speed = parseInt(el.dataset.v ?? '1', 10)
      break
    case 'skill':
      if (c.currentUid) useSkill(s, c, c.currentUid, el.dataset.skill ?? '')
      break
    case 'next':
      nextCombat(s, c)
      break
    case 'levelup': {
      const h = s.heroes.find(x => x.defId === el.dataset.hero)
      if (!h) break
      const cost = heroLevelCost(h.level)
      if (s.gold >= cost) {
        s.gold -= cost
        gainHeroXp(h, heroXpFor(h.level))
      }
      break
    }
    case 'select-hero':
      ui.selectedHero = el.dataset.hero ?? ui.selectedHero
      ui.tab = 'equip'
      break
    case 'equip': {
      const itemUid = el.dataset.uid ?? ''
      const inst = s.inventory.find(i => i.uid === itemUid)
      if (!inst) break
      const d = itemDef(inst.defId)
      const hero = s.heroes.find(h => h.defId === ui.selectedHero)
      if (hero) hero.equipped[d.slot] = itemUid
      break
    }
    case 'unequip': {
      const slot = el.dataset.slot as 'Arme' | 'Armure' | 'Accessoire'
      const hero = s.heroes.find(h => h.defId === ui.selectedHero)
      if (hero) delete hero.equipped[slot]
      break
    }
    case 'upgrade-item': {
      const itemUid = el.dataset.uid ?? ''
      const inst = s.inventory.find(i => i.uid === itemUid)
      if (!inst || inst.level >= 15) break
      const cost = upgradeCost(inst.level, itemDef(inst.defId).rarity)
      if (s.gold >= cost) {
        s.gold -= cost
        inst.level++
      }
      break
    }
    case 'sell-item': {
      const itemUid = el.dataset.uid ?? ''
      const idx = s.inventory.findIndex(i => i.uid === itemUid)
      if (idx < 0) break
      const inst = s.inventory[idx]
      const d = itemDef(inst.defId)
      const price = Math.round((30 + inst.level * 25) * (1 + ['Commun', 'Rare', 'Épique', 'Légendaire', 'Mythique'].indexOf(d.rarity) * 1.5))
      s.gold += price
      s.inventory.splice(idx, 1)
      break
    }
    case 'assign-art': {
      const aid = el.dataset.art ?? ''
      const hero = s.heroes.find(h => h.defId === ui.selectedHero)
      if (hero && hero.artifacts.length < 2 && !hero.artifacts.includes(aid)) hero.artifacts.push(aid)
      break
    }
    case 'unassign-art': {
      const aid = el.dataset.art ?? ''
      const hero = s.heroes.find(h => h.defId === ui.selectedHero)
      if (hero) hero.artifacts = hero.artifacts.filter(a => a !== aid)
      break
    }
    case 'summon': {
      const n = parseInt(el.dataset.n ?? '1', 10)
      const cost = n === 10 ? TEN_COST : SINGLE_COST
      if (s.gems >= cost) {
        s.gems -= cost
        ui.summonResults = summon(s, n)
      }
      break
    }
    case 'close-offline':
      ui.showOffline = null
      break
    case 'help':
      ui.showHelp = true
      break
    case 'close-help':
      ui.showHelp = false
      break
  }
  rerender()
}
