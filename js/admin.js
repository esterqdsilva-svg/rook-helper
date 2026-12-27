const $ = (id) => document.getElementById(id);
let senha = "";
const api = (metodo, q = "") => fetch("/api/sugestoes" + q, { method: metodo, headers: { Authorization: "Bearer " + encodeURIComponent(senha) } });

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto) e.textContent = texto; // nunca innerHTML: o texto vem de qualquer pessoa
  return e;
}
function cartao(i) {
  const c = el("div", "card");
  c.append(el("b", "", i.tipo === "hunt" ? `Hunt nova: ${i.hunt}` : i.tipo === "analyser" ? `Analyser: ${i.hunt}` : "Sugestão"));
  const t = el("p", "", i.tipo === "hunt" ? i.bichos + (i.onde ? `
Onde: ${i.onde}` : "") : i.texto);
  t.style.whiteSpace = "pre-wrap";
  t.style.overflowWrap = "anywhere";
  c.append(t, el("p", "sub", `${i.nome || "sem nome"} · ${new Date(i.quando).toLocaleString("pt-BR")}`));
  const b = el("button", "link-btn", "apagar");
  b.onclick = async () => {
    if (!confirm("Apagar de vez? Não dá para desfazer.")) return;
    b.disabled = true;
    const r = await api("DELETE", "?id=" + encodeURIComponent(i.id)).catch(() => null);
    if (r && r.ok) c.remove();
    else { b.disabled = false; $("msg").textContent = "Não consegui apagar. Tente de novo."; }
  };
  c.append(b);
  return c;
}
const tempo = (min) => `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
const visto = (min) => (min ? tempo(min) : "visto 1 vez");
function tabelaDia(d) {
  const caixa = el("div", "card");
  caixa.style.overflowX = "auto";
  caixa.append(el("h3", "", d.dia.split("-").reverse().slice(0, 2).join("/")));
  const t = el("table");
  const cab = el("tr");
  cab.append(...["Char", "Level", "Logou", "Tempo total", "Maior sessão", "Madrugada (00h–06h)", "Pós-SS (06h–11h)", "Horários"].map((n) => el("th", "", n)));
  const topo = el("thead"), corpo = el("tbody");
  topo.append(cab);
  for (const c of d.chars) {
    const l = el("tr");
    l.append(...[
      c.nome,
      c.l1 === c.l2 ? String(c.l2) : `${c.l1} → ${c.l2}`,
      c.vezes ? `${c.vezes}x` : "já estava",
      visto(c.total),
      c.maior ? tempo(c.maior) : "–",
      c.vistoMad ? visto(c.madrugada) : "–",
      c.vistoPos ? visto(c.posSS) : "–",
      c.horas.map((h) => h.replace("-", "–")).join(", "),
    ].map((v) => el("td", "", v)));
    if (c.vistoMad) l.cells[5].style.fontWeight = "700";
    if (c.vistoPos) l.cells[6].style.fontWeight = "700";
    corpo.append(l);
  }
  t.append(topo, corpo);
  caixa.append(t);
  return caixa;
}
async function mostrarVigia() {
  const v = $("vigia");
  v.hidden = false;
  v.replaceChildren(el("h2", "", "Vigia de Rookgaard"));
  const r = await fetch("/api/vigia", { headers: { Authorization: "Bearer " + encodeURIComponent(senha) } }).catch(() => null);
  if (!r || !r.ok) { v.append(el("p", "sub", "Não consegui carregar o vigia.")); return; }
  const { resumo } = await r.json();
  if (!resumo) { v.append(el("p", "sub", "O vigia ainda não mandou nada.")); return; }
  const horas = (Date.now() - new Date(resumo.recebido)) / 36e5;
  v.append(el("p", "sub", `Último envio: ${new Date(resumo.recebido).toLocaleString("pt-BR")}.` +
    (horas > 2 ? " Faz mais de 2 horas: o vigia pode estar desligado." : "") +
    ` Falhas: ${resumo.falhas}. Horários com margem de alguns minutos. Ficar online não prova que é bot.`));
  v.append(...resumo.dias.map(tabelaDia));
}
$("entrar").addEventListener("submit", async (e) => {
  e.preventDefault();
  senha = $("senha").value;
  $("msg").textContent = "Carregando...";
  $("lista").replaceChildren();
  $("vigia").hidden = $("tit-lista").hidden = true;
  const r = await api("GET").catch(() => null);
  if (!r) { $("msg").textContent = "Sem internet?"; return; }
  if (r.status === 401) { $("msg").textContent = "Senha errada."; return; }
  if (!r.ok) { $("msg").textContent = "Deu erro no servidor. Tente de novo mais tarde."; return; }
  mostrarVigia();
  $("tit-lista").hidden = false;
  const d = await r.json();
  $("msg").textContent = (d.total ? `Sugestões: ${d.total} recebida(s)${d.total > 200 ? ", mostrando as 200 mais novas" : ""}.` : "Nenhuma sugestão ainda.") +
    (d.falhas ? ` ${d.falhas} não abriram.` : "");
  $("lista").append(...d.itens.map(cartao));
});

// Ao sair e apertar "voltar", o navegador poderia mostrar a lista ainda aberta: recarrega e pede a senha.
window.addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });
