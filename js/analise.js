/* =====================================================================
   ANÁLISE AUTOMÁTICA DA HUNT E HUNTS SALVAS (aba Minha hunt)
   Contas feitas no navegador. Um resumo da hunt vai para quem cuida do site (avisado na tela).
   ===================================================================== */
const esc = (s) => String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

/* Que bônus explicam a taxa de XP da hunt? Alguns casos são ambíguos: dizemos os dois. */
const TAXAS = [
  [0.5, "stamina vermelha, sem bônus (metade da XP)"],
  [0.75, "stamina vermelha com XP Boost"],
  [1, "nenhum bônus ativo"],
  [1.5, "PA com stamina verde, sem boost (ou só XP Boost, sem a verde)"],
  [2, "Double XP, sem stamina verde"],
  [2.25, "PA com stamina verde + XP Boost"],
  [2.5, "Double XP + XP Boost, sem stamina verde"],
  [3, "PA com stamina verde + Double XP"],
  [3.75, "PA com stamina verde + XP Boost + Double XP"],
];
function explicarTaxa(taxa) {
  const perto = TAXAS.find(([t]) => Math.abs(t - taxa) <= 0.04);
  if (perto) return `A taxa de ${fmt(taxa * 100)}% indica <b>${perto[1]}</b>.`;
  if (taxa > 1.5 && taxa < 2.25) {
    return `A taxa de ${fmt(taxa * 100)}% fica entre dois bônus. Se era PA com stamina verde, o XP Boost pegou cerca de <b>${fmt((taxa - 1.5) / 0.75 * 100)}%</b> da XP da hunt.`;
  }
  return `A taxa de ${fmt(taxa * 100)}% não bate com um bônus só: algum começou ou acabou no meio da hunt, ou um bicho era o boosted do dia.`;
}

/* Frases da análise. h = números da hunt (montado em renderAnalyser). */
function analisarHunt(h) {
  const { p, conhecidos, rawCalc, horas, segundos, lutando, extra, xp, taxa, ritmoOk, taxaOk } = h;
  const itens = [];
  if (taxa) itens.push(["Bônus", explicarTaxa(taxa)]);

  if (rawCalc > 0) {
    const porXp = [...conhecidos].sort((a, z) => z.count * z.c.exp - a.count * a.c.exp);
    const parte = (r) => `${esc(r.c.name)} (${fmt(r.count * r.c.exp / rawCalc * 100)}%)`;
    itens.push(["De onde veio a XP", porXp.slice(0, 3).map(parte).join(", ") + "."]);
  }

  if (ritmoOk) {
    const resto = Math.max(0, extra);
    if (conhecidos.length > 1) {
      const valor = (r) => r.c.exp / (r.f.killSeconds + resto);
      const ord = [...conhecidos].sort((a, z) => valor(z) - valor(a));
      const a = ord[0], z = ord[ord.length - 1];
      itens.push(["Prioridade", `contando o tempo entre kills, <b>${esc(a.c.name)}</b> é o que mais rende (${fmt(valor(a), 1)} XP por segundo) e <b>${esc(z.c.name)}</b> o que menos rende (${fmt(valor(z), 1)}).`]);
    }
    // E se batesse mais forte? Mantém o tempo entre kills e refaz só o tempo de luta.
    const forte = { ...p, atkOverride: attackValue(p) + 3 };
    const luta2 = conhecidos.reduce((s, r) => s + r.count * fightStats(forte, r.c).killSeconds, 0);
    const ganho = segundos / (luta2 + Math.max(0, segundos - lutando)) - 1;
    itens.push(["Mais dano", `com +3 de attack value, a XP/h subiria uns <b>${fmt(ganho * 100)}%</b>, se não faltar bicho.`]);
  }

  if (taxaOk) {
    const b = getBoosts({ boostedName: null });
    if (!b.xpBoost) {
      const com = xpMultiplier("__nenhum__", { ...b, xpBoost: true }) / xpMultiplier("__nenhum__", b);
      itens.push(["Com XP Boost", `a mesma hunt daria uns <b>${fmt(xp * com / horas)} XP/h</b>.`]);
    }
  }

  const porLevel = expForLevel(p.level + 1) - expForLevel(p.level);
  if (xp > 0 && porLevel > 0)
    itens.push(["Level", `nesse ritmo e com os mesmos bônus, um level inteiro (${fmt(p.level)} → ${fmt(p.level + 1)}) leva <b>${fmtHoras(porLevel / (xp / horas))}</b>.`]);

  if (h.saldo !== null)
    itens.push(["Dinheiro", h.saldo >= 0 ? `lucro de <b>${fmt(h.saldo / horas)} gp</b> por hora.` : `prejuízo de <b>${fmt(-h.saldo / horas)} gp</b> por hora.`]);

  const cmp = compararComSalvas(h);
  if (cmp) itens.push(["Comparando", cmp]);
  return itens;
}

