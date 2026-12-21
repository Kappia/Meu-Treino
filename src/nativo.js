/* ---------------------------------------------------------------
   NATIVO — recursos que só existem no app das lojas (iOS/Android).
   Na web (PWA) tudo aqui vira "não faz nada" ou usa o equivalente do navegador,
   então o app continua funcionando igual.
--------------------------------------------------------------- */
import { Capacitor } from "@capacitor/core";

export const ehNativo = () => { try { return Capacitor.isNativePlatform(); } catch { return false; } };
export const plataforma = () => { try { return Capacitor.getPlatform(); } catch { return "web"; } }; // "ios" | "android" | "web"

/* vibração ao fim do descanso */
export async function vibrarFimDescanso() {
  if (ehNativo()) {
    try {
      const { Haptics, NotificationType } = await import("@capacitor/haptics");
      await Haptics.notification({ type: NotificationType.Success });
      return;
    } catch {}
  }
  try { navigator.vibrate?.([200, 100, 200]); } catch {}
}

/* tela acesa durante o treino em andamento */
let telaLigada = false;
export async function manterTelaLigada(ligar) {
  if (!ehNativo() || telaLigada === ligar) return;
  try {
    const { KeepAwake } = await import("@capacitor-community/keep-awake");
    if (ligar) await KeepAwake.keepAwake(); else await KeepAwake.allowSleep();
    telaLigada = ligar;
  } catch {}
}

/* aviso "descanso acabou" quando o app está em segundo plano */
const ID_AVISO_DESCANSO = 4242;
export async function agendarAvisoDescanso(segundos, nomeExercicio) {
  if (!ehNativo()) return;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    let p = await LocalNotifications.checkPermissions();
    if (p.display === "prompt" || p.display === "prompt-with-rationale") p = await LocalNotifications.requestPermissions();
    if (p.display !== "granted") return;
    await LocalNotifications.cancel({ notifications: [{ id: ID_AVISO_DESCANSO }] });
    await LocalNotifications.schedule({
      notifications: [{
        id: ID_AVISO_DESCANSO,
        title: "Descanso terminou",
        body: nomeExercicio ? `Hora da próxima série · ${nomeExercicio}` : "Hora da próxima série",
        schedule: { at: new Date(Date.now() + segundos * 1000), allowWhileIdle: true },
      }],
    });
  } catch {}
}
export async function cancelarAvisoDescanso() {
  if (!ehNativo()) return;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    await LocalNotifications.cancel({ notifications: [{ id: ID_AVISO_DESCANSO }] });
  } catch {}
}

/* barra de status escura e fim da tela de abertura */
export async function prepararCasca() {
  if (!ehNativo()) return;
  try {
    const { StatusBar, Style } = await import("@capacitor/status-bar");
    await StatusBar.setStyle({ style: Style.Dark });
    if (plataforma() === "android") await StatusBar.setBackgroundColor({ color: "#15161A" });
  } catch {}
  try {
    const { SplashScreen } = await import("@capacitor/splash-screen");
    await SplashScreen.hide();
  } catch {}
}
