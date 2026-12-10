/* =====================================================================
   FÓRMULAS (TibiaWiki > Formulae, lido em 06/12/2026)
   ===================================================================== */

const ATTACK_INTERVAL_S = 2; // um ataque a cada 2 segundos

/* Dano base pelo level (até o level 500: +1 a cada 5 levels). */
function baseDamage(level) {
  return Math.floor(level / 5);
}

/* Speed do personagem (TibiaWiki): 109 + level, +10 com montaria. */
const MOUNT_SPEED = 10;
function playerSpeed(level, mount) {
  return 109 + level + (mount ? MOUNT_SPEED : 0);
}

/* O tempo andando das hunts é informado "a pé"; com montaria cai na proporção da speed. */
function travelFactor(level, mount) {
  return playerSpeed(level, false) / playerSpeed(level, mount);
}

/* Vida de um personagem sem vocação. */
function playerHP(level) {
  return 5 * (level + 29);
}

/* Experiência total para estar no level L. */
function expForLevel(L) {
  const x = L - 1;
  return Math.round((50 * x ** 3 - 150 * x ** 2 + 400 * x) / 3);
}

/* "Attack value" = dano MÉDIO por golpe contra um alvo sem armadura. */
function attackValue({ level, skill, weapon, atkOverride, prof }) {
  // Se a pessoa informou o attack value do Cyclopedia (Combat Stats), ele já inclui tudo
  // (proficiency, equipamentos etc.) e é mais preciso que a fórmula.
  if (atkOverride > 0) return atkOverride;
  const B = baseDamage(level);
  const W = weapon.atk + ((prof && prof.atk) || 0); // perks de +ataque da proficiência
  if (weapon.type === "distance") {
    return Math.floor((1.2 * W * (skill + 4)) / 28) + B;
  }
  // O jogo não tem mais modo de luta: todos atacam com os 20% a mais do antigo ofensivo.
  const w = Math.floor((6 / 5) * W);
  return B + Math.floor((w * (skill + 4)) / 28);
}

/* Chance de acerto da distância (sem bônus da arma). dist = quadrados até o alvo. */
function distanceHitChance(skill, dist, hands) {
  const s = skill;
  const oneHand = { 1: s + 1, 2: 2.4 * s + 8, 3: 1.55 * s + 6, 4: 1.25 * s + 3, 5: s + 1, 6: 0.8 * s + 3, 7: 0.7 * s + 2 };
  const twoHand = { 1: 1.2 * s + 1, 2: 3.2 * s, 3: 2 * s, 4: 1.55 * s, 5: 1.2 * s + 1, 6: s, 7: s };
  if (hands === 2) return Math.min(90, twoHand[dist]) / 100;
  return Math.min(75, oneHand[dist]) / 100;
}

/* Dano médio por golpe CONTRA a criatura, já descontando armadura e mitigação.
   Suposição: o golpe sorteia um valor uniforme de 0 até 2x o attack value
   (a wiki diz que o attack value é a média; o mínimo/máximo exato não é conhecido).
   A armadura reduz um valor aleatório entre floor(arm/2) e floor(arm/2)*2-1. */
function expectedDamageVs(avgAttack, creature) {
  const max = Math.max(0, Math.round(avgAttack * 2));
  const r = Math.floor(creature.armor / 2);
  const R = Math.max(r, r * 2 - 1);
  const mit = 1 - (creature.mitig || 0) / 100;
  let total = 0, n = 0;
  for (let d = 0; d <= max; d++) {
    for (let a = r; a <= R; a++) {
      total += Math.floor(Math.max(0, d - a) * mit);
      n++;
    }
  }
  return n ? total / n : 0;
}

/* Tudo que a calculadora precisa para uma criatura. */
function fightStats(player, creature) {
  const pr = player.prof || {};
  // Perks da proficiência que somam por cima do attack value.
  const avg = attackValue(player) + player.skill * (pr.skillPct || 0) / 100 + ((player.dist || 2) === 2 ? (pr.range2 || 0) : 0);
  const hit = player.weapon.type === "distance"
    ? Math.min(1, distanceHitChance(player.skill, player.dist || 2, player.weapon.hands || 1) + (pr.hit || 0) / 100)
    : 1;
  const perHit = expectedDamageVs(avg, creature);
  const perAttack = perHit * hit;
  const attacks = perAttack > 0 ? creature.hp / perAttack + 0.5 : Infinity;
  const killSeconds = attacks * ATTACK_INTERVAL_S;
  return { avg, hit, perHit, perAttack, attacks, killSeconds };
}

