// ============================================================
// AETHERIA IDLE — point d'entrée
// Boucle de jeu idle + sauvegarde auto + gains offline
// ============================================================
import './style.css'
import { loadState, saveState, attachInventory, offlineGains, gainPlayerXp } from './core/state'
import { newCombat, stepCombat, startCombat } from './systems/combat'
import { renderApp, handleAction, newUI } from './ui/app'

const app = document.getElementById('app')!
const state = loadState()
const combat = newCombat()
const ui = newUI()

// Premier héros sélectionné = premier de l'équipe
ui.selectedHero = state.heroes[0]?.defId ?? 'akira'

// Gains offline
const off = offlineGains(state)
if (off.xp > 0 || off.gold > 0) {
  state.gold += off.gold
  gainPlayerXp(state, off.xp)
  ui.showOffline = { xp: off.xp, gold: off.gold, seconds: off.seconds }
}

attachInventory(state.inventory)

function rerender() {
  attachInventory(state.inventory)
  app.innerHTML = renderApp(state, combat, ui)
}

// Délégation d'événements (un seul listener)
app.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest('[data-action]') as HTMLElement | null
  if (!el) return
  handleAction(el.dataset.action ?? '', el, state, combat, ui, rerender)
})

// Démarrage : combat initial
startCombat(state, combat)
rerender()

// Boucle idle : avance le combat selon la vitesse
let victoryTimer: number | null = null
setInterval(() => {
  if (ui.tab !== 'combat') return
  if (combat.status === 'fighting' && !combat.waitingForPlayer) {
    stepCombat(state, combat)
    rerender()
    // Nettoyer les dégâts flottants après l'animation
    setTimeout(() => {
      combat.floaters = []
      if (ui.tab === 'combat') rerender()
    }, 1100)
  } else if (combat.status === 'victory' || combat.status === 'defeat') {
    if (state.auto && victoryTimer === null) {
      victoryTimer = window.setTimeout(() => {
        victoryTimer = null
        startCombat(state, combat)
        rerender()
      }, 2600)
    }
  }
}, 700)

// Sauvegarde auto toutes les 5 secondes
setInterval(() => saveState(state), 5000)
window.addEventListener('beforeunload', () => saveState(state))
