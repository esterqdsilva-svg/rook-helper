/* =====================================================================
   SUGESTÕES: vão para /api/sugestoes e ficam guardadas na Vercel.
   Quem cuida do site lê em /admin.html, com senha.
   ===================================================================== */
async function enviarContato(dados) {
  let r;
  try {
    r = await fetch("/api/sugestoes", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(dados) });
  } catch (e) { throw new Error("Não consegui enviar. Confira sua internet e tente de novo."); }
  if (!r.ok) throw new Error("Não consegui enviar agora. Tente de novo mais tarde.");
}

/* Hunt que ainda não chegou (criada antes desta versão, ou o envio falhou) ganha um botão. */
const botaoEnviarHunt = (h) => !h.custom ? "" : h.enviada ? `<p class="sub">Enviada para o site ✓</p>` :
  `<button class="btn mini enviar-hunt" style="margin-top:10px">Sugerir esta hunt para o site</button>
   <p class="sub msg-envio" aria-live="polite"></p>`;

const bichosDaHunt = (h) => Object.entries(h.mobs).filter(([, n]) => n > 0).map(([m, n]) => `${n} ${m}`).join(", ");

async function mandarHunt(h) {
  await enviarContato({ tipo: "hunt", hunt: h.name, onde: h.where, bichos: bichosDaHunt(h), nome: h.nick || $("sugNome").value });
  h.enviada = true;
  saveHunts();
  renderHunts();
}
async function enviarHunt(botao) {
  const card = botao.closest(".hunt"), msg = card.querySelector(".msg-envio");
  const h = hunts[+card.dataset.i];
  if (!bichosDaHunt(h)) { msg.textContent = "Adicione os bichos da hunt antes de enviar."; return; }
  botao.disabled = true;
  msg.textContent = "Enviando...";
  try { await mandarHunt(h); }
  catch (e) { msg.textContent = e.message; botao.disabled = false; }
}

/* ---------- criar hunt ---------- */
let novosMobs = {};
function renderNovosMobs() {
  $("nhBicho").innerHTML = `<option value="">+ adicionar bicho…</option>` + mobOptions(Object.keys(novosMobs));
  $("nhMobs").innerHTML = Object.entries(novosMobs).map(([m, n]) => `
    <div class="mob" style="grid-template-columns:1fr 64px auto"><span>${m}</span>
      <input type="text" inputmode="decimal" autocomplete="off" value="${n}" data-mob="${m}" aria-label="Quantidade de ${m}">
      <button type="button" class="link-btn" data-tirar="${m}" aria-label="Tirar ${m}">✕</button></div>`).join("");
}
function fecharNovaHunt() {
  $("novaHunt").reset();
  novosMobs = {};
  $("nhMsg").textContent = "";
  $("novaHunt").hidden = true;
}
async function salvarNovaHunt() {
  const nome = $("nhNome").value.trim();
  const mobs = Object.fromEntries(Object.entries(novosMobs).filter(([, n]) => n > 0));
  if (!nome) { $("nhMsg").textContent = "Dê um nome para a hunt."; $("nhNome").focus(); return; }
  if (!Object.keys(mobs).length) { $("nhMsg").textContent = "Adicione pelo menos um bicho."; $("nhBicho").focus(); return; }
  const h = { id: "c" + Date.now(), name: nome, where: $("nhOnde").value.trim(), nick: $("nhNick").value.trim(), travelMin: 0, mobs, on: true, custom: true };
  hunts.push(h);
  fecharNovaHunt();
  saveHunts(); renderHunts(); renderRota(); renderMeta();
  $("nhOk").textContent = `"${nome}" salva. Enviando para o site...`;
  try { await mandarHunt(h); $("nhOk").textContent = `"${nome}" salva e enviada para o site, valeu!`; }
  catch (e) { $("nhOk").textContent = `"${nome}" ficou salva aqui, mas não consegui enviar para o site. Tente de novo pelo botão no card dela.`; }
}
function ligarNovaHunt() {
  $("addCustom").addEventListener("click", () => {
    $("nhOk").textContent = "";
    $("novaHunt").hidden = false;
    renderNovosMobs();
    $("nhNome").focus();
  });
  $("nhCancelar").addEventListener("click", fecharNovaHunt);
  $("nhBicho").addEventListener("change", (e) => {
    if (!e.target.value) return;
    novosMobs[e.target.value] = 1;
    renderNovosMobs();
  });
  $("nhMobs").addEventListener("input", (e) => { novosMobs[e.target.dataset.mob] = num(e.target.value) || 0; });
  $("nhMobs").addEventListener("click", (e) => {
    if (!e.target.dataset.tirar) return;
    delete novosMobs[e.target.dataset.tirar];
    renderNovosMobs();
  });
  $("novaHunt").addEventListener("submit", (e) => { e.preventDefault(); salvarNovaHunt(); });
}

function ligarSugestoes() {
  ligarNovaHunt();
  $("formSugestao").addEventListener("submit", async (e) => {
    e.preventDefault();
    const txt = $("sugTxt").value.trim(), msg = $("sugMsg"), botao = $("sugEnviar");
    if (!txt) { msg.textContent = "Escreva a sugestão antes de enviar."; $("sugTxt").focus(); return; }
    botao.disabled = true;
    msg.textContent = "Enviando...";
    try {
      await enviarContato({ tipo: "sugestao", texto: txt, nome: $("sugNome").value, bot: $("sugBot").checked });
      $("sugTxt").value = "";
      msg.textContent = "Enviada, valeu pela sugestão!";
    } catch (err) { msg.textContent = err.message; }
    botao.disabled = false;
  });
  $("listaHunts").addEventListener("click", (e) => {
    if (e.target.classList.contains("enviar-hunt")) enviarHunt(e.target);
  });
}
