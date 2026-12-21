import React, { createContext, useContext, useEffect, useMemo, useState, useCallback, useRef } from "react";
import { Lock, Check } from "lucide-react";
import { supabase } from "./supabase.js";
import { useConta } from "./Conta.jsx";
import { comprasDisponiveis, sincronizarUsuario, carregarPlanos, comprar, restaurar } from "./compras.js";

/* ---------------------------------------------------------------
   PREMIUM — plano Grátis x Premium dentro do app.

   Os limites só valem quando o "modo limites" está LIGADO:
     • build com VITE_PREMIUM=1, ou
     • teste no aparelho: abrir o app com ?premium=1 (desliga com ?premium=0).
   Desligado (padrão), todo mundo tem tudo — ninguém perde nada
   até a cobrança nas lojas existir.

   O plano vem da tabela `subscriptions` (plan, valid_until). O app só LÊ;
   quem escreve são o painel admin (cortesia) e, no futuro, o webhook da loja.
--------------------------------------------------------------- */

export const GRATIS = {
  conquistas: ["t1", "t10", "sem1"], // 3 conquistas liberadas no plano grátis
  mesesHistorico: 3,                 // histórico visível (dados mais antigos ficam guardados, só ocultos)
  diasCicloGratis: 182,              // rotina automática renova a cada 6 meses (Premium: 4 semanas = 28 dias)
  diasCicloPremium: 28,
  minutosPadrao: 30,
};

const PLANOS_PREMIUM = ["premium", "essencial", "pro"];
const CHAVE_CACHE = "gym:plano";

const COR = {
  bg: "#15161A", bg2: "#1C1E24", card: "#22252C", line: "#31353F",
  txt: "#EDEBE6", mut: "#8B8F9A", amarelo: "#FBBF0C", verde: "#17925B",
};

export function limitesLigados() {
  try {
    const q = new URLSearchParams(window.location.search).get("premium");
    if (q === "1") localStorage.setItem("gym:premium-teste", "1");
    if (q === "0") localStorage.removeItem("gym:premium-teste");
    if (localStorage.getItem("gym:premium-teste") === "1") return true;
  } catch {}
  try { return import.meta.env.VITE_PREMIUM === "1"; } catch { return false; }
}

export function planoAtivo(r, agora = new Date()) {
  if (!r || !PLANOS_PREMIUM.includes(r.plan)) return false;
  if (r.valid_until && new Date(r.valid_until) < agora) return false;
  return true;
}

