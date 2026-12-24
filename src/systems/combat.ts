// ============================================================
// Moteur de combat — tour par tour + mode auto (idle)
// ============================================================
import type { GameState, CombatState, Combatant, Skill, Element } from '../core/types'
import { heroDef } from '../data/heroes'
import { enemyDef, chapterOf, stageScale, isBossStage } from '../data/world'
import { ITEMS } from '../data/items'
import { heroStats, gainHeroXp, gainPlayerXp, uid } from '../core/state'

const ELEMENT_BEATS: Record<string, string> = {
  'Feu': 'Terre', 'Terre': 'Eau', 'Eau': 'Feu',
  'Lumière': 'Ombre', 'Ombre': 'Lumière',
}

export function elementMult(atkEl: Element | null, defEl: Element | null): number {
  if (!atkEl || !defEl) return 1
  if (ELEMENT_BEATS[atkEl] === defEl) return 1.3
  if (ELEMENT_BEATS[defEl] === atkEl) return 0.8
  return 1
}

let floaterId = 1

export function newCombat(): CombatState {
  return {
    heroes: [], enemies: [], queue: [], queueIdx: 0, round: 1,
    status: 'idle', log: [], floaters: [], attackerUid: null, targetUid: null,
    waitingForPlayer: false, currentUid: null, rewards: null, isBossFight: false,
  }
}

export function startCombat(s: GameState, c: CombatState) {
  const scale = stageScale(s.stage)
  const chapter = chapterOf(s.stage)
  const boss = isBossStage(s.stage)

  c.heroes = s.heroes.map(h => {
    const def = heroDef(h.defId)
    const st = heroStats(h)
    return {
      uid: 'h-' + h.defId, name: def.name, side: 'hero' as const, defId: h.defId,
      element: def.element, img: def.img, color: def.color,
      hp: st.hp, maxHp: st.hp, atk: st.atk, def: st.def, spd: st.spd, crit: st.crit,
      energy: 0, maxEnergy: 100, alive: true, cooldowns: {},
    }
  })

  // Ennemis : 2-3 en normal, boss + 1 sbire en boss
  const enemyIds: string[] = []
  if (boss) {
    enemyIds.push(chapter.bossId)
    enemyIds.push(chapter.enemyPool[Math.floor(Math.random() * chapter.enemyPool.length)])
  } else {
    const n = 2 + (Math.random() < 0.5 ? 1 : 0)
    for (let i = 0; i < n; i++) {
      enemyIds.push(chapter.enemyPool[Math.floor(Math.random() * chapter.enemyPool.length)])
    }
  }

  c.enemies = enemyIds.map((id, i) => {
    const d = enemyDef(id)
    const hp = Math.round(d.hp * scale)
    return {
      uid: 'e-' + i + '-' + id, name: d.name, side: 'enemy' as const, defId: id,
      element: null, img: d.img ?? null, color: d.color, icon: d.icon,
      hp, maxHp: hp, atk: Math.round(d.atk * scale), def: Math.round(d.def * scale),
      spd: d.spd, crit: 10, energy: 0, maxEnergy: 100, alive: true,
      cooldowns: {}, isBoss: d.boss,
    }
  })

  c.isBossFight = boss
  c.round = 1
  c.status = 'fighting'
  c.log = [boss ? `⚠️ BOSS : ${c.enemies[0].name} !` : `⚔️ Stage ${s.stage} — ${chapter.name}`]
  c.floaters = []
  c.rewards = null
  c.attackerUid = null
  c.targetUid = null
  c.waitingForPlayer = false
  buildQueue(c)
}

function buildQueue(c: CombatState) {
  const all = [...c.heroes, ...c.enemies].filter(x => x.alive)
  all.sort((a, b) => b.spd - a.spd)
  c.queue = all.map(x => x.uid)
  c.queueIdx = 0
}

function find(c: CombatState, uidStr: string): Combatant | undefined {
  return [...c.heroes, ...c.enemies].find(x => x.uid === uidStr)
}

function aliveEnemies(c: CombatState) {
  return c.enemies.filter(e => e.alive)
}

function aliveHeroes(c: CombatState) {
  return c.heroes.filter(h => h.alive)
}

function pickTarget(c: CombatState): Combatant | undefined {
  const foes = aliveEnemies(c)
  if (foes.length === 0) return undefined
  // 70% : le plus faible (finir les kills), 30% : premier
  if (Math.random() < 0.7) {
    return [...foes].sort((a, b) => a.hp - b.hp)[0]
  }
  return foes[0]
}