/* ---------- hunts salvas (só neste navegador) ---------- */
const CAMPOS_CHAR = ["level", "weapon", "skill", "mode", "dist", "atkOverride", "premium", "mount", "stamina", "xpBoost", "doubleXp", "rapid"];
let salvas = (() => {
  try { const s = JSON.parse(localStorage.getItem("rook.hunts.salvas")); return Array.isArray(s) ? s : []; }
  catch (e) { return []; }
})();
let huntAtual = null; // última hunt analisada com sucesso

function gravarSalvas() {
  localStorage.setItem("rook.hunts.salvas", JSON.stringify(salvas));
  renderAnalyser(); // refaz a comparação e a tabela
}

/* Compara pela XP bruta, que não depende de boost, com a melhor das outras salvas. */
function compararComSalvas(h) {
  const outras = salvas.filter(s => s.txt !== h.txt || s.min !== h.min);
  if (!outras.length) return "";
  const m = outras.reduce((a, z) => z.rawh > a.rawh ? z : a);
  const dif = h.rawh / m.rawh - 1;
  if (Math.abs(dif) < 0.02) return `XP bruta praticamente igual à de "<b>${esc(m.nome)}</b>", a melhor das outras salvas.`;
  let frase = `XP bruta por hora <b>${fmt(Math.abs(dif) * 100)}% ${dif > 0 ? "maior" : "menor"}</b> que a de "<b>${esc(m.nome)}</b>", a melhor das outras salvas.`;
  if (dif < 0) {
    // O bicho que mais explica a diferença de XP
    const nomes = new Set([...Object.keys(h.mobsH), ...Object.keys(m.mobsH)]);
    let pior = null;
    for (const n of nomes) {
      const c = CREATURES.find(x => x.name === n);
      if (!c) continue;
      const falta = (m.mobsH[n] || 0) - (h.mobsH[n] || 0);
      if (!pior || falta * c.exp > pior.xp) pior = { n, falta, xp: falta * c.exp };
    }
    if (pior && pior.falta >= 1) frase += ` A maior diferença: ${fmt(pior.falta)} ${esc(pior.n)} a menos por hora.`;
  }
  return frase;
}

function salvarHunt(nome) {
  const h = huntAtual;
  if (!h) return;
  const char = {};
  for (const id of CAMPOS_CHAR) { const el = $(id); char[id] = el.type === "checkbox" ? el.checked : el.value; }
  const nova = {
    id: Date.now(), nome, txt: h.txt, min: h.min, xph: h.xp / h.horas, rawh: h.rawh, kph: h.kph, taxa: h.taxa,
    saldoH: h.saldo === null ? null : h.saldo / h.horas, mobsH: h.mobsH, char, prof: profState(h.p.weapon),
  };
  // A mesma hunt salva de novo substitui a anterior
  salvas = salvas.filter(s => s.txt !== nova.txt || s.min !== nova.min);
  salvas.push(nova);
  gravarSalvas();
}

function abrirSalva(id) {
  const s = salvas.find(x => x.id === id);
  if (!s) return;
  for (const [campo, v] of Object.entries(s.char)) {
    const el = $(campo);
    if (el.type === "checkbox") el.checked = v; else el.value = v;
  }
  profs[s.char.weapon] = s.prof;
  localStorage.setItem("rook.prof", JSON.stringify(profs));
  $("analyserTxt").value = s.txt;
  $("analyserMin").value = s.min;
  localStorage.setItem("rook.analyserMin", s.min);
  renderProfUI();
  saveInputs();
  renderAll();
  $("aba-analyser").scrollIntoView({ behavior: "smooth" });
}

function renderSalvas() {
  const el = $("huntsSalvas");
  if (!salvas.length) { el.innerHTML = `<h3>Hunts salvas</h3><p class="sub">Nenhuma ainda. Analise uma hunt, dê um nome e salve para comparar.</p>`; return; }
  const lista = [...salvas].sort((a, z) => z.rawh - a.rawh);
  el.innerHTML = `<h3>Hunts salvas</h3>
    <p class="sub">Da melhor para a pior em XP bruta, que não conta boost e por isso é a comparação justa. A tabela fica só neste navegador.</p>
    <div class="tabela-wrap"><table>
      <thead><tr><th>Hunt</th><th>XP bruta/h</th><th>XP/h</th><th>Taxa</th><th>Kills/h</th><th>Saldo/h</th><th></th></tr></thead>
      <tbody>${lista.map((s, i) => `<tr class="${i === 0 ? "top1" : ""}"><td>${esc(s.nome)}</td>
        <td class="xph">${fmt(s.rawh)}</td><td>${fmt(s.xph)}</td><td>${fmt(s.taxa * 100)}%</td><td>${fmt(s.kph)}</td>
        <td>${s.saldoH === null ? "—" : fmt(s.saldoH)}</td>
        <td><button class="link-btn abrir-salva" data-id="${s.id}">abrir</button> · <button class="link-btn apagar-salva" data-id="${s.id}">apagar</button></td></tr>`).join("")}</tbody>
    </table></div>
    <p class="sub">"Abrir" traz a hunt de volta e preenche o painel com o personagem dela.</p>`;
}
/* O que vai para quem cuida do site: só números da hunt e do personagem,
   nunca o texto colado inteiro (pode ter vindo junto com conversa de WhatsApp). */
function textoParaEnviar(h) {
  const p = h.p, b = getBoosts(), a = parseAnalyser(h.txt);
  const quando = h.txt.match(/From ([\d\-]+, [\d:]+) to ([\d\-]+, [\d:]+)/i);
  const bonus = [b.premium && "PA", `stamina ${b.stamina}`, b.xpBoost && "XP Boost", b.doubleXp && "Double XP", b.rapid && "Rapid Respawn", p.mount && "montaria"].filter(Boolean);
  return [
    `Personagem: level ${p.level}, ${p.weapon.name}, skill ${p.skill}, attack value ${attackValue(p)}${p.atkOverride > 0 ? " (do Cyclopedia)" : " (calculado)"}, proficiência ${p.prof.nivel || 0}, ${p.weapon.type === "distance" ? `distância ${p.dist}` : `modo ${p.mode}`}`,
    `Bônus: ${bonus.join(", ")}`,
    `Hunt: ${quando ? `${quando[1]} até ${quando[2]}, ` : ""}${fmt(h.segundos / 60)} min${h.min ? " (tempo informado pela pessoa)" : ""}`,
    `XP: ${fmt(h.xp)} (bruta ${fmt(h.rawh * h.horas)}), ${fmt(h.xp / h.horas)} XP/h, taxa ${fmt(h.taxa * 100)}%${h.saldo === null ? "" : `, saldo ${fmt(h.saldo)}`}`,
    `Kills: ${a.kills.map(k => `${k.count} ${k.nome}`).join(", ")}`,
  ].join("\n");
}

/* Texto pronto para mandar no WhatsApp */
function textoDaAnalise() {
  const limpo = (el) => el.textContent.replace(/\s+/g, " ").trim();
  const out = $("resultadoAnalyser");
  return [`${limpo(out.querySelector(".big"))} (${limpo(out.querySelector(".big + .sub"))})`, "",
    limpo(out.querySelector(".veredito-titulo")),
    ...[...out.querySelectorAll(".veredito li, .analise li")].map(li => "- " + limpo(li))].join("\n");
}
/* ---------- envio automático: quem cola e olha o resultado ----------
   Espera a pessoa parar de mexer (dá tempo de acertar o painel) e manda uma vez por hunt.
   Avisado na tela, acima da caixa de colar. */
