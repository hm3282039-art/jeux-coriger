// ============================================================
// AETHERIA IDLE — Types centraux (définit tout le jeu)
// ============================================================

export type Element = 'Feu' | 'Eau' | 'Terre' | 'Lumière' | 'Ombre' | 'Vent'
export type HeroClass = 'Guerrier' | 'Mage' | 'Ranger' | 'Prêtre' | 'Assassin' | 'Paladin'
export type Rarity = 'Commun' | 'Rare' | 'Épique' | 'Légendaire' | 'Mythique'
export type Slot = 'Arme' | 'Armure' | 'Accessoire'
export type Tab = 'combat' | 'heros' | 'equip' | 'gacha'

export interface Skill {
  id: string
  name: string
  desc: string
  icon: string
  mult: number          // multiplicateur de dégâts (0 = soin)
  healMult: number      // multiplicateur de soin (0 = dégâts)
  cost: number          // énergie requise
  cooldown: number      // tours de recharge
}

export interface HeroDef {
  id: string
  name: string
  cls: HeroClass
  element: Element
  rarity: Rarity
  baseHp: number
  baseAtk: number
  baseDef: number
  baseSpd: number
  baseCrit: number      // 0-100
  img: string
  color: string         // couleur thème (hex)
  desc: string
  skills: Skill[]
}

export interface HeroState {
  defId: string
  level: number
  xp: number
  equipped: Partial<Record<Slot, string>> // uid d'item
  artifacts: string[] // ids d'artefacts
}

export interface ItemDef {
  id: string
  name: string
  slot: Slot
  rarity: Rarity
  atk: number
  hp: number
  def: number
  spd: number
  crit: number
  icon: string
  desc: string
}

export interface ItemInstance {
  uid: string
  defId: string
  level: number // 1-15
}

export interface ArtifactDef {
  id: string
  name: string
  icon: string
  desc: string
  atkPct: number
  hpPct: number
  defPct: number
  critBonus: number
}

export interface EnemyDef {
  id: string
  name: string
  hp: number
  atk: number
  def: number
  spd: number
  xp: number
  gold: number
  icon: string
  color: string
  img?: string
  boss?: boolean
}

export interface DungeonChapter {
  id: number
  name: string
  stages: number
  enemyPool: string[] // ids d'ennemis
  bossId: string
  desc: string
}

export interface GameState {
  playerLevel: number
  playerXp: number
  gold: number
  gems: number
  stage: number          // stage actuel (1 = début)
  maxStage: number       // meilleur stage atteint
  heroes: HeroState[]
  inventory: ItemInstance[]
  artifactsOwned: string[]
  lastSeen: number
  totalKills: number
  totalGold: number
  totalSummons: number
  auto: boolean
  speed: number          // 1, 2, 3
}

export interface Combatant {
  uid: string
  name: string
  side: 'hero' | 'enemy'
  defId: string
  element: Element | null
  img: string | null
  color: string
  hp: number
  maxHp: number
  atk: number
  def: number
  spd: number
  crit: number
  energy: number
  maxEnergy: number
  alive: boolean
  cooldowns: Record<string, number>
  isBoss?: boolean
  icon?: string
}

export interface Floater {
  id: number
  targetUid: string
  text: string
  kind: 'dmg' | 'crit' | 'heal' | 'miss'
}

export interface CombatState {
  heroes: Combatant[]
  enemies: Combatant[]
  queue: string[]        // uids dans l'ordre d'action
  queueIdx: number
  round: number
  status: 'idle' | 'fighting' | 'victory' | 'defeat'
  log: string[]
  floaters: Floater[]
  attackerUid: string | null
  targetUid: string | null
  waitingForPlayer: boolean  // en mode manuel, attend le choix du skill
  currentUid: string | null
  rewards: { xp: number; gold: number; items: string[] } | null
  isBossFight: boolean
}

export interface ComputedStats {
  hp: number
  atk: number
  def: number
  spd: number
  crit: number
}
