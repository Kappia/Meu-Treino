import React, { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase.js";
import { useConta } from "./Conta.jsx";
import { SyncCtx } from "./ctxSync.js";
import { textoQuando } from "./syncTexto.js";

/* ---------------------------------------------------------------
   SINCRONIZAÇÃO COM A NUVEM (tabela user_data)
   Regra: vale o dado mais recente. Se a diferença for expressiva
   (o lado que seria substituído tem dados próprios relevantes), pergunta.
   Só sincroniza depois do consentimento (LGPD) gravado em profiles.health_consent_at.
   O treino em andamento (gym:sessao) NÃO sobe: fica só no aparelho.
--------------------------------------------------------------- */
export const CHAVES = ["perfil", "treinos", "pesos", "cardios"];
const CAMPOS_PERFIL = ["nome", "idade", "peso", "altura", "nivel", "objetivo", "dias", "minutosTreino"];
const LIMITE_EXPRESSIVO = 3; // registros (ou campos do perfil) que só existem do lado perdedor

/* ---------- lógica pura (testável) ---------- */
function ordenar(v) {
  if (Array.isArray(v)) return v.map(ordenar);
  if (v && typeof v === "object") {
    const o = {};
    Object.keys(v).sort().forEach((k) => { o[k] = ordenar(v[k]); });
    return o;
  }
  return v;
}
// texto estável (o jsonb do banco reordena as chaves, então comparamos ordenado)
export const ss = (v) => JSON.stringify(ordenar(v === undefined ? null : v));

const temDados = (k, v) => (k === "perfil" ? !!v : Array.isArray(v) && v.length > 0);

function soDoPerdedor(k, perdedor, vencedor) {
  if (k === "perfil") {
    if (!perdedor || !vencedor) return 0;
    return CAMPOS_PERFIL.filter((c) => ss(perdedor[c]) !== ss(vencedor[c])).length;
  }
  const conhecidos = new Set((vencedor || []).map(ss));
  return (perdedor || []).filter((it) => !conhecidos.has(ss(it))).length;
}

export function expressivo(k, perdedor, vencedor) {
  const n = soDoPerdedor(k, perdedor, vencedor);
  if (k === "perfil") return n >= LIMITE_EXPRESSIVO;
  const vencedorVazio = !vencedor || vencedor.length === 0;
  return n >= LIMITE_EXPRESSIVO || (vencedorVazio && n >= 1);
}

/** local: {perfil,treinos,pesos,cardios}; meta: {chave: ISO da última edição local}; nuvem: {chave: {content, updated_at}} */
export function planejar(local, meta, nuvem) {
  const itens = [];
  for (const k of CHAVES) {
    const L = k === "perfil" ? (local[k] ?? null) : (local[k] ?? []);
    const N = nuvem[k];
    if (!N) { if (temDados(k, L)) itens.push({ k, acao: "subir" }); continue; }
    if (ss(L) === ss(N.content)) { itens.push({ k, acao: "igual", ts: N.updated_at }); continue; }
    if (!temDados(k, L)) { itens.push({ k, acao: "baixar" }); continue; }
    const tl = meta[k] ? Date.parse(meta[k]) : 0;
    const tn = Date.parse(N.updated_at);
    const vence = tl > tn ? "aparelho" : "nuvem"; // empate: nuvem
    const perdedor = vence === "aparelho" ? N.content : L;
    const vencedor = vence === "aparelho" ? L : N.content;
    itens.push({ k, acao: "conflito", vence, expressivo: expressivo(k, perdedor, vencedor) });
  }
  return itens;
}

/* ---------- utilidades ---------- */
const lerLS = (k, fb) => { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch { return fb; } };
const escreverLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const contar = (o) => `${(o.treinos || []).length} treinos · ${(o.pesos || []).length} pesos · ${(o.cardios || []).length} cardios`;

const COR = { bg: "#15161A", bg2: "#1C1E24", card: "#22252C", line: "#31353F", txt: "#EDEBE6", mut: "#8B8F9A", amarelo: "#FBBF0C", verde: "#17925B" };
const BTN_AMARELO = { background: COR.amarelo, borderColor: COR.amarelo, color: COR.bg };

export function SyncNuvem({ carregando, dados, aplicar, children }) {
  const { sessao } = useConta();
  const uid = sessao?.user?.id || null;

  const [estado, setEstado] = useState("inativo"); // inativo | consentimento | sincronizando | ok | offline | erro
  const [ultima, setUltima] = useState(() => lerLS("gym:sync-ultima", null));
  const [dialogo, setDialogo] = useState(null);

  const dadosRef = useRef(dados); dadosRef.current = dados;
  const aplicarRef = useRef(aplicar); aplicarRef.current = aplicar;
  const uidRef = useRef(uid); uidRef.current = uid;
  const metaRef = useRef(lerLS("gym:sync-meta", {}));
  const vistoRef = useRef(null);       // último valor visto de cada chave (para detectar edição local)
  const ocupadoRef = useRef(false);
  const denovoRef = useRef(false);
  const consentRef = useRef(null);     // null = não sei; true/false
  const pediuRef = useRef(false);
  const timerRef = useRef(null);
  const ultimaVisRef = useRef(0);

  const salvarMeta = () => escreverLS("gym:sync-meta", metaRef.current);

  /* ---------- sincronizar ---------- */
  const sincronizar = async (manual = false) => {
    const id = uidRef.current;
    if (!id) return;
    if (ocupadoRef.current) { denovoRef.current = true; return; }
    ocupadoRef.current = true;
    setEstado("sincronizando");
    try {
      if (consentRef.current !== true) {
        const { data, error } = await supabase.from("profiles").select("health_consent_at").eq("id", id).maybeSingle();
        if (error) throw error;
        consentRef.current = !!data?.health_consent_at;
        if (!consentRef.current) {
          setEstado("consentimento");
          if (manual || !pediuRef.current) { pediuRef.current = true; setDialogo({ tipo: "consent" }); }
          return;
        }
      }

      const { data: linhas, error } = await supabase.from("user_data").select("key,content,updated_at");
      if (error) throw error;
      const nuvem = {};
      (linhas || []).forEach((r) => { nuvem[r.key] = r; });

      const local = dadosRef.current;
      const plano = planejar(local, metaRef.current, nuvem);
      const conflitos = plano.filter((p) => p.acao === "conflito");

      let escolha = null;
      if (conflitos.some((c) => c.expressivo)) {
        const nuvemTs = Math.max(0, ...conflitos.map((c) => Date.parse(nuvem[c.k].updated_at)));
        const aparTs = Math.max(0, ...conflitos.map((c) => (metaRef.current[c.k] ? Date.parse(metaRef.current[c.k]) : 0)));
        const conteudoNuvem = {}; CHAVES.forEach((k) => { if (nuvem[k]) conteudoNuvem[k] = nuvem[k].content; });
        escolha = await new Promise((resolver) => setDialogo({
          tipo: "conflito", resolver,
          nuvem: { resumo: contar(conteudoNuvem), quando: nuvemTs ? new Date(nuvemTs).toISOString() : null },
          aparelho: { resumo: contar(local), quando: aparTs ? new Date(aparTs).toISOString() : null },
          maisRecente: aparTs > nuvemTs ? "aparelho" : "nuvem",
        }));
      }

      const agora = new Date().toISOString();
      const baixar = [];
      const subir = [];
      for (const p of plano) {
        if (p.acao === "subir") subir.push(p.k);
        else if (p.acao === "baixar") baixar.push(p.k);
        else if (p.acao === "igual") { metaRef.current[p.k] = p.ts; }
        else {
          const lado = escolha || p.vence;
          if (lado === "aparelho") { if (escolha || !metaRef.current[p.k]) metaRef.current[p.k] = agora; subir.push(p.k); }
          else baixar.push(p.k);
        }
      }

      for (const k of baixar) {
        const linha = nuvem[k];
        if (vistoRef.current) vistoRef.current[k] = ss(linha.content);
        metaRef.current[k] = linha.updated_at;
        aplicarRef.current(k, linha.content);
      }

      if (subir.length) {
        const linhasSubir = subir.map((k) => {
          if (!metaRef.current[k]) metaRef.current[k] = agora;
          return { user_id: id, key: k, content: local[k] ?? (k === "perfil" ? null : []), updated_at: metaRef.current[k] };
        });
        const { error: e2 } = await supabase.from("user_data").upsert(linhasSubir, { onConflict: "user_id,key" });
        if (e2) throw e2;
      }

      salvarMeta();
      const fim = new Date().toISOString();
      escreverLS("gym:sync-ultima", fim);
      setUltima(fim);
      setEstado("ok");
    } catch (e) {
      console.error("Falha ao sincronizar", e);
      setEstado(typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "erro");
    } finally {
      ocupadoRef.current = false;
      if (denovoRef.current) { denovoRef.current = false; agendar(800); }
    }
  };
  const sincRef = useRef(sincronizar); sincRef.current = sincronizar;
  function agendar(ms = 2500) {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => sincRef.current(), ms);
  }

  /* ---------- detectar edição local (sempre, mesmo sem conta, para saber quem é mais recente) ---------- */
  useEffect(() => {
    if (carregando) return;
    const atual = {};
    CHAVES.forEach((k) => { atual[k] = ss(dados[k]); });
    if (!vistoRef.current) { vistoRef.current = atual; return; }
    let mudou = false;
    for (const k of CHAVES) {
      if (atual[k] !== vistoRef.current[k]) {
        vistoRef.current[k] = atual[k];
        metaRef.current[k] = new Date().toISOString();
        mudou = true;
      }
    }
    if (mudou) { salvarMeta(); if (uidRef.current) agendar(); }
  }, [carregando, dados.perfil, dados.treinos, dados.pesos, dados.cardios]);

  /* ---------- entrar/sair da conta e abrir o app ---------- */
  useEffect(() => {
    if (!uid) {
      consentRef.current = null; pediuRef.current = false;
      clearTimeout(timerRef.current);
      setEstado("inativo"); setDialogo(null);
      return;
    }
    if (carregando) return;
    consentRef.current = null; pediuRef.current = false;
    sincRef.current();
  }, [uid, carregando]);

  /* ---------- ao voltar para o app ---------- */
  useEffect(() => {
    const vis = () => {
      if (document.visibilityState !== "visible" || !uidRef.current) return;
      const agora = Date.now();
      if (agora - ultimaVisRef.current < 30000) return;
      ultimaVisRef.current = agora;
      sincRef.current();
    };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("online", vis);
    return () => { document.removeEventListener("visibilitychange", vis); window.removeEventListener("online", vis); clearTimeout(timerRef.current); };
  }, []);

  /* ---------- consentimento ---------- */
  const aceitarConsent = async () => {
    const { error } = await supabase.from("profiles").upsert({ id: uidRef.current, health_consent_at: new Date().toISOString() });
    if (error) { setDialogo(null); setEstado("erro"); return; }
    consentRef.current = true;
    setDialogo(null);
    sincRef.current();
  };

  const valor = { estado, ultima, sincronizarAgora: () => sincRef.current(true) };

  return (
    <SyncCtx.Provider value={valor}>
      {children}
      {dialogo?.tipo === "consent" && (
        <Modal titulo="Guardar seus dados na nuvem">
          <p style={P}>
            Para sincronizar, vamos guardar na nuvem seus treinos, peso, altura, idade, objetivo e demais dados do perfil.
            Alguns são <strong>dados de saúde</strong>, considerados sensíveis pela LGPD.
          </p>
          <p style={P}>
            Os dados ficam em servidor no Brasil (São Paulo), acessíveis só por você, e você pode apagar tudo a qualquer momento
            excluindo a conta. Detalhes na{" "}
            <a href="/privacidade.html" target="_blank" rel="noopener noreferrer" style={{ color: COR.amarelo }}>Política de privacidade</a>.
          </p>
          <p style={{ ...P, color: COR.txt }}>Você concorda com esse tratamento?</p>
          <button className="btn btn-full" style={{ ...BTN_AMARELO, marginTop: 6 }} onClick={aceitarConsent}>Concordo e sincronizar</button>
          <button className="btn btn-full" style={{ marginTop: 8 }} onClick={() => setDialogo(null)}>Agora não</button>
        </Modal>
      )}
      {dialogo?.tipo === "conflito" && (
        <Modal titulo="Dados diferentes encontrados">
          <p style={P}>Este aparelho e a nuvem têm dados diferentes. Qual versão você quer manter? A outra será substituída.</p>
          {["nuvem", "aparelho"].map((lado) => (
            <button key={lado} className="btn btn-full"
              style={{ display: "block", textAlign: "left", marginTop: 8, padding: "12px 14px", ...(dialogo.maisRecente === lado ? { borderColor: COR.amarelo } : {}) }}
              onClick={() => { const r = dialogo.resolver; setDialogo(null); r(lado); }}>
              <div style={{ fontWeight: 600 }}>
                {lado === "nuvem" ? "Usar a nuvem" : "Usar este aparelho"}
                {dialogo.maisRecente === lado && <span style={{ color: COR.amarelo, fontWeight: 600 }}> · mais recente</span>}
              </div>
              <div style={{ fontSize: 12.5, color: COR.mut, marginTop: 4, lineHeight: 1.5, fontWeight: 400 }}>
                {dialogo[lado].resumo}
                {textoQuando(dialogo[lado].quando) && <><br />Atualizado {textoQuando(dialogo[lado].quando)}</>}
              </div>
            </button>
          ))}
        </Modal>
      )}
    </SyncCtx.Provider>
  );
}

const P = { margin: "0 0 12px", fontSize: 13.5, lineHeight: 1.6, color: COR.mut };

function Modal({ titulo, children }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={titulo}
      style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(0,0,0,.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div style={{ width: "100%", maxWidth: 420, maxHeight: "90vh", overflowY: "auto", background: COR.bg2, border: `1px solid ${COR.line}`, borderRadius: 16, padding: 18, fontFamily: "'IBM Plex Sans', sans-serif", color: COR.txt }}>
        <h2 className="disp" style={{ fontSize: 21, marginBottom: 12 }}>{titulo}</h2>
        {children}
      </div>
    </div>
  );
}
