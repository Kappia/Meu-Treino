# Malhix — como gerar o app para App Store e Google Play

Feito para a Katia (já publicou o Hair Link). O código web é o mesmo do app.malhix.com.br; aqui ele é "embrulhado" com Capacitor 8 e ganha 3 recursos nativos (vibração/aviso de fim do descanso, tela acesa no treino e compra da assinatura Premium).

- **Bundle ID / Application ID:** `br.com.kappia.malhix` (igual nas duas lojas; depois de criado na loja não dá para mudar)
- **Nome:** Malhix
- **Branch:** `lojas` do repositório `Kappia/Meu-Treino`
- Nada de chaves secretas no código. As chaves do RevenueCat usadas no app são as **públicas**.

## 0. O que precisa existir antes (contas e contratos)
1. **Apple Developer** (Kappia): contrato **Paid Apps Agreement** assinado, com dados fiscais e bancários (App Store Connect → Business). Sem isso não dá para criar assinatura. *(O Hair Link cobra pelo Asaas, então vale conferir se esse contrato já está feito.)*
2. **Google Play Console** (Kappia): **perfil de pagamentos** com dados fiscais e conta bancária (Configuração → Perfil de pagamentos).
3. **RevenueCat** (conta nova da Kappia, plano gratuito serve): https://www.revenuecat.com

## 1. Preparar a máquina
- Node.js **22 ou mais novo**
- Mac com **Xcode 26** ou mais novo (para iOS) e Android Studio atual (para Android)
- `git clone -b lojas https://github.com/Kappia/Meu-Treino.git && cd Meu-Treino && npm install`

## 2. Variáveis do build
Copie `env.exemplo` como `.env.production` (com o ponto na frente) e preencha as duas chaves públicas do RevenueCat (passo 6). `VITE_PREMIUM=1` liga os limites do plano grátis dentro do app das lojas. Esse arquivo **não** vai para o GitHub.

## 3. Gerar os projetos nativos (uma vez)
```
npm run nativo:preparar    # cria android/ e ios/, aplica os ajustes fixos e sincroniza
npm run nativo:icones      # ícones e splash a partir de assets/
```
Os ajustes fixos (arquivo `scripts/ajustar-nativo.mjs`): remove a permissão `SCHEDULE_EXACT_ALARM` (o Google Play restringe), desliga o backup automático do Android, trava em retrato, iPhone apenas, marca "sem criptografia especial" no iOS.

> Os ícones em `assets/` foram feitos a partir do PNG 512 do app (ampliado). Se o Gustavo tiver o arquivo original em 1024×1024 (`Icone_Academia.png`), troque `assets/icon-only.png` e rode `npm run nativo:icones` de novo.

Depois de qualquer mudança no código: `npm run cap:sync` (e abrir com `npm run cap:ios` ou `npm run cap:android`).

## 4. iOS (Xcode)
1. `npm run cap:ios`. Em *Signing & Capabilities*: Team = Kappia, "Automatically manage signing".
2. Adicione a capability **In-App Purchase**.
3. Version `1.0`, Build `1` (aumente o Build a cada envio).
4. Product → Archive → Distribute App → App Store Connect → Upload.
5. No App Store Connect: criar o app (bundle `br.com.kappia.malhix`), preencher textos de `docs/TEXTOS-LOJAS.md`, enviar para TestFlight primeiro.

## 5. Android (Android Studio)
1. `npm run cap:android`. Build → Generate Signed App Bundle → **AAB**.
2. Crie a **chave de assinatura (keystore)** e guarde fora do repositório, com senha, em dois lugares seguros. O Google Play App Signing fica ligado.
3. Play Console → criar app (pacote `br.com.kappia.malhix`) → Teste interno → subir o AAB.

## 6. Assinatura Premium (lojas + RevenueCat)
Produtos (mesmos ids nas duas lojas):

| Produto | Id | Preço | Teste grátis |
|---|---|---|---|
| Premium mensal | `malhix_premium_mensal` | R$ 14,90 / mês | 7 dias |
| Premium anual | `malhix_premium_anual` | R$ 99,90 / ano | 7 dias |

