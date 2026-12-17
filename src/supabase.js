import { createClient } from "@supabase/supabase-js";

// Projeto "malhix" (Kappia) — São Paulo.
// A chave "publishable" é pública por desenho: quem protege os dados são as regras RLS do banco.
// NUNCA colocar aqui a chave "secret" nem a senha do banco.
const URL_PROJETO = "https://flhbilaxrhqzrwyyrfdt.supabase.co";
const CHAVE_PUBLICA = "sb_publishable_c_PxIUQYWeavywnMWNZhYA_9bGpyBki";

export const supabase = createClient(URL_PROJETO, CHAVE_PUBLICA, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true, // lê o link do e-mail (confirmar conta / redefinir senha)
  },
});