function pickEnemyTarget(c: CombatState): Combatant | undefined {
  const foes = aliveHeroes(c)
  if (foes.length === 0) return undefined
  if (Math.random() < 0.3) return [...foes].sort((a, b) => a.hp)[0]
  return foes[Math.floor(Math.random() * foes.length)]
}

function lowestAlly(c: CombatState): Combatant | undefined {
  const allies = aliveHeroes(c)
  if (allies.length === 0) return undefined
  return [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]
}

export function skillReady(h: Combatant, skill: Skill): boolean {
  if (h.energy < skill.cost) return false
  if ((h.cooldowns[skill.id] ?? 0) > 0) return false
  return true
}

function pickAutoSkill(c: CombatState, h: Combatant): Skill {
  const def = heroDef(h.defId)
  const [s1, s2, s3] = def.skills
  const isHealer = def.skills.some(s => s.healMult > 0)
  if (isHealer) {
    const hurt = lowestAlly(c)
    const needsHeal = hurt && hurt.hp / hurt.maxHp < 0.65
    if (needsHeal && skillReady(h, s3)) return s3
    if (needsHeal && skillReady(h, s2)) return s2
    if (skillReady(h, s3)) return s3
    if (skillReady(h, s2)) return s2
    return s1
  }
  if (skillReady(h, s3)) return s3
  if (skillReady(h, s2)) return s2
  return s1
}

function addFloater(c: CombatState, targetUid: string, text: string, kind: 'dmg' | 'crit' | 'heal' | 'miss') {
  c.floaters.push({ id: floaterId++, targetUid, text, kind })
  if (c.floaters.length > 12) c.floaters.shift()
}

function log(c: CombatState, msg: string) {
  c.log.push(msg)
  if (c.log.length > 30) c.log.shift()
}

function dealDamage(c: CombatState, attacker: Combatant, target: Combatant, mult: number, skillName: string) {
  const isCrit = Math.random() * 100 < attacker.crit
  const elMult = elementMult(attacker.element, target.element)
  const defRed = 100 / (100 + target.def * 1.5)
  let dmg = attacker.atk * mult * elMult * defRed * (isCrit ? 1.6 : 1)
  dmg = Math.max(1, Math.round(dmg * (0.9 + Math.random() * 0.2)))
  target.hp = Math.max(0, target.hp - dmg)
  attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + 12)
  target.energy = Math.min(target.maxEnergy, target.energy + 8)
  addFloater(c, target.uid, isCrit ? `${dmg}!` : `${dmg}`, isCrit ? 'crit' : 'dmg')
  log(c, `${attacker.name} utilise ${skillName} → ${dmg} dégâts sur ${target.name}${isCrit ? ' (CRIT!)' : ''}`)
  if (target.hp <= 0 && target.alive) {
    target.alive = false
    log(c, `💀 ${target.name} est tombé !`)
  }
}

function dealHeal(c: CombatState, healer: Combatant, target: Combatant, mult: number, skillName: string) {
  const amount = Math.round(healer.atk * mult)
  target.hp = Math.min(target.maxHp, target.hp + amount)
  healer.energy = Math.min(healer.maxEnergy, healer.energy + 10)
  addFloater(c, target.uid, `+${amount}`, 'heal')
  log(c, `${healer.name} utilise ${skillName} → soigne ${target.name} de ${amount}`)
}

function executeHeroSkill(c: CombatState, h: Combatant, skill: Skill) {
  h.energy -= skill.cost
  if (skill.cooldown > 0) h.cooldowns[skill.id] = skill.cooldown
  c.attackerUid = h.uid

  if (skill.healMult > 0) {
    const target = lowestAlly(c)
    if (target) {
      c.targetUid = target.uid
      dealHeal(c, h, target, skill.healMult, skill.name)
    }
  } else {
    const target = pickTarget(c)
    if (target) {
      c.targetUid = target.uid
      dealDamage(c, h, target, skill.mult, skill.name)
    }
  }
  // Décrémenter les cooldowns du héros
  for (const k of Object.keys(h.cooldowns)) {
    if (h.cooldowns[k] > 0) h.cooldowns[k]--
  }
}

function executeEnemyAction(c: CombatState, e: Combatant) {
  c.attackerUid = e.uid
  const target = pickEnemyTarget(c)
  if (!target) return
  c.targetUid = target.uid
  dealDamage(c, e, target, 1.0, 'Attaque')
}

