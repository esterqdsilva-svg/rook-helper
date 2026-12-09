/* =====================================================================
   DADOS DE ROOKGAARD
   Fonte: TibiaWiki (tibia.fandom.com), lido em 06/12/2026.
   Qualquer pessoa pode corrigir um número aqui e mandar um pull request.
   ===================================================================== */

/* Criaturas de Rookgaard que dão experiência.
   hp, exp, armor (armadura), mitig (mitigação em %), maxDmg (dano máximo estimado),
   boss: true para bosses de raid. armorEstimada: true quando a wiki não informa armadura. */
const CREATURES = [
  { name: "Rat",           hp: 20,  exp: 5,   armor: 1,  mitig: 0.12, maxDmg: 8 },
  { name: "Cave Rat",      hp: 30,  exp: 10,  armor: 1,  mitig: 0.16, maxDmg: 10 },
  { name: "Snake",         hp: 15,  exp: 10,  armor: 0,  mitig: 0.04, maxDmg: 9 },
  { name: "Spider",        hp: 20,  exp: 12,  armor: 2,  mitig: 0.08, maxDmg: 9 },
  { name: "Young Troll",   hp: 30,  exp: 12,  armor: 2,  mitig: 0,    maxDmg: 10 },
  { name: "Wolf",          hp: 25,  exp: 18,  armor: 1,  mitig: 0.08, maxDmg: 17 },
  { name: "Bug",           hp: 29,  exp: 18,  armor: 2,  mitig: 0.12, maxDmg: 23 },
  { name: "Troll",         hp: 50,  exp: 20,  armor: 6,  mitig: 0.32, maxDmg: 15 },
  { name: "Poison Spider", hp: 26,  exp: 22,  armor: 2,  mitig: 0.24, maxDmg: 22 },
  { name: "Bear",          hp: 80,  exp: 23,  armor: 6,  mitig: 0.24, maxDmg: 25 },
  { name: "Wasp",          hp: 35,  exp: 24,  armor: 4,  mitig: 0.32, maxDmg: 22 },
  { name: "Goblin",        hp: 50,  exp: 25,  armor: 6,  mitig: 0.32, maxDmg: 35 },
  { name: "Troll Guard",   hp: 60,  exp: 25,  armor: 4,  mitig: 0.24, maxDmg: 9 },
  { name: "Orc",           hp: 70,  exp: 25,  armor: 4,  mitig: 0.32, maxDmg: 35 },
  { name: "Skeleton",      hp: 50,  exp: 35,  armor: 2,  mitig: 0.35, maxDmg: 30 },
  { name: "Orc Spearman",  hp: 105, exp: 38,  armor: 6,  mitig: 0.48, maxDmg: 55 },
  { name: "Rotworm",       hp: 65,  exp: 40,  armor: 8,  mitig: 0.44, maxDmg: 40 },
  { name: "Minotaur",      hp: 100, exp: 50,  armor: 11, mitig: 0.44, maxDmg: 45 },
  // Bosses e invocações (armadura não informada na wiki: valores estimados)
  { name: "Hyaena",            hp: 60, exp: 20,  armor: 4, mitig: 0, maxDmg: 20,  boss: false, armorEstimada: true },
  { name: "Munster",           hp: 58, exp: 35,  armor: 4, mitig: 0, maxDmg: 31,  boss: true,  armorEstimada: true },
  { name: "Rottie the Rotworm",hp: 65, exp: 40,  armor: 8, mitig: 0, maxDmg: 25,  boss: true,  armorEstimada: true },
  { name: "Teleskor",          hp: 80, exp: 70,  armor: 4, mitig: 0, maxDmg: 30,  boss: true,  armorEstimada: true },
  { name: "Apprentice Sheng",  hp: 95, exp: 150, armor: 4, mitig: 0, maxDmg: 80,  boss: true,  armorEstimada: true },
  { name: "Kraknaknork",       hp: 80, exp: 300, armor: 4, mitig: 0, maxDmg: 25,  boss: true,  armorEstimada: true },
];

/* Bichos de Rookgaard que não dão XP (aparecem no Hunt Analyser, mas não contam). */
const ZERO_XP = ["Chicken", "Rabbit", "Cat", "Sheep", "Pig", "Deer", "Dog", "Wild Dog", "Silver Rabbit", "Seagull", "Cockroach"];

