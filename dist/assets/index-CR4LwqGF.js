(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const n of document.querySelectorAll('link[rel="modulepreload"]'))s(n);new MutationObserver(n=>{for(const d of n)if(d.type==="childList")for(const r of d.addedNodes)r.tagName==="LINK"&&r.rel==="modulepreload"&&s(r)}).observe(document,{childList:!0,subtree:!0});function a(n){const d={};return n.integrity&&(d.integrity=n.integrity),n.referrerPolicy&&(d.referrerPolicy=n.referrerPolicy),n.crossOrigin==="use-credentials"?d.credentials="include":n.crossOrigin==="anonymous"?d.credentials="omit":d.credentials="same-origin",d}function s(n){if(n.ep)return;n.ep=!0;const d=a(n);fetch(n.href,d)}})();const xe=[{id:"akira",name:"Akira",cls:"Guerrier",element:"Feu",rarity:"Épique",baseHp:420,baseAtk:62,baseDef:28,baseSpd:42,baseCrit:15,img:"/images/heroes/akira.png",color:"#ef4444",desc:"Guerrier du feu au cœur ardent. Ses lames enflammées ne connaissent pas de pitié.",skills:[{id:"akira-s1",name:"Frappe Ardente",desc:"Frappe de base",icon:"⚔️",mult:1,healMult:0,cost:0,cooldown:0},{id:"akira-s2",name:"Explosion de Flammes",desc:"1.8x dégâts",icon:"🔥",mult:1.8,healMult:0,cost:30,cooldown:3},{id:"akira-s3",name:"Jugement du Phénix",desc:"3.2x dégâts",icon:"🐦‍🔥",mult:3.2,healMult:0,cost:100,cooldown:0}]},{id:"luna",name:"Luna",cls:"Mage",element:"Eau",rarity:"Épique",baseHp:320,baseAtk:78,baseDef:18,baseSpd:38,baseCrit:20,img:"/images/heroes/luna.png",color:"#3b82f6",desc:"Mage des marées. Elle invoque la fureur des océans pour submerger ses ennemis.",skills:[{id:"luna-s1",name:"Trait des Marées",desc:"Frappe de base",icon:"💧",mult:1,healMult:0,cost:0,cooldown:0},{id:"luna-s2",name:"Vague Abyssale",desc:"1.9x dégâts",icon:"🌊",mult:1.9,healMult:0,cost:30,cooldown:3},{id:"luna-s3",name:"Tsunami Céleste",desc:"3.4x dégâts",icon:"🌀",mult:3.4,healMult:0,cost:100,cooldown:0}]},{id:"kael",name:"Kael",cls:"Ranger",element:"Vent",rarity:"Rare",baseHp:360,baseAtk:55,baseDef:22,baseSpd:68,baseCrit:25,img:"/images/heroes/kael.png",color:"#22c55e",desc:"Ranger libre comme le vent. Ses flèches frappent avant même qu'on le voie.",skills:[{id:"kael-s1",name:"Flèche Rapide",desc:"Frappe de base",icon:"🏹",mult:1,healMult:0,cost:0,cooldown:0},{id:"kael-s2",name:"Pluie de Lames",desc:"1.7x dégâts",icon:"🍃",mult:1.7,healMult:0,cost:30,cooldown:3},{id:"kael-s3",name:"Tempête de Sagittaire",desc:"3.0x dégâts",icon:"🎯",mult:3,healMult:0,cost:100,cooldown:0}]},{id:"seraphine",name:"Seraphine",cls:"Prêtre",element:"Lumière",rarity:"Épique",baseHp:380,baseAtk:48,baseDef:30,baseSpd:40,baseCrit:10,img:"/images/heroes/seraphine.png",color:"#facc15",desc:"Prêtresse de la lumière. Sa bénédiction soigne les alliés et brûle les ténèbres.",skills:[{id:"seraphine-s1",name:"Lumière Sacrée",desc:"Frappe de base",icon:"✨",mult:1,healMult:0,cost:0,cooldown:0},{id:"seraphine-s2",name:"Bénédiction",desc:"Soigne 2.2x ATK",icon:"💚",mult:0,healMult:2.2,cost:30,cooldown:3},{id:"seraphine-s3",name:"Miracle Céleste",desc:"Soigne 4.5x ATK",icon:"👼",mult:0,healMult:4.5,cost:100,cooldown:0}]},{id:"nyx",name:"Nyx",cls:"Assassin",element:"Ombre",rarity:"Légendaire",baseHp:300,baseAtk:85,baseDef:16,baseSpd:75,baseCrit:35,img:"/images/heroes/nyx.png",color:"#a855f7",desc:"Assassin de l'ombre. Un seul coup de ses lames et l'ennemi ne se relève plus.",skills:[{id:"nyx-s1",name:"Lame Fantôme",desc:"Frappe de base",icon:"🗡️",mult:1,healMult:0,cost:0,cooldown:0},{id:"nyx-s2",name:"Griffe de l'Abysse",desc:"2.0x dégâts",icon:"🌑",mult:2,healMult:0,cost:30,cooldown:3},{id:"nyx-s3",name:"Éclipse Mortelle",desc:"3.6x dégâts",icon:"💀",mult:3.6,healMult:0,cost:100,cooldown:0}]},{id:"rowan",name:"Rowan",cls:"Guerrier",element:"Terre",rarity:"Rare",baseHp:520,baseAtk:50,baseDef:42,baseSpd:30,baseCrit:10,img:"/images/heroes/rowan.png",color:"#b45309",desc:"Chevalier de la terre, muraille vivante. Aucune lame ne le fait plier.",skills:[{id:"rowan-s1",name:"Coup de Roche",desc:"Frappe de base",icon:"🪨",mult:1,healMult:0,cost:0,cooldown:0},{id:"rowan-s2",name:"Séisme",desc:"1.7x dégâts",icon:"🌍",mult:1.7,healMult:0,cost:30,cooldown:3},{id:"rowan-s3",name:"Colosse de Pierre",desc:"3.0x dégâts",icon:"🗿",mult:3,healMult:0,cost:100,cooldown:0}]},{id:"aria",name:"Aria",cls:"Mage",element:"Vent",rarity:"Épique",baseHp:330,baseAtk:74,baseDef:20,baseSpd:55,baseCrit:18,img:"/images/heroes/aria.png",color:"#2dd4bf",desc:"Mage du vent gracieuse. Ses sorts dansent avec les courants célestes.",skills:[{id:"aria-s1",name:"Souffle Zéphyr",desc:"Frappe de base",icon:"🌬️",mult:1,healMult:0,cost:0,cooldown:0},{id:"aria-s2",name:"Cyclone",desc:"1.8x dégâts",icon:"🌀",mult:1.8,healMult:0,cost:30,cooldown:3},{id:"aria-s3",name:"Ouragan Céleste",desc:"3.3x dégâts",icon:"🌪️",mult:3.3,healMult:0,cost:100,cooldown:0}]},{id:"dante",name:"Dante",cls:"Mage",element:"Feu",rarity:"Légendaire",baseHp:340,baseAtk:92,baseDef:18,baseSpd:45,baseCrit:22,img:"/images/heroes/dante.png",color:"#f97316",desc:"Pyromancien charismatique. Le feu obéit à sa seule volonté.",skills:[{id:"dante-s1",name:"Braise",desc:"Frappe de base",icon:"🔥",mult:1,healMult:0,cost:0,cooldown:0},{id:"dante-s2",name:"Pilier de Flammes",desc:"2.0x dégâts",icon:"🌋",mult:2,healMult:0,cost:30,cooldown:3},{id:"dante-s3",name:"Apocalypse",desc:"3.8x dégâts",icon:"☄️",mult:3.8,healMult:0,cost:100,cooldown:0}]},{id:"yuna",name:"Yuna",cls:"Prêtre",element:"Eau",rarity:"Rare",baseHp:400,baseAtk:52,baseDef:26,baseSpd:44,baseCrit:12,img:"/images/heroes/yuna.png",color:"#38bdf8",desc:"Prêtresse des eaux douces. Ses prières apaisent les blessures et les âmes.",skills:[{id:"yuna-s1",name:"Goutte Bénie",desc:"Frappe de base",icon:"💦",mult:1,healMult:0,cost:0,cooldown:0},{id:"yuna-s2",name:"Source Vitalis",desc:"Soigne 2.4x ATK",icon:"💙",mult:0,healMult:2.4,cost:30,cooldown:3},{id:"yuna-s3",name:"Baptême de Lumière",desc:"Soigne 4.8x ATK",icon:"🕊️",mult:0,healMult:4.8,cost:100,cooldown:0}]},{id:"zero",name:"Zero",cls:"Paladin",element:"Lumière",rarity:"Mythique",baseHp:560,baseAtk:72,baseDef:38,baseSpd:48,baseCrit:18,img:"/images/heroes/zero.png",color:"#eab308",desc:"Paladin légendaire, lame de la lumière. Sa seule présence repousse les ténèbres.",skills:[{id:"zero-s1",name:"Lame de Lumière",desc:"Frappe de base",icon:"⚔️",mult:1,healMult:0,cost:0,cooldown:0},{id:"zero-s2",name:"Châtiment Divin",desc:"2.1x dégâts",icon:"☀️",mult:2.1,healMult:0,cost:30,cooldown:3},{id:"zero-s3",name:"Jugement Final",desc:"4.2x dégâts",icon:"👑",mult:4.2,healMult:0,cost:100,cooldown:0}]}],ye=["akira","luna","kael","seraphine","nyx"],G=["rowan","aria","dante","yuna","zero"];function f(t){return xe.find(e=>e.id===t)}const k={Commun:"#9ca3af",Rare:"#3b82f6",Épique:"#a855f7",Légendaire:"#f59e0b",Mythique:"#ef4444"},J=[{id:"w1",name:"Épée de Fer",slot:"Arme",rarity:"Commun",atk:8,hp:0,def:0,spd:0,crit:0,icon:"🗡️",desc:"Une lame fiable pour débuter."},{id:"w2",name:"Lame d'Acier",slot:"Arme",rarity:"Rare",atk:18,hp:0,def:0,spd:0,crit:3,icon:"⚔️",desc:"Acier trempé, tranchant parfait."},{id:"w3",name:"Épée du Crépuscule",slot:"Arme",rarity:"Épique",atk:38,hp:0,def:0,spd:0,crit:6,icon:"🌆",desc:"Forgée dans la lumière du soir."},{id:"w4",name:"Lame du Dragon",slot:"Arme",rarity:"Légendaire",atk:75,hp:0,def:0,spd:0,crit:10,icon:"🐉",desc:"Une écaille de dragon dans la garde."},{id:"w5",name:"Excalibur",slot:"Arme",rarity:"Mythique",atk:140,hp:0,def:0,spd:0,crit:15,icon:"👑",desc:"La lame légendaire des rois."},{id:"a1",name:"Armure de Cuir",slot:"Armure",rarity:"Commun",atk:0,hp:60,def:6,spd:0,crit:0,icon:"🦺",desc:"Légère et résistante."},{id:"a2",name:"Cotte de Mailles",slot:"Armure",rarity:"Rare",atk:0,hp:140,def:14,spd:0,crit:0,icon:"🛡️",desc:"Des anneaux entrelacés solides."},{id:"a3",name:"Armure de Mithril",slot:"Armure",rarity:"Épique",atk:0,hp:300,def:28,spd:4,crit:0,icon:"✨",desc:"Mithril léger comme une plume."},{id:"a4",name:"Armure du Titan",slot:"Armure",rarity:"Légendaire",atk:0,hp:650,def:55,spd:0,crit:0,icon:"🗿",desc:"Forgée pour les géants."},{id:"a5",name:"Armure de l'Aube",slot:"Armure",rarity:"Mythique",atk:0,hp:1200,def:100,spd:8,crit:5,icon:"🌅",desc:"Bénie par le premier soleil."},{id:"c1",name:"Amulette de Bois",slot:"Accessoire",rarity:"Commun",atk:3,hp:30,def:2,spd:3,crit:2,icon:"📿",desc:"Un porte-bonheur simple."},{id:"c2",name:"Anneau de Vent",slot:"Accessoire",rarity:"Rare",atk:8,hp:60,def:4,spd:10,crit:4,icon:"💍",desc:"Le vent murmure à son porteur."},{id:"c3",name:"Collier de Saphir",slot:"Accessoire",rarity:"Épique",atk:16,hp:150,def:10,spd:6,crit:8,icon:"🔮",desc:"Un saphir qui pulse d'énergie."},{id:"c4",name:"Œil du Phénix",slot:"Accessoire",rarity:"Légendaire",atk:30,hp:300,def:18,spd:12,crit:14,icon:"👁️",desc:"Il voit la mort venir... et la refuse."},{id:"c5",name:"Cœur du Monde",slot:"Accessoire",rarity:"Mythique",atk:55,hp:600,def:35,spd:20,crit:20,icon:"💎",desc:"Le cœur battant de la planète."}],we=[{id:"art1",name:"Idole de Guerre",icon:"🗿",desc:"+10% ATK",atkPct:10,hpPct:0,defPct:0,critBonus:0},{id:"art2",name:"Cœur de Pierre",icon:"❤️",desc:"+15% HP",atkPct:0,hpPct:15,defPct:0,critBonus:0},{id:"art3",name:"Bouclier Runique",icon:"🛡️",desc:"+12% DEF",atkPct:0,hpPct:0,defPct:12,critBonus:0},{id:"art4",name:"Plume du Faucon",icon:"🪶",desc:"+8% CRIT",atkPct:0,hpPct:0,defPct:0,critBonus:8},{id:"art5",name:"Flamme Éternelle",icon:"🔥",desc:"+8% ATK, +8% HP",atkPct:8,hpPct:8,defPct:0,critBonus:0},{id:"art6",name:"Étoile Filante",icon:"⭐",desc:"+6% ATK, +6% DEF, +5% CRIT",atkPct:6,hpPct:0,defPct:6,critBonus:5}];function b(t){return J.find(e=>e.id===t)}function A(t){return we.find(e=>e.id===t)}function Y(t,e){const a={Commun:50,Rare:120,Épique:300,Légendaire:700,Mythique:1500}[e];return Math.round(a*Math.pow(1.45,t-1))}function $e(t){return 1+(t-1)*.12}const ke=[{id:"slime",name:"Slime",hp:90,atk:14,def:4,spd:20,xp:12,gold:15,icon:"🟢",color:"#22c55e"},{id:"goblin",name:"Gobelin",hp:120,atk:18,def:6,spd:35,xp:16,gold:22,icon:"👺",color:"#84cc16"},{id:"wolf",name:"Loup Sauvage",hp:140,atk:22,def:5,spd:55,xp:20,gold:18,icon:"🐺",color:"#6b7280"},{id:"skeleton",name:"Squelette",hp:170,atk:24,def:12,spd:30,xp:24,gold:30,icon:"💀",color:"#e5e7eb"},{id:"orc",name:"Orc",hp:260,atk:32,def:16,spd:25,xp:34,gold:45,icon:"👹",color:"#16a34a"},{id:"mage",name:"Mage Noir",hp:200,atk:42,def:10,spd:40,xp:40,gold:55,icon:"🧙",color:"#7c3aed"},{id:"golem",name:"Golem",hp:480,atk:38,def:30,spd:15,xp:55,gold:70,icon:"🗿",color:"#92400e"},{id:"vampire",name:"Vampire",hp:320,atk:52,def:18,spd:60,xp:65,gold:90,icon:"🧛",color:"#dc2626"},{id:"dragon",name:"Dragonnet",hp:700,atk:65,def:25,spd:45,xp:90,gold:130,icon:"🐲",color:"#f97316"},{id:"demon",name:"Démon",hp:550,atk:75,def:28,spd:50,xp:110,gold:160,icon:"😈",color:"#9333ea"},{id:"boss1",name:"Roi Gobelin",hp:900,atk:55,def:22,spd:35,xp:200,gold:350,icon:"👑",color:"#eab308",boss:!0},{id:"boss2",name:"Seigneur Orc",hp:1600,atk:75,def:32,spd:30,xp:350,gold:600,icon:"⚔️",color:"#16a34a",boss:!0},{id:"boss3",name:"Archimage",hp:2200,atk:100,def:35,spd:45,xp:500,gold:900,icon:"🔮",color:"#7c3aed",boss:!0},{id:"boss4",name:"Dragon Ancien",hp:3800,atk:120,def:45,spd:50,xp:800,gold:1500,icon:"🐉",color:"#f97316",boss:!0},{id:"boss5",name:"Seigneur Démon",hp:6e3,atk:150,def:55,spd:55,xp:1200,gold:2500,icon:"👹",color:"#dc2626",boss:!0}];function Z(t){return ke.find(e=>e.id===t)}const K=[{id:1,name:"Forêt d'Émeraude",stages:10,enemyPool:["slime","goblin","wolf"],bossId:"boss1",desc:"Les slimes et gobelins infestent la forêt."},{id:2,name:"Cryptes Oubliées",stages:10,enemyPool:["skeleton","goblin","wolf"],bossId:"boss2",desc:"Les morts ne reposent pas ici."},{id:3,name:"Montagnes de Fer",stages:10,enemyPool:["orc","golem","skeleton"],bossId:"boss2",desc:"Les orcs ont bâti une forteresse."},{id:4,name:"Tour du Mage Noir",stages:10,enemyPool:["mage","vampire","orc"],bossId:"boss3",desc:"La magie noire règne sur la tour."},{id:5,name:"Volcan de Braise",stages:10,enemyPool:["dragon","golem","demon"],bossId:"boss4",desc:"Le dragonnet garde le trésor du volcan."},{id:6,name:"Abysse Éternelle",stages:10,enemyPool:["demon","vampire","dragon"],bossId:"boss5",desc:"Le Seigneur Démon attend au fond de l'abysse."}];function R(t){const e=Math.min(Math.floor((t-1)/10),K.length-1);return K[e]}function Q(t){return(t-1)%10+1}function Me(t){return Q(t)===10}function W(t){return 1+(t-1)*.22}function F(t){return Math.round(80*Math.pow(t,1.6))}function q(t){return Math.round(60*Math.pow(t,1.55))}const ee="aetheria-idle-save-v1";function C(){return{playerLevel:1,playerXp:0,gold:200,gems:600,stage:1,maxStage:1,heroes:ye.map(t=>({defId:t,level:1,xp:0,equipped:{},artifacts:[]})),inventory:[],artifactsOwned:[],lastSeen:Date.now(),totalKills:0,totalGold:0,totalSummons:0,auto:!0,speed:1}}function Ae(){try{const t=localStorage.getItem(ee);if(!t)return C();const e=JSON.parse(t);return{...C(),...e}}catch{return C()}}function te(t){t.lastSeen=Date.now();try{localStorage.setItem(ee,JSON.stringify(t))}catch{}}function H(t){const e=f(t.defId),a=t.level,s=Math.round(e.baseHp*(1+(a-1)*.09)),n=Math.round(e.baseAtk*(1+(a-1)*.09)),d=Math.round(e.baseDef*(1+(a-1)*.09)),r=Math.round(e.baseSpd*(1+(a-1)*.015)),i=e.baseCrit;let o=0,l=0,c=0,u=0,w=0;for(const S of Object.values(t.equipped)){if(!S)continue;const g=Ie(t,S);if(!g)continue;const $=b(g.defId),P=$e(g.level);l+=Math.round($.atk*P),o+=Math.round($.hp*P),c+=Math.round($.def*P),u+=Math.round($.spd*P),w+=$.crit}let U=0,B=0,N=0,V=0;for(const S of t.artifacts){const g=A(S);U+=g.atkPct,B+=g.hpPct,N+=g.defPct,V+=g.critBonus}const be=s+o,he=n+l,ve=d+c;return{hp:Math.round(be*(1+B/100)),atk:Math.round(he*(1+U/100)),def:Math.round(ve*(1+N/100)),spd:r+u,crit:Math.min(100,i+w+V)}}function Ie(t,e){var a;return(a=window.__inventory)==null?void 0:a.find(s=>s.uid===e)}function ae(t){window.__inventory=t}function oe(t,e){t.playerXp+=e;let a=!1;for(;t.playerXp>=F(t.playerLevel);)t.playerXp-=F(t.playerLevel),t.playerLevel++,t.gems+=50,a=!0;return a}function D(t,e){t.xp+=e;let a=!1;for(;t.xp>=q(t.level);)t.xp-=q(t.level),t.level++,a=!0;return a}function se(t){return Math.round(40*Math.pow(t,1.7))}function X(){return Math.random().toString(36).slice(2,10)+Date.now().toString(36)}function Se(t){const e=Math.floor((Date.now()-t.lastSeen)/1e3);if(e<60)return{seconds:e,xp:0,gold:0,kills:0};const a=Math.floor(e/12),s=18+t.stage*4,n=20+t.stage*5;return{seconds:e,xp:Math.round(a*s*.5),gold:Math.round(a*n*.5),kills:a}}const _={Feu:"Terre",Terre:"Eau",Eau:"Feu",Lumière:"Ombre",Ombre:"Lumière"};function Pe(t,e){return!t||!e?1:_[t]===e?1.3:_[e]===t?.8:1}let qe=1;function Ce(){return{heroes:[],enemies:[],queue:[],queueIdx:0,round:1,status:"idle",log:[],floaters:[],attackerUid:null,targetUid:null,waitingForPlayer:!1,currentUid:null,rewards:null,isBossFight:!1}}function O(t,e){const a=W(t.stage),s=R(t.stage),n=Me(t.stage);e.heroes=t.heroes.map(r=>{const i=f(r.defId),o=H(r);return{uid:"h-"+r.defId,name:i.name,side:"hero",defId:r.defId,element:i.element,img:i.img,color:i.color,hp:o.hp,maxHp:o.hp,atk:o.atk,def:o.def,spd:o.spd,crit:o.crit,energy:0,maxEnergy:100,alive:!0,cooldowns:{}}});const d=[];if(n)d.push(s.bossId),d.push(s.enemyPool[Math.floor(Math.random()*s.enemyPool.length)]);else{const r=2+(Math.random()<.5?1:0);for(let i=0;i<r;i++)d.push(s.enemyPool[Math.floor(Math.random()*s.enemyPool.length)])}e.enemies=d.map((r,i)=>{const o=Z(r),l=Math.round(o.hp*a);return{uid:"e-"+i+"-"+r,name:o.name,side:"enemy",defId:r,element:null,img:null,color:o.color,icon:o.icon,hp:l,maxHp:l,atk:Math.round(o.atk*a),def:Math.round(o.def*a),spd:o.spd,crit:10,energy:0,maxEnergy:100,alive:!0,cooldowns:{},isBoss:o.boss}}),e.isBossFight=n,e.round=1,e.status="fighting",e.log=[n?`⚠️ BOSS : ${e.enemies[0].name} !`:`⚔️ Stage ${t.stage} — ${s.name}`],e.floaters=[],e.rewards=null,e.attackerUid=null,e.targetUid=null,e.waitingForPlayer=!1,ie(e)}function ie(t){const e=[...t.heroes,...t.enemies].filter(a=>a.alive);e.sort((a,s)=>s.spd-a.spd),t.queue=e.map(a=>a.uid),t.queueIdx=0}function ne(t,e){return[...t.heroes,...t.enemies].find(a=>a.uid===e)}function re(t){return t.enemies.filter(e=>e.alive)}function j(t){return t.heroes.filter(e=>e.alive)}function Te(t){const e=re(t);if(e.length!==0)return Math.random()<.7?[...e].sort((a,s)=>a.hp-s.hp)[0]:e[0]}function Fe(t){const e=j(t);if(e.length!==0)return Math.random()<.3?[...e].sort((a,s)=>a.hp)[0]:e[Math.floor(Math.random()*e.length)]}function de(t){const e=j(t);if(e.length!==0)return[...e].sort((a,s)=>a.hp/a.maxHp-s.hp/s.maxHp)[0]}function v(t,e){return!(t.energy<e.cost||(t.cooldowns[e.id]??0)>0)}function Le(t,e){const a=f(e.defId),[s,n,d]=a.skills;if(a.skills.some(i=>i.healMult>0)){const i=de(t),o=i&&i.hp/i.maxHp<.65;return o&&v(e,d)?d:o&&v(e,n)?n:v(e,d)?d:v(e,n)?n:s}return v(e,d)?d:v(e,n)?n:s}function le(t,e,a,s){t.floaters.push({id:qe++,targetUid:e,text:a,kind:s}),t.floaters.length>12&&t.floaters.shift()}function I(t,e){t.log.push(e),t.log.length>30&&t.log.shift()}function ce(t,e,a,s,n){const d=Math.random()*100<e.crit,r=Pe(e.element,a.element),i=100/(100+a.def*1.5);let o=e.atk*s*r*i*(d?1.6:1);o=Math.max(1,Math.round(o*(.9+Math.random()*.2))),a.hp=Math.max(0,a.hp-o),e.energy=Math.min(e.maxEnergy,e.energy+12),a.energy=Math.min(a.maxEnergy,a.energy+8),le(t,a.uid,d?`${o}!`:`${o}`,d?"crit":"dmg"),I(t,`${e.name} utilise ${n} → ${o} dégâts sur ${a.name}${d?" (CRIT!)":""}`),a.hp<=0&&a.alive&&(a.alive=!1,I(t,`💀 ${a.name} est tombé !`))}function Ee(t,e,a,s,n){const d=Math.round(e.atk*s);a.hp=Math.min(a.maxHp,a.hp+d),e.energy=Math.min(e.maxEnergy,e.energy+10),le(t,a.uid,`+${d}`,"heal"),I(t,`${e.name} utilise ${n} → soigne ${a.name} de ${d}`)}function ue(t,e,a){if(e.energy-=a.cost,a.cooldown>0&&(e.cooldowns[a.id]=a.cooldown),t.attackerUid=e.uid,a.healMult>0){const s=de(t);s&&(t.targetUid=s.uid,Ee(t,e,s,a.healMult,a.name))}else{const s=Te(t);s&&(t.targetUid=s.uid,ce(t,e,s,a.mult,a.name))}for(const s of Object.keys(e.cooldowns))e.cooldowns[s]>0&&e.cooldowns[s]--}function Re(t,e){t.attackerUid=e.uid;const a=Fe(t);a&&(t.targetUid=a.uid,ce(t,e,a,1,"Attaque"))}function me(t,e){if(re(e).length===0){e.status="victory",e.waitingForPlayer=!1;const a=W(t.stage);let s=0,n=0;for(const o of e.enemies){const l=Z(o.defId);s+=Math.round(l.xp*a),n+=Math.round(l.gold*a)}const d=Math.max(1,Math.round(s/Math.max(1,t.heroes.length)));for(const o of t.heroes)D(o,d);oe(t,Math.round(s*.6)),t.gold+=n,t.totalGold+=n,t.totalKills+=e.enemies.length,Math.random()<.15&&(t.gems+=5);const r=[],i=e.isBossFight?1:.35;if(Math.random()<i){const o=He(t.stage,e.isBossFight);o&&(t.inventory.push(o),r.push(o.defId))}if(e.isBossFight&&Math.random()<.4){const o=["art1","art2","art3","art4","art5","art6"].filter(l=>!t.artifactsOwned.includes(l));if(o.length>0){const l=o[Math.floor(Math.random()*o.length)];t.artifactsOwned.push(l),r.push("ART:"+l)}}e.rewards={xp:s,gold:n,items:r},I(e,`🏆 Victoire ! +${s} XP, +${n} or`),t.stage++,t.stage>t.maxStage&&(t.maxStage=t.stage)}else j(e).length===0&&(e.status="defeat",e.waitingForPlayer=!1,I(e,"💔 Défaite... L'équipe tombe. Réessayez !"))}function He(t,e){const a=J.filter(r=>{const i=["Commun","Rare","Épique","Légendaire","Mythique"].indexOf(r.rarity),o=e?4:Math.min(4,1+Math.floor(t/8));return i<=o});if(a.length===0)return null;const s=a.map(r=>{const i=["Commun","Rare","Épique","Légendaire","Mythique"].indexOf(r.rarity);return Math.pow(.45,i)}),n=s.reduce((r,i)=>r+i,0);let d=Math.random()*n;for(let r=0;r<a.length;r++)if(d-=s[r],d<=0)return{uid:X(),defId:a[r].id,level:1};return{uid:X(),defId:a[0].id,level:1}}function De(t,e){if(e.status!=="fighting"||e.waitingForPlayer||e.queueIdx>=e.queue.length&&(e.round++,ie(e),e.queue.length===0))return!1;const a=e.queue[e.queueIdx++],s=ne(e,a);if(!s||!s.alive)return!0;if(e.currentUid=s.uid,s.side==="hero"){if(!t.auto)return e.waitingForPlayer=!0,!0;const n=Le(e,s);ue(e,s,n)}else Re(e,s);return me(t,e),!0}function Oe(t,e,a,s){if(e.status!=="fighting"||!e.waitingForPlayer)return;const n=ne(e,a);if(!n||n.side!=="hero"||!n.alive)return;const r=f(n.defId).skills.find(i=>i.id===s);!r||!v(n,r)||(e.waitingForPlayer=!1,ue(e,n,r),me(t,e))}function je(t,e){O(t,e)}const Ue=[{rarity:"Mythique",rate:.02},{rarity:"Légendaire",rate:.08},{rarity:"Épique",rate:.3},{rarity:"Rare",rate:.6}],L=300,E=2700;function Be(){const t=Math.random();let e=0;for(const{rarity:a,rate:s}of Ue)if(e+=s,t<e)return a;return"Rare"}function Ne(t,e){const a=G.filter(d=>f(d).rarity===t);if(a.length===0){const d=G;return d[Math.floor(Math.random()*d.length)]}const s=a.filter(d=>!e.has(d)),n=s.length>0&&Math.random()<.7?s:a;return n[Math.floor(Math.random()*n.length)]}function Ve(t,e){const a=new Set(t.heroes.map(n=>n.defId)),s=[];for(let n=0;n<e;n++){const d=Be(),r=Ne(d,a);if(!a.has(r))t.heroes.push({defId:r,level:1,xp:0,equipped:{},artifacts:[]}),a.add(r),s.push({defId:r,isNew:!0,isDupe:!1,rarity:d});else{const o=t.heroes.find(l=>l.defId===r);D(o,120),t.gems+=30,s.push({defId:r,isNew:!1,isDupe:!0,rarity:d})}}return t.totalSummons+=e,s}function Ge(){return{tab:"combat",selectedHero:"akira",summonResults:null,showOffline:null,showHelp:!1}}function x(t){return t>=1e6?(t/1e6).toFixed(1)+"M":t>=1e4?(t/1e3).toFixed(1)+"k":Math.floor(t).toLocaleString("fr-FR")}function Ke(t){return t<3600?`${Math.floor(t/60)} min`:t<86400?`${Math.floor(t/3600)} h ${Math.floor(t%3600/60)} min`:`${Math.floor(t/86400)} j ${Math.floor(t%86400/3600)} h`}function fe(t){const e=Math.max(0,t.hp/t.maxHp*100);return`<div class="w-full h-3 bg-black/60 rounded-full overflow-hidden border border-white/20">
    <div class="hp-bar h-full ${e>50?"bg-green-500":e>25?"bg-yellow-500":"bg-red-500"}" style="width:${e}%"></div></div>`}function Xe(t){const e=Math.max(0,t.energy/t.maxEnergy*100);return`<div class="w-full h-2 bg-black/60 rounded-full overflow-hidden border border-white/10">
    <div class="energy-bar h-full ${t.energy>=100?"bg-yellow-300":"bg-sky-400"}" style="width:${e}%"></div></div>`}function pe(t,e){return t.floaters.filter(a=>a.targetUid===e).map(a=>`<div class="float-dmg ${a.kind}">${a.text}</div>`).join("")}function _e(t,e){const a=t.attackerUid===e.uid,s=t.targetUid===e.uid,n=a?"anim-lunge-right":s?"anim-hit":"",d=e.alive?"":"anim-dead",r=t.currentUid===e.uid&&t.status==="fighting"?"ring-2 ring-yellow-400":"";return`<div class="relative flex flex-col items-center w-28 sm:w-32 ${n} ${d}">
    ${pe(t,e.uid)}
    <div class="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-2 ${r} anim-bob" style="border-color:${e.color}">
      ${e.img?`<img src="${e.img}" class="w-full h-full object-cover" alt="${e.name}" />`:`<div class="w-full h-full flex items-center justify-center text-4xl" style="background:${e.color}33">${e.icon??"⚔️"}</div>`}
      ${e.alive?"":'<div class="absolute inset-0 bg-black/60 flex items-center justify-center text-2xl">💀</div>'}
    </div>
    <div class="mt-1 text-xs font-bold text-center leading-tight">${e.name}</div>
    <div class="w-full mt-1">${fe(e)}</div>
    <div class="w-full mt-0.5">${Xe(e)}</div>
    <div class="text-[10px] text-white/70 mt-0.5">${Math.max(0,e.hp)} / ${e.maxHp}</div>
  </div>`}function ze(t,e){const a=t.attackerUid===e.uid,s=t.targetUid===e.uid,n=a?"anim-lunge-left":s?"anim-hit":"",d=e.alive?"":"anim-dead",r=t.currentUid===e.uid&&t.status==="fighting"?"ring-2 ring-red-400":"";return`<div class="relative flex flex-col items-center w-28 sm:w-32 ${n} ${d}">
    ${pe(t,e.uid)}
    <div class="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl flex items-center justify-center text-5xl border-2 ${r} anim-bob" style="border-color:${e.color};background:${e.color}22">
      ${e.icon??"👹"}
      ${e.isBoss?'<div class="absolute -top-2 -right-2 bg-red-600 text-[10px] font-bold px-1.5 py-0.5 rounded">BOSS</div>':""}
      ${e.alive?"":'<div class="absolute inset-0 bg-black/60 flex items-center justify-center text-2xl rounded-2xl">💀</div>'}
    </div>
    <div class="mt-1 text-xs font-bold text-center leading-tight">${e.name}</div>
    <div class="w-full mt-1">${fe(e)}</div>
    <div class="text-[10px] text-white/70 mt-0.5">${Math.max(0,e.hp)} / ${e.maxHp}</div>
  </div>`}function Je(t,e){const a=R(t.stage),s=Q(t.stage),n=(s-1)/10*100,d=e.currentUid?[...e.heroes,...e.enemies].find(o=>o.uid===e.currentUid):null;let r="";if(e.waitingForPlayer&&d&&d.side==="hero"){const o=f(d.defId);r=`<div class="anim-slide bg-black/50 border border-yellow-400/40 rounded-2xl p-3">
      <div class="text-sm font-bold text-yellow-300 mb-2">Au tour de ${d.name} — choisis un skill :</div>
      <div class="flex flex-wrap gap-2">
        ${o.skills.map(l=>{const c=d.cooldowns[l.id]??0,u=d.energy>=l.cost&&c<=0;return`<button data-action="skill" data-skill="${l.id}" ${u?"":"disabled"}
            class="flex-1 min-w-[140px] px-3 py-2 rounded-xl font-bold text-sm transition ${u?"bg-indigo-600 hover:bg-indigo-500":"bg-gray-700 text-gray-400 cursor-not-allowed"}">
            ${l.icon} ${l.name}
            <div class="text-[11px] font-normal opacity-80">${l.desc}${l.cost>0?` • ${l.cost}⚡`:""}${c>0?` • CD ${c}`:""}</div>
          </button>`}).join("")}
      </div>
    </div>`}let i="";return e.status==="victory"&&e.rewards?i=`<div class="anim-victory bg-gradient-to-r from-yellow-600/80 to-amber-500/80 border border-yellow-300 rounded-2xl p-4 text-center">
      <div class="font-display text-2xl font-extrabold">🏆 VICTOIRE !</div>
      <div class="mt-1 text-sm">+${e.rewards.xp} XP • +${e.rewards.gold} or${e.rewards.items.length?" • 🎁 "+e.rewards.items.map(o=>o.startsWith("ART:")?A(o.slice(4)).icon+" "+A(o.slice(4)).name:b(o).icon+" "+b(o).name).join(", "):""}</div>
      <button data-action="next" class="mt-3 px-6 py-2 bg-white text-black font-bold rounded-xl hover:scale-105 transition">Combat suivant →</button>
    </div>`:e.status==="defeat"?i=`<div class="anim-victory bg-gradient-to-r from-red-900/80 to-red-700/80 border border-red-400 rounded-2xl p-4 text-center">
      <div class="font-display text-2xl font-extrabold">💔 DÉFAITE</div>
      <div class="text-sm opacity-80">Ton équipe est tombée... Améliore tes héros et réessaie !</div>
      <button data-action="next" class="mt-3 px-6 py-2 bg-white text-black font-bold rounded-xl hover:scale-105 transition">Réessayer</button>
    </div>`:e.status==="idle"&&(i=`<div class="bg-black/40 border border-white/20 rounded-2xl p-4 text-center">
      <button data-action="next" class="px-8 py-3 bg-indigo-600 hover:bg-indigo-500 font-bold rounded-xl text-lg transition hover:scale-105">⚔️ Lancer le combat</button>
    </div>`),`<div class="space-y-4">
    <div class="battle-bg rounded-3xl border border-white/10 p-4 sm:p-6 relative overflow-hidden">
      <div class="flex items-center justify-between flex-wrap gap-2 mb-4">
        <div>
          <div class="font-display font-extrabold text-lg sm:text-xl">${a.name} — Stage ${t.stage}</div>
          <div class="text-xs text-white/60">Chapitre ${a.id}/6 • Stage ${s}/10 ${e.isBossFight?"• ⚠️ BOSS":""} • Tour ${e.round}</div>
        </div>
        <div class="w-40">
          <div class="h-2 bg-black/60 rounded-full overflow-hidden"><div class="h-full bg-indigo-400" style="width:${n}%"></div></div>
          <div class="text-[10px] text-white/50 mt-0.5">Progression chapitre</div>
        </div>
      </div>

      <div class="flex justify-between items-start gap-2 sm:gap-6">
        <div class="flex flex-wrap gap-2 sm:gap-3 justify-center flex-1">
          ${e.heroes.map(o=>_e(e,o)).join("")}
        </div>
        <div class="font-display text-2xl font-extrabold text-white/30 self-center">VS</div>
        <div class="flex flex-wrap gap-2 sm:gap-3 justify-center flex-1">
          ${e.enemies.length?e.enemies.map(o=>ze(e,o)).join(""):'<div class="text-white/40 text-sm">En attente...</div>'}
        </div>
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-2">
        <button data-action="toggle-auto" class="px-4 py-2 rounded-xl font-bold text-sm transition ${t.auto?"bg-green-600 hover:bg-green-500":"bg-gray-700 hover:bg-gray-600"}">
          ${t.auto?"🤖 AUTO : ON":"✋ MANUEL"}
        </button>
        ${[1,2,3].map(o=>`<button data-action="speed" data-v="${o}" class="px-3 py-2 rounded-xl font-bold text-sm transition ${t.speed===o?"bg-yellow-500 text-black":"bg-gray-700 hover:bg-gray-600"}">${o}x</button>`).join("")}
        <span class="text-xs text-white/50 ml-auto">Sans stamina — farm en continu, gains offline inclus</span>
      </div>
    </div>

    ${r}
    ${i}

    <div class="bg-black/40 border border-white/10 rounded-2xl p-3 max-h-40 overflow-y-auto">
      <div class="text-xs font-bold text-white/50 mb-1">JOURNAL DE COMBAT</div>
      ${e.log.slice(-8).map(o=>`<div class="text-xs text-white/80 py-0.5">${o}</div>`).join("")||'<div class="text-xs text-white/40">En attente de combat...</div>'}
    </div>
  </div>`}function Ye(t,e){return`<div class="space-y-4">
    <div class="flex items-center justify-between">
      <h2 class="font-display text-2xl font-extrabold">👥 Équipe (${t.heroes.length} héros)</h2>
      <span class="text-xs text-white/50">Niveau d'équipe : ${Math.round(t.heroes.reduce((a,s)=>a+s.level,0)/t.heroes.length)}</span>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      ${t.heroes.map(a=>{const s=f(a.defId),n=H(a),d=q(a.level),r=se(a.level),i=t.gold>=r;return`<div class="anim-slide bg-gradient-to-b from-white/10 to-white/5 border rounded-3xl overflow-hidden" style="border-color:${s.color}66">
          <div class="relative h-44">
            <img src="${s.img}" class="w-full h-full object-cover object-top" alt="${s.name}" />
            <div class="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent"></div>
            <div class="absolute bottom-2 left-3">
              <div class="font-display font-extrabold text-xl">${s.name}</div>
              <div class="text-xs" style="color:${s.color}">${s.cls} • ${s.element} • ${s.rarity}</div>
            </div>
            <div class="absolute top-2 right-2 bg-black/70 rounded-full px-2 py-1 text-xs font-bold">Nv ${a.level}</div>
          </div>
          <div class="p-3 space-y-2">
            <div class="text-xs text-white/60">${s.desc}</div>
            <div class="grid grid-cols-5 gap-1 text-center text-xs">
              <div class="bg-black/40 rounded-lg p-1"><div class="font-bold">${n.hp}</div><div class="text-white/50">PV</div></div>
              <div class="bg-black/40 rounded-lg p-1"><div class="font-bold">${n.atk}</div><div class="text-white/50">ATK</div></div>
              <div class="bg-black/40 rounded-lg p-1"><div class="font-bold">${n.def}</div><div class="text-white/50">DEF</div></div>
              <div class="bg-black/40 rounded-lg p-1"><div class="font-bold">${n.spd}</div><div class="text-white/50">VIT</div></div>
              <div class="bg-black/40 rounded-lg p-1"><div class="font-bold">${n.crit}%</div><div class="text-white/50">CRIT</div></div>
            </div>
            <div>
              <div class="h-2 bg-black/60 rounded-full overflow-hidden"><div class="h-full bg-sky-400" style="width:${Math.min(100,a.xp/d*100)}%"></div></div>
              <div class="text-[10px] text-white/50 mt-0.5">XP ${a.xp}/${d}</div>
            </div>
            <div class="space-y-1">
              ${s.skills.map(o=>`<div class="text-xs bg-black/30 rounded-lg px-2 py-1">${o.icon} <b>${o.name}</b> — ${o.desc}${o.cost?` (${o.cost}⚡)`:""}</div>`).join("")}
            </div>
            <div class="flex gap-2">
              <button data-action="levelup" data-hero="${a.defId}" ${i?"":"disabled"} class="flex-1 py-2 rounded-xl font-bold text-sm transition ${i?"bg-amber-500 hover:bg-amber-400 text-black":"bg-gray-700 text-gray-400 cursor-not-allowed"}">
                ⬆️ Entraîner (${x(r)} or)
              </button>
              <button data-action="select-hero" data-hero="${a.defId}" class="px-3 py-2 rounded-xl font-bold text-sm ${e.selectedHero===a.defId?"bg-indigo-600":"bg-gray-700 hover:bg-gray-600"}">Équiper</button>
            </div>
          </div>
        </div>`}).join("")}
    </div>
  </div>`}function Ze(t,e){const a=t.heroes.find(i=>i.defId===e.selectedHero)??t.heroes[0],s=f(a.defId),n=H(a),d=t.artifactsOwned,r=new Set(t.heroes.flatMap(i=>i.artifacts));return`<div class="space-y-4">
    <h2 class="font-display text-2xl font-extrabold">🎒 Équipement</h2>

    <div class="bg-black/40 border border-white/10 rounded-2xl p-4">
      <div class="flex items-center gap-3 flex-wrap">
        <img src="${s.img}" class="w-16 h-16 rounded-xl object-cover border-2" style="border-color:${s.color}" alt="${s.name}" />
        <div>
          <div class="font-bold text-lg">${s.name} <span class="text-sm text-white/50">Nv ${a.level}</span></div>
          <div class="text-xs text-white/60">PV ${n.hp} • ATK ${n.atk} • DEF ${n.def} • VIT ${n.spd} • CRIT ${n.crit}%</div>
        </div>
        <div class="flex gap-1 ml-auto flex-wrap">
          ${t.heroes.map(i=>`<button data-action="select-hero" data-hero="${i.defId}" class="w-10 h-10 rounded-lg overflow-hidden border-2 ${i.defId===a.defId?"border-yellow-400":"border-white/20"}"><img src="${f(i.defId).img}" class="w-full h-full object-cover" alt="" /></button>`).join("")}
        </div>
      </div>
      <div class="grid grid-cols-3 gap-2 mt-3">
        ${["Arme","Armure","Accessoire"].map(i=>{const o=a.equipped[i],l=o?t.inventory.find(u=>u.uid===o):null,c=l?b(l.defId):null;return`<div class="bg-black/50 rounded-xl p-3 text-center border border-white/10">
            <div class="text-xs text-white/50">${i}</div>
            ${c&&l?`<div class="text-3xl my-1">${c.icon}</div><div class="text-xs font-bold" style="color:${k[c.rarity]}">${c.name} +${l.level}</div>
              <div class="text-[10px] text-white/60">ATK ${c.atk} • PV ${c.hp} • DEF ${c.def}</div>
              <button data-action="unequip" data-slot="${i}" class="mt-1 text-[11px] px-2 py-1 bg-gray-700 rounded-lg hover:bg-gray-600">Retirer</button>`:'<div class="text-white/30 text-sm py-3">— vide —</div>'}
          </div>`}).join("")}
      </div>
      <div class="mt-3">
        <div class="text-xs font-bold text-white/60 mb-1">Artefacts (max 2) :</div>
        <div class="flex flex-wrap gap-2">
          ${a.artifacts.map(i=>{const o=A(i);return`<span class="bg-purple-900/60 border border-purple-400 rounded-xl px-2 py-1 text-xs">${o.icon} ${o.name} <button data-action="unassign-art" data-art="${i}" class="text-red-300 font-bold ml-1">✕</button></span>`}).join("")||'<span class="text-xs text-white/40">Aucun</span>'}
        </div>
        <div class="flex flex-wrap gap-2 mt-2">
          ${d.filter(i=>!a.artifacts.includes(i)).map(i=>{const o=A(i),l=r.has(i);return`<button data-action="assign-art" data-art="${i}" ${a.artifacts.length>=2||l?"disabled":""} class="px-2 py-1 rounded-xl text-xs font-bold ${a.artifacts.length>=2||l?"bg-gray-800 text-gray-500":"bg-purple-700 hover:bg-purple-600"}">${o.icon} ${o.name} (${o.desc})</button>`}).join("")||'<span class="text-xs text-white/40">Aucun artefact possédé (gagne-les sur les boss)</span>'}
        </div>
      </div>
    </div>

    <div>
      <div class="text-sm font-bold text-white/70 mb-2">Inventaire (${t.inventory.length} objets)</div>
      ${t.inventory.length===0?'<div class="bg-black/30 rounded-2xl p-6 text-center text-white/40 text-sm">Aucun objet. Gagne des équipements en combattant !</div>':`
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        ${t.inventory.map(i=>{const o=b(i.defId),l=Y(i.level,o.rarity),c=Object.values(a.equipped).includes(i.uid),u=t.heroes.some(w=>w.defId!==a.defId&&Object.values(w.equipped).includes(i.uid));return`<div class="bg-black/40 border rounded-2xl p-3" style="border-color:${k[o.rarity]}55">
            <div class="flex items-start gap-3">
              <div class="text-4xl">${o.icon}</div>
              <div class="flex-1">
                <div class="font-bold text-sm" style="color:${k[o.rarity]}">${o.name} +${i.level}</div>
                <div class="text-[11px] text-white/50">${o.slot} • ${o.rarity}</div>
                <div class="text-[11px] text-white/70">ATK ${o.atk} • PV ${o.hp} • DEF ${o.def} • VIT ${o.spd} • CRIT ${o.crit}%</div>
                <div class="text-[11px] text-white/40">${o.desc}</div>
              </div>
            </div>
            <div class="flex gap-1 mt-2">
              <button data-action="equip" data-uid="${i.uid}" ${c||u?"disabled":""} class="flex-1 py-1.5 rounded-lg text-xs font-bold ${c?"bg-green-700":u?"bg-gray-800 text-gray-500":"bg-indigo-600 hover:bg-indigo-500"}">${c?"✓ Équipé":u?"Équipé ailleurs":"Équiper"}</button>
              <button data-action="upgrade-item" data-uid="${i.uid}" ${i.level>=15||t.gold<l?"disabled":""} class="flex-1 py-1.5 rounded-lg text-xs font-bold ${i.level>=15||t.gold<l?"bg-gray-800 text-gray-500":"bg-amber-600 hover:bg-amber-500"}">⬆️ ${x(l)} or</button>
              <button data-action="sell-item" data-uid="${i.uid}" ${c||u?"disabled":""} class="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-900 hover:bg-red-800 ${c||u?"opacity-40":""}">Vendre</button>
            </div>
          </div>`}).join("")}
      </div>`}
    </div>
  </div>`}function Qe(t,e){const a=t.gems>=L,s=t.gems>=E;return`<div class="space-y-4">
    <h2 class="font-display text-2xl font-extrabold">🔮 Invocation</h2>
    <div class="battle-bg rounded-3xl border border-purple-400/30 p-6 text-center">
      <div class="text-5xl mb-2">🔮</div>
      <div class="font-display text-xl font-extrabold">Invoque de nouveaux héros !</div>
      <div class="text-sm text-white/60 mt-1">Taux : Rare 60% • Épique 30% • Légendaire 8% • Mythique 2%<br/>Doublons → +120 XP et +30 gemmes</div>
      <div class="flex justify-center gap-3 mt-4 flex-wrap">
        <button data-action="summon" data-n="1" ${a?"":"disabled"} class="px-6 py-3 rounded-2xl font-bold transition ${a?"bg-indigo-600 hover:bg-indigo-500 hover:scale-105":"bg-gray-700 text-gray-400 cursor-not-allowed"}">×1 — ${L} 💎</button>
        <button data-action="summon" data-n="10" ${s?"":"disabled"} class="px-6 py-3 rounded-2xl font-bold transition ${s?"bg-gradient-to-r from-purple-600 to-pink-600 hover:scale-105":"bg-gray-700 text-gray-400 cursor-not-allowed"}">×10 — ${E} 💎</button>
      </div>
      <div class="text-xs text-white/50 mt-2">Tu as ${t.gems} 💎 • ${t.totalSummons} invocations totales</div>
    </div>

    ${e.summonResults?`<div class="anim-slide">
      <div class="text-sm font-bold text-white/70 mb-2">Résultats :</div>
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        ${e.summonResults.map(n=>{const d=f(n.defId);return`<div class="relative rounded-2xl overflow-hidden border-2 anim-slide" style="border-color:${k[d.rarity]}">
            <img src="${d.img}" class="w-full h-36 object-cover object-top" alt="${d.name}" />
            <div class="absolute inset-0 bg-gradient-to-t from-black/90 to-transparent"></div>
            <div class="absolute bottom-1 left-2 right-2">
              <div class="font-bold text-sm">${d.name}</div>
              <div class="text-[10px]" style="color:${k[d.rarity]}">${d.rarity} ${n.isNew?"• NOUVEAU !":"• doublon +XP"}</div>
            </div>
          </div>`}).join("")}
      </div>
    </div>`:""}

    <div>
      <div class="text-sm font-bold text-white/70 mb-2">Collection (${t.heroes.length}/10)</div>
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        ${["akira","luna","kael","seraphine","nyx","rowan","aria","dante","yuna","zero"].map(n=>{const d=f(n),r=t.heroes.find(i=>i.defId===n);return`<div class="rounded-2xl overflow-hidden border ${r?"":"opacity-40 grayscale"} bg-black/40" style="border-color:${r?d.color+"88":"#333"}">
            <img src="${d.img}" class="w-full h-28 object-cover object-top" alt="${d.name}" />
            <div class="p-2 text-center">
              <div class="font-bold text-xs">${d.name}</div>
              <div class="text-[10px] text-white/50">${r?`Nv ${r.level} • ${d.rarity}`:"??? • "+d.rarity}</div>
            </div>
          </div>`}).join("")}
      </div>
    </div>
  </div>`}function We(t,e,a){const s=F(t.playerLevel),n=R(t.stage),d=[{id:"combat",label:"Combat",icon:"⚔️"},{id:"heros",label:"Héros",icon:"👥"},{id:"equip",label:"Équipement",icon:"🎒"},{id:"gacha",label:"Invocation",icon:"🔮"}];let r="";a.tab==="combat"?r=Je(t,e):a.tab==="heros"?r=Ye(t,a):a.tab==="equip"?r=Ze(t,a):r=Qe(t,a);const i=a.showOffline?`<div class="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
    <div class="anim-victory bg-gradient-to-b from-indigo-900 to-black border border-indigo-400 rounded-3xl p-6 max-w-sm w-full text-center">
      <div class="text-4xl mb-2">🌙</div>
      <div class="font-display text-xl font-extrabold">Gains hors-ligne !</div>
      <div class="text-sm text-white/70 mt-2">Pendant ton absence (${Ke(a.showOffline.seconds)}) :</div>
      <div class="mt-3 space-y-1 text-sm">
        <div>✨ +${x(a.showOffline.xp)} XP</div>
        <div>🪙 +${x(a.showOffline.gold)} or</div>
      </div>
      <button data-action="close-offline" class="mt-4 px-8 py-2 bg-indigo-600 hover:bg-indigo-500 font-bold rounded-xl">Récupérer</button>
    </div>
  </div>`:"",o=a.showHelp?`<div class="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
    <div class="anim-slide bg-gradient-to-b from-slate-900 to-black border border-white/20 rounded-3xl p-6 max-w-md w-full">
      <div class="font-display text-xl font-extrabold mb-3">📖 Comment jouer</div>
      <div class="text-sm space-y-2 text-white/80">
        <p>⚔️ <b>Combat</b> : ton équipe combat en tour par tour. En mode <b>AUTO</b>, ça farm tout seul (idle). En mode <b>MANUEL</b>, tu choisis chaque skill.</p>
        <p>⚡ <b>Énergie</b> : frappe pour charger, puis déchaîne les skills puissants (30⚡) et l'ultime (100⚡).</p>
        <p>👥 <b>Héros</b> : entraîne-les avec de l'or pour monter en niveau.</p>
        <p>🎒 <b>Équipement</b> : équipe les butins, améliore-les, assigne les artefacts de boss.</p>
        <p>🔮 <b>Invocation</b> : dépense des gemmes pour débloquer Rowan, Aria, Dante, Yuna et Zero.</p>
        <p>🌙 <b>Idle</b> : pas de stamina ! Ferme le jeu, tes héros continuent de farmer.</p>
      </div>
      <button data-action="close-help" class="mt-4 w-full py-2 bg-indigo-600 hover:bg-indigo-500 font-bold rounded-xl">C'est parti !</button>
    </div>
  </div>`:"";return`<div class="min-h-screen">
    <header class="sticky top-0 z-40 bg-[#0a0a14]/90 backdrop-blur border-b border-white/10">
      <div class="max-w-6xl mx-auto px-3 py-2 flex items-center gap-3 flex-wrap">
        <div class="font-display font-extrabold text-lg sm:text-xl tracking-wide">AETHERIA <span class="text-indigo-400">IDLE</span></div>
        <div class="flex items-center gap-2 bg-black/50 rounded-full px-3 py-1">
          <span class="text-xs font-bold">Nv ${t.playerLevel}</span>
          <div class="w-24 h-2 bg-white/10 rounded-full overflow-hidden"><div class="h-full bg-sky-400" style="width:${Math.min(100,t.playerXp/s*100)}%"></div></div>
        </div>
        <div class="flex items-center gap-3 ml-auto text-sm font-bold">
          <span>🪙 ${x(t.gold)}</span>
          <span>💎 ${x(t.gems)}</span>
          <span class="hidden sm:inline">📍 Stage ${t.stage}</span>
          <button data-action="help" class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 font-bold">?</button>
        </div>
      </div>
      <nav class="max-w-6xl mx-auto px-3 pb-2 flex gap-2">
        ${d.map(l=>`<button data-action="tab" data-tab="${l.id}" class="flex-1 sm:flex-none px-4 py-2 rounded-xl font-bold text-sm transition ${a.tab===l.id?"bg-indigo-600 text-white":"bg-white/5 hover:bg-white/10 text-white/70"}">${l.icon} ${l.label}</button>`).join("")}
      </nav>
    </header>
    <main class="max-w-6xl mx-auto px-3 py-4">${r}</main>
    <footer class="text-center text-xs text-white/30 pb-6">AETHERIA IDLE — ${n.name} • ${t.totalKills} ennemis vaincus • Sauvegarde auto</footer>
    ${i}
    ${o}
  </div>`}function et(t,e,a,s,n,d){switch(t){case"tab":n.tab=e.dataset.tab;break;case"toggle-auto":a.auto=!a.auto,a.auto&&(s.waitingForPlayer=!1);break;case"speed":a.speed=parseInt(e.dataset.v??"1",10);break;case"skill":s.currentUid&&Oe(a,s,s.currentUid,e.dataset.skill??"");break;case"next":je(a,s);break;case"levelup":{const r=a.heroes.find(o=>o.defId===e.dataset.hero);if(!r)break;const i=se(r.level);a.gold>=i&&(a.gold-=i,D(r,q(r.level)));break}case"select-hero":n.selectedHero=e.dataset.hero??n.selectedHero,n.tab="equip";break;case"equip":{const r=e.dataset.uid??"",i=a.inventory.find(c=>c.uid===r);if(!i)break;const o=b(i.defId),l=a.heroes.find(c=>c.defId===n.selectedHero);l&&(l.equipped[o.slot]=r);break}case"unequip":{const r=e.dataset.slot,i=a.heroes.find(o=>o.defId===n.selectedHero);i&&delete i.equipped[r];break}case"upgrade-item":{const r=e.dataset.uid??"",i=a.inventory.find(l=>l.uid===r);if(!i||i.level>=15)break;const o=Y(i.level,b(i.defId).rarity);a.gold>=o&&(a.gold-=o,i.level++);break}case"sell-item":{const r=e.dataset.uid??"",i=a.inventory.findIndex(u=>u.uid===r);if(i<0)break;const o=a.inventory[i],l=b(o.defId),c=Math.round((30+o.level*25)*(1+["Commun","Rare","Épique","Légendaire","Mythique"].indexOf(l.rarity)*1.5));a.gold+=c,a.inventory.splice(i,1);break}case"assign-art":{const r=e.dataset.art??"",i=a.heroes.find(o=>o.defId===n.selectedHero);i&&i.artifacts.length<2&&!i.artifacts.includes(r)&&i.artifacts.push(r);break}case"unassign-art":{const r=e.dataset.art??"",i=a.heroes.find(o=>o.defId===n.selectedHero);i&&(i.artifacts=i.artifacts.filter(o=>o!==r));break}case"summon":{const r=parseInt(e.dataset.n??"1",10),i=r===10?E:L;a.gems>=i&&(a.gems-=i,n.summonResults=Ve(a,r));break}case"close-offline":n.showOffline=null;break;case"help":n.showHelp=!0;break;case"close-help":n.showHelp=!1;break}d()}const ge=document.getElementById("app"),m=Ae(),p=Ce(),y=Ge();var z;y.selectedHero=((z=m.heroes[0])==null?void 0:z.defId)??"akira";const h=Se(m);(h.xp>0||h.gold>0)&&(m.gold+=h.gold,oe(m,h.xp),y.showOffline={xp:h.xp,gold:h.gold,seconds:h.seconds});ae(m.inventory);function M(){ae(m.inventory),ge.innerHTML=We(m,p,y)}ge.addEventListener("click",t=>{const e=t.target.closest("[data-action]");e&&et(e.dataset.action??"",e,m,p,y,M)});O(m,p);M();let T=null;setInterval(()=>{y.tab==="combat"&&(p.status==="fighting"&&!p.waitingForPlayer?(De(m,p),M(),setTimeout(()=>{p.floaters=[],y.tab==="combat"&&M()},1100)):(p.status==="victory"||p.status==="defeat")&&m.auto&&T===null&&(T=window.setTimeout(()=>{T=null,O(m,p),M()},2600)))},700);setInterval(()=>te(m),5e3);window.addEventListener("beforeunload",()=>te(m));
