import React, { createContext, useContext, useEffect, useState } from "react";
import { Eye, EyeOff, Cloud, Check, X } from "lucide-react";
import { supabase } from "./supabase.js";
import { useSync } from "./ctxSync.js";
import { textoQuando } from "./syncTexto.js";

/* ---------------------------------------------------------------
   CONTA (opcional) — entrar, criar conta, recuperar e redefinir senha.
   O app funciona sem conta; a conta serve para nuvem, outro aparelho, Premium e ranking.
   As classes (card, btn, f, eyebrow, disp, wrap) vêm do CSS global injetado pelo App.
--------------------------------------------------------------- */
const COR = {
  bg: "#15161A", bg2: "#1C1E24", card: "#22252C", line: "#31353F",
  txt: "#EDEBE6", mut: "#8B8F9A", amarelo: "#FBBF0C", verde: "#17925B", verm: "#E5584F",
};
const SANS = { fontFamily: "'IBM Plex Sans', sans-serif" };
const BTN_AMARELO = { background: COR.amarelo, borderColor: COR.amarelo, color: COR.bg };

const ContaCtx = createContext(null);
export const useConta = () => useContext(ContaCtx);

function traduzirErro(e) {
  const m = String(e?.message || e || "").toLowerCase();
  if (m.includes("invalid login")) return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed")) return "Confirme seu e-mail primeiro: enviamos um link para a sua caixa de entrada.";
  if (m.includes("rate limit") || m.includes("too many") || m.includes("security purposes")) return "Muitas tentativas. Aguarde um minuto e tente de novo.";
  if (m.includes("password") && (m.includes("least") || m.includes("short") || m.includes("weak"))) return "Escolha uma senha mais forte (mínimo de 8 caracteres).";
  if (m.includes("same password")) return "A nova senha precisa ser diferente da anterior.";
  if (m.includes("invalid email") || m.includes("unable to validate email")) return "Esse e-mail não parece válido.";
  if (m.includes("failed to fetch") || m.includes("network")) return "Sem conexão com a internet. Tente de novo.";
  return "Não foi possível concluir agora. Tente de novo em instantes.";
}

const emailOk = (s) => /^\S+@\S+\.\S+$/.test(s.trim());