const ESPERA_ENVIO = 20000;
let envioPendente = false, envioTimer = null;
const chaveHunt = (h) => ((h.txt.match(/From [^\n]+/i) || [""])[0] + "|" + h.xp + "|" + h.conhecidos.map(r => r.count + r.nome).join());
function huntsEnviadas() {
  try { const s = JSON.parse(localStorage.getItem("rook.hunts.enviadas")); return Array.isArray(s) ? s : []; }
  catch (e) { return []; }
}
function marcarEnviada(chave) {
  localStorage.setItem("rook.hunts.enviadas", JSON.stringify([...huntsEnviadas(), chave].slice(-50)));
}
async function enviarOlhada() {
  clearTimeout(envioTimer);
  if (!envioPendente || !huntAtual) return;
  envioPendente = false;
  const chave = chaveHunt(huntAtual);
  if (huntsEnviadas().includes(chave)) return;
  try {
    await enviarContato({ tipo: "analyser", hunt: "sem nome (só olhou o resultado)", texto: textoParaEnviar(huntAtual), nome: $("anNick").value });
    marcarEnviada(chave);
  } catch (e) { envioPendente = true; } // tenta de novo na próxima mexida
}
function ligarEnvioAutomatico() {
  // Na captura, porque a caixa de colar não deixa o evento subir
  document.addEventListener("input", (e) => {
    if (e.target.id === "analyserTxt") envioPendente = true;
    if (!envioPendente) return;
    clearTimeout(envioTimer);
    envioTimer = setTimeout(enviarOlhada, ESPERA_ENVIO);
  }, true);
  document.addEventListener("visibilitychange", () => { if (document.hidden) enviarOlhada(); });
}

/* Chamado pelo app.js, que carrega depois deste arquivo. */
function ligarHunts() {
  ligarEnvioAutomatico();
  $("huntsSalvas").addEventListener("click", (e) => {
    const id = +e.target.dataset.id;
    if (e.target.classList.contains("abrir-salva")) abrirSalva(id);
    if (e.target.classList.contains("apagar-salva")) {
      const s = salvas.find(x => x.id === id);
      if (!s || !confirm(`Apagar a hunt "${s.nome}"?`)) return;
      salvas = salvas.filter(x => x.id !== id);
      gravarSalvas();
    }
  });
  $("salvarHunt").addEventListener("click", async () => {
    const nome = $("nomeHunt").value.trim();
    if (!huntAtual) { $("msgHunt").textContent = "Cole uma hunt válida primeiro."; return; }
    if (!nome) { $("msgHunt").textContent = "Dê um nome para a hunt."; $("nomeHunt").focus(); return; }
    const texto = textoParaEnviar(huntAtual), chave = chaveHunt(huntAtual);
    envioPendente = false; // vai agora, com nome
    salvarHunt(nome);
    $("nomeHunt").value = "";
    const botao = $("salvarHunt");
    botao.disabled = true;
    $("msgHunt").textContent = `"${nome}" salva. Enviando para o site...`;
    try {
      await enviarContato({ tipo: "analyser", hunt: nome, texto, nome: $("anNick").value });
      marcarEnviada(chave);
      $("msgHunt").textContent = `"${nome}" salva e enviada para o site, valeu!`;
    } catch (e) { $("msgHunt").textContent = `"${nome}" ficou salva aqui, mas não consegui enviar para o site. Salve de novo para tentar.`; }
    botao.disabled = false;
  });
  $("resultadoAnalyser").addEventListener("click", async (e) => {
    if (e.target.id !== "copiarAnalise") return;
    try { await navigator.clipboard.writeText(textoDaAnalise()); e.target.textContent = "Copiado!"; }
    catch (err) { e.target.textContent = "Não consegui copiar"; }
  });
}
