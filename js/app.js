/* =====================================================================
   INTERFACE
   ===================================================================== */
const $ = (id) => document.getElementById(id);
const fmt = (n, d = 0) => Number(n).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
/* Lê um número digitado ("3,5" ou "3.5"). Vazio ou inválido vira NaN. */
const num = (v) => parseFloat(String(v).replace(",", "."));

/* Campos numéricos: aceitam só dígitos e vírgula/ponto, e selecionam o valor ao clicar. */
document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.inputMode !== "decimal") return;
  const limpo = el.value.replace(/[^0-9.,]/g, "");
  if (limpo !== el.value) el.value = limpo;
}, true);
document.addEventListener("focusin", (e) => {
  if (e.target.inputMode === "decimal") setTimeout(() => e.target.select(), 0);
});

const API = "https://api.tibiadata.com/v5";
const DEFAULT_WORLD = "Belobra"; // mundo da galera

let todayBoosted = null;      // { name, image_url } vindo da API
let lastRoute = null;         // resultado da rota atual (usado na Meta)
let lastBest = null;          // melhor bicho (usado na Meta)

/* ---------- salvar / carregar ---------- */
const SAVE_IDS = ["level", "weapon", "skill", "dist", "atkOverride", "premium", "mount", "stamina", "xpBoost", "doubleXp", "rapid", "boostedSel", "overhead", "respawn",
  "showBosses", "metaLevel", "metaPct", "metaAlvo", "metaFonte", "metaManual", "metaHorasDia", "stAtualH", "stAtualM", "stAlvoH", "stAlvoM", "stHoraH", "stHoraM", "stDia", "stSimH", "stSimM", "stSimModo", "stDurH", "stDurM", "stComo", "stSaiDia", "stSaiH", "stSaiM", "stEntDia", "stEntH", "stEntM"];

function saveInputs() {
  const s = {};
  for (const id of SAVE_IDS) {
    const el = $(id);
    s[id] = el.type === "checkbox" ? el.checked : el.value;
  }
  s.overheadV2 = true;
  localStorage.setItem("rook.inputs", JSON.stringify(s));
}
function loadInputs() {
  try {
    const s = JSON.parse(localStorage.getItem("rook.inputs") || "{}");
    for (let [id, v] of Object.entries(s)) {
      const el = $(id);
      if (!el) continue;
      if (id === "stamina" && v === "laranja") v = "vermelha"; // nome antigo
      if (id === "overhead" && v === "6" && !s.overheadV2) v = ""; // 6 era o padrão antigo: vira automático
      if (el.type === "checkbox") el.checked = v; else el.value = v;
    }
  } catch (e) { /* ignora */ }
}

/* ---------- hunts (com edição do usuário) ---------- */
let hunts = loadHunts();
function loadHunts() {
  try {
    const s = JSON.parse(localStorage.getItem("rook.hunts.v1"));
    if (Array.isArray(s) && s.length) {
      const sk = s.find(h => h.id === "skeletons");
      if (sk && sk.mobs && sk.mobs.Skeleton === 6) sk.mobs.Skeleton = 5; // padrão antigo
      // Corrige os padrões antigos, só se a pessoa não mexeu neles
      const antigo = (id, mobs, travel) => {
        const h = s.find(x => x.id === id), novo = HUNTS.find(x => x.id === id);
        if (h && +h.travelMin === travel && JSON.stringify(h.mobs) === JSON.stringify(mobs)) { h.mobs = { ...novo.mobs }; h.travelMin = novo.travelMin; }
      };
      antigo("minohell", { Minotaur: 9 }, 3);
      antigo("skeletons", { Skeleton: 5 }, 2);
      // Hunts novas do site aparecem também para quem já tinha a lista salva
      const novas = HUNTS.filter(h => !s.some(x => x.id === h.id)).map(h => ({ ...h, mobs: { ...h.mobs }, on: false }));
      const i = s.findIndex(h => h.custom);
      s.splice(i < 0 ? s.length : i, 0, ...novas);
      return s;
    }
  } catch (e) { /* ignora */ }
  return HUNTS.map(h => ({ ...h, mobs: { ...h.mobs }, on: h.id === "trolls" }));
}
function saveHunts() { localStorage.setItem("rook.hunts.v1", JSON.stringify(hunts)); }

/* ---------- proficiência (guardada por arma) ---------- */
let profs = (() => { try { return JSON.parse(localStorage.getItem("rook.prof")) || {}; } catch (e) { return {}; } })();
const weaponNow = () => WEAPONS.find(w => w.name === $("weapon").value) || WEAPONS[0];
const profTree = (w) => PROFICIENCY[w.prof] || [];
function profState(w) { return profs[w.name] || { nivel: 0, esc: {} }; }

/* Soma os perks ativos (nível escolhido e opção escolhida em cada nível). */
function profBonus(w) {
  const st = profState(w), tree = profTree(w);
  const tot = { atk: 0, skillPct: 0, hit: 0, range2: 0, nivel: st.nivel, ativos: [] };
  tree.slice(0, st.nivel).forEach((opts, i) => {
    const o = opts[Math.min(opts.length - 1, st.esc[i + 1] || 0)];
    tot.ativos.push(o.txt);
    for (const k of ["atk", "skillPct", "hit", "range2"]) tot[k] += o[k] || 0;
  });
  return tot;
}

/* Monta o select de nível e as escolhas da arma atual. */
function renderProfUI() {
  const w = weaponNow(), tree = profTree(w), st = profState(w);
  $("profArma").textContent = `(${w.name}: ${tree.length} níveis)`;
  $("profNivel").innerHTML = `<option value="0">Nenhuma</option>` +
    tree.map((_, i) => `<option value="${i + 1}">Nível ${i + 1}</option>`).join("");
  $("profNivel").value = String(Math.min(st.nivel, tree.length));
  $("profEscolhas").innerHTML = tree.map((opts, i) => opts.length < 2 || i >= st.nivel ? "" :
    `<label>Escolha do nível ${i + 1}
      <select class="prof-esc" data-lv="${i + 1}">${opts.map((o, j) => `<option value="${j}">${o.txt}</option>`).join("")}</select>
    </label>`).join("");
  document.querySelectorAll(".prof-esc").forEach(s => { s.value = String(st.esc[s.dataset.lv] || 0); });
  $("profLista").innerHTML = tree.map((opts, i) => {
    const on = i < st.nivel;
    const o = opts[Math.min(opts.length - 1, st.esc[i + 1] || 0)];
    const txt = on ? o.txt : opts.map(x => x.txt).join(" ou ");
    const conta = opts.some(x => x.atk || x.skillPct || x.hit || x.range2);
    return `<li class="${on ? "on" : "off"}${conta ? "" : " sem"}">Nv ${i + 1}: ${txt}</li>`;
  }).join("");
  const b = profBonus(w);
  $("notaProf").hidden = !(num($("atkOverride").value) > 0 && b.atk > 0);
  $("notaProf").textContent = `O attack value do Cyclopedia já inclui os +${b.atk} de ataque da proficiência; o site não soma de novo.`;
}
function saveProf() {
  const w = weaponNow();
  const st = { nivel: +$("profNivel").value || 0, esc: { ...profState(w).esc } };
  document.querySelectorAll(".prof-esc").forEach(s => { st.esc[s.dataset.lv] = +s.value; });
  profs[w.name] = st;
  localStorage.setItem("rook.prof", JSON.stringify(profs));
}
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.id === "profNivel" || t.classList.contains("prof-esc")) saveProf();
  if (t.id === "profNivel" || t.classList.contains("prof-esc") || t.id === "weapon" || t.id === "atkOverride") renderProfUI();
}, true);

