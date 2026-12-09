/* =====================================================================
   SUGESTÕES: vão para /api/sugestoes e ficam guardadas na Vercel.
   Quem cuida do site lê em /admin.html, com senha.
   ===================================================================== */
async function enviarContato(dados) {
  let r;
  try {
    r = await fetch("/api/sugestoes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(dados) });
  } catch (e) { throw new Error("Não consegui enviar. Confira sua internet e tente de novo."); }
  if (!r.ok) throw new Error("Não consegui enviar agora. Tente de novo mais tarde.");
}

const botaoEnviarHunt = (h) => !h.custom ? "" :
  `<button class="btn mini enviar-hunt" style="margin-top:10px">Sugerir esta hunt para o site</button>
   <p class="sub msg-envio" aria-live="polite"></p>`;

async function enviarHunt(botao) {
  const card = botao.closest(".hunt"), msg = card.querySelector(".msg-envio");
  const h = hunts[+card.dataset.i];
  const bichos = Object.entries(h.mobs).filter(([, n]) => n > 0).map(([m, n]) => `${n} ${m}`);
  if (!bichos.length) { msg.textContent = "Adicione os bichos da hunt antes de enviar."; return; }
  botao.disabled = true;
  msg.textContent = "Enviando...";
  try {
    await enviarContato({ tipo: "hunt", hunt: h.name, bichos: bichos.join(", "), nome: $("sugNome").value });
    msg.textContent = "Enviada, valeu!";
  } catch (e) { msg.textContent = e.message; botao.disabled = false; }
}

function ligarSugestoes() {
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
