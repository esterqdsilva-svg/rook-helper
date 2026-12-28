/* Resumo de quem ficou online sem vocação, mandado pelo vigia que roda no PC.
   POST: só o vigia (variável VIGIA_CHAVE). GET: só com a senha do admin (ADMIN_SENHA).
   Guarda um arquivo só, sempre por cima: cada envio gasta 1 das 2.000 gravações grátis do mês. */
import { put, get } from "@vercel/blob";
import { autorizado } from "./_auth.js";

const ARQUIVO = "vigia/resumo.json";
const MAX_DIAS = 14;
const MAX_CHARS = 500;

const txt = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
const num = (v) => (Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);
const lista = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);

// Só passa o que a página usa, no formato certo
function limpar(b) {
  if (!b || typeof b !== "object" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(b.ultima)) return null;
  return {
    ultima: txt(b.ultima, 19),
    falhas: num(b.falhas),
    recebido: new Date().toISOString(),
    dias: lista(b.dias, MAX_DIAS).filter((d) => d && /^\d{4}-\d\d-\d\d$/.test(d.dia)).map((d) => ({
      dia: d.dia,
      chars: lista(d.chars, MAX_CHARS).filter((c) => c && txt(c.nome, 40)).map((c) => ({
        nome: txt(c.nome, 40), l1: num(c.l1), l2: num(c.l2), vezes: num(c.vezes),
        total: num(c.total), maior: num(c.maior), madrugada: num(c.madrugada), posSS: num(c.posSS),
        vistoMad: c.vistoMad === true, vistoPos: c.vistoPos === true, rook: c.rook === true,
        horas: lista(c.horas, 200).map((h) => txt(h, 11)).filter(Boolean),
      })),
    })),
  };
}

async function ler() {
  const r = await get(ARQUIVO, { access: "private" });
  if (!r || r.statusCode !== 200) return null;
  return JSON.parse(await new Response(r.stream).text());
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "POST") {
      if (!(await autorizado(req, process.env.VIGIA_CHAVE))) return res.status(401).json({ erro: "chave" });
      const resumo = limpar(req.body);
      if (!resumo) return res.status(400).json({ erro: "formato" });
      await put(ARQUIVO, JSON.stringify(resumo), { access: "private", addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60, contentType: "application/json" });
      return res.status(200).json({ ok: true });
    }
    if (req.method !== "GET") return res.status(405).json({ erro: "metodo" });
    if (!(await autorizado(req, process.env.ADMIN_SENHA))) return res.status(401).json({ erro: "senha" });
    return res.status(200).json({ resumo: await ler() });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ erro: "servidor" });
  }
}