/* ---------- provedor: guarda a sessão e abre as telas ---------- */
export function ContaProvider({ children }) {
  const [sessao, setSessao] = useState(null);
  const [tela, setTela] = useState(null); // null | entrar | criar | recuperar | redefinir

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session || null));
    const { data: sub } = supabase.auth.onAuthStateChange((evento, s) => {
      setSessao(s || null);
      if (evento === "PASSWORD_RECOVERY") setTela("redefinir");
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const valor = {
    sessao,
    email: sessao?.user?.email || null,
    abrir: (modo = "entrar") => setTela(modo),
    sair: async () => { await supabase.auth.signOut(); },
    // exclui a conta e todos os dados da nuvem (função do banco). Os dados deste aparelho continuam no aparelho.
    excluirConta: async () => {
      const { error } = await supabase.rpc("delete_my_account");
      if (error) return { ok: false, erro: traduzirErro(error) };
      try { await supabase.auth.signOut({ scope: "local" }); } catch {}
      try { ["gym:sync-meta", "gym:sync-ultima"].forEach((k) => localStorage.removeItem(k)); } catch {}
      return { ok: true };
    },
  };

  return (
    <ContaCtx.Provider value={valor}>
      {children}
      {tela && <TelaConta modo={tela} setModo={setTela} onFechar={() => setTela(null)} />}
    </ContaCtx.Provider>
  );
}

/* ---------- campos ---------- */
function Rotulo({ texto, children }) {
  return (
    <div>
      <div className="eyebrow" style={{ marginBottom: 8 }}>{texto}</div>
      {children}
    </div>
  );
}

function CampoSenha({ valor, onChange, placeholder, autoComplete }) {
  const [ver, setVer] = useState(false);
  return (
    <div style={{ position: "relative" }}>
      <input className="f" style={{ ...SANS, paddingRight: 44 }} type={ver ? "text" : "password"}
        value={valor} placeholder={placeholder} autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)} />
      <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? "Ocultar senha" : "Mostrar senha"}
        style={{ position: "absolute", right: 6, top: 5, width: 34, height: 34, background: "none", border: 0, color: COR.mut, cursor: "pointer" }}>
        {ver ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

function Aviso({ tipo = "erro", children }) {
  const cor = tipo === "ok" ? COR.verde : COR.verm;
  return (
    <div role={tipo === "erro" ? "alert" : "status"} style={{
      fontSize: 13, lineHeight: 1.5, color: tipo === "ok" ? COR.txt : cor, padding: "10px 12px", borderRadius: 10,
      border: `1px solid ${cor}`, background: `color-mix(in srgb, ${cor} 12%, transparent)`,
    }}>{children}</div>
  );
}

/* botão "Reenviar e-mail de confirmação" (login recusado ou conta recém-criada) */
function ReenviarConfirmacao({ reenvio, espera, ocupado, onReenviar }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <button type="button" className="btn btn-full" disabled={ocupado || espera > 0}
        style={{ opacity: ocupado || espera > 0 ? 0.6 : 1 }} onClick={onReenviar}>
        {espera > 0 ? `Reenviar e-mail de confirmação (${espera}s)` : "Reenviar e-mail de confirmação"}
      </button>
      {reenvio === "ok" && (
        <Aviso tipo="ok">
          <strong>E-mail reenviado.</strong> Confira a caixa de entrada, o spam e a aba “Promoções”. Pode levar alguns minutos.
          Se não chegar, escreva para contato@kappia.com.br.
        </Aviso>
      )}
      {reenvio && reenvio !== "ok" && <Aviso>{reenvio}</Aviso>}
    </div>
  );
}

