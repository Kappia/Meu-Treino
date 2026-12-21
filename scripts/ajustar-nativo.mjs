// Ajustes fixos nos projetos nativos gerados por `npx cap add android` / `npx cap add ios`.
// Rode DEPOIS de adicionar as plataformas (pode rodar de novo, não duplica nada):
//   node scripts/ajustar-nativo.mjs
import fs from "node:fs";

const ler = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null);
const log = (m) => console.log("•", m);

/* ---------------- .gitignore ---------------- */
if (!fs.existsSync(".gitignore")) {
  fs.writeFileSync(".gitignore", [
    "node_modules", "dist", ".env", ".env.*", "android/local.properties", "android/.gradle", "android/build",
    "android/app/build", "android/app/release", "ios/App/Pods", "ios/DerivedData", "ios/App/build", ".DS_Store", "*.keystore", "*.jks", "",
  ].join("\n"));
  log(".gitignore criado.");
}

/* ---------------- Android ---------------- */
{
  const p = "android/app/src/main/AndroidManifest.xml";
  let x = ler(p);
  if (!x) log("Android não encontrado (npx cap add android) — pulei.");
  else {
    const antes = x;
    if (!x.includes('xmlns:tools=')) x = x.replace('<manifest xmlns:android="http://schemas.android.com/apk/res/android"', '<manifest xmlns:android="http://schemas.android.com/apk/res/android"\n    xmlns:tools="http://schemas.android.com/tools"');
    // o plugin de notificações pede SCHEDULE_EXACT_ALARM, que o Google Play restringe: removemos (o aviso do descanso funciona sem ela)
    if (!x.includes('SCHEDULE_EXACT_ALARM')) x = x.replace("</manifest>", '    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" tools:node="remove" />\n</manifest>');
    // dados de saúde/sessão não vão para o backup automático do Google
    x = x.replace('android:allowBackup="true"', 'android:allowBackup="false"');
    if (!x.includes("screenOrientation")) x = x.replace('android:launchMode="singleTask"', 'android:launchMode="singleTask"\n            android:screenOrientation="portrait"');
    if (x !== antes) { fs.writeFileSync(p, x); log("Android: manifesto ajustado."); } else log("Android: já estava ajustado.");
  }
}

/* ---------------- iOS ---------------- */
{
  const p = "ios/App/App/Info.plist";
  let x = ler(p);
  if (!x) log("iOS não encontrado (npx cap add ios) — pulei.");
  else {
    const antes = x;
    // sem isso a Apple pergunta sobre criptografia a cada envio (o app só usa HTTPS padrão)
    if (!x.includes("ITSAppUsesNonExemptEncryption")) x = x.replace("<dict>", "<dict>\n\t<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>");
    // iPhone só em pé
    x = x.replace(
      /(<key>UISupportedInterfaceOrientations<\/key>\s*<array>)[\s\S]*?(<\/array>)/,
      "$1\n\t\t<string>UIInterfaceOrientationPortrait</string>\n\t$2",
    );
    if (x !== antes) { fs.writeFileSync(p, x); log("iOS: Info.plist ajustado."); } else log("iOS: Info.plist já estava ajustado.");
  }
  const pb = "ios/App/App.xcodeproj/project.pbxproj";
  let y = ler(pb);
  if (y && y.includes('TARGETED_DEVICE_FAMILY = "1,2"')) {
    fs.writeFileSync(pb, y.replaceAll('TARGETED_DEVICE_FAMILY = "1,2"', "TARGETED_DEVICE_FAMILY = 1"));
    log("iOS: só iPhone (sem iPad).");
  }
}
