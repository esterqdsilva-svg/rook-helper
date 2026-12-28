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
// Páginas de dentro do admin. O endereço ganha #vigia ou #sugestoes, e a senha não é pedida de novo.
const PAGINAS = ["vigia", "sugestoes"];
function abrirPagina() {
  const p = PAGINAS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "vigia";
  for (const n of PAGINAS) $(n).hidden = n !== p;
  for (const b of document.querySelectorAll("[data-pagina]")) {
    b.classList.toggle("ativa", b.dataset.pagina === p);
    b.setAttribute("aria-current", b.dataset.pagina === p ? "page" : "false");
  }
}
for (const b of document.querySelectorAll("[data-pagina]")) b.onclick = () => { location.hash = b.dataset.pagina; };
window.addEventListener("hashchange", abrirPagina);

const tempo = (min) => `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
const visto = (min) => (min ? tempo(min) : "visto 1 vez");
// "06:12 login": entrada lida no tibia.com com o vigia desligado, sem saber quanto tempo ficou
const ehLogin = (h) => h.endsWith(" login");
const faixa = (c, min, viu, de, ate) => (!min && c.horas.some((h) => ehLogin(h) && +h.slice(0, 2) >= de && +h.slice(0, 2) < ate) ? "logou" : viu ? visto(min) : "–");
const COLUNAS = [["Char"], ["Level"], ["Logou"], ["Tempo total"], ["Maior sessão"], ["Madrugada", "00h–06h"], ["Pós-SS", "06h–11h"], ["Horários"]];
function tabelaDia(d) {
  const caixa = el("div", "tabela-wrap");
  const t = el("table", "vigia");
  const cab = el("tr");
  cab.append(...COLUNAS.map(([nome, faixa]) => {
    const th = el("th", nome === "Horários" ? "horas" : "", nome);
    if (faixa) th.append(el("small", "", faixa));
    return th;
  }));
  const topo = el("thead"), corpo = el("tbody");
  topo.append(cab);
  for (const c of d.chars) {
    const l = el("tr");
    l.append(...[
      c.nome,
      c.l1 === c.l2 ? String(c.l2) : `${c.l1} → ${c.l2}`,
      c.vezes ? `${c.vezes}x` : "já estava",
      !c.total && c.horas.length && c.horas.every(ehLogin) ? "não sei" : visto(c.total),
      c.maior ? tempo(c.maior) : "–",
      faixa(c, c.madrugada, c.vistoMad, 0, 6),
      faixa(c, c.posSS, c.vistoPos, 6, 11),
    ].map((v) => el("td", "", v)));
    const horas = el("td", "horas");
    horas.append(...c.horas.map((h) => el("span", "", h.replace("-", "–"))));
    l.append(horas);
    [...l.cells].forEach((td, i) => { td.dataset.nome = COLUNAS[i].join(" "); });
    l.cells[5].classList.toggle("forte", c.vistoMad);
    l.cells[6].classList.toggle("forte", c.vistoPos);
    corpo.append(l);
  }
  t.append(topo, corpo);
  caixa.append(t);
  return caixa;
}
let diaAberto = "", grupoAberto = "rookers";
// Rooker: level 8+ sem vocação (já podia ter escolhido) ou quem o vigia sabe que mora em Rookgaard (c.rook)
const ehRooker = (c) => c.rook || c.l2 >= 8;
const GRUPOS = [["rookers", "Rookers", ehRooker], ["baixos", "Abaixo do 8", (c) => !ehRooker(c)]];
async function mostrarVigia() {
  const v = $("vigia");
  const linha = el("div", "linha"), atualizar = el("button", "link-btn", "atualizar");
  atualizar.onclick = () => { atualizar.disabled = true; mostrarVigia(); };
  linha.append(el("h2", "", "Vigia de Rookgaard"), atualizar);
  const r = await fetch("/api/vigia", { headers: { Authorization: "Bearer " + encodeURIComponent(senha) } }).catch(() => null);
  const resumo = r && r.ok ? (await r.json()).resumo : null;
  if (!resumo) {
    v.replaceChildren(linha, el("p", "sub", r && r.ok ? "O vigia ainda não mandou nada." : "Não consegui carregar o vigia."));
    return;
  }
  const horas = (Date.now() - new Date(resumo.recebido)) / 36e5;
  const info = el("p", "sub", `Último envio: ${new Date(resumo.recebido).toLocaleString("pt-BR")}.` +
    (horas > 2 ? " Faz mais de 2 horas: o vigia pode estar desligado." : "") +
    ` Falhas: ${resumo.falhas}. Horários com margem de alguns minutos. "login" é a hora de entrada lida no tibia.com com o vigia desligado: não dá para saber quanto tempo ficou. Ficar online não prova que é bot.`);
  const dias = el("div", "abas"), grupos = el("div", "abas"), quadro = el("div");
  const abrirDia = (d) => {
    diaAberto = d.dia;
    for (const b of dias.children) b.classList.toggle("ativa", b.dataset.dia === d.dia);
    grupos.replaceChildren(...GRUPOS.map(([id, nome, cabe]) => {
      const b = el("button", "aba", `${nome}: ${d.chars.filter(cabe).length}`);
      b.classList.toggle("ativa", id === grupoAberto);
      b.onclick = () => { grupoAberto = id; abrirDia(d); };
      return b;
    }));
    const chars = d.chars.filter(GRUPOS.find(([id]) => id === grupoAberto)[2]);
    quadro.replaceChildren(chars.length ? tabelaDia({ ...d, chars }) : el("p", "sub", "Ninguém neste dia."));
  };
  dias.append(...resumo.dias.map((d) => {
    const b = el("button", "aba", d.dia.split("-").reverse().slice(0, 2).join("/"));
    b.dataset.dia = d.dia;
    b.onclick = () => abrirDia(d);
    return b;
  }));
  v.replaceChildren(linha, info, dias, grupos, quadro);
  const inicial = resumo.dias.find((d) => d.dia === diaAberto) || resumo.dias[0];
  if (inicial) abrirDia(inicial);
}
$("entrar").addEventListener("submit", async (e) => {
  e.preventDefault();
  senha = $("senha").value;
  $("msg").textContent = "Carregando...";
  const r = await api("GET").catch(() => null);
  if (!r) { $("msg").textContent = "Sem internet?"; return; }
  if (r.status === 401) { $("msg").textContent = "Senha errada."; return; }
  if (!r.ok) { $("msg").textContent = "Deu erro no servidor. Tente de novo mais tarde."; return; }
  const d = await r.json();
  $("msg").textContent = "";
  $("entrar").hidden = true;
  $("dentro").hidden = false;
  abrirPagina();
  $("conta").textContent = (d.total ? `${d.total} recebida(s)${d.total > 200 ? ", mostrando as 200 mais novas" : ""}.` : "Nenhuma sugestão ainda.") +
    (d.falhas ? ` ${d.falhas} não abriram.` : "");
  $("lista").replaceChildren(...d.itens.map(cartao));
  mostrarVigia();
});
// Ao sair e apertar "voltar", o navegador poderia mostrar a lista ainda aberta: recarrega e pede a senha.
window.addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });
