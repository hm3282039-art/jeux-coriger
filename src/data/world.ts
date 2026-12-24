// ============================================================
// Monde — ennemis, donjons, chapitres
// ============================================================
import type { EnemyDef, DungeonChapter } from '../core/types'

export const ENEMIES: EnemyDef[] = [
  { id: 'slime', name: 'Slime', hp: 90, atk: 14, def: 4, spd: 20, xp: 12, gold: 15, icon: '🟢', color: '#22c55e', img: '/images/enemies/slime.png' },
  { id: 'goblin', name: 'Gobelin', hp: 120, atk: 18, def: 6, spd: 35, xp: 16, gold: 22, icon: '👺', color: '#84cc16', img: '/images/enemies/goblin.png' },
  { id: 'wolf', name: 'Loup Sauvage', hp: 140, atk: 22, def: 5, spd: 55, xp: 20, gold: 18, icon: '🐺', color: '#6b7280' },
  { id: 'skeleton', name: 'Squelette', hp: 170, atk: 24, def: 12, spd: 30, xp: 24, gold: 30, icon: '💀', color: '#e5e7eb', img: '/images/enemies/skeleton.png' },
  { id: 'orc', name: 'Orc', hp: 260, atk: 32, def: 16, spd: 25, xp: 34, gold: 45, icon: '👹', color: '#16a34a', img: '/images/enemies/orc.png' },
  { id: 'mage', name: 'Mage Noir', hp: 200, atk: 42, def: 10, spd: 40, xp: 40, gold: 55, icon: '🧙', color: '#7c3aed' },
  { id: 'golem', name: 'Golem', hp: 480, atk: 38, def: 30, spd: 15, xp: 55, gold: 70, icon: '🗿', color: '#92400e' },
  { id: 'vampire', name: 'Vampire', hp: 320, atk: 52, def: 18, spd: 60, xp: 65, gold: 90, icon: '🧛', color: '#dc2626' },
  { id: 'dragon', name: 'Dragonnet', hp: 700, atk: 65, def: 25, spd: 45, xp: 90, gold: 130, icon: '🐲', color: '#f97316', img: '/images/enemies/dragon.png' },
  { id: 'demon', name: 'Démon', hp: 550, atk: 75, def: 28, spd: 50, xp: 110, gold: 160, icon: '😈', color: '#9333ea', img: '/images/enemies/demon.png' },
  // Boss
  { id: 'boss1', name: 'Roi Gobelin', hp: 900, atk: 55, def: 22, spd: 35, xp: 200, gold: 350, icon: '👑', color: '#eab308', boss: true },
  { id: 'boss2', name: 'Seigneur Orc', hp: 1600, atk: 75, def: 32, spd: 30, xp: 350, gold: 600, icon: '⚔️', color: '#16a34a', boss: true },
  { id: 'boss3', name: 'Archimage', hp: 2200, atk: 100, def: 35, spd: 45, xp: 500, gold: 900, icon: '🔮', color: '#7c3aed', boss: true },
  { id: 'boss4', name: 'Dragon Ancien', hp: 3800, atk: 120, def: 45, spd: 50, xp: 800, gold: 1500, icon: '🐉', color: '#f97316', boss: true },
  { id: 'boss5', name: 'Seigneur Démon', hp: 6000, atk: 150, def: 55, spd: 55, xp: 1200, gold: 2500, icon: '👹', color: '#dc2626', boss: true },
]

export function enemyDef(id: string): EnemyDef {
  return ENEMIES.find(e => e.id === id)!
}

export const CHAPTERS: DungeonChapter[] = [
  { id: 1, name: 'Forêt d\'Émeraude', stages: 10, enemyPool: ['slime', 'goblin', 'wolf'], bossId: 'boss1', desc: 'Les slimes et gobelins infestent la forêt.' },
  { id: 2, name: 'Cryptes Oubliées', stages: 10, enemyPool: ['skeleton', 'goblin', 'wolf'], bossId: 'boss2', desc: 'Les morts ne reposent pas ici.' },
  { id: 3, name: 'Montagnes de Fer', stages: 10, enemyPool: ['orc', 'golem', 'skeleton'], bossId: 'boss2', desc: 'Les orcs ont bâti une forteresse.' },
  { id: 4, name: 'Tour du Mage Noir', stages: 10, enemyPool: ['mage', 'vampire', 'orc'], bossId: 'boss3', desc: 'La magie noire règne sur la tour.' },
  { id: 5, name: 'Volcan de Braise', stages: 10, enemyPool: ['dragon', 'golem', 'demon'], bossId: 'boss4', desc: 'Le dragonnet garde le trésor du volcan.' },
  { id: 6, name: 'Abysse Éternelle', stages: 10, enemyPool: ['demon', 'vampire', 'dragon'], bossId: 'boss5', desc: 'Le Seigneur Démon attend au fond de l\'abysse.' },
]

export function chapterOf(stage: number): DungeonChapter {
  const idx = Math.min(Math.floor((stage - 1) / 10), CHAPTERS.length - 1)
  return CHAPTERS[idx]
}

export function stageInChapter(stage: number): number {
  return ((stage - 1) % 10) + 1
}

export function isBossStage(stage: number): boolean {
  return stageInChapter(stage) === 10
}

// Multiplicateur de difficulté selon le stage (croissance douce)
export function stageScale(stage: number): number {
  return 1 + (stage - 1) * 0.22
}

// XP nécessaire pour le niveau joueur N -> N+1
export function playerXpFor(level: number): number {
  return Math.round(80 * Math.pow(level, 1.6))
}

// XP nécessaire pour le niveau héros N -> N+1
export function heroXpFor(level: number): number {
  return Math.round(60 * Math.pow(level, 1.55))
}