function checkEnd(s: GameState, c: CombatState) {
  if (aliveEnemies(c).length === 0) {
    c.status = 'victory'
    c.waitingForPlayer = false
    // Récompenses
    const scale = stageScale(s.stage)
    let totalXp = 0, totalGold = 0
    for (const e of c.enemies) {
      const d = enemyDef(e.defId)
      totalXp += Math.round(d.xp * scale)
      totalGold += Math.round(d.gold * scale)
    }
    const xpPerHero = Math.max(1, Math.round(totalXp / Math.max(1, s.heroes.length)))
    for (const h of s.heroes) gainHeroXp(h, xpPerHero)
    gainPlayerXp(s, Math.round(totalXp * 0.6))
    s.gold += totalGold
    s.totalGold += totalGold
    s.totalKills += c.enemies.length
    if (Math.random() < 0.15) s.gems += 5

    // Drop d'équipement
    const drops: string[] = []
    const dropChance = c.isBossFight ? 1 : 0.35
    if (Math.random() < dropChance) {
      const item = rollDrop(s.stage, c.isBossFight)
      if (item) {
        s.inventory.push(item)
        drops.push(item.defId)
      }
    }
    // Artefact : rare, surtout sur boss
    if (c.isBossFight && Math.random() < 0.4) {
      const arts = ['art1', 'art2', 'art3', 'art4', 'art5', 'art6'].filter(a => !s.artifactsOwned.includes(a))
      if (arts.length > 0) {
        const art = arts[Math.floor(Math.random() * arts.length)]
        s.artifactsOwned.push(art)
        drops.push('ART:' + art)
      }
    }

    c.rewards = { xp: totalXp, gold: totalGold, items: drops }
    log(c, `🏆 Victoire ! +${totalXp} XP, +${totalGold} or`)
    // Avancer le stage
    s.stage++
    if (s.stage > s.maxStage) s.maxStage = s.stage
  } else if (aliveHeroes(c).length === 0) {
    c.status = 'defeat'
    c.waitingForPlayer = false
    log(c, '💔 Défaite... L\'équipe tombe. Réessayez !')
  }
}

function rollDrop(stage: number, isBoss: boolean) {
  // Rareté pondérée selon le stage
  const pool = ITEMS.filter(i => {
    const idx = ['Commun', 'Rare', 'Épique', 'Légendaire', 'Mythique'].indexOf(i.rarity)
    const maxIdx = isBoss ? 4 : Math.min(4, 1 + Math.floor(stage / 8))
    return idx <= maxIdx
  })
  if (pool.length === 0) return null
  const weights = pool.map(i => {
    const idx = ['Commun', 'Rare', 'Épique', 'Légendaire', 'Mythique'].indexOf(i.rarity)
    return Math.pow(0.45, idx)
  })
  const total = weights.reduce((a, b) => a + b, 0)
  let r = Math.random() * total
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i]
    if (r <= 0) {
      return { uid: uid(), defId: pool[i].id, level: 1 }
    }
  }
  return { uid: uid(), defId: pool[0].id, level: 1 }
}

/** Avance le combat d'une action. Retourne true si une action a été exécutée. */
export function stepCombat(s: GameState, c: CombatState): boolean {
  if (c.status !== 'fighting') return false
  if (c.waitingForPlayer) return false

  if (c.queueIdx >= c.queue.length) {
    c.round++
    buildQueue(c)
    if (c.queue.length === 0) return false
  }

  const actorUid = c.queue[c.queueIdx++]
  const actor = find(c, actorUid)
  if (!actor || !actor.alive) return true

  c.currentUid = actor.uid

  if (actor.side === 'hero') {
    if (!s.auto) {
      // Mode manuel : attendre le choix du joueur
      c.waitingForPlayer = true
      return true
    }
    const skill = pickAutoSkill(c, actor)
    executeHeroSkill(c, actor, skill)
  } else {
    executeEnemyAction(c, actor)
  }

  checkEnd(s, c)
  return true
}

/** Le joueur choisit un skill en mode manuel. */
export function useSkill(s: GameState, c: CombatState, heroUid: string, skillId: string) {
  if (c.status !== 'fighting' || !c.waitingForPlayer) return
  const h = find(c, heroUid)
  if (!h || h.side !== 'hero' || !h.alive) return
  const def = heroDef(h.defId)
  const skill = def.skills.find(sk => sk.id === skillId)
  if (!skill || !skillReady(h, skill)) return
  c.waitingForPlayer = false
  executeHeroSkill(c, h, skill)
  checkEnd(s, c)
}

/** Relance un combat (après victoire/défaite ou au démarrage). */
export function nextCombat(s: GameState, c: CombatState) {
  startCombat(s, c)
}