/* ---------- leitura do personagem ---------- */
function getPlayer() {
  const weapon = WEAPONS.find(w => w.name === $("weapon").value) || WEAPONS[0];
  return {
    level: Math.max(1, num($("level").value) || 1),
    skill: Math.max(0, num($("skill").value) || 10),
    weapon,
    dist: num($("dist").value),
    mount: $("mount").checked,
    atkOverride: num($("atkOverride").value) || 0,
    prof: profBonus(weapon),
  };
}
function boostedName() {
  const v = $("boostedSel").value;
  if (v === "auto") return todayBoosted && CREATURES.some(c => c.name === todayBoosted.name) ? todayBoosted.name : null;
  if (v === "nenhum") return null;
  return v;
}
function getBoosts(over = {}) {
  return {
    boostedName: boostedName(),
    premium: $("premium").checked,
    xpBoost: $("xpBoost").checked,
    doubleXp: $("doubleXp").checked,
    rapid: $("rapid").checked,
    stamina: $("stamina").value,
    ...over,
  };
}
/* Segundos extras por kill. Em branco = automático pelo tipo de arma:
   arco/spear atiram andando (nas hunts da galera sobrou ~0,3 s por kill); corpo a corpo precisa ir até o bicho. */
// Corpo a corpo: 1,4 s em duas hunts reais de katana (08 e 09/12/2026), arredondado.
const OVERHEAD_AUTO = { distance: 0.5, melee: 1.5 };
const overheadAuto = () => getPlayer().weapon.type === "distance" ? OVERHEAD_AUTO.distance : OVERHEAD_AUTO.melee;
const overhead = () => {
  const v = num($("overhead").value);
  return isNaN(v) ? overheadAuto() : Math.max(0, v);
};
const respawn = () => Math.max(10, num($("respawn").value) || 60);

/* ---------- setup ---------- */
function fillSelects() {
  const groups = { sword: "Espadas (sword)", club: "Clavas (club)", axe: "Machados (axe)", distance: "Distância" };
  $("weapon").innerHTML = Object.entries(groups).map(([t, label]) =>
    `<optgroup label="${label}">` +
    WEAPONS.filter(w => w.type === t).map(w => `<option value="${w.name}">${w.name} (atk ${w.atk})</option>`).join("") +
    `</optgroup>`).join("");
  $("weapon").value = "Sword";
  refreshBoostedSelect();
}
function refreshBoostedSelect() {
  const keep = $("boostedSel").value || "auto";
  const autoTxt = todayBoosted
    ? `Automático (hoje: ${todayBoosted.name})`
    : "Automático (boosted de hoje)";
  $("boostedSel").innerHTML =
    `<option value="auto">${autoTxt}</option><option value="nenhum">Nenhum</option>` +
    `<optgroup label="Simular">` +
    CREATURES.filter(c => !c.boss).map(c => `<option value="${c.name}">${c.name}</option>`).join("") +
    `</optgroup>`;
  $("boostedSel").value = keep;
}

/* ---------- personagem ---------- */
function renderPersonagem() {
  const p = getPlayer();
  const isDist = p.weapon.type === "distance";
  $("distWrap").hidden = !isDist;
  const skillNames = { sword: "Sword fighting", club: "Club fighting", axe: "Axe fighting", distance: "Distance fighting" };
  $("skillLabel").textContent = skillNames[p.weapon.type];
  const av = attackValue(p);
  const hit = isDist ? Math.min(1, distanceHitChance(p.skill, p.dist, p.weapon.hands) + p.prof.hit / 100) : 1;
  const b = getBoosts();
  const rate = xpMultiplier("__nenhum__", b);
  $("notaPA").hidden = !(b.stamina === "verde" && !b.premium);
  $("notaVermelha").hidden = b.stamina !== "vermelha";
  $("notaMount").hidden = !(p.mount && !b.premium);
  $("overheadAuto").innerHTML = $("overhead").value.trim()
    ? `Ajustado por você. <button type="button" class="link-btn voltar-auto">Voltar para o automático (${fmt(overheadAuto(), 1)} s)</button>`
    : (isDist ? `Automático: ${fmt(OVERHEAD_AUTO.distance, 1)} s (arco/spear atiram andando)` : `Automático: ${fmt(OVERHEAD_AUTO.melee, 1)} s (corpo a corpo anda até o bicho)`);
  const eventos = [b.doubleXp && "Double XP", b.rapid && "Rapid Respawn"].filter(Boolean);
  $("resumoPersonagem").innerHTML = `
    <div><span>Dano médio (attack value)</span><b>${fmt(av)}</b></div>
    ${p.prof.nivel ? `<div><span>Proficiência</span><b>nível ${p.prof.nivel}${p.prof.skillPct || p.prof.range2 ? ` (+${fmt(p.skill * p.prof.skillPct / 100 + (p.dist === 2 ? p.prof.range2 : 0), 1)} de dano)` : ""}</b></div>` : ""}
    ${isDist ? `<div><span>Chance de acerto</span><b>${fmt(hit * 100)}%</b></div>` : ""}
    <div><span>Vida</span><b>${fmt(playerHP(p.level))} HP</b></div>
    <div><span>Speed</span><b>${playerSpeed(p.level, p.mount)}${p.mount ? " (montado)" : ""}</b></div>
    <div><span>Taxa de XP</span><b>${fmt(rate * 100)}%</b></div>
    ${b.boostedName ? `<div><span>Boosted</span><b>${b.boostedName} (2×)</b></div>` : ""}
    ${eventos.length ? `<div><span>Evento</span><b>${eventos.join(" + ")}</b></div>` : ""}`;
}

