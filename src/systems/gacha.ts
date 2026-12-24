// ============================================================
// Invocation (gacha) — tirages, raretés, doublons
// ============================================================
import type { GameState } from '../core/types'
import { heroDef, GACHA_IDS } from '../data/heroes'
import { gainHeroXp } from '../core/state'

export interface SummonResult {
  defId: string
  isNew: boolean
  isDupe: boolean
  rarity: string
}

const RARITY_RATES: { rarity: string; rate: number }[] = [
  { rarity: 'Mythique', rate: 0.02 },
  { rarity: 'Légendaire', rate: 0.08 },
  { rarity: 'Épique', rate: 0.30 },
  { rarity: 'Rare', rate: 0.60 },
]

export const SINGLE_COST = 300
export const TEN_COST = 2700

function rollRarity(): string {
  const r = Math.random()
  let acc = 0
  for (const { rarity, rate } of RARITY_RATES) {
    acc += rate
    if (r < acc) return rarity
  }
  return 'Rare'
}

function pickHero(rarity: string, owned: Set<string>): string {
  const pool = GACHA_IDS.filter(id => heroDef(id).rarity === rarity)
  if (pool.length === 0) {
    // Repli : n'importe quel héros du gacha
    const all = GACHA_IDS
    return all[Math.floor(Math.random() * all.length)]
  }
  // Préférer les non possédés
  const fresh = pool.filter(id => !owned.has(id))
  const source = fresh.length > 0 && Math.random() < 0.7 ? fresh : pool
  return source[Math.floor(Math.random() * source.length)]
}

export function summon(s: GameState, count: number): SummonResult[] {
  const owned = new Set(s.heroes.map(h => h.defId))
  const results: SummonResult[] = []
  for (let i = 0; i < count; i++) {
    const rarity = rollRarity()
    const defId = pickHero(rarity, owned)
    const isNew = !owned.has(defId)
    if (isNew) {
      s.heroes.push({ defId, level: 1, xp: 0, equipped: {}, artifacts: [] })
      owned.add(defId)
      results.push({ defId, isNew: true, isDupe: false, rarity })
    } else {
      // Doublon : converti en XP + gemmes de consolation
      const hero = s.heroes.find(h => h.defId === defId)!
      gainHeroXp(hero, 120)
      s.gems += 30
      results.push({ defId, isNew: false, isDupe: true, rarity })
    }
  }
  s.totalSummons += count
  return results
}
