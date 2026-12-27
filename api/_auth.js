/* Confere a senha mandada em "Authorization: Bearer ...". (Arquivo com _ na frente não vira página na Vercel.) */
import { createHash, timingSafeEqual } from "node:crypto";

const TAM_MIN_SENHA = 12;
const hash = (s) => createHash("sha256").update(s).digest();

export async function autorizado(req, senhaCerta) {
  const senha = senhaCerta || "";
  const dada = (req.headers.authorization || "").replace(/^Bearer /, "");
  let texto = "";
  try { texto = decodeURIComponent(dada); } catch (e) { /* senha mal codificada: não entra */ }
  if (senha.length >= TAM_MIN_SENHA && timingSafeEqual(hash(texto), hash(senha))) return true;
  await new Promise((r) => setTimeout(r, 1000)); // atrasa quem tenta adivinhar
  return false;
}