- **Apple:** App Store Connect → Assinaturas → grupo "Malhix Premium" → 2 assinaturas com os ids acima; oferta introdutória "grátis, 7 dias"; localização pt-BR (nome e descrição); captura de tela da tela Premium para revisão.
- **Google:** Monetizar → Assinaturas → produto `malhix_premium` com 2 planos básicos (`mensal`, `anual`) e oferta "7 dias grátis" para novos assinantes. (Se preferir um produto por plano, use os ids da tabela.)
- **RevenueCat:**
  1. Project → adicionar app **iOS** e app **Android** (bundle `br.com.kappia.malhix`); ligar às lojas (chave do App Store Connect/"In-App Purchase key" e conta de serviço do Google Play, seguindo o passo a passo do próprio RevenueCat).
  2. Products → importar os produtos acima.
  3. **Entitlement com o id exato `premium`** → anexar os 2 produtos.
  4. Offerings → **default** (current) com 2 packages: `$rc_monthly` (mensal) e `$rc_annual` (anual).
  5. Project settings → API keys → copiar as chaves **públicas** (iOS começa com `appl_`, Android com `goog_`) para o `.env.production`.

## 7. Webhook: RevenueCat → Supabase (grava o plano)
Código em `supabase/functions/revenuecat-webhook`. Com a Supabase CLI logada no projeto **malhix** (ref `flhbilaxrhqzrwyyrfdt`):
```
supabase secrets set RC_WEBHOOK_AUTH="<invente um texto longo e secreto>" --project-ref flhbilaxrhqzrwyyrfdt
supabase functions deploy revenuecat-webhook --no-verify-jwt --project-ref flhbilaxrhqzrwyyrfdt
```
No RevenueCat → Integrations → Webhooks → Add: URL `https://flhbilaxrhqzrwyyrfdt.supabase.co/functions/v1/revenuecat-webhook`, Authorization header value `Bearer <o mesmo texto secreto>`, ambiente Production **e** Sandbox. O app usa o id do usuário do Supabase como identificador do cliente, por isso só assinantes logados são gravados.

O app lê a tabela `subscriptions`: compra, renovação e expiração chegam sozinhas. Cortesias dadas pelo painel admin continuam funcionando.

## 8. Testar antes de enviar para revisão
- iPhone: TestFlight + conta **Sandbox** (App Store Connect → Users → Sandbox). Android: faixa de teste interno + e-mail em "Testadores de licença".
- Roteiro: criar conta → Perfil/Treino → tocar num recurso com cadeado → assinar → o app libera na hora → conferir no painel admin (Alunos → plano Premium, origem apple/google) → "Restaurar compras" em outro aparelho → cancelar → no fim do período volta ao grátis.
- Descanso: marcar série → sair do app → chega o aviso "Descanso terminou"; a tela não apaga durante o treino.

## 9. Pontos que a revisão da Apple costuma olhar (já cobertos)
- Excluir conta dentro do app (Perfil → Conta e nuvem → Excluir conta). **Atenção:** excluir a conta não cancela a assinatura na loja; o texto já avisa.
- Botão **Restaurar compras** e links para Termos e Privacidade na tela Premium.
- Preço sempre vindo da loja; sem links para pagamento externo.
- Conteúdo de usuário (apelido no ranking): filtro, Reportar e Ocultar já existem.
- Login só por e-mail e senha. **Se um dia entrar "Continuar com Google", a Apple exige também "Entrar com Apple".**
- O app funciona sem conta (conta é opcional); para testar o Premium o revisor precisa criar uma conta de teste. Informe isso nas Notas do revisor (ver `docs/TEXTOS-LOJAS.md`).
- Recursos nativos além do site (aviso de descanso, tela acesa, vibração) ajudam contra a regra 4.2 (app "só site").

## 10. Antes de abrir ao público
- [ ] Revisão jurídica dos Termos e da Política (pendente) e atualizar a Política com RevenueCat e as lojas como operadores de pagamento.
- [ ] Publicar a branch `lojas` em `main` (o site continua igual; os limites só ligam com `VITE_PREMIUM=1`).
- [ ] Decidir se o site (PWA) também liga os limites (variável `VITE_PREMIUM=1` na Vercel) ou continua tudo liberado.
