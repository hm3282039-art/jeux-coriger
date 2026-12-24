// ============================================================
// État du jeu — sauvegarde, stats calculées, progression
// ============================================================
import type { GameState, HeroState, ComputedStats, ItemInstance } from './types'
import { heroDef, STARTER_IDS } from '../data/heroes'
import { itemDef, artifactDef, itemBonus } from '../data/items'
import { playerXpFor, heroXpFor } from '../data/world'

const SAVE_KEY = 'aetheria-idle-save-v1'

export function defaultState(): GameState {
  return {
    playerLevel: 1,
    playerXp: 0,
    gold: 200,
    gems: 600,
    stage: 1,
    maxStage: 1,
    heroes: STARTER_IDS.map(id => ({ defId: id, level: 1, xp: 0, equipped: {}, artifacts: [] })),
    inventory: [],
    artifactsOwned: [],
    lastSeen: Date.now(),
    totalKills: 0,
    totalGold: 0,
    totalSummons: 0,
    auto: true,
    speed: 1,
  }
}

export function loadState(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return defaultState()
    const parsed = JSON.parse(raw) as GameState
    // Migration douce : fusionner avec les défauts
    return { ...defaultState(), ...parsed }
  } catch {
    return defaultState()
  }
}

export function saveState(s: GameState) {
  s.lastSeen = Date.now()
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s))
  } catch { /* stockage plein ou indisponible */ }
}

export function wipeSave() {
  localStorage.removeItem(SAVE_KEY)
}

// ---------- Stats calculées d'un héros (base + niveau + équipement + artefacts) ----------
export function heroStats(h: HeroState): ComputedStats {
  const def = heroDef(h.defId)
  const lv = h.level
  // Croissance par niveau : +9% HP/ATK/DEF par niveau, +1.5% SPD
  const hp = Math.round(def.baseHp * (1 + (lv - 1) * 0.09))
  const atk = Math.round(def.baseAtk * (1 + (lv - 1) * 0.09))
  const defv = Math.round(def.baseDef * (1 + (lv - 1) * 0.09))
  const spd = Math.round(def.baseSpd * (1 + (lv - 1) * 0.015))
  const crit = def.baseCrit

  let eHp = 0, eAtk = 0, eDef = 0, eSpd = 0, eCrit = 0
  for (const uid of Object.values(h.equipped)) {
    if (!uid) continue
    const inst = findItem(h, uid)
    if (!inst) continue
    const d = itemDef(inst.defId)
    const b = itemBonus(inst.level)
    eAtk += Math.round(d.atk * b)
    eHp += Math.round(d.hp * b)
    eDef += Math.round(d.def * b)
    eSpd += Math.round(d.spd * b)
    eCrit += d.crit
  }

  let aAtk = 0, aHp = 0, aDef = 0, aCrit = 0
  for (const aid of h.artifacts) {
    const a = artifactDef(aid)
    aAtk += a.atkPct
    aHp += a.hpPct
    aDef += a.defPct
    aCrit += a.critBonus
  }

  const totalHp = hp + eHp
  const totalAtk = atk + eAtk
  const totalDef = defv + eDef
  return {
    hp: Math.round(totalHp * (1 + aHp / 100)),
    atk: Math.round(totalAtk * (1 + aAtk / 100)),
    def: Math.round(totalDef * (1 + aDef / 100)),
    spd: spd + eSpd,
    crit: Math.min(100, crit + eCrit + aCrit),
  }
}

function findItem(h: HeroState, uid: string): ItemInstance | undefined {
  // L'item équipé reste dans l'inventaire global (référencé par uid)
  return (window as any).__inventory?.find((i: ItemInstance) => i.uid === uid)
}

// On attache l'inventaire global pour que heroStats puisse retrouver les items équipés
export function attachInventory(inv: ItemInstance[]) {
  ;(window as any).__inventory = inv
}

// ---------- Progression ----------
export function gainPlayerXp(s: GameState, amount: number): boolean {
  s.playerXp += amount
  let leveled = false
  while (s.playerXp >= playerXpFor(s.playerLevel)) {
    s.playerXp -= playerXpFor(s.playerLevel)
    s.playerLevel++
    s.gems += 50
    leveled = true
  }
  return leveled
}

export function gainHeroXp(h: HeroState, amount: number): boolean {
  h.xp += amount
  let leveled = false
  while (h.xp >= heroXpFor(h.level)) {
    h.xp -= heroXpFor(h.level)
    h.level++
    leveled = true
  }
  return leveled
}

export function heroLevelCost(level: number): number {
  return Math.round(40 * Math.pow(level, 1.7))
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

// ---------- Gains offline ----------
export function offlineGains(s: GameState): { seconds: number; xp: number; gold: number; kills: number } {
  const seconds = Math.floor((Date.now() - s.lastSeen) / 1000)
  if (seconds < 60) return { seconds, xp: 0, gold: 0, kills: 0 }
  // Estimation : un combat toutes les ~12 secondes, gains réduits à 50%
  const fights = Math.floor(seconds / 12)
  const xpPerFight = 18 + s.stage * 4
  const goldPerFight = 20 + s.stage * 5
  return {
    seconds,
    xp: Math.round(fights * xpPerFight * 0.5),
    gold: Math.round(fights * goldPerFight * 0.5),
    kills: fights,
  }
}
