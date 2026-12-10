/* Sugestões e hunts mandadas pela galera.
   POST: qualquer pessoa manda. GET e DELETE: só com a senha (variável ADMIN_SENHA na Vercel). */
import { createHash, timingSafeEqual } from "node:crypto";
import { put, list, get, del } from "@vercel/blob";

const PASTA = "sugestoes/";
const TAM_MIN_SENHA = 12;
const corta = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const hash = (s) => createHash("sha256").update(s).digest();

async function autorizado(req) {
  const senha = process.env.ADMIN_SENHA || "";
  const dada = (req.headers.authorization || "").replace(/^Bearer /, "");
  let texto = "";
  try { texto = decodeURIComponent(dada); } catch (e) { /* senha mal codificada: não entra */ }
  if (senha.length >= TAM_MIN_SENHA && timingSafeEqual(hash(texto), hash(senha))) return true;
  await new Promise((r) => setTimeout(r, 1000)); // atrasa quem tenta adivinhar
  return false;
}

async function receber(req, res) {
  const origem = req.headers.origin;
  if (!origem || origem.replace(/^https?:\/\//, "") !== req.headers.host) return res.status(403).json({ erro: "origem" });
  const b = req.body && typeof req.body === "object" ? req.body : {};
  if (b.bot) return res.status(200).json({ ok: true }); // robô: finge que deu certo
  const item = { tipo: ["hunt", "analyser"].includes(b.tipo) ? b.tipo : "sugestao", nome: corta(b.nome, 40), texto: corta(b.texto, 2000), quando: new Date().toISOString() };
  if (item.tipo === "hunt") {
    item.hunt = corta(b.hunt, 60);
    item.onde = corta(b.onde, 100);
    item.bichos = corta(b.bichos, 500);
    if (!item.hunt || !item.bichos) return res.status(400).json({ erro: "vazio" });
  } else if (item.tipo === "analyser") {
    item.hunt = corta(b.hunt, 60);
    if (!item.hunt || !item.texto) return res.status(400).json({ erro: "vazio" });
  } else if (!item.texto) return res.status(400).json({ erro: "vazio" });
  await put(`${PASTA}${item.quando}.json`, JSON.stringify(item), { access: "private", addRandomSuffix: true, contentType: "application/json" });
  return res.status(200).json({ ok: true });
}

async function listar(res) {
  const blobs = [];
  let cursor, mais = true;
  while (mais) {
    const r = await list({ prefix: PASTA, cursor });
    blobs.push(...r.blobs);
    mais = r.hasMore;
    cursor = r.cursor;
  }
  // O nome começa pela data: as mais novas primeiro
  blobs.sort((a, z) => (a.pathname < z.pathname ? 1 : -1));
  const itens = await Promise.all(blobs.slice(0, 200).map(async ({ pathname }) => {
    try {
      const r = await get(pathname, { access: "private" });
      if (!r || r.statusCode !== 200) return null;
      return { id: pathname, ...JSON.parse(await new Response(r.stream).text()) };
    } catch (e) { console.error(pathname, e); return null; }
  }));
  return res.status(200).json({ total: blobs.length, falhas: itens.filter((i) => !i).length, itens: itens.filter(Boolean) });
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "POST") return await receber(req, res);
    if (req.method !== "GET" && req.method !== "DELETE") return res.status(405).json({ erro: "metodo" });
    if (!(await autorizado(req))) return res.status(401).json({ erro: "senha" });
    if (req.method === "GET") return await listar(res);
    const id = String(req.query.id || "");
    if (!id.startsWith(PASTA)) return res.status(400).json({ erro: "id" });
    await del(id);
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ erro: "servidor" });
  }
}