/* ---------- aba bichos ---------- */
function dangerClass(c, hp) {
  const r = c.maxDmg / hp;
  if (r < 0.08) return ["p-baixo", "Baixo"];
  if (r < 0.16) return ["p-medio", "Médio"];
  if (r < 0.3) return ["p-alto", "Alto"];
  return ["p-mortal", "Muito alto"];
}
function renderBichos() {
  const p = getPlayer();
  const b = getBoosts();
  const hp = playerHP(p.level);
  const list = CREATURES.filter(c => $("showBosses").checked || !c.boss)
    .map(c => ({ c, s: xpPerHourSingle(p, c, b, overhead()) }))
    .sort((a, z) => z.s.xph - a.s.xph);
  lastBest = list.find(x => !x.c.boss && x.s.xph > 0) || null;
  $("tabelaBichos").querySelector("tbody").innerHTML = list.map(({ c, s }, i) => {
    const [cls, txt] = dangerClass(c, hp);
    const ok = isFinite(s.killSeconds);
    const tags = (c.name === b.boostedName ? `<span class="tag boost">BOOSTED 2×</span>` : "") +
      (c.boss ? `<span class="tag boss">boss</span>` : "") +
      (c.armorEstimada ? `<span class="tag est" title="Armadura não informada na wiki: valor estimado">arm. ≈</span>` : "");
    return `<tr class="${i === 0 && ok ? "top1" : ""}">
      <td>${c.name}${tags}</td>
      <td>${c.hp}</td><td>${c.exp}</td><td>${c.armor}</td>
      <td>${fmt(s.perAttack, 1)}</td>
      <td>${ok ? fmt(s.attacks, 1) : "—"}</td>
      <td>${ok ? fmt(s.killSeconds, 0) + " s" : `<span class="nao-mata">não fura</span>`}</td>
      <td>${ok ? fmt(s.kph) : "—"}</td>
      <td class="xph">${ok ? fmt(s.xph) : "0"}</td>
      <td class="perigo ${cls}">${txt}</td>
    </tr>`;
  }).join("");
}

/* ---------- aba rotas ---------- */
function mobOptions(exclude = []) {
  return CREATURES.filter(c => !exclude.includes(c.name))
    .map(c => `<option value="${c.name}">${c.name}</option>`).join("");
}
function renderHunts() {
  $("listaHunts").innerHTML = hunts.map((h, i) => `
    <div class="hunt ${h.on ? "on" : ""}" data-i="${i}">
      <div class="hunt-topo">
        <input type="checkbox" class="h-on" ${h.on ? "checked" : ""} aria-label="Usar ${esc(h.name)}">
        <div><b>${esc(h.name)}</b><small>${esc(h.where || "Hunt personalizada")}</small></div>
        ${h.custom ? `<button class="del" title="Apagar">✕</button>` : ""}
      </div>
      <div class="mobs">
        ${Object.entries(h.mobs).map(([m, n]) => `
          <div class="mob"><span>${m}</span>
            <input type="text" inputmode="decimal" autocomplete="off" min="0" max="99" value="${n}" data-mob="${m}" class="h-count" aria-label="Quantidade de ${m}">
          </div>`).join("")}
      </div>
      <div class="add-mob">
        <select class="h-newmob"><option value="">+ adicionar bicho…</option>${mobOptions(Object.keys(h.mobs))}</select>
      </div>
      <div class="travel"><span>Minutos andando por volta (a pé)</span>
        <input type="text" inputmode="decimal" autocomplete="off" min="0" step="0.5" value="${h.travelMin}" class="h-travel" aria-label="Minutos andando">
      </div>
      ${botaoEnviarHunt(h)}
    </div>`).join("") +
    `<div class="hunt" style="display:flex;align-items:center;justify-content:center">
       <button class="btn mini sec" id="resetHunts" style="margin:0">Restaurar hunts padrão</button>
     </div>`;
}
function routeResult(boosts) {
  const mobs = {};
  let travel = 0;
  for (const h of hunts.filter(h => h.on)) {
    travel += +h.travelMin || 0;
    for (const [m, n] of Object.entries(h.mobs)) mobs[m] = (mobs[m] || 0) + (+n || 0);
  }
  const p = getPlayer();
  travel *= travelFactor(p.level, p.mount);
  return { mobs, travel, r: routeStats(p, mobs, travel, boosts, overhead(), respawn()) };
}
function renderRota() {
  const sel = hunts.filter(h => h.on);
  if (!sel.length) {
    lastRoute = null;
    $("resultadoRota").innerHTML = `<p class="sub">Marque pelo menos uma hunt abaixo.</p>`;
    return;
  }
  const b = getBoosts();
  const { r, mobs, travel } = routeResult(b);
  lastRoute = r;
  if (r.impossible) {
    $("resultadoRota").innerHTML = `<p class="nao-mata">Com esse personagem você não consegue causar dano em: ${r.impossible.join(", ")}. Tire esses bichos da rota ou aumente a skill/arma.</p>`;
    return;
  }
  const sc = (over) => routeResult(getBoosts(over)).r.xph;
  const pa = { premium: true, stamina: "verde", xpBoost: false, doubleXp: false };
  const scenarios = [
    ["Free, sem bônus nem evento", sc({ premium: false, xpBoost: false, doubleXp: false, rapid: false, stamina: "normal", boostedName: null })],
    ["PA (stamina verde)", sc(pa)],
    ["PA + XP Boost", sc({ ...pa, xpBoost: true })],
    ["PA + XP Boost + Double XP", sc({ ...pa, xpBoost: true, doubleXp: true })],
  ];
  const boostedInRoute = b.boostedName && mobs[b.boostedName];
  $("resultadoRota").innerHTML = `
    <div class="sub">Rota: ${sel.map(h => esc(h.name)).join(" + ")}</div>
    <div class="big">${fmt(r.xph)} XP/h</div>
    <div class="sub">com o que você marcou · ${fmt(r.kph)} kills por hora · uma volta leva ${fmt(r.loopSeconds / 60, 1)} min</div>
    ${getPlayer().mount ? `<div class="sub">Montado: ${fmt(travel, 1)} min andando por volta, em vez de ${fmt(travel / travelFactor(getPlayer().level, true), 1)} min a pé.</div>` : ""}
    ${boostedInRoute ? `<p><span class="tag boost">BOOSTED</span> ${b.boostedName} está na sua rota: 2× XP e respawn 2× mais rápido.</p>` : ""}
    <div class="comparativo">${scenarios.map(([t, v]) => `<div><small>${t}</small><b>${fmt(v)}</b></div>`).join("")}</div>
    <div class="tabela-wrap"><table>
      <thead><tr><th>Bicho</th><th>Qtd.</th><th>Kills/volta</th><th>Tempo/kill</th><th>XP/volta</th></tr></thead>
      <tbody>${r.rows.map(x => `<tr>
        <td>${x.c.name}${x.c.name === b.boostedName ? `<span class="tag boost">2×</span>` : ""}</td>
        <td>${x.count}</td><td>${fmt(x.kills, 1)}</td><td>${fmt(x.f.killSeconds)} s</td>
        <td>${fmt(x.kills * x.c.exp * x.mult)}</td></tr>`).join("")}</tbody>
    </table></div>
    <p class="sub">Se "Kills/volta" for menor que a quantidade, a volta está mais rápida que o respawn. Adicionar outra hunt à rota aproveita esse tempo.</p>`;
}

/* ---------- aba meta ---------- */
function renderMeta() {
  $("metaManualWrap").hidden = $("metaFonte").value !== "manual";
  const L = Math.max(1, num($("metaLevel").value) || 1);
  const pct = Math.min(99.99, Math.max(0, num($("metaPct").value) || 0)) / 100;
  const T = Math.max(L + 1, num($("metaAlvo").value) || L + 1);
  const atual = expForLevel(L) + pct * (expForLevel(L + 1) - expForLevel(L));
  const falta = expForLevel(T) - atual;
  let xph = 0, fonte = "";
  const f = $("metaFonte").value;
  if (f === "rota") { xph = lastRoute && lastRoute.xph || 0; fonte = "rota marcada"; }
  else if (f === "melhor") { xph = lastBest ? lastBest.s.xph : 0; fonte = lastBest ? `${lastBest.c.name} sem parar` : ""; }
  else { xph = num($("metaManual").value) || 0; fonte = "valor digitado"; }
  const hpd = Math.max(0.5, num($("metaHorasDia").value) || 1);
  if (!xph) {
    $("resultadoMeta").innerHTML = `<p class="sub">Monte uma rota na aba Rotas (ou escolha outra fonte de XP/h).</p>`;
    return;
  }
  // A stamina verde (PA) dura só 3h: depois disso a XP/h cai para a taxa normal.
  let horas = falta / xph, notaVerde = "";
  const b = getBoosts();
  if (b.premium && b.stamina === "verde" && f !== "manual") {
    const nb = getBoosts({ stamina: "normal" });
    const xphNormal = f === "rota"
      ? routeResult(nb).r.xph
      : xpPerHourSingle(getPlayer(), lastBest.c, nb, overhead()).xph;
    const verde = Math.min(3, falta / xph);
    horas = verde + Math.max(0, falta - verde * xph) / (xphNormal || Infinity);
    notaVerde = `<p class="sub">Contando 3h de stamina verde (${fmt(xph)} XP/h) e o resto a ${fmt(xphNormal)} XP/h.</p>`;
  }
  $("resultadoMeta").innerHTML = `
    <div class="sub">Do level ${L} (${fmt(pct * 100)}%) até o level ${T}</div>
    <div class="big">${fmtHoras(horas)}</div>
    <div class="sub">de hunt, ou cerca de <b>${fmt(Math.ceil(horas / hpd))} dia(s)</b> caçando ${fmt(hpd, 1)}h por dia</div>
    <div style="margin-top:12px">
      <div class="kv"><span>XP que falta</span><b>${fmt(falta)}</b></div>
      <div class="kv"><span>XP/h usada (${fonte})</span><b>${fmt(xph)}</b></div>
      <div class="kv"><span>Stamina gasta</span><b>${fmtHoras(horas)}</b></div>
      <div class="kv"><span>Próximo level (${L + 1}) em</span><b>${fmtHoras((expForLevel(L + 1) - atual) / xph)}</b></div>
    </div>${notaVerde}`;
}
function fmtMin(seg) { return seg >= 3600 ? fmtHoras(seg / 3600) : fmt(seg / 60) + " min"; }
function fmtHoras(h) {
  if (!isFinite(h)) return "—";
  const t = Math.round(h * 60);
  const hh = Math.floor(t / 60), mm = t % 60;
  return hh ? `${fmt(hh)}h ${String(mm).padStart(2, "0")}min` : `${mm} min`;
}

/* ---------- aba stamina ---------- */
function parseHM(s) {
  const m = String(s).trim().match(/^(\d{1,2})(?::(\d{1,2}))?$/);
  if (!m) return null;
  return Math.min(42 * 60, +m[1] * 60 + (+m[2] || 0));
}
/* Junta os dois quadradinhos (horas : minutos) em "HH:MM". Vazio se os dois estiverem vazios. */
function hm(id) {
  const h = $(id + "H").value.trim(), m = $(id + "M").value.trim();
  if (!h && !m) return "";
  return `${String(+h || 0).padStart(2, "0")}:${String(Math.min(59, +m || 0)).padStart(2, "0")}`;
}
/* Horas : minutos. Digitando "4027" nas horas, "40" fica nas horas e "27" vai para os minutos. */
document.addEventListener("input", (e) => {
  const el = e.target;
  if (!el.closest || !el.closest(".hm")) return;
  const dig = el.value.replace(/\D/g, "");
  const ehHora = el.id.endsWith("H");
  el.value = dig.slice(0, 2);
  const max = +el.dataset.max;
  if (el.value.length === 2 && +el.value > max) el.value = String(max);
  if (ehHora && dig.length >= 2) {
    const min = $(el.id.slice(0, -1) + "M");
    if (dig.length > 2) min.value = dig.slice(2, 4);
    min.focus();
    min.setSelectionRange(dig.length > 2 ? min.value.length : 0, min.value.length);
  }
}, true);

function renderStamina() {
  const a = parseHM(hm("stAtual")), t = parseHM(hm("stAlvo"));
  if (a == null || t == null) {
    $("resultadoStamina").innerHTML = `<p class="nao-mata">Use o formato horas:minutos, ex: 30:00</p>`;
    return;
  }
  const off = staminaOfflineMinutes(a, t);
  const alvoTxt = t >= 42 * 60 ? "cheia (42:00)" : hm("stAlvo");
  // Quando deslogou: dia escolhido (hoje/ontem/anteontem) + horário; sem horário = agora.
  const agora = new Date();
  const saida = new Date(agora);
  const diaSaida = +$("stDia").value || 0;
  const nomesDia = ["hoje", "ontem", "anteontem"];
  let saidaTxt = "agora";
  if (hm("stHora")) {
    const [h, m] = hm("stHora").split(":").map(Number);
    saida.setDate(saida.getDate() - diaSaida);
    saida.setHours(h, m, 0, 0);
    saidaTxt = `${nomesDia[diaSaida]} às ${hm("stHora")}`;
  }
  const volta = new Date(saida.getTime() + off * 60 * 1000);
  const hora = volta.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const dias = Math.round((new Date(volta).setHours(0, 0, 0, 0) - new Date(agora).setHours(0, 0, 0, 0)) / 864e5);
  const semana = volta.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });
  const diaTxt = { "-2": "anteontem", "-1": "ontem", "0": "hoje", "1": "amanhã" }[dias];
  const quando = diaTxt ? `${diaTxt} (${semana})` : semana;
  const falta = (volta - agora) / 60000;
  const ateVermelha = Math.max(0, a - 14 * 60);
  const verde = Math.max(0, a - 39 * 60);
  const topo = !off ? null : falta <= 0 ? `
    <div class="sub">Deslogou ${saidaTxt}: sua stamina ficou ${alvoTxt} às ${hora} de ${quando}</div>
    <div class="big">Já pode logar!</div>
    <div class="sub">eram ${fmtHoras(off / 60)} offline</div>` : `
    <div class="sub">Deslogando ${saidaTxt}, sua stamina fica ${alvoTxt} às</div>
    <div class="big">${hora}</div>
    <div class="sub">${quando} · faltam ${fmtHoras(falta / 60)} (${fmtHoras(off / 60)} offline no total)</div>`;
  const topoCheio = `
    <div class="big">Já está ${alvoTxt}</div>
    <div class="sub">Pode logar quando quiser.</div>`;
  const avisoVermelha = a < 14 * 60
    ? `<p class="aviso-vermelho">⚠ Com ${hm("stAtual")} sua stamina está <b>vermelha</b>: você ganha só <b>metade da XP</b>. Descanse até passar de 14:00.</p>`
    : "";
  $("resultadoStamina").innerHTML = `${avisoVermelha}${topo || topoCheio}
    <div style="margin-top:12px">
      <div class="kv"><span>Stamina verde restante (+50%)</span><b>${fmtHoras(verde / 60)}</b></div>
      <div class="kv"><span>Pode caçar até ficar vermelha (metade da XP)</span><b>${fmtHoras(ateVermelha / 60)}</b></div>
      <div class="kv"><span>Recuperar de 39h até 42h</span><b>18h 10min offline</b></div>
    </div>`;
}

/* "Se eu logar X horas, com quanto fico?" */
function renderStaminaSim() {
  const out = $("resultadoStaminaSim"), a = parseHM(hm("stSim"));
  const on = $("stSimModo").value === "on", porHora = !on && $("stComo").value === "horas";
  $("stSimRot").textContent = on ? "Minha stamina agora" : "Stamina quando desloguei";
  $("stComoWrap").hidden = on;
  $("stHorasWrap").hidden = !porHora;
  $("stDurWrap").hidden = porHora;
  const aviso = (t) => { out.innerHTML = `<p class="sub">${t}</p>`; };
  let d;
  if (porHora) {
    if (a == null || !hm("stEnt")) return aviso("Preencha sua stamina e a hora que vai logar.");
    const dia = (id, txt) => {
      const x = new Date(), [h, m] = txt.split(":").map(Number);
      x.setDate(x.getDate() + +$(id).value);
      x.setHours(h, m, 0, 0);
      return x;
    };
    const saiu = hm("stSai") ? dia("stSaiDia", hm("stSai")) : new Date(new Date().setSeconds(0, 0));
    d = Math.round((dia("stEntDia", hm("stEnt")) - saiu) / 60000);
    if (d <= 0) return aviso("A hora de logar ficou antes da hora que deslogou. Confira os dias (hoje, ontem, amanhã).");
  } else {
    const [h, m] = hm("stDur").split(":").map(Number);
    d = h * 60 + m;
    if (a == null || !d) return aviso("Preencha sua stamina e por quanto tempo.");
  }
  const hhmm = (x) => `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
  const linha = (t, v) => `<div class="kv"><span>${t}</span><b>${v}</b></div>`;
  const fim = on ? Math.max(0, a - d) : staminaDepoisOffline(a, d);
  const cor = fim > 39 * 60 ? "verde" : fim < 14 * 60 ? "vermelha" : "normal";
  let extra = "";
  if (on) {
    const entre = (min, max) => Math.max(0, Math.min(a, max) - Math.max(fim, min));
    const verde = entre(39 * 60, 42 * 60), normal = entre(14 * 60, 39 * 60), vermelha = entre(0, 14 * 60);
    if (verde) extra += linha("Na stamina verde (+50% se for PA)", fmtHoras(verde / 60));
    if (normal) extra += linha("Na stamina normal", fmtHoras(normal / 60));
    if (vermelha) extra += linha("Na vermelha (metade da XP)", fmtHoras(vermelha / 60));
    extra += linha(`Para voltar a ${hhmm(a)}`, `${fmtHoras(staminaOfflineMinutes(fim, a) / 60)} offline`);
    if (d > a) extra += `<p class="aviso-vermelho">⚠ Sua stamina acaba antes, depois de ${fmtHoras(a / 60)}.</p>`;
  } else {
    extra += linha("Recupera", fmtHoras((fim - a) / 60));
    if (porHora) extra += linha("Tempo deslogado", fmtHoras(d / 60));
    if (fim < 42 * 60) extra += linha("Para encher (42:00), falta mais", `${fmtHoras((staminaOfflineMinutes(a, 42 * 60) - d) / 60)} offline`);
  }
  out.innerHTML = `
    <div class="sub">${on ? `Caçando por ${fmtHoras(d / 60)}` : porHora ? `Logando ${$("stEntDia").selectedOptions[0].textContent.toLowerCase()} às ${hm("stEnt")}` : `Deslogado por ${fmtHoras(d / 60)}`}, sua stamina vai de ${hhmm(a)} para</div>
    <div class="big">${hhmm(fim)}</div>
    <div class="sub">stamina ${cor}</div>
    <div style="margin-top:12px">${extra}</div>`;
}

/* ---------- aba hoje ---------- */
async function loadBoosted() {
  try {
    const j = await fetch(`${API}/creatures`).then(r => r.json());
    todayBoosted = j.creatures.boosted;
  } catch (e) {
    todayBoosted = null;
  }
  refreshBoostedSelect();
  renderBoosted();
  renderAll();
}
function renderBoosted() {
  const banner = $("boostedBanner"), card = $("boostedCard");
  if (!todayBoosted) {
    banner.textContent = "Não foi possível carregar o boosted de hoje.";
    card.innerHTML = `<h3>Boosted creature</h3><p class="sub">A TibiaData não respondeu. Você ainda pode simular um boosted no painel ao lado.</p>`;
    return;
  }
  const inRook = CREATURES.some(c => c.name === todayBoosted.name);
  const img = `<img src="${todayBoosted.image_url}" alt="">`;
  banner.className = "boosted-banner" + (inRook ? " rook" : "");
  banner.innerHTML = `${img}<span>Boosted hoje: <b>${todayBoosted.name}</b>${inRook ? " · tem em Rook!" : ""}</span>`;
  card.innerHTML = `
    <h3>Boosted creature de hoje</h3>
    <div class="boosted-big">${img}<div>
      <div class="big" style="font-size:1.5rem">${todayBoosted.name}</div>
      <div class="sub">${inRook
        ? "Esse bicho existe em Rookgaard! Hoje ele dá 2× XP, 2× loot e renasce 2× mais rápido. As calculadoras já estão contando isso."
        : "Esse bicho não existe em Rookgaard, então o boosted de hoje não muda nada para vocês."}</div>
    </div></div>
    <p class="sub">Muda todo dia no server save. Um bicho boostado fica 30 dias sem poder ser sorteado de novo.</p>`;
}

async function loadWorlds() {
  try {
    const j = await fetch(`${API}/worlds`).then(r => r.json());
    const names = j.worlds.regular_worlds.map(w => w.name).sort();
    const saved = localStorage.getItem("rook.world") || DEFAULT_WORLD;
    $("world").innerHTML = `<option value="">Escolha seu mundo…</option>` + names.map(n => `<option>${n}</option>`).join("");
    if (names.includes(saved)) $("world").value = saved;
  } catch (e) {
    $("world").innerHTML = `<option value="">Não foi possível carregar os mundos</option>`;
  }
  renderBosses();
}
async function renderBosses() {
  const world = $("world").value;
  let stats = null;
  if (world) {
    localStorage.setItem("rook.world", world);
    $("bossInfo").innerHTML = `<p class="sub">Carregando kill statistics de ${world}…</p>`;
    try {
      const j = await fetch(`${API}/killstatistics/${encodeURIComponent(world)}`).then(r => r.json());
      stats = {};
      for (const e of j.killstatistics.entries) stats[e.race] = e;
    } catch (e) { stats = null; }
  }
  const K = 21; // peso (em dias) da média global
  $("bossInfo").innerHTML = `<div class="boss-grid">${ROOK_BOSSES.map(b => {
    const s = stats && stats[b.name];
    const week = s ? s.last_week_killed : null;
    const day = s ? s.last_day_killed : null;
    const rate = week == null ? b.killsPerWorldDay : (week + b.killsPerWorldDay * K) / (7 + K);
    const p = 1 - Math.exp(-rate);
    const cada = rate > 0 ? 1 / rate : Infinity;
    return `<div class="boss ${b.name === "Apprentice Sheng" ? "sheng" : ""}">
      <b>${b.name}</b>
      <small>${b.where}</small>
      <div class="pct">${fmt(p * 100, 1)}%</div>
      <div class="barra"><span style="width:${Math.min(100, p * 100 * 3)}%"></span></div>
      <small>${b.quest ? "Aparece quando alguém faz a quest" : "chance estimada de aparecer hoje"} · ~1 a cada ${fmt(cada, 0)} dias</small>
      ${s ? `<small>Em ${world}: ${day} morte(s) ontem, ${week} nos últimos 7 dias</small>` : world ? `<small>Sem registro em ${world} na última semana.</small>` : ""}
    </div>`;
  }).join("")}</div>`;
}

/* ---------- abas ---------- */
document.querySelectorAll(".aba").forEach(btn => btn.addEventListener("click", (e) => {
  document.querySelectorAll(".aba").forEach(b => b.classList.toggle("ativa", b === btn));
  document.querySelectorAll(".conteudo").forEach(s => s.classList.toggle("ativo", s.id === "aba-" + btn.dataset.aba));
  document.body.dataset.aba = btn.dataset.aba;
  localStorage.setItem("rook.aba", btn.dataset.aba);
  // No celular o conteúdo fica abaixo do personagem: leva a pessoa até ele.
  if (e.isTrusted && matchMedia("(max-width: 900px)").matches) $("aba-" + btn.dataset.aba).scrollIntoView();
}));

document.querySelector(".ir-menu").addEventListener("click", (e) => { e.preventDefault(); scrollTo(0, 0); });

/* ---------- aba minha hunt (Hunt Analyser) ---------- */
function parseAnalyser(txt) {
  const n = (s) => parseInt(String(s).replace(/[.,\s]/g, ""), 10) || 0;
  const pick = (re) => { const m = txt.match(re); return m ? m[1] : null; };
  const sess = txt.match(/Session:\s*(\d+):(\d+)h/i);
  const kills = [];
  const bloco = txt.split(/Killed Monsters:/i)[1] || "";
  for (const linha of bloco.split(/\r?\n/)) {
    if (/Looted Items:/i.test(linha)) break;
    const m = linha.match(/^\s*([\d.,]+)x\s+(.+?)\s*$/);
    if (m) kills.push({ count: n(m[1]), nome: m[2] });
  }
  return {
    segundos: sess ? (+sess[1] * 60 + +sess[2]) * 60 : 0,
    raw: n(pick(/Raw XP Gain:\s*([\d.,]+)/i)),
    xp: n(pick(/(?:^|\n)\s*XP Gain:\s*([\d.,]+)/i)),
    balance: pick(/Balance:\s*(-?[\d.,]+)/i),
    saldo: (m => m ? (m[0] === "-" ? -1 : 1) * n(m.replace("-", "")) : null)(pick(/Balance:\s*(-?[\d.,]+)/i)),
    kills,
  };
}
function renderAnalyser() {
  const txt = $("analyserTxt").value;
  localStorage.setItem("rook.analyser", txt);
  const out = $("resultadoAnalyser");
  huntAtual = null;
  renderSalvas();
  if (!txt.trim()) { out.innerHTML = `<p class="sub">Cole os dados ao lado.</p>`; return; }
  if (!resultadoVisto) { out.innerHTML = `<p class="sub">Confira o personagem no painel e clique em <b>Ver resultado</b>.</p>`; return; }
  const a = parseAnalyser(txt);
  if (!a.segundos || !a.kills.length) {
    out.innerHTML = `<p class="nao-mata">Não reconheci os dados. Cole o texto inteiro do Hunt Analyser (precisa ter "Session:" e "Killed Monsters:").</p>`;
    return;
  }
  const p = getPlayer();
  const minReal = num($("analyserMin").value);
  const usouReal = minReal > 0 && minReal * 60 < a.segundos;
  if (usouReal) a.segundos = minReal * 60;
  const horas = a.segundos / 3600;
  const rows = a.kills.map(k => {
    const c = CREATURES.find(x => x.name.toLowerCase() === k.nome.toLowerCase());
    const zero = ZERO_XP.some(z => z.toLowerCase() === k.nome.toLowerCase());
    return { ...k, c, zero, f: c ? fightStats(p, c) : null };
  });
  const conhecidos = rows.filter(r => r.c && isFinite(r.f.killSeconds));
  const total = rows.filter(r => !r.zero).reduce((s, r) => s + r.count, 0);
  const totalConh = conhecidos.reduce((s, r) => s + r.count, 0);
  const lutando = conhecidos.reduce((s, r) => s + r.count * r.f.killSeconds, 0);
  const rawCalc = conhecidos.reduce((s, r) => s + r.count * r.c.exp, 0);
  const extra = totalConh ? (a.segundos - lutando) / totalConh : 0;
  const kphSite = totalConh ? 3600 / (lutando / totalConh + overhead()) : 0;
  // Se o analyser não trouxe "Raw XP Gain", calculamos pela XP dos bichos.
  const raw = a.raw || rawCalc;
  const rawTxt = a.raw ? "" : " (calculada)";
  const taxa = raw ? a.xp / raw : 0;
  const desconhecidos = rows.filter(r => !r.c && !r.zero).map(r => r.nome);
  const parado = totalConh ? Math.max(0, extra) * totalConh / a.segundos : 0;
  // O painel bate com quem caçou? Taxa de XP e velocidade de kill denunciam quando não.
  const taxaPainel = xpMultiplier("__nenhum__", getBoosts({ boostedName: null }));
  const avisos = [];
  if (taxa && Math.abs(taxa - taxaPainel) > 0.1)
    avisos.push(`A taxa de XP da hunt foi ${fmt(taxa * 100)}%, mas o painel está em ${fmt(taxaPainel * 100)}% (confira PA, stamina, XP Boost e Double XP).`);
  if (extra < -1)
    avisos.push(`Quem caçou matou ${fmt(-extra, 1)} s mais rápido por kill do que o personagem do painel (confira level, arma, skill e attack value${p.weapon.type === "distance" ? `; com arco/spear, a <b>distância do alvo</b> muda muito o acerto: hoje está em ${p.dist}${p.dist !== 2 ? ", tente 2" : ""}` : ""}).`);
  const painelDiferente = avisos.length > 0;
  const novo = Math.round(Math.max(0, extra) * 10) / 10;
  const podeAjustar = !painelDiferente && Math.abs(novo - overhead()) >= 0.05;
  const prevSalvo = localStorage.getItem("rook.overheadPrev");
  const desfazerTxt = !$("overhead").value.trim() ? "" :
    prevSalvo !== null ? `Desfazer (voltar para ${prevSalvo.trim() ? prevSalvo + " s" : "o automático"})` : `Voltar para o automático (${fmt(overheadAuto(), 1)} s)`;
  const pAv = attackValue(p);
  // Resumo: a hunt foi o esperado?
  const efic = a.segundos ? Math.min(1, lutando / a.segundos) : 0;
  const itens = [];
  let bom = !painelDiferente;
  if (!(taxa && Math.abs(taxa - taxaPainel) > 0.1)) {
    const bruta = a.raw && !desconhecidos.length ? (Math.abs(rawCalc - a.raw) <= a.raw * 0.02 ? " e a XP bruta bate com os bichos mortos" : "") : "";
    itens.push(["ok", `<b>XP certa.</b> Taxa de ${fmt(taxa * 100)}%, igual aos bônus marcados (${fmt(taxaPainel * 100)}%)${bruta}.`]);
  }
  if (extra >= -1) {
    const perdido = Math.max(0, a.segundos - lutando);
    if (efic >= 0.85) {
      itens.push(["ok", `<b>Ritmo ótimo.</b> ${fmt(efic * 100)}% do tempo matando: você matou no limite do seu dano e quase não perdeu tempo.`]);
      itens.push(["dica", `Para subir a XP/h daqui, só com <b>mais dano</b> (skill, proficiência) ou bichos que dão mais XP. Mais bichos na rota não ajudaria.`]);
    } else if (efic >= 0.6) {
      itens.push(["ok", `<b>Bom ritmo.</b> ${fmt(efic * 100)}% do tempo matando. Uns <b>${fmtMin(perdido)}</b> foram andando, lootando ou procurando bicho.`]);
      itens.push(["dica", `Uma rota com bichos mais juntos (ou montaria) recupera parte desse tempo.`]);
    } else {
      bom = false;
      itens.push(["alerta", `<b>Muito tempo sem matar.</b> Só ${fmt(efic * 100)}% do tempo matando; uns <b>${fmtMin(perdido)}</b> sem bicho. Foi respawn lento, rota pequena ou tempo parado.`]);
      itens.push(["dica", usouReal ? `Junte outra hunt na rota (aba Rotas) ou cace em dia de Rapid Respawn.` : `Se ficou parado ou AFK com o analyser ligado, preencha os <b>minutos caçando de verdade</b> ao lado. Se não, junte outra hunt na rota ou cace em dia de Rapid Respawn.`]);
    }
  }
  if (painelDiferente) {
    itens.unshift(...avisos.map(av => ["alerta", av]));
    itens.push(["dica", `Para o resumo ficar certo, coloque no painel ao lado o <b>level, a arma, a skill, o attack value e os bônus</b> de quem caçou.`]);
  }
  const titulo = painelDiferente ? "⚠ Resumo aproximado: o painel está com outro personagem"
    : bom ? "✓ Hunt dentro do esperado" : "⚠ Dava para render mais";
  const veredito = `
    <div class="veredito ${bom ? "bom" : "ruim"}">
      <small class="veredito-rotulo">RESUMO DA HUNT</small>
      <div class="veredito-titulo">${titulo}</div>
      <ul>${itens.map(([t, txt]) => `<li class="${t}">${txt}</li>`).join("")}</ul>
    </div>`;
  const mobsH = {};
  for (const r of conhecidos) mobsH[r.c.name] = (mobsH[r.c.name] || 0) + r.count / horas;
  huntAtual = { p, conhecidos, rawCalc, horas, segundos: a.segundos, lutando, extra, xp: a.xp, taxa, saldo: a.saldo,
    rawh: raw / horas, kph: total / horas, mobsH, txt, min: $("analyserMin").value,
    ritmoOk: totalConh > 0 && extra >= -1, taxaOk: taxa > 0 && Math.abs(taxa - taxaPainel) <= 0.1 };
  const analise = `
    <div class="analise">
      <div class="analise-topo"><b>Análise</b><button class="link-btn" id="copiarAnalise">copiar para o WhatsApp</button></div>
      <ul>${analisarHunt(huntAtual).map(([t, f]) => `<li><b>${t}:</b> ${f}</li>`).join("")}</ul>
    </div>`;
  out.innerHTML = `
    <div class="comparando">Comparando com o personagem do painel ao lado: <b>level ${p.level}</b> · <b>${p.weapon.name}</b> · skill ${p.skill} · attack value <b>${fmt(pAv)}</b>${p.weapon.type === "distance" ? ` · distância <b>${p.dist}</b> (${fmt(Math.min(1, distanceHitChance(p.skill, p.dist, p.weapon.hands) + (p.prof.hit || 0) / 100) * 100)}% de acerto)` : ""} · taxa de XP ${fmt(taxaPainel * 100)}%</div>
    <div class="sub">${usouReal ? `Caçando ${fmtHoras(horas)} (sessão do analyser maior)` : `Sessão de ${fmtHoras(horas)}`}</div>
    <div class="big">${fmt(a.xp / horas)} XP/h</div>
    <div class="sub">${fmt(raw / horas)} XP/h bruta${rawTxt} · ${fmt(total / horas)} kills/h${a.balance ? ` · balance ${a.balance}` : ""}</div>
    ${veredito}
    ${analise}
    <div class="comparativo">
      <div><small>Kills/h reais</small><b>${fmt(total / horas)}</b></div>
      <div><small>Kills/h que o site estima</small><b>${fmt(kphSite)}</b></div>
      <div><small>Sua taxa de XP média</small><b>${fmt(taxa * 100)}%</b></div>
    </div>

    <div class="tabela-wrap"><table>
      <thead><tr><th>Bicho</th><th>Kills</th><th>Kills/h</th><th>Tempo/kill (site)</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td>${r.c ? r.c.name : esc(r.nome) + (r.zero ? ' <span class="tag est">0 XP</span>' : ' <span class="tag est">fora de Rook</span>')}</td>
        <td>${fmt(r.count)}</td><td>${fmt(r.count / horas)}</td>
        <td>${r.f && isFinite(r.f.killSeconds) ? fmt(r.f.killSeconds, 1) + " s" : "—"}</td></tr>`).join("")}</tbody>
    </table></div>
    ${a.raw && Math.abs(rawCalc - a.raw) > a.raw * 0.02 && !desconhecidos.length ? `<p class="sub">A XP bruta pelos dados do site seria ${fmt(rawCalc)}, diferente dos ${fmt(a.raw)} do analyser.</p>` : ""}
    <details class="explica" ${$("overhead").value.trim() ? "open" : ""}>
      <summary><b>Usar o meu ritmo nas contas do site</b> <small>(opcional)</small></summary>
      <ol>
        <li>Pelo personagem do painel, o site calcula que você passaria <b>${fmtMin(lutando)}</b> só atirando/batendo nesses bichos.</li>
        <li>A hunt durou <b>${fmtMin(a.segundos)}</b>. ${extra >= 0
          ? `A diferença (<b>${fmtMin(a.segundos - lutando)}</b>) foi andar, lootear, curar e procurar bicho: dá <b>${fmt(extra, 1)} s por kill</b>. Esse é o seu ritmo.`
          : `Você matou <b>mais rápido</b> do que o site calcula (${fmt(-extra, 1)} s a menos por kill), então não sobrou tempo extra.`}</li>
        <li>Hoje as abas Bichos, Rotas e Meta somam <b>${fmt(overhead(), 1)} s por kill</b> (${$("overhead").value.trim() ? "valor ajustado" : "automático"}). ${podeAjustar ? `Clicando, passam a somar <b>${fmt(novo, 1)} s</b>, e a XP/h delas fica no seu ritmo.` : ""}</li>
      </ol>
      ${podeAjustar
        ? `<button class="btn" id="calibrar">Usar o meu ritmo (${fmt(novo, 1)} s por kill) nas contas</button>`
        : `<p class="sub">${painelDiferente ? "Arrume o painel antes de usar o seu ritmo." : "Não há o que ajustar: o site já usa esse valor."}</p>`}
      ${desfazerTxt ? `<button class="btn sec" id="desfazer" style="margin:8px 0 0">${desfazerTxt}</button>` : ""}
      <p class="sub">Só vale para hunts normais. Se você ficou esperando respawn ou AFK, o tempo parado entra como se fosse o seu ritmo.</p>
    </details>`;
  const btn = $("calibrar");
  if (btn) btn.onclick = () => {
    localStorage.setItem("rook.overheadPrev", $("overhead").value);
    $("overhead").value = String(novo).replace(".", ",");
    saveInputs(); renderAll();
  };
  const des = $("desfazer");
  if (des) des.onclick = desfazerOverhead;
}
function desfazerOverhead() {
  const prev = localStorage.getItem("rook.overheadPrev");
  $("overhead").value = prev && $("overhead").value.trim() ? prev : "";
  localStorage.removeItem("rook.overheadPrev");
  saveInputs(); renderAll();
}
document.addEventListener("click", (e) => {
  if (!e.target.classList.contains("voltar-auto")) return;
  $("overhead").value = "";
  localStorage.removeItem("rook.overheadPrev");
  saveInputs(); renderAll();
});
$("analyserTxt").addEventListener("input", (e) => { e.stopPropagation(); marcarVisto(false); renderAnalyser(); });
$("analyserMin").addEventListener("input", (e) => { e.stopPropagation(); localStorage.setItem("rook.analyserMin", e.target.value); renderAnalyser(); });

