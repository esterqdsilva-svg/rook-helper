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
$("entrar").addEventListener("submit", async (e) => {
  e.preventDefault();
  senha = $("senha").value;
  $("msg").textContent = "Carregando...";
  $("lista").replaceChildren();
  const r = await api("GET").catch(() => null);
  if (!r) { $("msg").textContent = "Sem internet?"; return; }
  if (r.status === 401) { $("msg").textContent = "Senha errada."; return; }
  if (!r.ok) { $("msg").textContent = "Deu erro no servidor. Tente de novo mais tarde."; return; }
  const d = await r.json();
  $("msg").textContent = (d.total ? `${d.total} recebida(s)${d.total > 200 ? ", mostrando as 200 mais novas" : ""}.` : "Nenhuma sugestão ainda.") +
    (d.falhas ? ` ${d.falhas} não abriram.` : "");
  $("lista").append(...d.itens.map(cartao));
});

// Ao sair e apertar "voltar", o navegador poderia mostrar a lista ainda aberta: recarrega e pede a senha.
window.addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });
