# ODDSCORE — Fiche de 500 améliorations

> Objectif : rendre le jeu **plus fun**, **plus cool**, **plus clair et compréhensible**.
> Base de référence : commit `9ecbdd8` (refonte visuelle type bookmaker, cotes pré-match, marché buteur, visuel animé de match).
>
> **Légende**
> - Priorité : `P0` = à faire en premier (impact fort / fondation) · `P1` = important · `P2` = bonus
> - Effort : `S` = petit (≤ 1 j) · `M` = moyen (2–5 j) · `L` = gros (1–3 semaines)

## Sommaire

| # | Thème | Items | Plage |
|---|-------|------:|-------|
| 1 | Comprendre le jeu (onboarding, aide, pédagogie) | 30 | 1–30 |
| 2 | Interface, design & ergonomie | 50 | 31–80 |
| 3 | Fun & gamification | 50 | 81–130 |
| 4 | Paris, marchés & cotes | 60 | 131–190 |
| 5 | Simulation sportive & réalisme | 50 | 191–240 |
| 6 | Données, statistiques & visualisations | 40 | 241–280 |
| 7 | Compétitions, saisons & classements | 35 | 281–315 |
| 8 | Social, profils & communauté | 30 | 316–345 |
| 9 | Notifications, alertes & temps réel | 20 | 346–365 |
| 10 | Mobile & PWA | 20 | 366–385 |
| 11 | Accessibilité | 20 | 386–405 |
| 12 | Performance & architecture technique | 20 | 406–425 |
| 13 | Sécurité, fiabilité & conformité | 20 | 426–445 |
| 14 | Admin & back-office | 15 | 446–460 |
| 15 | Économie virtuelle, quêtes & récompenses | 20 | 461–480 |
| 16 | Contenu, narration & extras | 20 | 481–500 |
| | **TOTAL** | **500** | |

---

## 1. Comprendre le jeu (1–30)

1. **Bandeau « Comment ça marche »** — 3 étapes illustrées (choisir un match → cliquer une cote → miser) sur l'accueil. `P0·S`
2. **Visite guidée au premier lancement** — bulles sur les cotes, le ticket et le solde. `P0·M`
3. **Page `/aide` dédiée** — FAQ en accordéon avec recherche. `P0·S`
4. **Infobulles « ? » sur les termes** — combiné, cote, cashout, mise, gain net. `P1·S`
5. **Glossaire** — accessible depuis le footer, 30 termes expliqués simplement. `P1·S`
6. **Explication des cotes avec exemple chiffré** — « 2,50 × 10 € = 25 € de gain ». `P0·S`
7. **Rappel « Virtuel » permanent** — badge sur le solde + infobulle « € fictifs ». `P0·S`
8. **Page « État de la simulation »** — explique le temps réel 1:1 et les pauses. `P1·S`
9. **Expliquer un marché suspendu** — message type « Cote en cours de mise à jour, réessayez dans 3 s ». `P1·S`
10. **Messages de refus clairs** — solde insuffisant, marché fermé, doublon, match déjà commencé (traduits en français). `P0·S`
11. **Récapitulatif avant validation** — popover « Vous misez 10 € à 2,40 → gain possible 24 € ». `P1·S`
12. **« Pourquoi ma cote a changé ? »** — lien depuis l'historique vers une explication simple. `P1·S`
13. **Compte démo expliqué** — bouton « Essayer avec le compte démo » qui préremplit `demo/demo1234`. `P0·S`
14. **Bandeau de session** — « Connecté en tant que demo · solde virtuel ». `P1·S`
15. **Explication du cashout** — mini-schéma « valeur actuelle = mise × (probabilité maintenant / probabilité au pari) − marge ». `P1·M`
16. **État vide du ticket enrichi** — déjà « 🤞 Place un nouveau pari » → ajouter bouton « Voir un exemple ». `P2·S`
17. **Page « Premiers pas »** pour les nouveaux comptes (3 défis à cocher). `P1·M`
18. **FAQ contextuelle** — bouton « Aide sur cette page » avec les 5 questions les plus posées. `P2·S`
19. **Micro-copies 100 % français** — supprimer les anglicismes techniques visibles (« Over/Under » → « Plus/Moins »). `P1·S`
20. **Légende des icônes** — étoile = favori, 📺 = direct, ↑↓ = cote en mouvement. `P2·S`
21. **Infobulles des états de match** — Programmé / En direct / Mi-temps / Pause / Terminé. `P1·S`
22. **Règlement expliqué** — « Votre pari est réglé à la fin du match (ou au cashout) ». `P1·S`
23. **Annonce « prochaine mise à jour des cotes »** — « Cotes actualisées toutes les secondes ». `P2·S`
24. **Indicateur de connexion temps réel** — pastille 🟢 « Live connecté » / 🔴 « reconnexion… ». `P0·S`
25. **Page 404 utile** — liens vers l'accueil, le direct et les paris. `P1·S`
26. **Erreurs réseau explicites** — « Le serveur ne répond pas, réessayer ? » + bouton. `P1·S`
27. **Schéma simple vs combiné** — visuel dans le ticket. `P1·S`
28. **Afficher le gain net** (hors mise) à côté du gain potentiel. `P1·S`
29. **Journal des nouveautés** — « Quoi de neuf » pour signaler les changements de règles/cotes. `P2·S`
30. **Liens « En savoir plus »** — depuis chaque écran vers la section d'aide correspondante. `P2·S`

## 2. Interface, design & ergonomie (31–80)

