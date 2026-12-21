# 🚀 Amélioration continue — Idle RPG animé

**Principe : le jeu s'améliore en continu, sans qu'on ait à redemander.**
À chaque session, reprendre cette liste là où elle s'est arrêtée,
implémenter les prochaines améliorations, cocher les cases, bumper la
version dans la démo (`vX.Y — amélioration continue`), tester, committer.

## ✅ Fait

- [x] **v1 — Fond d'arène** dark fantasy pensé pour des combats auto
      infinis, en version boucle infinie + version web légère
- [x] **v1 — Équipe de 4 héros + 4 ennemis** style animé (cel shading),
      sprites transparents détourés (fond vert → PNG alpha)
- [x] **Poses d'attaque dessinées** pour les 8 personnages (`*-attack.png`),
      bascule idle → attaque à chaque frappe, attaques normales et ultimes
- [x] **UI de jeu** : cartes d'équipe (PV + jauge d'ultime violette), stage,
      or 🪙, XP/niveau, victoires, boutons Pause / Vitesse x1-x3 / Son
- [x] **Combat animé complet** : dash + images fantômes, boule de feu,
      flèche, rayon de soin, jet de flammes du dragon, orbe du démon,
      impacts, particules, slash, knockback, flash, combo 🔥, hit-stop,
      zoom caméra, barre de vie fantôme, braises d'ambiance
- [x] **Ultimes par héros** : Lame du Lion 🛡️, Pluie de Météores ☄️,
      Volée Perforante 🏹, Lumière Divine ✨ (+ sons WebAudio synthétisés)
- [x] **Boucle idle RPG** : 3 ennemis + BOSS par stage (points ●○○),
      ennemi doré ⭐ (x6 or), bonus tous les 5 stages
- [x] **Boutique d'améliorations** : Épées (+dégâts), Boucliers (+PV),
      Amulettes (+ult & soin), prix exponentiels
- [x] **Sauvegarde automatique** localStorage (or, stage, boutique, PV,
      quêtes, horodatage) + bouton Reset double-clic
- [x] **v4 — BOSS FINAL** 👑 tous les 5 stages (géant, x10 PV, x10 or,
      soigne l'équipe et remplit les ultimes à la victoire)
- [x] **v4 — Coffre cadeau** 🎁 toutes les 5 victoires (or / soin / ults)
- [x] **v4 — Quêtes** 🎯 affichées sous le stage, récompenses en or
- [x] **v4 — Gains hors ligne** 🌙 (or pendant l'absence, max 8 h)
- [x] **v4 — Plein écran** ⛶ et badge de version
- [x] **v5 — Zones** 🗺️ : le décor change tous les 10 stages
      (Crépuscule → Nuit Étoilée → Donjon de Lave → Désert d'Aube →
      Plaines de Neige, en boucle), bannière à chaque nouvelle zone
- [x] **v5 — Équipement par héros** : 4 boutons dans la boutique,
      chaque héros gagne +15% de puissance personnelle par niveau
      (soin inclus pour la prêtresse)
- [x] **v5 — Prestige** 🌟 : dès le stage 10, reboot contre des points
      permanents (+3% de dégâts chacun, pour toujours)
- [x] **v5 — Musique d'ambiance** 🎵 synthétisée en WebAudio
      (arpèges doux, bouton on/off, éteinte par défaut)
- [x] **v6 — Succès 🏆** : panneau dédié (bouton 🏆), 8 exploits
      débloqués automatiquement avec effet sonore et pluie d'étincelles
- [x] **v6 — Réglage qualité** ✨ : particules on/off sauvegardé,
      pour jouer fluide sur mobile
- [x] **v6 — Tutoriel contextuel** : bulle d'aide qui évolue avec la partie
      (« Achète ta première amélioration ! », « Tu peux PRESTIGE ! »…)
- [x] **v6 — Script d'amélioration continue** 🤖 `scripts/auto-continue.py` :
      boucle qui tourne tant que STOP n'est pas créé, vérifie le jeu,
      écrit NEXT-TASK.md (prochaine tâche) et AUTO-LOG.md (journal)
- [x] **v7 — Vrais fonds de zones générés** 🗺️ : 4 décors peints dédiés
      (Nuit Étoilée 🌌, Donjon de Lave 🌋, Désert d'Aube 🏜️,
      Plaines de Neige ❄️) en boucle infinie, fondu entre zones
- [x] **v7 — Mini-carte de progression** : fenêtre de 15 stages sous le
      stage actuel (★ = boss final, bord bleu = nouvelle zone)

## 🔜 À faire (prochaines salves, par priorité)

1. [ ] **Poses de mort / blessure** dessinées pour les 8 persos
   (chute + âme), en plus de la pose d'attaque
2. [ ] **Nouveaux ennemis par zone** : 1 ennemi thématique par zone
   (squelette de glace en neige, imp de lave en donjon…)
3. [ ] **Compagnon** : un petit pet qui flotte près de l'équipe,
   mord l'ennemi de temps en temps, améliorable
4. [ ] **Sets d'équipement** : bonus de set quand les 4 héros ont le
   même niveau d'équipement (pack équipe +20%)
5. [ ] **Équilibrage infini** : vérifier la courbe stage 20/50/100
   (PV, dégâts, coûts) pour que les stages restent battables à l'infini

## 📌 Règles de chaque salve

- Ne jamais casser la partie sauvegardée (migration douce des données)
- Tester la syntaxe JS (`node --check`) et les assets (HTTP 200) avant commit
- Mettre à jour ce fichier : cocher fait, ajouter les idées nouvelles
- Bumper la version affichée dans la démo (coin haut-droit)
- **Ne pas s'arrêter en demandant quoi faire : prendre la liste et continuer**
