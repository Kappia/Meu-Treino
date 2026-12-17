import { createContext, useContext } from "react";

// contexto separado para evitar importação circular entre Conta.jsx e Sync.jsx
export const SyncCtx = createContext({ estado: "inativo", ultima: null, sincronizarAgora: () => {} });
export const useSync = () => useContext(SyncCtx);