31. **Squelettes de chargement (skeletons)** à la place des textes « Chargement… ». `P1·S`
32. **États vides illustrés** sur toutes les pages (icône + message + action). `P1·S`
33. **Transitions douces** entre pages (fade/slide, respecte reduced-motion). `P1·S`
34. **Animation d'ajout au ticket** — la cote pulse en jaune et le compteur rebondit. `P1·S`
35. **Compteur sur le bouton panier mobile** — animation de rebond à chaque ajout. `P1·S`
36. **Barre collante mobile** — cote totale + bouton « Parier » toujours visibles. `P0·M`
37. **Mode densité** — compact / confortable (mémorisé). `P2·M`
38. **Tris des matchs** — heure, compétition, popularité, cote. `P1·S`
39. **Filtres temporels** — En direct / Aujourd'hui / Demain / Cette semaine. `P1·S`
40. **En-têtes de jour collants** dans les listes de matchs. `P2·S`
41. **Sélecteur de date horizontal** (calendrier à défilement). `P1·M`
42. **Section Favoris** dédiée en tête de liste. `P1·S`
43. **Recherche interne à la page** avec raccourci `/`. `P2·S`
44. **Vrai bouton retour** sur la page match + historique du fil d'Ariane. `P1·S`
45. **Fil d'Ariane** — Accueil › Football › Ligue des Champions › BAR vs INT. `P1·S`
46. **Barre de sports secondaire sur mobile** (pills scrollables). `P1·S`
47. **Harmoniser l'alignement** des blocs matchs (grille 12 colonnes). `P1·M`
48. **Zones cliquables ≥ 44 px** partout. `P0·S`
49. **Flèches ▲▼ de variation** sur les boutons de cote. `P1·S`
50. **Flash vert/rouge** quand une cote change (discret, < 1 s). `P1·S`
51. **Style unique des cotes suspendues** (grisées + cadenas). `P1·S`
52. **Badge « Nouveau »** sur les matchs ajoutés récemment. `P2·S`
53. **Accent discret par sport** (bordure latérale colorée). `P1·S`
54. **Meilleure hiérarchie page match** — scoreboard > cotes > stats > événements. `P1·M`
55. **Score en très grand** sur la page match (lisibilité TV). `P1·S`
56. **Onglets page match** défilants avec dégradé de débordement. `P2·S`
57. **Mode focus** — panneau latéral repliable pour agrandir la liste. `P2·S`
58. **Nettoyer bordures/ombres redondantes** (audit visuel). `P2·S`
59. **Tokens CSS** (`--red`, `--yellow`, `--navy`) — arrêter les couleurs codées en dur. `P1·M`
60. **Dégradé subtil** derrière le header du match. `P2·S`
61. **Badge « Démo »** sur le compte de démonstration. `P2·S`
62. **Numéro de ticket lisible** — `#2025-00042` au lieu de `#42`. `P2·S`
63. **Pagination / scroll infini** sur « Mes paris ». `P1·M`
64. **Filtres de paris** par sport et par période. `P1·S`
65. **Vue tableau compacte** des matchs (option d'affichage). `P2·M`
66. **Mode « mur de cotes »** — grille dense de tous les matchs (comme un terminal). `P2·M`
67. **Thème sombre optionnel** (toggle clair/sombre mémorisé). `P1·M`
68. **Contraste du texte** blanc cassé sur navy revu (AA). `P1·S`
69. **`prefers-reduced-motion`** respecté sur toutes les animations. `P1·S`
70. **État hors ligne propre** avec bandeau et mise en cache. `P1·M`
71. **Squelette de la sidebar** pendant le chargement des compétitions. `P2·S`
72. **Mise en page stable** 1440 → 1920 px (max-width + centrage). `P1·S`
73. **Footer en 3 colonnes** — liens utiles / aide / mentions. `P2·S`
74. **Logos cohérents** — tailles normalisées + lazy loading. `P1·S`
75. **Badge « Cotes d'ouverture »** sur les matchs programmés. `P2·S`
76. **Fraîcheur des données** — « mis à jour il y a 2 s ». `P2·S`
77. **Animation de but** en page match (confettis légers, activable). `P2·S`
78. **Zoom de la patinoire** (molette/plein écran). `P2·M`
79. **Mode plein écran cinématique** du visuel de match. `P2·M`
80. **Header mobile compacté** — logo, solde, panier uniquement. `P1·S`

## 3. Fun & gamification (81–130)

81. **Quêtes quotidiennes** — 3 missions par jour (parier sur 3 matchs, 1 pari live gagnant…). `P1·M`
82. **Série de connexion (streak)** avec bonus virtuel progressif. `P1·M`
83. **Succès / badges** — premier pari, premier combiné gagnant, 5 bons pronos, etc. `P0·M`
84. **Niveaux d'expérience** et déblocages cosmétiques. `P1·M`
85. **Classement hebdomadaire et mensuel** (en plus du général). `P1·M`
86. **Ligues privées** entre amis avec code d'invitation. `P1·L`
87. **Roue quotidienne** de bonus virtuel (1 tour/jour). `P2·M`
88. **Missions live** — « parier sur un match en cours depuis plus de 10 min ». `P2·M`
89. **Défi du jour** — un match, un prono, un badge. `P1·M`
90. **Pronostic gratuit hebdomadaire** (free bet virtuel). `P1·M`
91. **Bonus de parrainage virtuel** — lien d'invitation dans le profil. `P2·M`
92. **Cartes joueurs à collectionner** — obtenues quand un buteur marque. `P2·L`
93. **XP par action** — pari, cashout, connexion, déblocage de thèmes. `P1·M`
94. **Notification « presque gagné »** — message fun quand une sélection perd de peu. `P2·S`
95. **Réactions emoji en direct** sur un match. `P2·M`
96. **Sondage communautaire** — « Qui va gagner ? » avant le coup d'envoi. `P1·M`
97. **Mur de commentaires live** par match (modéré). `P2·L`
98. **Buzzer « GOAL ! »** — overlay animé + vibration en live. `P1·S`
99. **Mode supporters** — choisir son équipe favorite et la suivre partout. `P1·M`
100. **Encart « Mon équipe »** sur l'accueil (prochain match, résultats). `P2·M`
101. **Trophées virtuels** affichés dans le profil. `P1·S`
102. **Cartes stats partageables** (format story, téléchargeables en PNG). `P2·M`
103. **Mini-jeu « devine le score exact »** avant le coup d'envoi (sans mise). `P1·M`
104. **Tournoi à élimination entre utilisateurs** (simulation). `P2·L`
105. **Duel amical** — parier l'un contre l'autre en virtuel. `P2·L`
106. **Cashback virtuel 1 %** sur certaines pertes (promo). `P2·M`
107. **Assurance pari** (option payée en virtuel). `P2·M`
108. **Cote boostée aléatoire du jour** (« +10 % sur un pari simple »). `P1·M`
109. **Roue « cote ×1,1 »** sur un pari simple. `P2·M`
110. **Score de fun personnel** avec titre évolutif. `P2·M`
111. **Titres façon jeu vidéo** — « Le Visionnaire », « L'Intrépide », « Le Roi du Live ». `P1·S`
112. **Cartes de profil animées** (bannière + avatar). `P2·M`
113. **Confettis** à chaque pari gagné. `P1·S`
114. **Sons optionnels** — but, buzzer, victoire (bouton mute). `P2·S`
115. **Palmarès de paliers** — 10e, 50e, 100e pari → récompenses. `P2·S`
116. **Mission « diversifier »** — parier sur 3 sports différents. `P2·S`
117. **Mission « live »** — 2 paris en direct dans la semaine. `P2·S`
118. **Collection « cartes de stade »** (visuels des enceintes). `P2·L`
119. **Barre de progression XP** dans la navbar. `P1·S`
120. **Historique des badges** avec dates d'obtention. `P2·S`
121. **« Prophète du jour »** — meilleur pronostiqueur quotidien. `P2·M`
122. **Classement « night owls »** — les parieurs de la nuit. `P2·M`
123. **Jetons (2e monnaie)** gagnés en jouant, pour la boutique cosmétique. `P2·L`
124. **Boutique cosmétique** — thèmes, bannières, avatars. `P2·L`
125. **Bannières de profil** personnalisables. `P2·M`
126. **Emojis d'équipe** dans les discussions. `P2·S`
127. **Mode spectateur « caméra TV »** (overlay score + commentaire). `P2·L`
128. **Replay de la timeline** après match. `P2·M`
129. **« Moments forts »** — résumé 3 lignes généré en fin de match. `P1·M`
130. **Badge anniversaire** de compte. `P2·S`

## 4. Paris, marchés & cotes (131–190)

131. **Pari système** (Trixie, Yankee, Lucky 15) en plus du simple/combiné. `P2·L`
132. **Pari à la cote d'ouverture** (prise de cote pré-match). `P2·M`
133. **Cotes boostées** administrables / aléatoires. `P1·M`
134. **Free bet** utilisable sur un pari simple. `P1·M`
135. **Remboursé si prolongations** (option marché). `P2·M`
136. **Handicap européen et asiatique** (football/basket). `P2·M`
137. **Marchés mi-temps** — 1X2 1re période, plus/moins 1re période. `P1·M`
138. **« Les deux équipes marquent en 1re mi-temps »**. `P2·S`
139. **Total corners / total cartons** (football). `P2·M`
140. **« Un joueur reçoit un carton »** (football). `P2·M`
141. **Market « Clean sheet »** (gardien invaincu). `P2·S`
142. **« Remontada »** — équipe menée qui gagne. `P2·M`
143. **« Prochain but »** en live. `P1·M`
144. **Score exact live** (marché dynamique). `P1·M`
145. **Totaux par période** — total 3e tiers (NHL), total 4e quart-temps (NBA). `P2·M`
146. **« Joueur > X points »** (basket). `P2·M`
147. **Top buteur du tournoi** (long terme). `P2·M`
148. **Vainqueur de la compétition (outright)**. `P1·M`
149. **Podium / top 2** (tennis). `P2·M`
150. **Nombre de sets** (tennis). `P1·S`
151. **Tie-break dans le set** (tennis). `P2·S`
152. **« Servir pour le match »** (tennis). `P2·M`
153. **« Double faute »** (tennis). `P2·S`
154. **Combiné avec un événement « sans risque »** (assurance intégrée). `P2·L`
155. **Limite de mise par pari** configurable admin. `P1·S`
156. **Validation en 2 clics** avec récapitulatif. `P1·S`
157. **Annulation du dernier pari** pendant 10 s (filet de sécurité). `P1·M`
158. **Mise min/max affichée** dans le ticket. `P1·S`
159. **Mises rapides** 1 €, 5 €, 10 €, 25 €, 50 €. `P1·S`
160. **Bouton « MAX »** qui met tout le solde. `P1·S`
161. **Historique de la cote d'un pari placé** (cote au clic vs actuelle). `P1·S`
162. **« Pari sur mesure »** — saisir un gain cible et calculer la mise. `P2·S`
163. **Calculatrice de combiné** avec exclusion d'une sélection. `P1·S`
164. **Comparateur simple vs combiné** (cote et gain). `P2·S`
165. **Suspension automatique 3 s** après un but (comme un vrai bookmaker). `P1·M`
166. **Variation des cotes affichée** (+0,10 / −0,05). `P1·S`
167. **Alerte « votre cote a bougé »** sur les sélections du ticket. `P1·S`
168. **Cashout partiel** (retirer une partie de la mise). `P2·L`
169. **Cashout de combiné** même avec une sélection perdue (si possible). `P2·M`
170. **Cashout automatique sur objectif** (prise de bénéfice). `P2·M`
171. **Historique des cashouts** dans Mes paris. `P1·S`
172. **Gain net / mise** affiché clairement. `P1·S`
173. **Cotes au format décimal / américain / fractionnaire** (préférence). `P2·S`
174. **Probabilité implicite (%)** sous chaque cote (option). `P1·S`
175. **Marge du bookmaker affichée** (transparence). `P2·S`
176. **Détecteur de « value bet »** (proba modèle vs cote). `P1·M`
177. **Cote figée 2 s** au clic pour les paris live. `P1·S`
178. **Alertes de seuil de cote** — « prévenez-moi si la cote dépasse 2,50 ». `P2·M`
179. **Alertes match** — but, fin de période, coup d'envoi. `P1·M`
180. **Panier persistant** entre sessions (localStorage). `P0·S`
181. **Synchronisation du panier entre onglets**. `P2·S`
182. **Multi-tickets** dans le panier. `P2·M`
183. **Rejouer un pari identique** en un clic. `P1·S`
184. **Dupliquer un ticket**. `P2·S`
185. **Cote totale et compteur en temps réel** dans le header. `P1·S`
186. **Vérification des cotes au moment de valider** (anti-drift). `P0·S`
187. **Indicateur « cote instable »** (variation rapide). `P2·S`
188. **Règle claire « 1 pari par match »** expliquée dans le ticket. `P1·S`
189. **Coach de pari** — conseil basé sur les stats du match. `P2·M`
190. **Raccourcis clavier** pour parier (1, X, 2 sur la page match). `P2·S`

## 5. Simulation sportive & réalisme (191–240)

191. **Commentaire texte en direct** par sport (templates variés). `P1·M`
192. **Graphique de momentum** (pression) sur la page match. `P1·M`
193. **Rotations / remplaçants** effectifs en basket et hockey. `P2·M`
194. **Fautes personnelles et éliminations** (6 fautes en NBA). `P2·M`
195. **Temps morts (NBA) et power-play (NHL)** simulés. `P2·M`
196. **Tirs au but** en cas d'égalité (coupes). `P1·M`
197. **Prolongations** pour les matchs à élimination. `P1·M`
198. **Avantage du terrain modulé** par affluence / ambiance. `P2·S`
199. **Forme et fatigue** à travers plusieurs matchs. `P1·M`
200. **Blessures** impactant les matchs suivants. `P2·M`
201. **Cartons → suspension** au match suivant. `P2·M`
202. **Gardien remplaçable** (NHL/football). `P2·S`
203. **Affichage clair des xG** (déjà calculés). `P1·S`
204. **Événements rares** — coup franc direct, retourné, erreur du gardien. `P2·S`
205. **Météo** (pluie/neige) qui influence le jeu. `P2·M`
206. **Temps additionnel** affiché clairement (déjà tiré au sort). `P1·S`
207. **Mercato virtuel simplifié** entre saisons. `P2·L`
208. **Compositions sur un terrain** (positions 11 titulaires visualisées). `P1·M`
209. **Cotes d'avant-saison** basées sur les effectifs. `P2·M`
210. **Sliders de réglage du moteur** côté admin. `P2·M`
211. **Vitesse de simulation réglable** (admin, tests uniquement). `P1·S`
212. **Mode accéléré de démonstration** (matchs de test). `P2·S`
213. **Tirs et tirs cadrés** cohérents avec les buts. `P1·S`
214. **Rebonds / passes décisives** cohérents en basket. `P1·S`
215. **Penalties / buts en supériorité** cohérents avec les pénalités. `P2·S`
216. **Possession cohérente** par sport. `P1·S`
217. **Statistiques par joueur persistées** (top buteurs, top scoreurs). `P1·M`
218. **Classement des buteurs de la saison**. `P1·M`
219. **Forme sur les 5 derniers matchs**. `P1·M`
220. **Head-to-head** entre deux équipes. `P2·M`
221. **Confrontations passées** dans la page match. `P2·M`
222. **Calendrier réaliste par journée**. `P1·M`
223. **Replanifier un match reporté** (admin). `P2·S`
224. **Simulation de tout un week-end** (batch admin). `P2·M`
225. **Play-offs de fin de saison**. `P2·L`
226. **Promotions / relégations virtuelles**. `P2·L`
227. **Transferts simples** entre saisons. `P2·L`
228. **Objectifs d'équipe** (top 4, maintien). `P2·M`
229. **Séries en cours** (clean sheets, win streaks). `P2·S`
230. **Confiance / moral** d'équipe. `P2·M`
231. **Latence de simulation ≤ 1 s** garantie par test. `P0·S`
232. **Rejouer un match pour analyse** (replay). `P2·M`
233. **Export JSON d'un état de match**. `P2·S`
234. **Panneau de debug** (admin). `P2·S`
235. **Journalisation des événements** de simulation. `P1·S`
236. **Rumeurs / actualités générées** (« X en pleine forme »). `P2·M`
237. **Commentaires dans les 5 langues**. `P2·M`
238. **Règles prolongations/tirs au but** alignées avec les marchés. `P1·M`
239. **Tests unitaires de règles** pour chaque moteur. `P0·M`
240. **Revoir les cotes des marchés dérivés** (double chance, BTTS) pour cohérence. `P1·S`

## 6. Données, statistiques & visualisations (241–280)

241. **Graphique de probabilité en direct** (courbes empilées). `P1·M`
242. **Courbe de cote par sélection** (multi-lignes). `P1·M`
243. **Heatmap des points par quart / période**. `P2·M`
244. **Radar de statistiques d'équipe**. `P2·M`
245. **Comparateur de forme** (5 derniers matchs). `P1·S`
246. **Tableau live des stats avancées**. `P1·S`
247. **Timeline visuelle des événements** (au lieu d'une liste). `P1·M`
248. **Graphique de momentum**. `P1·M`
249. **Page `/stats`** — statistiques globales du jeu. `P1·M`
250. **Filtres date / sport / compétition** sur les stats. `P1·S`
251. **Stats par utilisateur** — ROI, taux de réussite, plus gros gain. `P1·M`
252. **Graphique d'évolution du solde**. `P1·M`
253. **Répartition des mises par sport** (donut). `P2·M`
254. **Comparaison cote d'ouverture vs cote actuelle**. `P1·S`
255. **Précision du modèle** (score de Brier) pour les admins. `P2·S`
256. **Table de distribution des scores** (football). `P1·M`
257. **Pronostic du match** mis en avant (favori). `P1·S`
258. **Ticker de cotes** défilant. `P2·S`
259. **Statistiques « comme à la TV »** — possession, tirs, arrêts. `P1·S`
260. **Bilan hebdomadaire personnel** envoyé dans le profil. `P2·M`
261. **Marchés les plus joués** (classement). `P2·S`
262. **Tableau d'activité live** (nombre de paris en cours). `P2·S`
263. **Compteur global** de paris placés (fun). `P2·S`
264. **Top buteurs du match**. `P1·S`
265. **Temps restant estimé** par période. `P1·S`
266. **Temps de simulation écoulé**. `P2·S`
267. **Résumé automatique de fin de match** (3 lignes). `P1·M`
268. **« Faits marquants »** générés (top 3). `P2·M`
269. **Suivi d'un pari en live** (icône + progression). `P1·M`
270. **Export PDF d'un ticket**. `P2·M`
271. **Export CSV des stats**. `P1·S`
272. **Stats des joueurs** (buteurs, passeurs, points). `P1·M`
273. **Streaks & records** (plus longue série). `P2·S`
274. **Statistiques par compétition**. `P1·S`
275. **Comparateur de cotes entre marchés** du même match. `P2·S`
276. **Indicateur « value »** (proba modèle vs cote). `P1·M`
277. **Historique de réussite par marché**. `P2·S`
278. **Graphique de probabilité 1X2** en direct. `P1·M`
279. **Stats de cashout** (nombre, valeur moyenne). `P2·S`
280. **Tableau de bord « Mon activité »**. `P2·M`

## 7. Compétitions, saisons & classements (281–315)

281. **Saison structurée** (journées, classement par points). `P1·L`
282. **Tableau de classement de ligue** (points, différence). `P1·M`
283. **Play-offs automatiques** en fin de saison. `P2·L`
284. **Coupes à élimination** (format knockout). `P2·L`
285. **Multi-compétitions cohérentes** (calendrier partagé). `P1·M`
286. **Vainqueur mis en avant** sur l'accueil. `P2·S`
287. **Statistiques de compétition** (meilleures attaques, défenses). `P2·M`
288. **Meilleurs buteurs / passeurs**. `P1·M`
289. **Trophées de saison** dans le profil. `P2·S`
290. **Calendrier complet de la saison**. `P1·M`
291. **Historique des saisons passées**. `P2·M`
292. **Base élargie** — plus d'équipes par sport. `P1·M`
293. **Nouveaux sports** — rugby, handball, baseball. `P2·L`
294. **Nouveaux tournois** — Wimbledon, Roland-Garros. `P2·L`
295. **ODDSCORE Cup** — tournoi à élimination multi-sports. `P2·L`
296. **Classement des utilisateurs par saison**. `P1·M`
297. **Fusion des classements** (général, saison, semaine). `P1·S`
298. **Statistiques d'équipe par saison**. `P1·M`
299. **Journal des transferts**. `P2·M`
300. **Fiche de présentation des compétitions** (règlement, format). `P1·S`
301. **Filtres multi-compétitions**. `P1·S`
302. **Notification de début de saison**. `P2·S`
303. **« Match de la semaine »** mis en avant. `P2·S`
304. **Événements spéciaux** (derby, clasico). `P2·M`
305. **Classement par ligue privée**. `P2·M`
306. **Règles de classement expliquées**. `P1·S`
307. **Barème de points** (victoire/nul) paramétrable. `P2·S`
308. **Simulation hors-saison** (aménagements). `P2·M`
309. **Génération auto du calendrier** au changement de saison. `P1·M`
310. **Import CSV** des équipes/compétitions (admin). `P2·M`
311. **Nettoyage des anciennes saisons**. `P2·S`
312. **Vainqueur du championnat affiché** en home. `P2·S`
313. **Stats « depuis le début de la saison »**. `P1·S`
314. **Écran dédié `/competition/:id`**. `P1·M`
315. **Cotes de vainqueur final (outright)**. `P2·M`

## 8. Social, profils & communauté (316–345)

316. **Profil public** (pseudo, niveau, badges). `P1·M`
317. **Avatar personnalisable**. `P2·M`
318. **Suivre d'autres joueurs**. `P2·M`
319. **Flux d'activité des joueurs suivis**. `P2·M`
320. **Groupes / ligues privées**. `P1·L`
321. **Code d'invitation à partager**. `P1·S`
322. **Classement entre amis**. `P1·M`
323. **Commentaires sur les matchs** (modérés). `P2·L`
324. **Réactions aux paris**. `P2·S`
325. **Partage de ticket** (image générée ou lien). `P1·M`
326. **« Copier le ticket »** dans le presse-papiers. `P2·S`
327. **Chat de ligue**. `P2·L`
328. **Mode spectateur** (regarder sans parier). `P1·S`
329. **Salles de discussion par match**. `P2·L`
330. **Émotes personnalisées**. `P2·S`
331. **Badges de soutien à son équipe**. `P2·S`
332. **Rivalités amusantes** (classement des supporters). `P2·M`
333. **Classement de popularité des équipes**. `P2·S`
334. **Sondages avant-match**. `P1·M`
335. **« Sondage du jour »** sur l'accueil. `P2·S`
336. **Système de réputation**. `P2·M`
337. **Signalements et modération**. `P1·M`
338. **Historique public des paris** (opt-in). `P2·M`
339. **Défis entre joueurs**. `P2·M`
340. **Tournois privés**. `P2·L`
341. **Événements communautaires**. `P2·M`
342. **Notifications sociales**. `P2·S`
343. **Page « Découvrir des joueurs »**. `P2·S`
344. **Statistiques de communauté**. `P2·S`
345. **Célébration d'anniversaire de compte**. `P2·S`

## 9. Notifications, alertes & temps réel (346–365)

346. **Toasts pour les événements clés** (but, fin de période). `P0·S`
347. **Centre de notifications** (cloche + liste). `P1·M`
348. **Alertes de seuil de cote**. `P2·M`
349. **Rappel de début de match** (5 min avant). `P1·M`
350. **Notification de fin de match** pour les paris en cours. `P1·M`
351. **Web Push** via service worker. `P2·L`
352. **Notifications in-app** non intrusives. `P1·S`
353. **Son + vibration** optionnels. `P2·S`
354. **Historique des notifications**. `P2·S`
355. **Préférences de notifications** par type. `P1·M`
356. **Indicateur de reconnexion socket**. `P1·S`
357. **Reconnexion automatique** avec reprise d'état. `P1·M`
358. **Notification « pari gagné »** avec animation. `P1·S`
359. **Notification « cashout disponible »**. `P1·S`
360. **Décompte avant coup d'envoi**. `P1·S`
361. **Ticker d'information live**. `P2·S`
362. **Bandeau d'info en direct** (pause simulation, maintenance). `P1·S`
363. **Alertes admin** (simulation en pause, match bloqué). `P1·S`
364. **Alertes de sécurité** (nouvelle connexion, mot de passe modifié). `P2·S`
365. **Digest hebdomadaire** (résumé dans le profil, email fictif). `P2·M`

## 10. Mobile & PWA (366–385)

366. **Manifest PWA + icônes** (installable). `P1·M`
367. **Service worker** (coquille hors ligne). `P1·M`
368. **Invite « Ajouter à l'écran d'accueil »**. `P2·S`
369. **Barre d'action basse** sur mobile (Accueil, Live, Paris, Profil). `P1·M`
370. **Ticket en bottom-sheet** amélioré (déjà présent, à peaufiner). `P1·S`
371. **Barre collante « cote totale »** sur mobile. `P0·M`
372. **Cibles tactiles ≥ 44 px** vérifiées. `P0·S`
373. **Onglets scrollables horizontalement**. `P1·S`
374. **Mode paysage** optimisé pour le visuel de match. `P2·S`
375. **Vibration API** sur le bouton GOAL. `P2·S`
376. **Chargement différé des images** sur mobile. `P1·S`
377. **Safe areas** (encoche, barre gestuelle). `P1·S`
378. **Clavier numérique** pour la mise (`inputmode="decimal"`). `P1·S`
379. **Éviter le zoom auto iOS** sur les champs. `P1·S`
380. **Test sur 320 px de large**. `P1·S`
381. **Mode économie de batterie** (moins d'animations). `P2·S`
382. **Pull-to-refresh**. `P2·S`
383. **Navigation par balayage** entre onglets. `P2·M`
384. **Push notifications** (déjà listé) côté mobile. `P2·L`
385. **Démarrage instantané** (app shell). `P1·M`

## 11. Accessibilité (386–405)

386. **Audit axe / Lighthouse** et correction des points bloquants. `P0·M`
387. **Contrastes AA** sur tout le thème clair. `P0·S`
388. **Navigation clavier** complète (tab, entrée, échap). `P1·S`
389. **Focus visible** sur tous les éléments interactifs. `P1·S`
390. **Rôles ARIA** corrects sur les onglets (`tablist`, `tab`, `tabpanel`). `P1·S`
391. **ARIA-live** pour les scores et changements de cote. `P1·S`
392. **Alt text des logos** d'équipes. `P1·S`
393. **Libellés complets** sur les boutons de cote pour lecteurs d'écran. `P1·S`
394. **`prefers-reduced-motion`** respecté partout. `P1·S`
395. **Taille de police ajustable**. `P2·S`
396. **Mode daltonien** (motifs en plus des couleurs). `P2·M`
397. **Ne jamais coder l'information par la couleur seule**. `P1·S`
398. **Messages d'erreur liés aux champs** (`aria-describedby`). `P1·S`
399. **`lang="fr"`** sur toutes les pages. `P1·S`
400. **Lien d'évitement** (« Aller au contenu »). `P2·S`
401. **Mode contraste élevé**. `P2·M`
402. **Pas de clignotement > 3 Hz** (WCAG). `P1·S`
403. **Test lecteur d'écran** (VoiceOver / TalkBack). `P1·M`
404. **Alternatives aux animations** (texte équivalent). `P2·S`
405. **Guide a11y** pour les contributeurs. `P2·S`

## 12. Performance & architecture technique (406–425)

406. **Cache HTTP des assets** (hash + long max-age). `P1·S`
407. **Compression gzip/brotli** côté serveur. `P1·S`
408. **Découpage du bundle par route** (code splitting). `P1·M`
409. **Chargement paresseux des pages** (`React.lazy`). `P1·S`
410. **Index SQLite** sur `odds_history`, `bet_selections(match_id)`. `P1·S`
411. **Supprimer les requêtes N+1** dans `getPrimaryMarket`/`getExtraMarkets`. `P0·M`
412. **Pagination de l'API** (matchs, paris, événements). `P1·M`
413. **ETag / Cache-Control** sur les lectures publiques. `P2·M`
414. **Sauvegarde automatique planifiée** de SQLite. `P1·S`
415. **Logs structurés** (JSON). `P1·S`
416. **Endpoint `/api/metrics`** (latence, connexions, ticks). `P2·S`
417. **Healthcheck enrichi** (DB, simulation, socket). `P1·S`
418. **Rate limiting global** (en plus de l'auth). `P1·S`
419. **Compression des payloads socket** (événements). `P2·S`
420. **Virtualisation des longues listes** (paris, événements). `P2·M`
421. **Debounce de la recherche**. `P1·S` *(déjà 180 ms)*
422. **Mémoïsation React** (`memo`, `useMemo`) sur les listes chaudes. `P1·S`
423. **Tests de charge** (k6 ou script Node). `P2·M`
424. **Nettoyage périodique** des vieux matchs/événements. `P2·S`
425. **Mode maintenance** (503 propre + page). `P2·S`

## 13. Sécurité, fiabilité & conformité (426–445)

426. **Helmet / en-têtes CSP** complets. `P1·S`
427. **Validation Zod sur toutes les routes**. `P0·M` *(partiel : bets, auth)*
428. **Verrouillage progressif après échecs de connexion**. `P1·S`
429. **Rotation du secret JWT** (procédure documentée). `P2·S`
430. **Refresh tokens** (sessions longues plus sûres). `P2·M`
431. **2FA pour les admins**. `P2·L`
432. **Journal d'audit complet** (toutes les mutations admin). `P1·S`
433. **CSP stricte** (pas d'inline non maîtrisé). `P1·S`
434. **HTTPS derrière reverse proxy** (doc + config). `P1·S`
435. **CORS whitelist via env** (déjà fait). `P0·S`
436. **Protection CSRF** si passage aux cookies. `P2·S`
437. **Sanitisation des entrées** (noms d'équipes, notes admin). `P1·S`
438. **`.env.example`** documenté. `P1·S`
439. **Rotation des logs**. `P2·S`
440. **Scan de dépendances** (`npm audit` en CI). `P1·S`
441. **Gestion des secrets en prod** (pas de secret dans l'image Docker). `P1·S`
442. **Test de restauration** de sauvegarde. `P2·S`
443. **Healthcheck Docker** (`HEALTHCHECK`). `P1·S`
444. **Anti-spam paris** (limite de paris/minute). `P1·S`
445. **Mentions légales « jeu fictif »** claires et accessibles. `P0·S`

## 14. Admin & back-office (446–460)

446. **Dashboard admin avec graphiques** (volume, joueurs, matchs). `P1·M`
447. **Gestion des utilisateurs** — bannir, réinitialiser le mot de passe. `P1·M`
448. **UI de gestion des cotes manuelles** (l'API existe déjà). `P1·M`
449. **UI de gestion équipes / joueurs / compétitions**. `P1·M`
450. **Import CSV** de données. `P2·M`
451. **Journal de simulation** consultable. `P2·S`
452. **Contrôle de la vitesse de simulation**. `P1·S`
453. **Vue « matchs bloqués »** avec relance. `P1·S`
454. **Historique des actions admin** (audit déjà là). `P1·S`
455. **Alertes d'anomalies** (cotes aberrantes, marchés vides). `P2·S`
456. **Rôles granulaires** (modérateur, opérateur). `P2·M`
457. **Mode maintenance** activable. `P2·S`
458. **Sauvegardes** (déjà) + téléchargement. `P1·S`
459. **Purge** (déjà) + planification. `P1·S`
460. **Statistiques d'utilisation** des fonctionnalités. `P2·S`

## 15. Économie virtuelle, quêtes & récompenses (461–480)

461. **Solde initial configurable** par l'admin. `P1·S`
462. **Boutique cosmétique** (thèmes, bannières). `P2·L`
463. **Monnaie secondaire (jetons)** gagnés en jouant. `P2·L`
464. **Récompense quotidienne** de connexion. `P1·S`
465. **Recharge hebdomadaire** si le solde tombe à zéro. `P1·S`
466. **Cashback** sur pertes éligibles. `P2·M`
467. **Free bets** (déjà listé) avec solde séparé. `P1·M`
468. **Missions** (quotidiennes/hebdo) avec récompenses. `P1·M`
469. **Niveau & XP** (déjà listé). `P1·M`
470. **Prestige** (reset volontaire contre cosmétiques). `P2·M`
471. **Contrôle de l'inflation** (puits de monnaie virtuelle). `P2·S`
472. **Historique des récompenses** dans le profil. `P2·S`
473. **Codes promo virtuels**. `P2·S`
474. **Événements saisonniers** (Halloween, Noël). `P2·M`
475. **Calendrier de l'Avent** en décembre. `P2·S`
476. **Tournois avec frais d'inscription virtuels**. `P2·M`
477. **Frais de cashout** (déjà 5 %) affichés clairement. `P1·S`
478. **Plafond de gains quotidiens** (paramétrable). `P2·S`
479. **Anti-abus multi-compte** (détection simple). `P2·M`
480. **Statistiques économiques** (masse monétaire, volume). `P1·S`

## 16. Contenu, narration & extras (481–500)

481. **Commentaires audio (TTS)** optionnels en live. `P2·L`
482. **Musique d'ambiance** désactivable. `P2·S`
483. **Habillage TV** (overlay score façon diffusion). `P1·M`
484. **Mini-reportage de fin de match** (3 lignes + note). `P2·M`
485. **Chroniques automatiques** de la saison. `P2·M`
486. **« La minute stats »** sur l'accueil. `P2·S`
487. **Photos des joueurs** (CDN) dans les compos et cartes. `P2·M`
488. **Cartes de joueur** (note, poste, stats). `P2·M`
489. **Quiz entre les matchs**. `P2·M`
490. **Mode carrière** (manager virtuel). `P2·L`
491. **Fantasy league** virtuelle. `P2·L`
492. **Pronostics d'« experts IA »** affichés avant-match. `P2·M`
493. **Easter eggs** (messages cachés, clins d'œil). `P2·S`
494. **Thème nuit** (déjà listé en 67). `P1·M`
495. **Effets météo visuels** dans le visuel de match. `P2·M`
496. **Animation de stade** (foule, lumières). `P2·M`
497. **Mascotte ODDSCORE** (personnage récurrent). `P2·M`
498. **Messages d'encouragement aléatoires** dans le ticket vide. `P2·S`
499. **Livre des records** (plus gros gain, plus longue série). `P2·M`
500. **Page « À propos »** (projet, techno, avertissement jeu fictif). `P1·S`

---

## Top 25 à faire en premier (impact maximal / effort raisonnable)

| Rang | # | Amélioration | Pourquoi |
|---:|--:|--------------|----------|
| 1 | 180 | Panier persistant (localStorage) | On ne perd plus sa sélection en changeant de page |
| 2 | 36/371 | Barre collante mobile (cote totale + Parier) | Confort de jeu n°1 sur téléphone |
| 3 | 346 | Toasts événements clés (but, fin de période) | Le jeu « vit » |
| 4 | 1/2/6 | Comment ça marche + visite guidée + exemple de cote | Compréhension immédiate |
| 5 | 24 | Indicateur de connexion live | Rassure sur le temps réel |
| 6 | 9/10 | Messages clairs (marché suspendu, refus) | Moins de frustration |
| 7 | 411 | Suppression des requêtes N+1 | Fluidité de la liste des matchs |
| 8 | 34/35 | Animations d'ajout au ticket | Sensation de jeu |
| 9 | 48/372 | Zones cliquables 44 px | Utilisable sur mobile |
| 10 | 113 | Confettis sur pari gagné | Dopamine |
| 11 | 31/32 | Skeletons + états vides illustrés | Perception de qualité |
| 12 | 44 | Vrai bouton retour page match | Navigation naturelle |
| 13 | 165 | Suspension 3 s après un but | Réalisme bookmaker |
| 14 | 169/171 | Meilleur cashout + historique | Fonction clé du jeu |
| 15 | 39 | Filtres En direct / Aujourd'hui / Demain | Trouver un match vite |
| 16 | 45 | Fil d'Ariane | Orientation |
| 17 | 83 | Succès / badges | Objectifs |
| 18 | 99 | Mode supporters (équipe favorite) | Attachement |
| 19 | 351 | Web Push (chatouille) | Rétention |
| 20 | 282 | Classement de ligue (points) | Sens de la saison |
| 21 | 386/387 | Audit accessibilité + contrastes | Qualité pro |
| 22 | 445 | Mentions légales jeu fictif | Obligatoire |
| 23 | 427 | Zod sur toutes les routes | Robustesse |
| 24 | 247 | Timeline visuelle des événements | Plus lisible que la liste |
| 25 | 132/133 | Cote d'ouverture + cote boostée | Fun & stratégie |

## Proposition de lots (ordre de réalisation suggéré)

- **Lot 1 — Compréhension & confort (≈ 12 améliorations, 3–5 jours)** : #180, #36, #371, #346, #1, #6, #24, #9, #10, #48, #44, #31.
  Résultat : on comprend immédiatement, on ne perd plus son ticket, on sait si le live est connecté.
- **Lot 2 — Fun immédiat (≈ 15 améliorations, 1–2 semaines)** : #34, #35, #113, #77, #98, #83, #99, #100, #112, #114, #111, #89, #90, #108, #116.
  Résultat : gamification de base, badges, équipe favorite, animations.
- **Lot 3 — Paris & réalisme (≈ 12 améliorations, 2 semaines)** : #165, #166, #167, #169, #171, #163, #174, #160, #137, #143, #150, #315.
  Résultat : expérience de pari complète et crédible.
- **Lot 4 — Saison & classements (≈ 10 améliorations, 2–3 semaines)** : #281, #282, #288, #290, #296, #297, #314, #313, #298, #218.
  Résultat : le jeu a un début et une fin, on suit une saison.
- **Lot 5 — Qualité technique & accessibilité (≈ 15 améliorations, 1–2 semaines)** : #411, #410, #408, #386, #387, #389, #392, #393, #427, #445, #446, #411, #424, #438, #440.
  Résultat : rapide, accessible, robuste, pro.
- **Lot 6+ — Social, PWA, contenu (long terme)** : ligues privées, chat, PWA, fantasy, mode carrière, nouveaux sports.

## Quick wins (une demi-journée chacun, à piocher)

- #180 panier persistant · #24 pastille live · #34 pulse ticket · #48 zones 44 px · #44 bouton retour · #31 skeletons · #346 toasts · #39 filtres temporels · #45 fil d'Ariane · #177 flash de cote · #169 style des cotes suspendues · #162 gain net affiché · #163 « MAX » · #445 mentions légales · #500 page À propos.

---

*Document généré le 30 décembre 2026 — ODDSCORE, simulation sportive 100 % virtuelle.*
