// ============================================================
// Équipement + Artefacts — définitions et raretés
// ============================================================
import type { ItemDef, ArtifactDef, Rarity } from '../core/types'

export const RARITY_COLOR: Record<Rarity, string> = {
  'Commun': '#9ca3af',
  'Rare': '#3b82f6',
  'Épique': '#a855f7',
  'Légendaire': '#f59e0b',
  'Mythique': '#ef4444',
}

export const RARITY_ORDER: Rarity[] = ['Commun', 'Rare', 'Épique', 'Légendaire', 'Mythique']

export const ITEMS: ItemDef[] = [
  // Armes
  { id: 'w1', name: 'Épée de Fer', slot: 'Arme', rarity: 'Commun', atk: 8, hp: 0, def: 0, spd: 0, crit: 0, icon: '🗡️', desc: 'Une lame fiable pour débuter.' },
  { id: 'w2', name: 'Lame d\'Acier', slot: 'Arme', rarity: 'Rare', atk: 18, hp: 0, def: 0, spd: 0, crit: 3, icon: '⚔️', desc: 'Acier trempé, tranchant parfait.' },
  { id: 'w3', name: 'Épée du Crépuscule', slot: 'Arme', rarity: 'Épique', atk: 38, hp: 0, def: 0, spd: 0, crit: 6, icon: '🌆', desc: 'Forgée dans la lumière du soir.' },
  { id: 'w4', name: 'Lame du Dragon', slot: 'Arme', rarity: 'Légendaire', atk: 75, hp: 0, def: 0, spd: 0, crit: 10, icon: '🐉', desc: 'Une écaille de dragon dans la garde.' },
  { id: 'w5', name: 'Excalibur', slot: 'Arme', rarity: 'Mythique', atk: 140, hp: 0, def: 0, spd: 0, crit: 15, icon: '👑', desc: 'La lame légendaire des rois.' },
  // Armures
  { id: 'a1', name: 'Armure de Cuir', slot: 'Armure', rarity: 'Commun', atk: 0, hp: 60, def: 6, spd: 0, crit: 0, icon: '🦺', desc: 'Légère et résistante.' },
  { id: 'a2', name: 'Cotte de Mailles', slot: 'Armure', rarity: 'Rare', atk: 0, hp: 140, def: 14, spd: 0, crit: 0, icon: '🛡️', desc: 'Des anneaux entrelacés solides.' },
  { id: 'a3', name: 'Armure de Mithril', slot: 'Armure', rarity: 'Épique', atk: 0, hp: 300, def: 28, spd: 4, crit: 0, icon: '✨', desc: 'Mithril léger comme une plume.' },
  { id: 'a4', name: 'Armure du Titan', slot: 'Armure', rarity: 'Légendaire', atk: 0, hp: 650, def: 55, spd: 0, crit: 0, icon: '🗿', desc: 'Forgée pour les géants.' },
  { id: 'a5', name: 'Armure de l\'Aube', slot: 'Armure', rarity: 'Mythique', atk: 0, hp: 1200, def: 100, spd: 8, crit: 5, icon: '🌅', desc: 'Bénie par le premier soleil.' },
  // Accessoires
  { id: 'c1', name: 'Amulette de Bois', slot: 'Accessoire', rarity: 'Commun', atk: 3, hp: 30, def: 2, spd: 3, crit: 2, icon: '📿', desc: 'Un porte-bonheur simple.' },
  { id: 'c2', name: 'Anneau de Vent', slot: 'Accessoire', rarity: 'Rare', atk: 8, hp: 60, def: 4, spd: 10, crit: 4, icon: '💍', desc: 'Le vent murmure à son porteur.' },
  { id: 'c3', name: 'Collier de Saphir', slot: 'Accessoire', rarity: 'Épique', atk: 16, hp: 150, def: 10, spd: 6, crit: 8, icon: '🔮', desc: 'Un saphir qui pulse d\'énergie.' },
  { id: 'c4', name: 'Œil du Phénix', slot: 'Accessoire', rarity: 'Légendaire', atk: 30, hp: 300, def: 18, spd: 12, crit: 14, icon: '👁️', desc: 'Il voit la mort venir... et la refuse.' },
  { id: 'c5', name: 'Cœur du Monde', slot: 'Accessoire', rarity: 'Mythique', atk: 55, hp: 600, def: 35, spd: 20, crit: 20, icon: '💎', desc: 'Le cœur battant de la planète.' },
]

export const ARTIFACTS: ArtifactDef[] = [
  { id: 'art1', name: 'Idole de Guerre', icon: '🗿', desc: '+10% ATK', atkPct: 10, hpPct: 0, defPct: 0, critBonus: 0 },
  { id: 'art2', name: 'Cœur de Pierre', icon: '❤️', desc: '+15% HP', atkPct: 0, hpPct: 15, defPct: 0, critBonus: 0 },
  { id: 'art3', name: 'Bouclier Runique', icon: '🛡️', desc: '+12% DEF', atkPct: 0, hpPct: 0, defPct: 12, critBonus: 0 },
  { id: 'art4', name: 'Plume du Faucon', icon: '🪶', desc: '+8% CRIT', atkPct: 0, hpPct: 0, defPct: 0, critBonus: 8 },
  { id: 'art5', name: 'Flamme Éternelle', icon: '🔥', desc: '+8% ATK, +8% HP', atkPct: 8, hpPct: 8, defPct: 0, critBonus: 0 },
  { id: 'art6', name: 'Étoile Filante', icon: '⭐', desc: '+6% ATK, +6% DEF, +5% CRIT', atkPct: 6, hpPct: 0, defPct: 6, critBonus: 5 },
]

export function itemDef(id: string): ItemDef {
  return ITEMS.find(i => i.id === id)!
}

export function artifactDef(id: string): ArtifactDef {
  return ARTIFACTS.find(a => a.id === id)!
}

// Coût d'amélioration d'un item (or)
export function upgradeCost(level: number, rarity: Rarity): number {
  const base = { 'Commun': 50, 'Rare': 120, 'Épique': 300, 'Légendaire': 700, 'Mythique': 1500 }[rarity]
  return Math.round(base * Math.pow(1.45, level - 1))
}

// Bonus d'un item selon son niveau (+12% par niveau au-delà de 1)
export function itemBonus(level: number): number {
  return 1 + (level - 1) * 0.12
}
