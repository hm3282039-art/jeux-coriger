// ============================================================
// Héros — définitions (5 starters + 5 invocables au gacha)
// ============================================================
import type { HeroDef } from '../core/types'

export const HEROES: HeroDef[] = [
  {
    id: 'akira', name: 'Akira', cls: 'Guerrier', element: 'Feu', rarity: 'Épique',
    baseHp: 420, baseAtk: 62, baseDef: 28, baseSpd: 42, baseCrit: 15,
    img: '/images/heroes/akira.png', color: '#ef4444',
    desc: 'Guerrier du feu au cœur ardent. Ses lames enflammées ne connaissent pas de pitié.',
    skills: [
      { id: 'akira-s1', name: 'Frappe Ardente', desc: 'Frappe de base', icon: '⚔️', mult: 1.0, healMult: 0, cost: 0, cooldown: 0 },
      { id: 'akira-s2', name: 'Explosion de Flammes', desc: '1.8x dégâts', icon: '🔥', mult: 1.8, healMult: 0, cost: 30, cooldown: 3 },
      { id: 'akira-s3', name: 'Jugement du Phénix', desc: '3.2x dégâts', icon: '🐦‍🔥', mult: 3.2, healMult: 0, cost: 100, cooldown: 0 },
    ],
  },
  {
    id: 'luna', name: 'Luna', cls: 'Mage', element: 'Eau', rarity: 'Épique',
    baseHp: 320, baseAtk: 78, baseDef: 18, baseSpd: 38, baseCrit: 20,
    img: '/images/heroes/luna.png', color: '#3b82f6',
    desc: 'Mage des marées. Elle invoque la fureur des océans pour submerger ses ennemis.',
    skills: [
      { id: 'luna-s1', name: 'Trait des Marées', desc: 'Frappe de base', icon: '💧', mult: 1.0, healMult: 0, cost: 0, cooldown: 0 },
      { id: 'luna-s2', name: 'Vague Abyssale', desc: '1.9x dégâts', icon: '🌊', mult: 1.9, healMult: 0, cost: 30, cooldown: 3 },
      { id: 'luna-s3', name: 'Tsunami Céleste', desc: '3.4x dégâts', icon: '🌀', mult: 3.4, healMult: 0, cost: 100, cooldown: 0 },
    ],
  },
  {
    id: 'kael', name: 'Kael', cls: 'Ranger', element: 'Vent', rarity: 'Rare',
    baseHp: 360, baseAtk: 55, baseDef: 22, baseSpd: 68, baseCrit: 25,
    img: '/images/heroes/kael.png', color: '#22c55e',
    desc: 'Ranger libre comme le vent. Ses flèches frappent avant même qu\'on le voie.',
    skills: [
      { id: 'kael-s1', name: 'Flèche Rapide', desc: 'Frappe de base', icon: '🏹', mult: 1.0, healMult: 0, cost: 0, cooldown: 0 },
      { id: 'kael-s2', name: 'Pluie de Lames', desc: '1.7x dégâts', icon: '🍃', mult: 1.7, healMult: 0, cost: 30, cooldown: 3 },
      { id: 'kael-s3', name: 'Tempête de Sagittaire', desc: '3.0x dégâts', icon: '🎯', mult: 3.0, healMult: 0, cost: 100, cooldown: 0 },
    ],
  },
  {
    id: 'seraphine', name: 'Seraphine', cls: 'Prêtre', element: 'Lumière', rarity: 'Épique',
    baseHp: 380, baseAtk: 48, baseDef: 30, baseSpd: 40, baseCrit: 10,
    img: '/images/heroes/seraphine.png', color: '#facc15',
    desc: 'Prêtresse de la lumière. Sa bénédiction soigne les alliés et brûle les ténèbres.',
    skills: [
      { id: 'seraphine-s1', name: 'Lumière Sacrée', desc: 'Frappe de base', icon: '✨', mult: 1.0, healMult: 0, cost: 0, cooldown: 0 },
      { id: 'seraphine-s2', name: 'Bénédiction', desc: 'Soigne 2.2x ATK', icon: '💚', mult: 0, healMult: 2.2, cost: 30, cooldown: 3 },
      { id: 'seraphine-s3', name: 'Miracle Céleste', desc: 'Soigne 4.5x ATK', icon: '👼', mult: 0, healMult: 4.5, cost: 100, cooldown: 0 },
    ],
  },
  {
    id: 'nyx', name: 'Nyx', cls: 'Assassin', element: 'Ombre', rarity: 'Légendaire',
    baseHp: 300, baseAtk: 85, baseDef: 16, baseSpd: 75, baseCrit: 35,
    img: '/images/heroes/nyx.png', color: '#a855f7',
    desc: 'Assassin de l\'ombre. Un seul coup de ses lames et l\'ennemi ne se relève plus.',
    skills: [
      { id: 'nyx-s1', name: 'Lame Fantôme', desc: 'Frappe de base', icon: '🗡️', mult: 1.0, healMult: 0, cost: 0, cooldown: 0 },
      { id: 'nyx-s2', name: 'Griffe de l\'Abysse', desc: '2.0x dégâts', icon: '🌑', mult: 2.0, healMult: 0, cost: 30, cooldown: 3 },
      { id: 'nyx-s3', name: 'Éclipse Mortelle', desc: '3.6x dégâts', icon: '💀', mult: 3.6, healMult: 0, cost: 100, cooldown: 0 },
    ],
  },
  // ---- Héros invocables (gacha) ----
  {
    id: 'rowan', name: 'Rowan', cls: 'Guerrier', element: 'Terre', rarity: 'Rare',
    baseHp: 520, baseAtk: 50, baseDef: 42, baseSpd: 30, baseCrit: 10,
    img: '/images/heroes/rowan.png', color: '#b45309',
    desc: 'Chevalier de la terre, muraille vivante. Aucune lame ne le fait plier.',
    skills: [
      { id: 'rowan-s1', name: 'Coup de Roche', desc: 'Frappe de base', icon: '🪨', mult: 1.0, healMult: 0, cost: 0, cooldown: 0 },
      { id: 'rowan-s2', name: 'Séisme', desc: '1.7x dégâts', icon: '🌍', mult: 1.7, healMult: 0, cost: 30, cooldown: 3 },
      { id: 'rowan-s3', name: 'Colosse de Pierre', desc: '3.0x dégâts', icon: '🗿', mult: 3.0, healMult: 0, cost: 100, cooldown: 0 },
    ],
  },
  {
    id: 'aria', name: 'Aria', cls: 'Mage', element: 'Vent', rarity: 'Épique',
    baseHp: 330, baseAtk: 74, baseDef: 20, baseSpd: 55, baseCrit: 18,
    img: '/images/heroes/aria.png', color: '#2dd4bf',
    desc: 'Mage du vent gracieuse. Ses sorts dansent avec les courants célestes.',
    skills: [
      { id: 'aria-s1', name: 'Souffle Zéphyr', desc: 'Frappe de base', icon: '🌬️', mult: 1.0, healMult: 0, cost: 0, cooldown: 0 },
      { id: 'aria-s2', name: 'Cyclone', desc: '1.8x dégâts', icon: '🌀', mult: 1.8, healMult: 0, cost: 30, cooldown: 3 },
      { id: 'aria-s3', name: 'Ouragan Céleste', desc: '3.3x dégâts', icon: '🌪️', mult: 3.3, healMult: 0, cost: 100, cooldown: 0 },
    ],
  },
  {
    id: 'dante', name: 'Dante', cls: 'Mage', element: 'Feu', rarity: 'Légendaire',
    baseHp: 340, baseAtk: 92, baseDef: 18, baseSpd: 45, baseCrit: 22,
    img: '/images/heroes/dante.png', color: '#f97316',
    desc: 'Pyromancien charismatique. Le feu obéit à sa seule volonté.',
    skills: [
      { id: 'dante-s1', name: 'Braise', desc: 'Frappe de base', icon: '🔥', mult: 1.0, healMult: 0, cost: 0, cooldown: 0 },
      { id: 'dante-s2', name: 'Pilier de Flammes', desc: '2.0x dégâts', icon: '🌋', mult: 2.0, healMult: 0, cost: 30, cooldown: 3 },
      { id: 'dante-s3', name: 'Apocalypse', desc: '3.8x dégâts', icon: '☄️', mult: 3.8, healMult: 0, cost: 100, cooldown: 0 },
    ],
  },
  {
    id: 'yuna', name: 'Yuna', cls: 'Prêtre', element: 'Eau', rarity: 'Rare',
    baseHp: 400, baseAtk: 52, baseDef: 26, baseSpd: 44, baseCrit: 12,
    img: '/images/heroes/yuna.png', color: '#38bdf8',
    desc: 'Prêtresse des eaux douces. Ses prières apaisent les blessures et les âmes.',
    skills: [
      { id: 'yuna-s1', name: 'Goutte Bénie', desc: 'Frappe de base', icon: '💦', mult: 1.0, healMult: 0, cost: 0, cooldown: 0 },
      { id: 'yuna-s2', name: 'Source Vitalis', desc: 'Soigne 2.4x ATK', icon: '💙', mult: 0, healMult: 2.4, cost: 30, cooldown: 3 },
      { id: 'yuna-s3', name: 'Baptême de Lumière', desc: 'Soigne 4.8x ATK', icon: '🕊️', mult: 0, healMult: 4.8, cost: 100, cooldown: 0 },
    ],
  },
  {
    id: 'zero', name: 'Zero', cls: 'Paladin', element: 'Lumière', rarity: 'Mythique',
    baseHp: 560, baseAtk: 72, baseDef: 38, baseSpd: 48, baseCrit: 18,
    img: '/images/heroes/zero.png', color: '#eab308',
    desc: 'Paladin légendaire, lame de la lumière. Sa seule présence repousse les ténèbres.',
    skills: [
      { id: 'zero-s1', name: 'Lame de Lumière', desc: 'Frappe de base', icon: '⚔️', mult: 1.0, healMult: 0, cost: 0, cooldown: 0 },
      { id: 'zero-s2', name: 'Châtiment Divin', desc: '2.1x dégâts', icon: '☀️', mult: 2.1, healMult: 0, cost: 30, cooldown: 3 },
      { id: 'zero-s3', name: 'Jugement Final', desc: '4.2x dégâts', icon: '👑', mult: 4.2, healMult: 0, cost: 100, cooldown: 0 },
    ],
  },
]

export const STARTER_IDS = ['akira', 'luna', 'kael', 'seraphine', 'nyx']
export const GACHA_IDS = ['rowan', 'aria', 'dante', 'yuna', 'zero']

export function heroDef(id: string): HeroDef {
  return HEROES.find(h => h.id === id)!
}
