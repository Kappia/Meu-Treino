import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Trophy, Flame, MoreVertical, RefreshCw } from "lucide-react";
import { supabase } from "./supabase.js";
import { useConta } from "./Conta.jsx";
import { validarApelido, APELIDO_MAX } from "./filtroApelido.js";

/* ---------------------------------------------------------------
   RANKING (opcional, só com conta)
   - Participação é opt-in (padrão desligado). Aparecem só: apelido, MX da semana e total,
     nível e sequência semanal. Nunca peso, altura, objetivo ou dados de saúde.
   - Apelido livre, com filtro; cada linha tem "Reportar" e "Ocultar este usuário".
   - Tabelas: leaderboard, reports, blocks (RLS no banco; ver doc 08).
   As classes (card, btn, f, eyebrow, disp, mono) vêm do CSS global injetado pelo App.
--------------------------------------------------------------- */
const COR = {
  bg: "#15161A", bg2: "#1C1E24", card: "#22252C", line: "#31353F",
  txt: "#EDEBE6", mut: "#8B8F9A", amarelo: "#FBBF0C", verde: "#17925B", verm: "#E5584F",
};
const SANS = { fontFamily: "'IBM Plex Sans', sans-serif" };
const BTN_AMARELO = { background: COR.amarelo, borderColor: COR.amarelo, color: COR.bg };
const MAX_LINHAS = 50;
const nfmt = (n) => (Number(n) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 0 });

// segunda-feira desta semana, à meia-noite local
function inicioDaSemanaLocal() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

// MX da semana só vale se a linha foi atualizada nesta semana
const mxSemanaValido = (l) => (new Date(l.updated_at) >= inicioDaSemanaLocal() ? Number(l.mx_week) || 0 : 0);

function Aviso({ tipo = "erro", children }) {
  const cor = tipo === "ok" ? COR.verde : COR.verm;
  return (
    <div role={tipo === "erro" ? "alert" : "status"} style={{
      fontSize: 13, lineHeight: 1.5, color: tipo === "ok" ? COR.txt : cor, padding: "10px 12px", borderRadius: 10,
      border: `1px solid ${cor}`, background: `color-mix(in srgb, ${cor} 12%, transparent)`,
    }}>{children}</div>
  );
}