/* ---------- telas ---------- */
function TelaConta({ modo, setModo, onFechar }) {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [aceito, setAceito] = useState(false);
  const [erro, setErro] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [feito, setFeito] = useState(null); // mensagem de sucesso
  const [naoConfirmado, setNaoConfirmado] = useState(false); // login recusado por falta de confirmação
  const [reenvio, setReenvio] = useState(null); // null | "ok" | texto de erro
  const [espera, setEspera] = useState(0); // segundos até poder reenviar de novo

  useEffect(() => {
    if (espera <= 0) return undefined;
    const t = setTimeout(() => setEspera((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  useEffect(() => {
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = anterior; };
  }, []);

  const trocar = (m) => { setSenha2(""); setErro(null); setFeito(null); setNaoConfirmado(false); setReenvio(null); setModo(m); };

  const reenviar = async () => {
    setReenvio(null);
    if (!emailOk(email)) { setReenvio("Informe o e-mail da sua conta."); return; }
    setOcupado(true);
    const { error } = await supabase.auth.resend({
      type: "signup", email: email.trim(), options: { emailRedirectTo: window.location.origin },
    });
    setOcupado(false);
    if (error) { setReenvio(traduzirErro(error)); return; }
    setReenvio("ok");
    setEspera(60);
  };

  const entrar = async () => {
    setErro(null); setNaoConfirmado(false); setReenvio(null);
    if (!emailOk(email) || !senha) { setErro("Informe e-mail e senha."); return; }
    setOcupado(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
    setOcupado(false);
    if (error) {
      setErro(traduzirErro(error));
      setNaoConfirmado(String(error.message || "").toLowerCase().includes("email not confirmed"));
    } else onFechar();
  };

  const criar = async () => {
    setErro(null);
    if (nome.trim().length < 2) { setErro("Informe seu nome."); return; }
    if (!emailOk(email)) { setErro("Esse e-mail não parece válido."); return; }
    if (senha.length < 8) { setErro("A senha precisa ter no mínimo 8 caracteres."); return; }
    if (senha !== senha2) { setErro("As senhas não são iguais."); return; }
    if (!aceito) { setErro("Para criar a conta, aceite os Termos de uso e a Política de privacidade."); return; }
    setOcupado(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: senha,
      options: {
        data: { nome: nome.trim(), aceitou_termos_em: new Date().toISOString() },
        emailRedirectTo: window.location.origin,
      },
    });
    setOcupado(false);
    if (error) { setErro(traduzirErro(error)); return; }
    // e-mail já cadastrado: o Supabase devolve usuário sem identidades (não revela se existe)
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      setErro("Esse e-mail já tem conta. Toque em “Entrar” ou em “Esqueci minha senha”.");
      return;
    }
    if (data.session) { onFechar(); return; }
    setFeito("confirmar");
  };

  const recuperar = async () => {
    setErro(null);
    if (!emailOk(email)) { setErro("Informe o e-mail da sua conta."); return; }
    setOcupado(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
    setOcupado(false);
    if (error) { setErro(traduzirErro(error)); return; }
    setFeito("link");
  };

  const redefinir = async () => {
    setErro(null);
    if (senha.length < 8) { setErro("A senha precisa ter no mínimo 8 caracteres."); return; }
    if (senha !== senha2) { setErro("As senhas não são iguais."); return; }
    setOcupado(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    setOcupado(false);
    if (error) { setErro(traduzirErro(error)); return; }
    setFeito("senha-ok");
  };

  const aoEnviar = (fn) => (e) => { e.preventDefault(); if (!ocupado) fn(); };

  const titulos = { entrar: "Entrar", criar: "Criar conta", recuperar: "Recuperar conta", redefinir: "Nova senha" };

  return (
    <div role="dialog" aria-modal="true" aria-label={titulos[modo]}
      style={{ position: "fixed", inset: 0, zIndex: 60, background: COR.bg, overflowY: "auto", WebkitOverflowScrolling: "touch" }}>
      <div className="wrap" style={{ paddingTop: 22, paddingBottom: 40 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div className="eyebrow">Malhix</div>
          {modo !== "redefinir" && (
            <button className="btn btn-sm" style={{ padding: 7 }} onClick={onFechar} aria-label="Fechar"><X size={16} /></button>
          )}
        </div>
        <h1 className="disp" style={{ fontSize: 34, lineHeight: 1, marginTop: 14 }}>{titulos[modo]}</h1>

        {/* ---------- ENTRAR ---------- */}
        {modo === "entrar" && (
          <form onSubmit={aoEnviar(entrar)} style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 14 }}>
            <Rotulo texto="E-mail">
              <input className="f" style={SANS} type="email" inputMode="email" autoComplete="email" autoCapitalize="none"
                value={email} placeholder="voce@email.com" onChange={(e) => setEmail(e.target.value)} />
            </Rotulo>
            <Rotulo texto="Senha">
              <CampoSenha valor={senha} onChange={setSenha} placeholder="Sua senha" autoComplete="current-password" />
            </Rotulo>
            <button type="button" onClick={() => trocar("recuperar")}
              style={{ alignSelf: "flex-start", background: "none", border: 0, padding: 0, color: COR.amarelo, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>
              Esqueci minha senha
            </button>
            {erro && <Aviso>{erro}</Aviso>}
            {naoConfirmado && <ReenviarConfirmacao reenvio={reenvio} espera={espera} ocupado={ocupado} onReenviar={reenviar} />}
            <button type="submit" className="btn btn-full" style={{ ...BTN_AMARELO, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado}>
              {ocupado ? "Entrando…" : "Entrar"}
            </button>
            <div style={{ textAlign: "center", fontSize: 13.5, color: COR.mut }}>
              Não tem conta?{" "}
              <button type="button" onClick={() => trocar("criar")}
                style={{ background: "none", border: 0, padding: 0, color: COR.amarelo, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", fontSize: "inherit" }}>
                Criar conta
              </button>
            </div>
          </form>
        )}

        {/* ---------- CRIAR ---------- */}
        {modo === "criar" && !feito && (
          <form onSubmit={aoEnviar(criar)} style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 14 }}>
            <Rotulo texto="Nome">
              <input className="f" style={SANS} autoComplete="name" value={nome} placeholder="Seu nome"
                onChange={(e) => setNome(e.target.value)} />
            </Rotulo>
            <Rotulo texto="E-mail">
              <input className="f" style={SANS} type="email" inputMode="email" autoComplete="email" autoCapitalize="none"
                value={email} placeholder="voce@email.com" onChange={(e) => setEmail(e.target.value)} />
            </Rotulo>
            <Rotulo texto="Senha (mínimo 8 caracteres)">
              <CampoSenha valor={senha} onChange={setSenha} placeholder="Crie uma senha" autoComplete="new-password" />
            </Rotulo>
            <Rotulo texto="Repita a senha">
              <CampoSenha valor={senha2} onChange={setSenha2} placeholder="Repita a senha" autoComplete="new-password" />
            </Rotulo>

            <label style={{ display: "flex", gap: 11, alignItems: "flex-start", cursor: "pointer", fontSize: 13, lineHeight: 1.5, color: COR.mut }}>
              <input type="checkbox" checked={aceito} onChange={(e) => setAceito(e.target.checked)}
                style={{ position: "absolute", opacity: 0, width: 0, height: 0 }} />
              <span aria-hidden="true" style={{
                flexShrink: 0, width: 22, height: 22, borderRadius: 6, marginTop: 1, display: "flex", alignItems: "center", justifyContent: "center",
                border: `1.5px solid ${aceito ? COR.verde : COR.line}`, background: aceito ? COR.verde : COR.bg2,
              }}>{aceito && <Check size={15} color="#fff" strokeWidth={3} />}</span>
              <span>
                Li e aceito os{" "}
                <a href="/termos.html" target="_blank" rel="noopener noreferrer" style={{ color: COR.amarelo }}>Termos de uso</a>
                {" "}e a{" "}
                <a href="/privacidade.html" target="_blank" rel="noopener noreferrer" style={{ color: COR.amarelo }}>Política de privacidade</a>.
              </span>
            </label>

            <div className="card" style={{ padding: "12px 14px", display: "flex", gap: 12, alignItems: "center", borderColor: COR.verde }}>
              <Cloud size={22} color={COR.verde} style={{ flexShrink: 0 }} />
              <div style={{ fontSize: 13, lineHeight: 1.5, color: COR.txt }}>
                Seus treinos deste aparelho serão copiados para a nuvem. Você pode excluir a conta quando quiser.
              </div>
            </div>

            {erro && <Aviso>{erro}</Aviso>}
            <button type="submit" className="btn btn-full" style={{ ...BTN_AMARELO, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado}>
              {ocupado ? "Criando…" : "Criar conta"}
            </button>
            <div style={{ fontSize: 12, lineHeight: 1.5, color: COR.mut, textAlign: "center" }}>
              Vamos enviar um e-mail de confirmação. Ele pode levar alguns minutos e cair no spam.
            </div>
            <div style={{ textAlign: "center", fontSize: 13.5, color: COR.mut }}>
              Já tem conta?{" "}
              <button type="button" onClick={() => trocar("entrar")}
                style={{ background: "none", border: 0, padding: 0, color: COR.amarelo, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", fontSize: "inherit" }}>
                Entrar
              </button>
            </div>
          </form>
        )}
        {modo === "criar" && feito === "confirmar" && (
          <div style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 14 }}>
            <Aviso tipo="ok">
              <strong>Quase lá!</strong> Enviamos um link de confirmação para <strong>{email.trim()}</strong>.
              Confira sua caixa de entrada e o spam e toque no link para ativar a conta. O e-mail pode levar alguns minutos para chegar.
            </Aviso>
            <ReenviarConfirmacao reenvio={reenvio} espera={espera} ocupado={ocupado} onReenviar={reenviar} />
            <button className="btn btn-full" onClick={() => trocar("entrar")}>Já confirmei · Entrar</button>
          </div>
        )}

        {/* ---------- RECUPERAR ---------- */}
        {modo === "recuperar" && !feito && (
          <form onSubmit={aoEnviar(recuperar)} style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 14 }}>
            <p style={{ margin: 0, fontSize: 14, color: COR.mut, lineHeight: 1.6 }}>
              Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.
            </p>
            <Rotulo texto="E-mail">
              <input className="f" style={SANS} type="email" inputMode="email" autoComplete="email" autoCapitalize="none"
                value={email} placeholder="voce@email.com" onChange={(e) => setEmail(e.target.value)} />
            </Rotulo>
            {erro && <Aviso>{erro}</Aviso>}
            <button type="submit" className="btn btn-full" style={{ ...BTN_AMARELO, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado}>
              {ocupado ? "Enviando…" : "Enviar link"}
            </button>
            <button type="button" className="btn btn-full" onClick={() => trocar("entrar")}>Voltar</button>
          </form>
        )}
        {modo === "recuperar" && feito === "link" && (
          <div style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 14 }}>
            <Aviso tipo="ok"><strong>Link enviado.</strong> Confira sua caixa de entrada e o spam.</Aviso>
            <p style={{ margin: 0, fontSize: 13, color: COR.mut, lineHeight: 1.6 }}>
              Depois de redefinir, volte ao app e entre com a nova senha.
            </p>
            <button className="btn btn-full" onClick={() => trocar("entrar")}>Voltar para Entrar</button>
          </div>
        )}

        {/* ---------- REDEFINIR (vindo do link do e-mail) ---------- */}
        {modo === "redefinir" && !feito && (
          <form onSubmit={aoEnviar(redefinir)} style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 14 }}>
            <p style={{ margin: 0, fontSize: 14, color: COR.mut, lineHeight: 1.6 }}>Escolha a nova senha da sua conta.</p>
            <Rotulo texto="Nova senha (mínimo 8 caracteres)">
              <CampoSenha valor={senha} onChange={setSenha} placeholder="Nova senha" autoComplete="new-password" />
            </Rotulo>
            <Rotulo texto="Repita a nova senha">
              <CampoSenha valor={senha2} onChange={setSenha2} placeholder="Repita a senha" autoComplete="new-password" />
            </Rotulo>
            {erro && <Aviso>{erro}</Aviso>}
            <button type="submit" className="btn btn-full" style={{ ...BTN_AMARELO, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado}>
              {ocupado ? "Salvando…" : "Salvar nova senha"}
            </button>
          </form>
        )}
        {modo === "redefinir" && feito === "senha-ok" && (
          <div style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 14 }}>
            <Aviso tipo="ok"><strong>Senha alterada.</strong> Você já está conectado.</Aviso>
            <button className="btn btn-full" style={BTN_AMARELO} onClick={onFechar}>Continuar</button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- tela de boas-vindas (primeira abertura, sem ficha ainda) ---------- */
export function BoasVindas({ onComecar }) {
  const conta = useConta();
  return (
    <div className="wrap" style={{ paddingTop: 70, paddingBottom: 40, textAlign: "center" }}>
      <img src="/icon-192.png" alt="Malhix" width={96} height={96} style={{ borderRadius: 22 }} />
      <h1 className="disp" style={{ fontSize: 44, lineHeight: 1, marginTop: 20 }}>Malhix</h1>
      <p style={{ color: COR.mut, fontSize: 15, lineHeight: 1.6, marginTop: 12, maxWidth: 300, marginLeft: "auto", marginRight: "auto" }}>
        Treino sob medida para a sua academia, direto no celular.
      </p>
      <button className="btn btn-full" style={{ ...BTN_AMARELO, marginTop: 34 }} onClick={onComecar}>Começar</button>
      <div style={{ fontSize: 12.5, color: COR.mut, marginTop: 12 }}>Sem cadastro. Seus dados ficam no aparelho.</div>
      <button onClick={() => conta.abrir("entrar")}
        style={{ marginTop: 26, background: "none", border: 0, color: COR.txt, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}>
        Já tenho conta · <span style={{ color: COR.amarelo, fontWeight: 600 }}>Entrar</span>
      </button>
    </div>
  );
}

/* ---------- card "Conta e nuvem" no Perfil ---------- */
export function CartaoConta() {
  const { sessao, email, abrir, sair, excluirConta } = useConta();
  const { estado, ultima, sincronizarAgora } = useSync();
  const [saindo, setSaindo] = useState(false);
  const [confirmandoSair, setConfirmandoSair] = useState(false);
  const [excluindo, setExcluindo] = useState(null); // null | "confirmar" | "ocupado" | "feito"
  const [erroExcluir, setErroExcluir] = useState(null);

  const confirmarExclusao = async () => {
    setErroExcluir(null);
    setExcluindo("ocupado");
    const r = await excluirConta();
    if (r.ok) setExcluindo("feito");
    else { setErroExcluir(r.erro); setExcluindo("confirmar"); }
  };
  const quando = textoQuando(ultima);
  const linhaSync = {
    sincronizando: "Sincronizando…",
    ok: quando ? `Sincronizado ${quando}` : "Sincronizado",
    consentimento: "Sincronização pausada: falta o seu consentimento",
    offline: "Sem conexão. Tentaremos de novo",
    erro: "Não foi possível sincronizar agora",
    inativo: "",
  }[estado];
  return (
    <div className="card" style={{ marginTop: 14, padding: "14px 15px", borderColor: COR.verde }}>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <div style={{
          width: 40, height: 40, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
          background: `color-mix(in srgb, ${COR.verde} 18%, transparent)`,
        }}>
          <Cloud size={20} color={COR.verde} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>Conta e nuvem</div>
          {sessao ? (
            <div className="mono" style={{ fontSize: 12, color: COR.mut, marginTop: 3, overflowWrap: "anywhere" }}>{email}</div>
          ) : (
            <div className="mono" style={{ fontSize: 12, color: COR.mut, marginTop: 3 }}>Não conectada</div>
          )}
        </div>
      </div>
      {sessao ? (
        <div style={{ marginTop: 12 }}>
          {linhaSync && (
            <div style={{ fontSize: 13, color: estado === "erro" ? COR.verm : COR.txt, marginBottom: 10, display: "flex", alignItems: "center", gap: 7 }}>
              {estado === "ok" && <Check size={15} color={COR.verde} strokeWidth={3} />}
              {linhaSync}
            </div>
          )}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="btn btn-sm" disabled={estado === "sincronizando"} onClick={sincronizarAgora}>
              {estado === "consentimento" ? "Ativar sincronização" : "Sincronizar agora"}
            </button>
            <button className="btn btn-sm" disabled={saindo} onClick={() => setConfirmandoSair((v) => !v)}>
              {saindo ? "Saindo…" : "Sair"}
            </button>
          </div>
          {confirmandoSair && !saindo && (
            <div style={{ marginTop: 12, padding: 12, border: `1px solid ${COR.line}`, borderRadius: 12, background: COR.bg2 }}>
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>Sair da conta</div>
              <div style={{ fontSize: 12.5, color: COR.mut, lineHeight: 1.55, marginTop: 5 }}>
                Seus dados continuam guardados na nuvem. Vai entrar em outra conta neste aparelho? Então limpe os dados daqui, para não misturar com a outra conta.
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                <button className="btn btn-sm" disabled={estado !== "ok"}
                  onClick={async () => {
                    setSaindo(true);
                    await sair();
                    ["gym:perfil", "gym:treinos", "gym:pesos", "gym:cardios", "gym:sessao", "gym:sync-meta", "gym:sync-ultima", "gym:plano"]
                      .forEach((k) => { try { localStorage.removeItem(k); } catch {} });
                    window.location.reload();
                  }}>
                  Sair e limpar este aparelho
                </button>
                <button className="btn btn-sm" onClick={async () => { setSaindo(true); await sair(); setSaindo(false); setConfirmandoSair(false); }}>
                  Só sair
                </button>
                <button className="btn btn-sm" onClick={() => setConfirmandoSair(false)}>Cancelar</button>
              </div>
              {estado !== "ok" && (
                <div style={{ fontSize: 12, color: COR.mut, marginTop: 8 }}>
                  Para limpar com segurança, os dados precisam estar sincronizados. Toque em "Sincronizar agora" e espere aparecer "Sincronizado".
                </div>
              )}
            </div>
          )}
          <button onClick={() => { setErroExcluir(null); setExcluindo("confirmar"); }}
            style={{ marginTop: 14, background: "none", border: 0, padding: 0, color: COR.verm, fontSize: 13, cursor: "pointer", fontFamily: "inherit", textDecoration: "underline" }}>
            Excluir conta
          </button>
        </div>
      ) : (
        <>
          <div style={{ fontSize: 13, color: COR.mut, lineHeight: 1.55, marginTop: 11 }}>
            Entre para guardar seus treinos na nuvem e usar em outro aparelho. Opcional.
          </div>
          <button className="btn btn-full" style={{ ...BTN_AMARELO, marginTop: 12 }} onClick={() => abrir("entrar")}>
            Entrar ou criar conta
          </button>
        </>
      )}

      {excluindo && (
        <div role="dialog" aria-modal="true" aria-label="Excluir conta"
          style={{ position: "fixed", inset: 0, zIndex: 90, background: "rgba(0,0,0,.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ width: "100%", maxWidth: 420, maxHeight: "90vh", overflowY: "auto", background: COR.bg2, border: `1px solid ${COR.line}`, borderRadius: 16, padding: 18, color: COR.txt, fontFamily: "'IBM Plex Sans', sans-serif" }}>
            {excluindo !== "feito" ? (
              <>
                <h2 className="disp" style={{ fontSize: 21, marginBottom: 12 }}>Excluir conta</h2>
                <p style={{ margin: "0 0 10px", fontSize: 13.5, lineHeight: 1.6, color: COR.mut }}>
                  Isso apaga <strong style={{ color: COR.txt }}>definitivamente</strong> a sua conta ({email}) e tudo o que está guardado na nuvem:
                  perfil, treinos, peso, cardio e a sua participação no ranking. <strong style={{ color: COR.txt }}>Não dá para desfazer.</strong>
                </p>
                <p style={{ margin: "0 0 10px", fontSize: 13.5, lineHeight: 1.6, color: COR.mut }}>
                  Os dados que estão neste aparelho continuam nele, e você pode seguir usando o Malhix sem conta.
                </p>
                <p style={{ margin: "0 0 14px", fontSize: 13.5, lineHeight: 1.6, color: COR.mut }}>
                  Se você tem uma assinatura Premium, ela <strong style={{ color: COR.txt }}>não é cancelada automaticamente</strong>: cancele pela App Store ou pelo Google Play.
                </p>
                {erroExcluir && <div style={{ marginBottom: 12 }}><Aviso>{erroExcluir}</Aviso></div>}
                <button className="btn btn-full" disabled={excluindo === "ocupado"}
                  style={{ background: COR.verm, borderColor: COR.verm, color: "#fff", opacity: excluindo === "ocupado" ? 0.6 : 1 }}
                  onClick={confirmarExclusao}>
                  {excluindo === "ocupado" ? "Excluindo…" : "Excluir definitivamente"}
                </button>
                <button className="btn btn-full" style={{ marginTop: 8 }} disabled={excluindo === "ocupado"} onClick={() => setExcluindo(null)}>Cancelar</button>
              </>
            ) : (
              <>
                <h2 className="disp" style={{ fontSize: 21, marginBottom: 12 }}>Conta excluída</h2>
                <p style={{ margin: "0 0 14px", fontSize: 13.5, lineHeight: 1.6, color: COR.mut }}>
                  Sua conta e os dados da nuvem foram apagados. Os dados deste aparelho continuam aqui.
                </p>
                <button className="btn btn-full" style={BTN_AMARELO} onClick={() => setExcluindo(null)}>Ok</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