/* Armas de Rookgaard. type: sword | club | axe | distance.
   hands: 1 ou 2 (afeta a chance de acerto da distância). */
const WEAPONS = [
  { name: "Knife",         type: "sword", atk: 5, prof: "melee" },
  { name: "Wooden Sword",  type: "sword", atk: 7, prof: "melee" },
  { name: "Dagger",        type: "sword", atk: 8, prof: "melee" },
  { name: "Combat Knife",  type: "sword", atk: 8, prof: "melee" },
  { name: "Rapier",        type: "sword", atk: 10, prof: "melee" },
  { name: "Short Sword",   type: "sword", atk: 11, prof: "melee" },
  { name: "Machete",       type: "sword", atk: 12, prof: "machete" },
  { name: "Sabre",         type: "sword", atk: 12, prof: "melee" },
  { name: "Sword",         type: "sword", atk: 14, prof: "melee" },
  { name: "Carlin Sword",  type: "sword", atk: 15, prof: "melee" },
  { name: "Katana",        type: "sword", atk: 16, prof: "melee" },
  { name: "Club",          type: "club",  atk: 7, prof: "melee" },
  { name: "Scythe",        type: "club",  atk: 8, prof: "melee" },
  { name: "Studded Club",  type: "club",  atk: 9, prof: "melee" },
  { name: "Bone Club",     type: "club",  atk: 12, prof: "melee" },
  { name: "Mace",          type: "club",  atk: 16, prof: "melee" },
  { name: "Sickle",        type: "axe",   atk: 5, prof: "melee" },
  { name: "Hand Axe",      type: "axe",   atk: 10, prof: "melee" },
  { name: "Axe",           type: "axe",   atk: 12, prof: "melee" },
  { name: "Hatchet",       type: "axe",   atk: 15, prof: "melee" },
  { name: "Small Stone",   type: "distance", atk: 5,  hands: 1, prof: "stone" },
  { name: "Spear",         type: "distance", atk: 25, hands: 1, prof: "spear" },
  { name: "Bow + Arrow",   type: "distance", atk: 25, hands: 2, prof: "bow" },
  { name: "Bow + Poison Arrow", type: "distance", atk: 23, hands: 2, prof: "bow" },
];

/* Weapon Proficiency (TibiaWiki, lido em 06/12/2026).
   Cada nível é uma lista de opções; quando há mais de uma, a pessoa escolhe uma.
   atk: + ataque da arma | skillPct: % da skill como dano extra nos auto-ataques
   hit: + pontos de % na chance de acerto | range2: + dano quando o alvo está a 2 quadrados.
   Opções sem esses campos (crítico, defesa, HP/mana por kill) aparecem, mas não mudam a conta. */
const PROFICIENCY = {
  melee: [
    [{ txt: "+1 de defesa" }],
    [{ txt: "+4% da skill como dano extra", skillPct: 4 }],
    [{ txt: "+1% de chance de crítico" }, { txt: "+5 de vida por kill" }],
  ],
  machete: [
    [{ txt: "+1 de defesa" }],
    [{ txt: "+4% da skill como dano extra", skillPct: 4 }],
    [{ txt: "+2% de chance de crítico" }, { txt: "+5 de mana por kill" }],
    [{ txt: "+1% de dano contra plantas" }],
  ],
  spear: [
    [{ txt: "+1 de ataque", atk: 1 }],
    [{ txt: "+1 de ataque", atk: 1 }],
    [{ txt: "+1 de ataque", atk: 1 }],
    [{ txt: "+1 de ataque", atk: 1 }],
    [{ txt: "+2 de ataque", atk: 2 }],
  ],
  stone: [
    [{ txt: "+1 de ataque", atk: 1 }],
    [{ txt: "+1 de ataque", atk: 1 }],
    [{ txt: "+1 de alcance" }],
    [{ txt: "+3 de ataque", atk: 3 }],
    [{ txt: "+200% de dano no crítico" }],
  ],
  bow: [
    [{ txt: "+3 de dano a 2 quadrados", range2: 3 }],
    [{ txt: "+4% da skill como dano extra", skillPct: 4 }, { txt: "+1% de chance de acerto", hit: 1 }],
    [{ txt: "+1% de chance de crítico" }, { txt: "+5 de vida por kill" }],
  ],
};