function Dialogo({ titulo, onFechar, children }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={titulo}
      style={{ position: "fixed", inset: 0, zIndex: 90, background: "rgba(0,0,0,.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
      onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div style={{ width: "100%", maxWidth: 420, maxHeight: "90vh", overflowY: "auto", background: COR.bg2, border: `1px solid ${COR.line}`, borderRadius: 16, padding: 18, color: COR.txt, ...SANS }}>
        <h2 className="disp" style={{ fontSize: 21, marginBottom: 12 }}>{titulo}</h2>
        {children}
      </div>
    </div>
  );
}

const linkBtn = { background: "none", border: 0, padding: 0, color: COR.mut, fontSize: 13, cursor: "pointer", fontFamily: "inherit", textDecoration: "underline" };

export function CartaoRanking({ gami, niveis }) {
  const conta = useConta();
  const uid = conta?.sessao?.user?.id || null;

  const [carregando, setCarregando] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const [minha, setMinha] = useState(null);        // linha do próprio usuário (ou null)
  const [linhas, setLinhas] = useState([]);
  const [bloqueados, setBloqueados] = useState(new Set());
  const [aba, setAba] = useState("semana");        // semana | geral
  const [apelido, setApelido] = useState("");
  const [erro, setErro] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [menu, setMenu] = useState(null);          // user_id com menu aberto
  const [reportando, setReportando] = useState(null);
  const [motivo, setMotivo] = useState("apelido_ofensivo");
  const [detalhes, setDetalhes] = useState("");
  const [aviso, setAviso] = useState(null);
  const [verOcultos, setVerOcultos] = useState(false);
  const [editando, setEditando] = useState(false);

  const participa = !!minha?.participates;
  const nivelIdx = gami.nivel.indice;
  const meus = useMemo(() => ({
    mx_total: Math.round(gami.xp),
    mx_week: Math.round(gami.xpSemana || 0),
    level: nivelIdx + 1,   // no banco o nível vai de 1 a 6
    weekly_streak: gami.streak.atual,
  }), [gami.xp, gami.xpSemana, nivelIdx, gami.streak.atual]);

  /* ---------- leitura ---------- */
  const carregar = useCallback(async (abaAtual) => {
    if (!uid) return;
    setCarregando(true);
    setFalhou(false);
    try {
      const [m, b] = await Promise.all([
        supabase.from("leaderboard").select("*").eq("user_id", uid).maybeSingle(),
        supabase.from("blocks").select("blocked_id").eq("blocker_id", uid),
      ]);
      if (m.error || b.error) throw (m.error || b.error);
      setMinha(m.data || null);
      setBloqueados(new Set((b.data || []).map((x) => x.blocked_id)));
      if (m.data?.participates) {
        const coluna = abaAtual === "geral" ? "mx_total" : "mx_week";
        const { data, error } = await supabase.from("leaderboard")
          .select("user_id,nickname,mx_total,mx_week,level,weekly_streak,updated_at")
          .eq("participates", true).order(coluna, { ascending: false }).limit(300);
        if (error) throw error;
        setLinhas(data || []);
      } else {
        setLinhas([]);
      }
    } catch {
      setFalhou(true);
    }
    setCarregando(false);
  }, [uid]);

  useEffect(() => { setMinha(null); setLinhas([]); if (uid) carregar(aba); }, [uid]); // eslint-disable-line
  useEffect(() => { if (uid && participa) carregar(aba); }, [aba]); // eslint-disable-line

  /* ---------- publica os meus números (só quem participa), com pequena espera ---------- */
  const ultimoEnviado = useRef("");
  useEffect(() => {
    if (!uid || !participa) return undefined;
    const chave = JSON.stringify(meus);
    if (chave === ultimoEnviado.current) return undefined;
    const t = setTimeout(async () => {
      const { error } = await supabase.from("leaderboard").upsert(
        { user_id: uid, nickname: minha.nickname, ...meus, participates: true, updated_at: new Date().toISOString() },
        { onConflict: "user_id" });
      if (!error) ultimoEnviado.current = chave;
    }, 2500);
    return () => clearTimeout(t);
  }, [uid, participa, meus, minha?.nickname]);

  /* ---------- ações ---------- */
  const salvarApelido = async (entrar) => {
    setErro(null);
    const v = validarApelido(apelido);
    if (!v.ok) { setErro(v.motivo); return; }
    setOcupado(true);
    const linha = { user_id: uid, nickname: v.apelido, ...meus, participates: true, updated_at: new Date().toISOString() };
    const { data, error } = await supabase.from("leaderboard").upsert(linha, { onConflict: "user_id" }).select().maybeSingle();
    setOcupado(false);
    if (error) { setErro("Não foi possível salvar agora. Tente de novo em instantes."); return; }
    ultimoEnviado.current = JSON.stringify(meus);
    setMinha(data || linha);
    setEditando(false);
    if (entrar) setAviso("Você entrou no ranking.");
    carregar(aba);
  };

  const sairDoRanking = async () => {
    setOcupado(true);
    const { error } = await supabase.from("leaderboard").update({ participates: false }).eq("user_id", uid);
    setOcupado(false);
    if (error) { setErro("Não foi possível sair agora. Tente de novo."); return; }
    ultimoEnviado.current = "";
    setMinha((m) => (m ? { ...m, participates: false } : m));
    setLinhas([]);
    setAviso("Você saiu do ranking. Seu apelido e seus pontos não aparecem mais para ninguém.");
  };

  const ocultar = async (l) => {
    setMenu(null);
    const { error } = await supabase.from("blocks").insert({ blocker_id: uid, blocked_id: l.user_id });
    if (error && error.code !== "23505") { setAviso("Não foi possível ocultar agora."); return; }
    setBloqueados((s) => new Set(s).add(l.user_id));
    setAviso(`“${l.nickname}” foi ocultado. Só você deixa de ver esse apelido.`);
  };
  const mostrarDeNovo = async (l) => {
    const { error } = await supabase.from("blocks").delete().eq("blocker_id", uid).eq("blocked_id", l.user_id);
    if (error) { setAviso("Não foi possível mostrar agora."); return; }
    setBloqueados((s) => { const n = new Set(s); n.delete(l.user_id); return n; });
  };

  const enviarReporte = async () => {
    setOcupado(true);
    const { error } = await supabase.from("reports").insert({
      reporter_id: uid, reported_id: reportando.user_id, reason: motivo, details: detalhes.trim().slice(0, 500) || null,
    });
    setOcupado(false);
    if (error) { setAviso("Não foi possível enviar o reporte agora. Tente de novo."); setReportando(null); return; }
    const l = reportando;
    setReportando(null); setDetalhes(""); setMotivo("apelido_ofensivo");
    setAviso(`Reporte enviado. Vamos analisar o apelido “${l.nickname}” e responder em até 24 h. Se quiser, oculte esse usuário.`);
  };

  /* ---------- lista final ---------- */
  const lista = useMemo(() => {
    const valor = (l) => (aba === "geral" ? Number(l.mx_total) || 0 : mxSemanaValido(l));
    const todas = linhas.slice().sort((a, b) => valor(b) - valor(a));
    const visiveis = todas.filter((l) => l.user_id === uid || !bloqueados.has(l.user_id));
    const ocultas = todas.filter((l) => l.user_id !== uid && bloqueados.has(l.user_id));
    const pos = visiveis.findIndex((l) => l.user_id === uid);
    return { valor, visiveis: visiveis.slice(0, MAX_LINHAS), total: visiveis.length, ocultas, minhaPos: pos >= 0 ? pos + 1 : null };
  }, [linhas, bloqueados, aba, uid]);

  /* ---------- tela ---------- */
  const cabeca = (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ width: 40, height: 40, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(251,191,12,.14)" }}>
        <Trophy size={20} color={COR.amarelo} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 600 }}>Ranking</div>
        <div className="mono" style={{ fontSize: 12, color: COR.mut, marginTop: 3 }}>Opcional · só apelido e pontos MX</div>
      </div>
    </div>
  );

  if (!uid) {
    return (
      <div className="card" style={{ marginTop: 14, padding: "14px 15px" }}>
        {cabeca}
        <div style={{ fontSize: 13, color: COR.mut, lineHeight: 1.55, marginTop: 11 }}>
          Compare seus pontos MX com outras pessoas, sem prêmios e sem chat. Para participar você precisa de uma conta.
        </div>
        <button className="btn btn-full" style={{ ...BTN_AMARELO, marginTop: 12 }} onClick={() => conta.abrir("entrar")}>Entrar ou criar conta</button>
      </div>
    );
  }

  return (
    <div className="card" style={{ marginTop: 14, padding: "14px 15px" }}>
      {cabeca}

      {aviso && (
        <div style={{ marginTop: 12 }}>
          <Aviso tipo="ok">{aviso} <button onClick={() => setAviso(null)} style={{ ...linkBtn, marginLeft: 6 }}>Fechar</button></Aviso>
        </div>
      )}

      {falhou && !minha && (
        <div style={{ marginTop: 12 }}>
          <Aviso>Não foi possível carregar o ranking agora.</Aviso>
          <button className="btn btn-sm" style={{ marginTop: 10 }} onClick={() => carregar(aba)}>Tentar de novo</button>
        </div>
      )}

      {/* ainda não participa (ou editando o apelido) */}
      {(!participa || editando) && !(falhou && !minha) && (
        <div style={{ marginTop: 12 }}>
          {!editando && (
            <div style={{ fontSize: 13, color: COR.mut, lineHeight: 1.6 }}>
              Participar é opcional. Se você entrar, os outros participantes verão <strong style={{ color: COR.txt }}>apenas o seu apelido, seus pontos MX (da semana e total), seu nível e sua sequência semanal</strong>.
              Nunca aparecem peso, altura, objetivo nem dados de saúde. Você pode sair quando quiser.
            </div>
          )}
          <div className="eyebrow" style={{ margin: "14px 0 8px" }}>{editando ? "Novo apelido" : "Escolha um apelido"}</div>
          <input className="f" style={SANS} value={apelido} maxLength={APELIDO_MAX} placeholder="Ex.: Mari_fit" autoComplete="off" autoCapitalize="none"
            onChange={(e) => { setApelido(e.target.value); setErro(null); }} />
          <div style={{ fontSize: 12, color: COR.mut, marginTop: 6, lineHeight: 1.5 }}>
            3 a {APELIDO_MAX} caracteres. Não use seu nome completo, telefone ou palavras ofensivas: apelidos ofensivos são removidos.
          </div>
          {erro && <div style={{ marginTop: 10 }}><Aviso>{erro}</Aviso></div>}
          <button className="btn btn-full" style={{ ...BTN_AMARELO, marginTop: 12, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado}
            onClick={() => salvarApelido(!participa)}>
            {ocupado ? "Salvando…" : editando ? "Salvar apelido" : "Participar do ranking"}
          </button>
          {editando && <button className="btn btn-full" style={{ marginTop: 8 }} onClick={() => { setEditando(false); setErro(null); }}>Cancelar</button>}
          {!editando && minha?.nickname && !apelido && (
            <button style={{ ...linkBtn, marginTop: 12, display: "block" }} onClick={() => setApelido(minha.nickname)}>Usar o apelido anterior: {minha.nickname}</button>
          )}
        </div>
      )}

      {/* participando */}
      {participa && !editando && (
        <div style={{ marginTop: 12 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
            <div style={{ display: "flex", gap: 6 }}>
              {[["semana", "Esta semana"], ["geral", "Geral"]].map(([k, nome]) => (
                <button key={k} className="chip" data-on={aba === k ? "1" : "0"} onClick={() => setAba(k)}>{nome}</button>
              ))}
            </div>
            <button className="btn btn-sm" aria-label="Atualizar ranking" disabled={carregando} onClick={() => carregar(aba)}>
              <RefreshCw size={14} /> {carregando ? "Atualizando…" : "Atualizar"}
            </button>
          </div>

          <div className="mono" style={{ fontSize: 12, color: COR.mut, marginTop: 10 }}>
            {lista.minhaPos ? `Você está em ${lista.minhaPos}º de ${lista.total}` : "Carregando sua posição…"}
            {" · "}{minha.nickname}
          </div>

          {falhou && <div style={{ marginTop: 10 }}><Aviso>Não foi possível atualizar agora.</Aviso></div>}

          <div style={{ marginTop: 10 }}>
            {lista.visiveis.map((l, i) => {
              const eu = l.user_id === uid;
              const nome = niveis[Math.min(niveis.length - 1, Math.max(0, (Number(l.level) || 1) - 1))]?.nome || "";
              return (
                <div key={l.user_id} style={{ position: "relative", display: "flex", alignItems: "center", gap: 10, padding: "10px 4px", borderTop: i ? `1px solid ${COR.line}` : "none", background: eu ? "rgba(251,191,12,.07)" : "none", borderRadius: eu ? 8 : 0 }}>
                  <div className="mono" style={{ width: 26, fontSize: 13, color: i < 3 ? COR.amarelo : COR.mut, fontWeight: 600, textAlign: "right" }}>{i + 1}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>
                      {l.nickname}{eu && <span className="mono" style={{ fontSize: 11, color: COR.amarelo, marginLeft: 6 }}>você</span>}
                    </div>
                    <div className="mono" style={{ fontSize: 11, color: COR.mut, marginTop: 2, display: "flex", gap: 8, alignItems: "center" }}>
                      <span>{nome}</span>
                      {Number(l.weekly_streak) > 0 && <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}><Flame size={11} color={COR.amarelo} />{l.weekly_streak}</span>}
                    </div>
                  </div>
                  <div className="mono" style={{ fontSize: 14, fontWeight: 600 }}>{nfmt(lista.valor(l))} <span style={{ fontSize: 10, color: COR.mut }}>MX</span></div>
                  {!eu && (
                    <button aria-label={`Mais opções para ${l.nickname}`} aria-expanded={menu === l.user_id}
                      onClick={() => setMenu(menu === l.user_id ? null : l.user_id)}
                      style={{ background: "none", border: 0, color: COR.mut, width: 34, height: 34, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <MoreVertical size={18} />
                    </button>
                  )}
                  {menu === l.user_id && (
                    <div style={{ position: "absolute", right: 4, top: 46, zIndex: 5, background: COR.bg2, border: `1px solid ${COR.line}`, borderRadius: 10, minWidth: 190, overflow: "hidden", boxShadow: "0 8px 24px rgba(0,0,0,.4)" }}>
                      <button style={{ display: "block", width: "100%", textAlign: "left", padding: "12px 14px", background: "none", border: 0, color: COR.txt, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}
                        onClick={() => { setMenu(null); setReportando(l); }}>Reportar</button>
                      <button style={{ display: "block", width: "100%", textAlign: "left", padding: "12px 14px", background: "none", border: 0, borderTop: `1px solid ${COR.line}`, color: COR.txt, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}
                        onClick={() => ocultar(l)}>Ocultar este usuário</button>
                    </div>
                  )}
                </div>
              );
            })}
            {!carregando && lista.visiveis.length <= 1 && (
              <div style={{ fontSize: 13, color: COR.mut, lineHeight: 1.55, padding: "10px 4px" }}>
                Por enquanto só você aparece aqui. Conforme mais pessoas entrarem, a tabela vai crescendo.
              </div>
            )}
          </div>

          {lista.ocultas.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <button style={linkBtn} onClick={() => setVerOcultos(!verOcultos)}>
                {verOcultos ? "Esconder" : "Ver"} usuários ocultos ({lista.ocultas.length})
              </button>
              {verOcultos && lista.ocultas.map((l) => (
                <div key={l.user_id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "8px 2px", fontSize: 13 }}>
                  <span style={{ color: COR.mut, overflowWrap: "anywhere" }}>{l.nickname}</span>
                  <button className="btn btn-sm" onClick={() => mostrarDeNovo(l)}>Mostrar de novo</button>
                </div>
              ))}
            </div>
          )}

          {erro && <div style={{ marginTop: 10 }}><Aviso>{erro}</Aviso></div>}

          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 16 }}>
            <button style={linkBtn} onClick={() => { setApelido(minha.nickname || ""); setErro(null); setEditando(true); }}>Trocar apelido</button>
            <button style={linkBtn} disabled={ocupado} onClick={sairDoRanking}>Sair do ranking</button>
          </div>
          <div style={{ fontSize: 12, color: COR.mut, lineHeight: 1.55, marginTop: 12 }}>
            Viu um apelido ofensivo? Toque nos três pontos e em “Reportar”, ou escreva para contato@kappia.com.br. Respondemos em até 24 h.
          </div>
        </div>
      )}

      {reportando && (
        <Dialogo titulo="Reportar apelido" onFechar={() => setReportando(null)}>
          <p style={{ margin: "0 0 12px", fontSize: 13.5, lineHeight: 1.6, color: COR.mut }}>
            Você está reportando o apelido <strong style={{ color: COR.txt }}>{reportando.nickname}</strong>. Nossa equipe analisa e remove o que for ofensivo.
          </p>
          {[["apelido_ofensivo", "Apelido ofensivo"], ["outro", "Outro motivo"]].map(([k, nome]) => (
            <label key={k} style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 0", fontSize: 14, cursor: "pointer" }}>
              <input type="radio" name="motivo" checked={motivo === k} onChange={() => setMotivo(k)} style={{ accentColor: COR.amarelo, width: 18, height: 18 }} />
              {nome}
            </label>
          ))}
          <textarea value={detalhes} maxLength={500} placeholder="Detalhes (opcional)" onChange={(e) => setDetalhes(e.target.value)}
            style={{ ...SANS, width: "100%", minHeight: 70, marginTop: 8, background: COR.bg2, border: `1px solid ${COR.line}`, color: COR.txt, borderRadius: 10, padding: 10, fontSize: 14, boxSizing: "border-box", resize: "vertical" }} />
          <button className="btn btn-full" style={{ ...BTN_AMARELO, marginTop: 12, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={enviarReporte}>
            {ocupado ? "Enviando…" : "Enviar reporte"}
          </button>
          <button className="btn btn-full" style={{ marginTop: 8 }} disabled={ocupado} onClick={() => setReportando(null)}>Cancelar</button>
        </Dialogo>
      )}
    </div>
  );
}