/* Multiplicador de XP para uma criatura. */
function xpMultiplier(creatureName, boosts) {
  // Taxa de XP (TibiaWiki, Double Experience Events):
  // (100% base + 100% evento Double XP + 50% XP Boost) × 1,5 da stamina verde (só PA).
  let rate = 1;
  if (boosts.doubleXp) rate += 1;
  if (boosts.xpBoost) rate += 0.5;
  if (boosts.stamina === "verde" && boosts.premium) rate *= 1.5;
  if (boosts.stamina === "vermelha") rate *= 0.5;
  // A criatura boostada dá o dobro da experiência base.
  const boosted = boosts.boostedName && boosts.boostedName === creatureName ? 2 : 1;
  return rate * boosted;
}

/* Quantas vezes mais rápido o bicho renasce.
   Boosted: 2x. Evento Rapid Respawn: 5x. Os dois somam (TibiaWiki): 7x. */
function respawnFactor(creatureName, boosts) {
  const boosted = boosts.boostedName === creatureName;
  const f = (boosts.rapid ? 5 : 0) + (boosted ? 2 : 0);
  return f || 1;
}

/* XP por hora caçando UMA criatura sem limite de respawn.
   overhead = segundos extras por kill (andar, lootear, curar). */
function xpPerHourSingle(player, creature, boosts, overhead) {
  const f = fightStats(player, creature);
  if (!isFinite(f.killSeconds)) return { ...f, kph: 0, xph: 0 };
  const t = f.killSeconds + overhead;
  const kph = 3600 / t;
  return { ...f, kph, xph: kph * creature.exp * xpMultiplier(creature.name, boosts) };
}

/* XP por hora de uma ROTA (várias hunts somadas), considerando respawn.
   mobs: { nome: quantidade }, travelMin: minutos de deslocamento por volta,
   respawnS: tempo médio de respawn (s). O boosted renasce 2x mais rápido. */
function routeStats(player, mobs, travelMin, boosts, overhead, respawnS) {
  const rows = [];
  for (const [name, count] of Object.entries(mobs)) {
    const c = CREATURES.find(x => x.name === name);
    if (!c || !count) continue;
    const f = fightStats(player, c);
    const resp = respawnS / respawnFactor(name, boosts);
    rows.push({ c, count, f, resp, mult: xpMultiplier(name, boosts) });
  }
  if (rows.some(r => !isFinite(r.f.killSeconds))) {
    return { rows, impossible: rows.filter(r => !isFinite(r.f.killSeconds)).map(r => r.c.name), xph: 0 };
  }
  // Ponto fixo: se a volta for mais curta que o respawn, nem todo bicho já renasceu.
  let loop = travelMin * 60 + rows.reduce((s, r) => s + r.count * (r.f.killSeconds + overhead), 0);
  for (let i = 0; i < 30; i++) {
    let fight = 0;
    for (const r of rows) {
      r.kills = r.count * Math.min(1, loop / r.resp);
      fight += r.kills * (r.f.killSeconds + overhead);
    }
    loop = Math.max(travelMin * 60 + fight, 1);
  }
  const xpLoop = rows.reduce((s, r) => s + r.kills * r.c.exp * r.mult, 0);
  const killsLoop = rows.reduce((s, r) => s + r.kills, 0);
  return {
    rows,
    loopSeconds: loop,
    xph: (xpLoop * 3600) / loop,
    kph: (killsLoop * 3600) / loop,
  };
}

/* Stamina: minutos offline para ir de "from" até "to" (em minutos de stamina).
   10 min de espera, depois 1 min de stamina a cada 3 min offline até 39h
   e a cada 6 min de 39h até 42h. */
function staminaOfflineMinutes(from, to) {
  if (to <= from) return 0;
  const cut = 39 * 60;
  let mins = 10;
  const normal = Math.max(0, Math.min(to, cut) - from);
  const bonus = Math.max(0, to - Math.max(from, cut));
  mins += normal * 3 + bonus * 6;
  return mins;
}

/* Stamina depois de "off" minutos deslogado (o inverso da função acima). */
function staminaDepoisOffline(from, off) {
  const cut = 39 * 60;
  let sobra = Math.max(0, off - 10);
  const normal = Math.min(Math.floor(sobra / 3), Math.max(0, cut - from));
  sobra -= normal * 3;
  const ate = from + normal;
  return ate < cut ? ate : Math.min(42 * 60, ate + Math.floor(sobra / 6));
}