/* Hunts de Rookgaard.
   ATENÇÃO: as QUANTIDADES são ESTIMATIVAS iniciais. Corrija com o que vocês veem no jogo!
   travelMin: minutos gastos para andar até lá / entre os bichos em cada volta. */
const HUNTS = [
  { id: "esgoto",    name: "Esgoto de Rookgaard",            where: "Embaixo da vila",           travelMin: 1, mobs: { "Rat": 12, "Cave Rat": 4 } },
  { id: "aldee",     name: "Al Dee Rat Cave",                where: "Perto da loja do Al Dee",   travelMin: 1, mobs: { "Rat": 6, "Cave Rat": 3 } },
  { id: "aranhas",   name: "Aranhas / North Dungeon",        where: "Norte da vila",             travelMin: 2, mobs: { "Spider": 6, "Rat": 4, "Snake": 3 } },
  { id: "lobos",     name: "Área dos Wolves",                where: "Floresta ao norte/leste",   travelMin: 2, mobs: { "Wolf": 7 } },
  { id: "bugs",      name: "Bugs e Wasps (campos)",          where: "Campos fora da vila",       travelMin: 3, mobs: { "Bug": 5, "Wasp": 4, "Snake": 3 } },
  { id: "trolls",    name: "Caverna dos Trolls",             where: "Norte, depois da ponte",    travelMin: 2, mobs: { "Troll": 8, "Young Troll": 4 } },
  { id: "pspider",   name: "Caverna das Poison Spiders",     where: "Wilderness",                travelMin: 2, mobs: { "Poison Spider": 8, "Rotworm": 1 } },
  { id: "bear",      name: "Rookgaard Bear Cave",            where: "Wilderness",                travelMin: 2, mobs: { "Bear": 4 } },
  { id: "goblins",   name: "Goblins (Goblin Temple)",        where: "Leste",                     travelMin: 2, mobs: { "Goblin": 7 } },
  { id: "orcs",      name: "Rookgaard Orc Fortress",         where: "Oeste, na fortaleza orc",   travelMin: 3, mobs: { "Orc": 8, "Orc Spearman": 3 } },
  { id: "rotworms",  name: "Caverna dos Rotworms",           where: "Subsolo da wilderness",     travelMin: 2, mobs: { "Rotworm": 6 } },
  { id: "skeletons", name: "Esqueletos (lado premium)",      where: "Lado premium",              travelMin: 0, mobs: { "Skeleton": 5 } }, // nascem 5 por vez (informado pela galera, 06/12/2026)
  // Proporção medida em duas hunts reais de 1h; o tempo andando já está nos segundos extras por kill.
  { id: "wolvespa",  name: "Wolves (lado premium)",          where: "Lado premium",              travelMin: 0, mobs: { "Wolf": 12, "Troll": 8, "Snake": 6, "Spider": 3, "Skeleton": 2 } },
  { id: "minohell",  name: "Minotaur Hell",                  where: "Wilderness, subsolo",       travelMin: 0, mobs: { "Minotaur": 9, "Orc": 4, "Wolf": 5 } }, // 3 andares; proporção das hunts reais, tempo andando já nos segundos extras
];

/* Bosses de raid de Rookgaard.
   killsPerWorldDay = média de mortes por mundo por dia, medida em 06/12/2026
   somando as kill statistics da última semana dos 90 mundos (tibia.com via TibiaData).
   Raids que ninguém mata não aparecem nas estatísticas, então a chance real pode ser um pouco maior. */
const ROOK_BOSSES = [
  { name: "Apprentice Sheng",   where: "Minotaur Hell (sala da quest)",        killsPerWorldDay: 59 / 90 / 7 },
  { name: "Munster",            where: "Esgoto de Rookgaard",                  killsPerWorldDay: 105 / 90 / 7 },
  { name: "Rottie the Rotworm", where: "Sala da Katana Quest / Poison Spider Cave", killsPerWorldDay: 28 / 90 / 7 },
  { name: "Teleskor",           where: "Caverna de esqueletos (premium)",      killsPerWorldDay: 11 / 90 / 7 },
  { name: "Kraknaknork",        where: "Orc Fortress (invocado por quest)",    killsPerWorldDay: 45 / 90 / 7, quest: true },
];