// data (AAAA-MM-DD) a partir da qual o histórico fica visível no plano grátis
export function dataCorte(meses = GRATIS.mesesHistorico, agora = new Date()) {
  const d = new Date(agora);
  d.setMonth(d.getMonth() - meses);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const lerCache = (uid) => { try { const c = JSON.parse(localStorage.getItem(CHAVE_CACHE) || "null"); return c && c.uid === uid ? c.reg : null; } catch { return null; } };
const gravarCache = (uid, reg) => { try { localStorage.setItem(CHAVE_CACHE, JSON.stringify({ uid, reg })); } catch {} };

const PremiumCtx = createContext({
  limites: false, premium: true, gratis: false, corte: null, diasCiclo: GRATIS.diasCicloPremium,
  conquistaLiberada: () => true, abrirPaywall: () => {},
});
export const usePremium = () => useContext(PremiumCtx);

export function PremiumProvider({ children }) {
  const conta = useConta();
  const uid = conta?.sessao?.user?.id || null;
  const [limites] = useState(limitesLigados);
  const [reg, setReg] = useState(null);
  const [rcAtivo, setRcAtivo] = useState(false); // RevenueCat diz que o Premium está ativo (vale na hora, antes do servidor gravar)
  const [motivo, setMotivo] = useState(null); // null = paywall fechado
  const uidRef = useRef(uid);
  uidRef.current = uid;

  const carregar = useCallback(async () => {
    const id = uidRef.current;
    if (!id) return;
    try {
      const { data, error } = await supabase.from("subscriptions").select("plan,valid_until,period").eq("user_id", id).maybeSingle();
      if (error) return; // sem rede / sem permissão: mantém o que já sabemos
      if (id !== uidRef.current) return;
      setReg(data || { plan: "free" });
      gravarCache(id, data || { plan: "free" });
    } catch {}
  }, []);

  useEffect(() => {
    if (!limites) return undefined;
    if (!uid) { setReg(null); return undefined; }
    setReg(lerCache(uid));
    carregar();
    const aoVoltar = () => { if (document.visibilityState === "visible") carregar(); };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [limites, uid, carregar]);

  // app das lojas: liga o RevenueCat ao usuário logado
  useEffect(() => {
    if (!limites || !comprasDisponiveis()) return;
    sincronizarUsuario(uid, (v) => { setRcAtivo(v); if (v) carregar(); });
  }, [limites, uid, carregar]);

  // depois de comprar, o servidor leva alguns segundos para gravar o plano: confere algumas vezes
  const conferirDepois = useCallback(() => {
    [2000, 6000, 15000].forEach((ms) => setTimeout(carregar, ms));
  }, [carregar]);

  const ativo = planoAtivo(reg);
  const premium = !limites || ativo || rcAtivo;

  const valor = useMemo(() => ({
    limites,
    premium,
    gratis: !premium,
    corte: premium ? null : dataCorte(),
    diasCiclo: premium ? GRATIS.diasCicloPremium : GRATIS.diasCicloGratis,
    conquistaLiberada: (id) => premium || GRATIS.conquistas.includes(id),
    abrirPaywall: (m = "geral") => setMotivo(m),
    logado: !!uid,
  }), [limites, premium, uid]);

  return (
    <PremiumCtx.Provider value={valor}>
      {children}
      {motivo && (
        <Paywall motivo={motivo} logado={!!uid} onFechar={() => setMotivo(null)}
          onComprou={() => { setRcAtivo(true); conferirDepois(); }}
          onEntrar={() => { setMotivo(null); conta?.abrir?.("entrar"); }} />
      )}
    </PremiumCtx.Provider>
  );
}

const TEXTO_MOTIVO = {
  conquistas: "Todas as conquistas",
  historico: "Histórico completo",
  video: "Vídeos dos exercícios",
  tempo: "Escolher tempo de treino e descanso",
  viagem: "Modo viagem",
  ciclo: "Rotina renovada a cada 4 semanas",
  geral: "Malhix Premium",
};

const BENEFICIOS = [
  "Todas as conquistas",
  "Histórico completo, sem limite de tempo",
  "Links de vídeo de cada exercício",
  "Escolha o tempo de treino e o descanso",
  "Modo viagem",
  "Rotina renovada a cada 4 semanas",
];

function Paywall({ motivo, logado, onFechar, onEntrar, onComprou }) {
  const loja = comprasDisponiveis();
  const [planos, setPlanos] = useState(null); // null = carregando
  const [escolhido, setEscolhido] = useState("anual");
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (!loja || !logado) return;
    let vivo = true;
    carregarPlanos().then((p) => { if (vivo) setPlanos(p); });
    return () => { vivo = false; };
  }, [loja, logado]);

  const finalizar = (r) => {
    setOcupado(false);
    if (r.ok) { onComprou(); onFechar(); }
    else if (r.erro) setMsg(r.erro);
  };
  const assinar = async () => {
    const p = planos?.find((x) => x.tipo === escolhido);
    if (!p) return;
    setMsg(""); setOcupado(true);
    finalizar(await comprar(p.pacote));
  };
  const restaurarCompras = async () => { setMsg(""); setOcupado(true); finalizar(await restaurar()); };
  const comTeste = !!planos?.find((x) => x.tipo === escolhido)?.teste;
  return (
    <div role="dialog" aria-modal="true" aria-label="Malhix Premium"
      style={{ position: "fixed", inset: 0, zIndex: 90, background: "rgba(0,0,0,.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
      onClick={onFechar}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 420, maxHeight: "92vh", overflowY: "auto", background: COR.bg2, border: `1px solid ${COR.line}`, borderRadius: 16, padding: 20, fontFamily: "'IBM Plex Sans', sans-serif", color: COR.txt }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, color: COR.amarelo, fontSize: 12, fontWeight: 600, letterSpacing: ".06em", textTransform: "uppercase" }}>
          <Lock size={14} /> Recurso Premium
        </div>
        <h2 className="disp" style={{ fontSize: 23, marginTop: 8, marginBottom: 6 }}>{TEXTO_MOTIVO[motivo] || TEXTO_MOTIVO.geral}</h2>
        <p style={{ margin: "0 0 14px", fontSize: 13.5, lineHeight: 1.6, color: COR.mut }}>
          O plano grátis continua com o essencial: treino do dia, registro de séries, cronômetro, cardio, peso e backup na nuvem.
          Com o Premium você libera:
        </p>
        <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>
          {BENEFICIOS.map((b) => (
            <div key={b} style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 13.5 }}>
              <Check size={16} color={COR.verde} style={{ flexShrink: 0 }} /> {b}
            </div>
          ))}
        </div>
        {loja && logado ? (
          <>
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              {planos === null && <div style={{ flex: 1, textAlign: "center", fontSize: 13, color: COR.mut, padding: 12 }}>Carregando planos…</div>}
              {planos?.length === 0 && <div style={{ flex: 1, textAlign: "center", fontSize: 13, color: COR.mut, padding: 12 }}>Planos indisponíveis no momento. Tente mais tarde.</div>}
              {planos?.map((p) => (
                <button key={p.tipo} onClick={() => setEscolhido(p.tipo)}
                  style={{ flex: 1, background: "none", color: "inherit", font: "inherit", cursor: "pointer",
                    border: `1px solid ${escolhido === p.tipo ? COR.amarelo : COR.line}`, borderRadius: 12, padding: "10px 12px", textAlign: "center" }}>
                  <div className="mono" style={{ fontSize: 17, fontWeight: 600 }}>{p.preco}</div>
                  <div style={{ fontSize: 11.5, color: COR.mut }}>{p.tipo === "anual" ? "por ano" : "por mês"}</div>
                </button>
              ))}
            </div>
            <button className="btn btn-full" disabled={ocupado || !planos?.length} onClick={assinar}
              style={{ background: COR.amarelo, borderColor: COR.amarelo, color: COR.bg, opacity: ocupado || !planos?.length ? 0.6 : 1 }}>
              {ocupado ? "Aguarde…" : "Assinar Premium"}
            </button>
            {comTeste && !!planos?.length && (() => {
              const pl = planos.find((x) => x.tipo === escolhido) || planos[0];
              return <p style={{ margin: "8px 0 0", fontSize: 11.5, color: COR.mut, textAlign: "center" }}>7 dias grátis, depois {pl.preco} {pl.tipo === "anual" ? "por ano" : "por mês"}</p>;
            })()}
            {msg && <p role="alert" style={{ margin: "10px 0 0", fontSize: 12.5, lineHeight: 1.5, color: "#E5584F", textAlign: "center" }}>{msg}</p>}
            <p style={{ margin: "10px 0 0", fontSize: 11.5, lineHeight: 1.55, color: COR.mut, textAlign: "center" }}>
              A assinatura renova automaticamente e é cobrada na sua conta da loja (Apple ou Google) até você cancelar.
              Você pode cancelar a qualquer momento nos ajustes da sua conta da loja, pelo menos 24 horas antes da renovação.
              {comTeste && " O teste grátis vira cobrança ao final dos 7 dias, se não for cancelado."}
              {" "}<a href="https://malhix.com.br/termos.html" target="_blank" rel="noopener noreferrer" style={{ color: COR.amarelo }}>Termos de uso</a>
              {" · "}<a href="https://malhix.com.br/privacidade.html" target="_blank" rel="noopener noreferrer" style={{ color: COR.amarelo }}>Política de privacidade</a>
            </p>
            <button className="btn btn-full" disabled={ocupado} style={{ marginTop: 10 }} onClick={restaurarCompras}>Restaurar compras</button>
          </>
        ) : (
          <>
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              <div style={{ flex: 1, border: `1px solid ${COR.line}`, borderRadius: 12, padding: "10px 12px", textAlign: "center" }}>
                <div className="mono" style={{ fontSize: 17, fontWeight: 600 }}>R$ 14,90</div>
                <div style={{ fontSize: 11.5, color: COR.mut }}>por mês</div>
              </div>
              <div style={{ flex: 1, border: `1px solid ${COR.amarelo}`, borderRadius: 12, padding: "10px 12px", textAlign: "center" }}>
                <div className="mono" style={{ fontSize: 17, fontWeight: 600 }}>R$ 99,90</div>
                <div style={{ fontSize: 11.5, color: COR.mut }}>por ano</div>
              </div>
            </div>
            <button className="btn btn-full" disabled
              style={{ background: COR.amarelo, borderColor: COR.amarelo, color: COR.bg, opacity: 0.55, cursor: "not-allowed" }}>
              {loja ? "Entre na sua conta para assinar" : "Assinatura em breve nas lojas"}
            </button>
            <p style={{ margin: "10px 0 0", fontSize: 12, lineHeight: 1.5, color: COR.mut, textAlign: "center" }}>
              {loja ? "A assinatura fica vinculada à sua conta Malhix." : "Quando a assinatura abrir, você terá 7 dias grátis para testar."}
            </p>
          </>
        )}
        {!logado && (
          <button className="btn btn-full" style={{ marginTop: 10 }} onClick={onEntrar}>Entrar ou criar conta</button>
        )}
        <button className="btn btn-full" style={{ marginTop: 8 }} onClick={onFechar}>Fechar</button>
      </div>
    </div>
  );
}

// cadeado pequeno para marcar recurso Premium
export function Cadeado({ size = 13, cor = COR.amarelo, style }) {
  return <Lock size={size} color={cor} style={{ flexShrink: 0, ...style }} aria-label="Premium" />;
}
