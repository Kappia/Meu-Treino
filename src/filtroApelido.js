/* ---------------------------------------------------------------
   FILTRO DE APELIDOS (ranking) — pt-BR e inglês.
   Normaliza (minúsculas, sem acento, trocas tipo 0→o, 1→i, 3→e, @→a, $→s)
   e procura palavras proibidas. Para palavras curtas que aparecem dentro de
   palavras normais (ex.: "puta" em "computador") só vale a palavra inteira.
   É a primeira barreira: o botão "Reportar" cobre o que escapar.
--------------------------------------------------------------- */

// vale como pedaço de qualquer palavra do apelido (já sem espaços/símbolos)
const EM_QUALQUER_LUGAR = [
  "caralho", "porra", "buceta", "bucet4", "arrombad", "punheta", "xoxota", "viado", "veado", "merda",
  "vadia", "vagabund", "cuzao", "estupr", "pedofil", "hitler", "nazi", "fuck", "shit", "nigger", "nigga",
  "faggot", "cunt", "bitch", "motherfuck", "pornô", "porno", "prostitut",
];

// só vale como palavra inteira (separada por espaço, ponto, _ ou -)
const PALAVRA_INTEIRA = [
  "puta", "puto", "putinha", "putaria", "putao", "putona", "cu", "pau", "pinto", "foda", "fode", "foder", "fdp", "pqp", "bosta", "otario",
  "babaca", "retardado", "retardada", "mongol", "macaco", "macaca", "piranha", "safado", "safada", "cacete",
  "rapariga", "dick", "pussy", "whore", "slut", "rape", "retard", "idiota", "imbecil", "cretino", "nojento",
  "sexo", "sex", "nude", "nudes", "onlyfans",
];

// nomes que pareceriam oficiais (se passar por equipe)
const RESERVADOS = ["kappia", "malhix", "admin", "administrador", "suporte", "oficial", "moderador", "support", "staff"];

const TROCAS = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", "$": "s", "!": "i", "€": "e" };

function semAcento(s) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// troca letras "disfarçadas" (leet) e minúsculas
function normalizar(s) {
  return semAcento(String(s || "").toLowerCase()).replace(/[0-9@$!€]/g, (c) => TROCAS[c] || c);
}

export const APELIDO_MIN = 3;
export const APELIDO_MAX = 20;

/** Limpa espaços repetidos nas pontas e no meio. */
export function limparApelido(s) {
  return String(s || "").replace(/\s+/g, " ").trim();
}

/**
 * Valida o apelido. Devolve { ok: true } ou { ok: false, motivo } (texto para o usuário).
 */
export function validarApelido(bruto) {
  const a = limparApelido(bruto);
  if (a.length < APELIDO_MIN) return { ok: false, motivo: `O apelido precisa ter pelo menos ${APELIDO_MIN} caracteres.` };
  if (a.length > APELIDO_MAX) return { ok: false, motivo: `O apelido pode ter no máximo ${APELIDO_MAX} caracteres.` };
  if (!/^[\p{L}\p{N} ._-]+$/u.test(a)) return { ok: false, motivo: "Use só letras, números, espaço, ponto, hífen ou sublinhado." };
  if (!/\p{L}/u.test(a)) return { ok: false, motivo: "Inclua pelo menos uma letra no apelido." };

  const digitos = (a.match(/\p{N}/gu) || []).length;
  if (digitos >= 7) return { ok: false, motivo: "Não use telefone ou números longos no apelido." };
  const sem = semAcento(a.toLowerCase());
  if (/(https?:|www\.|\.com|\.br\b|@)/.test(sem)) return { ok: false, motivo: "Não use e-mail, site ou @ no apelido." };

  const n = normalizar(a);
  const colado = n.replace(/[^a-z]/g, "");
  const palavras = n.split(/[ ._-]+/).filter(Boolean);

  for (const r of RESERVADOS) {
    if (colado === r || palavras.includes(r)) return { ok: false, motivo: "Esse apelido parece ser da equipe do Malhix. Escolha outro." };
  }
  for (const w of EM_QUALQUER_LUGAR) {
    if (colado.includes(normalizar(w).replace(/[^a-z]/g, ""))) return { ok: false, motivo: "Esse apelido não é permitido. Escolha outro." };
  }
  for (const w of PALAVRA_INTEIRA) {
    if (palavras.includes(w) || colado === w) return { ok: false, motivo: "Esse apelido não é permitido. Escolha outro." };
  }
  return { ok: true, apelido: a };
}