/* ---------- eventos ---------- */
function renderAll() {
  renderPersonagem();
  renderBichos();
  renderRota();
  renderMeta();
  renderStamina();
  renderStaminaSim();
  renderAnalyser();
}
document.addEventListener("input", (e) => {
  if (e.target.closest("#listaHunts")) return;
  if (e.target.id === "world") return;
  saveInputs();
  renderAll();
});
$("world").addEventListener("change", renderBosses);

$("listaHunts").addEventListener("input", (e) => {
  const card = e.target.closest(".hunt"); if (!card || card.dataset.i == null) return;
  const h = hunts[+card.dataset.i];
  if (e.target.classList.contains("h-count")) h.mobs[e.target.dataset.mob] = num(e.target.value) || 0;
  if (e.target.classList.contains("h-travel")) h.travelMin = num(e.target.value) || 0;
  saveHunts(); renderRota(); renderMeta();
});
$("listaHunts").addEventListener("change", (e) => {
  const card = e.target.closest(".hunt"); if (!card || card.dataset.i == null) return;
  const h = hunts[+card.dataset.i];
  if (e.target.classList.contains("h-on")) h.on = e.target.checked;
  else if (e.target.classList.contains("h-newmob") && e.target.value) h.mobs[e.target.value] = 1;
  else return;
  saveHunts(); renderHunts(); renderRota(); renderMeta();
});
$("listaHunts").addEventListener("click", (e) => {
  if (e.target.id === "resetHunts") {
    if (!confirm("Voltar as hunts para o padrão? Suas quantidades e hunts personalizadas serão apagadas.")) return;
    localStorage.removeItem("rook.hunts.v1");
    hunts = loadHunts();
  } else if (e.target.classList.contains("del")) {
    hunts.splice(+e.target.closest(".hunt").dataset.i, 1);
  } else return;
  saveHunts(); renderHunts(); renderRota(); renderMeta();
});
/* ---------- início ---------- */
$("analyserTxt").value = localStorage.getItem("rook.analyser") || "";
$("analyserMin").value = localStorage.getItem("rook.analyserMin") || "";
ligarHunts();
ligarSugestoes();
fillSelects();
loadInputs();
renderProfUI();
renderHunts();
renderAll();
const aba = localStorage.getItem("rook.aba");
if (aba) document.querySelector(`.aba[data-aba="${aba}"]`)?.click();
loadBoosted();
loadWorlds();
