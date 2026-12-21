// Função do Supabase que recebe os avisos do RevenueCat e grava o plano em `subscriptions`.
// O app só LÊ essa tabela; esta função é quem escreve quando alguém assina, renova ou cancela na loja.
//
// Configuração (ver docs/LOJAS.md):
//   supabase secrets set RC_WEBHOOK_AUTH="<texto longo e secreto>"
//   supabase functions deploy revenuecat-webhook --no-verify-jwt
//   No RevenueCat: Integrations > Webhooks > URL = https://<projeto>.supabase.co/functions/v1/revenuecat-webhook
//                  e "Authorization header value" = o mesmo texto secreto (com "Bearer " na frente).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COMPRA = ["INITIAL_PURCHASE", "RENEWAL", "PRODUCT_CHANGE", "UNCANCELLATION", "NON_RENEWING_PURCHASE", "TEMPORARY_ENTITLEMENT_GRANT"];

const resposta = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return resposta({ erro: "método" }, 405);

  // só o RevenueCat conhece este segredo
  const esperado = `Bearer ${Deno.env.get("RC_WEBHOOK_AUTH") ?? ""}`;
  const recebido = req.headers.get("authorization") ?? "";
  if (!Deno.env.get("RC_WEBHOOK_AUTH") || recebido !== esperado) return resposta({ erro: "não autorizado" }, 401);

  let corpo: any;
  try { corpo = await req.json(); } catch { return resposta({ erro: "json" }, 400); }
  const ev = corpo?.event;
  if (!ev?.type) return resposta({ ok: true, ignorado: "sem evento" });

  // o app usa o id do usuário do Supabase como appUserID; ids anônimos ($RCAnonymousID) não interessam
  const uid: string | undefined = [ev.app_user_id, ...(ev.aliases ?? [])].find((x: string) => typeof x === "string" && UUID.test(x));
  if (!uid) return resposta({ ok: true, ignorado: "usuário anônimo" });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: atual } = await db.from("subscriptions").select("plan,valid_until,source,period").eq("user_id", uid).maybeSingle();

  const fonte = ev.store === "APP_STORE" || ev.store === "MAC_APP_STORE" ? "apple" : ev.store === "PLAY_STORE" ? "google" : null;
  const expira = ev.expiration_at_ms ? new Date(Number(ev.expiration_at_ms)) : null;
  const periodo = /anual|annual|year/i.test(String(ev.product_id ?? "")) ? "anual" : "mensal";
  const agora = new Date();

  if (COMPRA.includes(ev.type)) {
    if (!fonte || !expira) return resposta({ ok: true, ignorado: "sem loja/validade" });
    // se já havia cortesia/personal valendo por mais tempo, não encurta
    let validade = expira;
    if (atual?.valid_until && new Date(atual.valid_until) > validade && (atual.source === "cortesia" || atual.source === "personal")) {
      validade = new Date(atual.valid_until);
    }
    const { error } = await db.from("subscriptions").upsert(
      { user_id: uid, plan: "premium", valid_until: validade.toISOString(), source: fonte, period: periodo, updated_at: agora.toISOString() },
      { onConflict: "user_id" },
    );
    if (error) return resposta({ erro: error.message }, 500);
    return resposta({ ok: true, acao: "ativado" });
  }

  if (ev.type === "EXPIRATION") {
    // só rebaixa quem estava com plano da loja, e só se não houve renovação mais nova
    if (atual && (atual.source === "apple" || atual.source === "google")) {
      const aindaValido = atual.valid_until && expira && new Date(atual.valid_until) > expira;
      if (!aindaValido) {
        const { error } = await db.from("subscriptions").update({ plan: "free", valid_until: null, updated_at: agora.toISOString() }).eq("user_id", uid);
        if (error) return resposta({ erro: error.message }, 500);
        return resposta({ ok: true, acao: "expirado" });
      }
    }
    return resposta({ ok: true, ignorado: "nada a rebaixar" });
  }

  // CANCELLATION, BILLING_ISSUE etc.: o acesso continua até a data de validade; a expiração chega em EXPIRATION.
  return resposta({ ok: true, ignorado: ev.type });
});
