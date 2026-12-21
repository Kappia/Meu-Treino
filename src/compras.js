/* ---------------------------------------------------------------
   COMPRAS — assinatura Premium pelas lojas (Apple/Google) via RevenueCat.
   Só funciona no app nativo e quando as chaves públicas do RevenueCat estão no build
   (VITE_RC_IOS_KEY / VITE_RC_ANDROID_KEY). Sem isso, tudo aqui é "não disponível" e a
   tela Premium mostra "em breve".

   Como isto se liga ao resto:
   • appUserID do RevenueCat = id do usuário no Supabase (por isso é preciso estar logado).
   • O RevenueCat avisa o nosso servidor (função `revenuecat-webhook`), que grava a tabela
     `subscriptions`. O app só LÊ essa tabela (ver Premium.jsx).
--------------------------------------------------------------- */
import { ehNativo, plataforma } from "./nativo.js";

export const ENTITLEMENT = "premium"; // id do "entitlement" no painel do RevenueCat

const chave = () => {
  try {
    const p = plataforma();
    if (p === "ios") return import.meta.env.VITE_RC_IOS_KEY || "";
    if (p === "android") return import.meta.env.VITE_RC_ANDROID_KEY || "";
  } catch {}
  return "";
};

export const comprasDisponiveis = () => ehNativo() && !!chave();

let sdk = null;          // módulo carregado
let configurado = false;
let usuario = null;
let ouvinte = null;

async function carregar() {
  if (!sdk) sdk = await import("@revenuecat/purchases-capacitor");
  return sdk.Purchases;
}

const ativoEm = (info) => !!info?.entitlements?.active?.[ENTITLEMENT];

/* liga o RevenueCat ao usuário logado (ou desliga ao sair). `aoMudar(true|false)` avisa se o Premium está ativo. */
export async function sincronizarUsuario(uid, aoMudar) {
  if (!comprasDisponiveis()) return;
  try {
    const P = await carregar();
    if (!uid) {
      if (configurado && usuario) { await P.logOut().catch(() => {}); }
      usuario = null;
      aoMudar?.(false);
      return;
    }
    if (!configurado) {
      await P.configure({ apiKey: chave(), appUserID: uid });
      configurado = true;
      ouvinte = await P.addCustomerInfoUpdateListener((info) => aoMudar?.(ativoEm(info))).catch(() => null);
    } else if (usuario !== uid) {
      await P.logIn({ appUserID: uid });
    }
    usuario = uid;
    const { customerInfo } = await P.getCustomerInfo();
    aoMudar?.(ativoEm(customerInfo));
  } catch (e) {
    console.error("RevenueCat", e);
  }
}

/* planos mensal e anual com o preço já formatado pela loja (obrigatório mostrar o preço da loja) */
export async function carregarPlanos() {
  if (!comprasDisponiveis() || !configurado) return [];
  try {
    const P = await carregar();
    const ofertas = await P.getOfferings();
    const pacotes = ofertas?.current?.availablePackages || [];
    const tipo = (p) => {
      const id = `${p.identifier} ${p.packageType} ${p.product?.identifier}`.toLowerCase();
      if (id.includes("annual") || id.includes("anual")) return "anual";
      if (id.includes("monthly") || id.includes("mensal")) return "mensal";
      return null;
    };
    return pacotes
      .map((p) => ({
        tipo: tipo(p),
        preco: p.product?.priceString || "",
        teste: !!p.product?.introPrice && Number(p.product.introPrice.price) === 0, // tem período grátis?
        pacote: p,
      }))
      .filter((x) => x.tipo)
      .sort((a, b) => (a.tipo === "mensal" ? -1 : 1) - (b.tipo === "mensal" ? -1 : 1));
  } catch (e) {
    console.error("RevenueCat ofertas", e);
    return [];
  }
}

/* resultado: { ok:true } | { cancelado:true } | { erro:"texto" } */
export async function comprar(pacote) {
  try {
    const P = await carregar();
    const { customerInfo } = await P.purchasePackage({ aPackage: pacote });
    return ativoEm(customerInfo) ? { ok: true } : { erro: "A compra foi concluída, mas o Premium ainda não apareceu. Toque em “Restaurar compras” em instantes." };
  } catch (e) {
    if (e?.userCancelled) return { cancelado: true };
    return { erro: "Não foi possível concluir a compra. Tente de novo." };
  }
}

export async function restaurar() {
  try {
    const P = await carregar();
    const { customerInfo } = await P.restorePurchases();
    return ativoEm(customerInfo) ? { ok: true } : { erro: "Nenhuma assinatura encontrada para restaurar nesta conta da loja." };
  } catch {
    return { erro: "Não foi possível restaurar agora. Tente de novo." };
  }
}
