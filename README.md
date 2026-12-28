# Porto Prisma

Puzzle de organizar cores para celular: toque nas pilhas, encha os barcos e não deixe o cais lotar. Protótipo com 120 fases em dois biomas (Porto e Pântano), modo hardcore sem fim com níveis procedurais, recordes de tempo, ranking de amigos, 4 vantagens e uma vila com 18 peças. Os anúncios são simulados.

## Instalar

Baixe `porto-prisma.apk` na [versão mais recente](../../releases/latest) e abra no Android 7 ou superior.

## Como o app se atualiza

1. Um push na `main` roda os testes, compila, assina e publica uma release.
2. Ao abrir, o app lê `versao.json` da release mais recente.
3. Se só o jogo mudou, ele baixa o novo `index.html`, confere o SHA-256 e oferece "Atualizar agora". Não é preciso reinstalar, e o progresso continua salvo.
4. Se a parte Android mudou, ele abre o download do APK novo, que instala por cima do antigo.

O app lê as releases sem senha, por isso **o repositório precisa ser público** para as atualizações funcionarem.

O número da versão é a quantidade de commits. Ao mudar algo em `android/` que seja obrigatório, aumente `apkMinimo` em `versao.json` para o número da nova versão.

## Páginas públicas

[Termos](https://sturtew.github.io/porto-prisma/termos.html) · [Privacidade](https://sturtew.github.io/porto-prisma/privacidade.html) · [Excluir conta](https://sturtew.github.io/porto-prisma/excluir-conta.html)

## Outras lojas (APKPure e GetApps)

Envie `porto-prisma.apk`. Só instalações do Google Play deixam de se atualizar pelo GitHub: quem baixa por outras lojas recebe cada release ao abrir o jogo.

Em `config/nuvem.json`, `anuncios` liga os botões de anúncio, que ainda são simulados, e `pularFaseTeste` liga o salto de fase, só para testes.

## Google Play

A política do Google Play só permite atualizar pelo próprio Google Play. O app detecta quando foi instalado por lá e desliga a atualização pelo GitHub. Cada release traz também o `porto-prisma.aab`, formato pedido pelo Play Console. Se o Google Play assinar o app, cadastre no Firebase também a digital SHA-1 da chave do Google Play, ou o login falhará.

### Venda de pérolas

**Desligada hoje.** Para ligar, mude `vendaPerolas` para `true` em `config/nuvem.json`. No mesmo arquivo, `perolasTeste` liga o botão de +500 pérolas, só para testes.

O código usa o Google Play Billing e só liga no app instalado pelo Google Play. No Play Console, crie dois produtos únicos ativos, com estes IDs exatos: `perolas_300` (sugestão R$ 1,99) e `perolas_900` (sugestão R$ 4,99). O jogo mostra o preço cadastrado lá.

## Amigos e Facebook

Amigos, pedidos e ranking usam a conta Google e o Firestore. As coleções e as permissões estão em `firebase/firestore.rules`. **Ao mudar esse arquivo, publique-o no console do Firebase**: o push não faz isso.

O vínculo com o Facebook está pronto no código e desligado, porque depende de credenciais. Para ligar:

1. Crie um app em developers.facebook.com com o produto Login do Facebook.
2. Em URIs de redirecionamento, cadastre `https://sturtew.github.io/porto-prisma/facebook.html` e `https://porto-prisma.firebaseapp.com/__/auth/handler`.
3. No Firebase, Authentication, Método de login, ative o Facebook com o ID e a chave secreta do app. A chave secreta fica só lá, nunca neste repositório.
4. Peça à Meta a permissão `user_friends`. Sem a análise dela, só funciona com contas de teste.
5. Preencha `facebookAppId` em `config/nuvem.json` e aumente `apkMinimo` em `versao.json`.

Em `localhost`, `window.PP_FACEBOOK_MOCK` liga um provedor de mentira para testes.

## Modo hardcore

Cada nível é criado na hora, a partir de uma semente aleatória. O pátio cresce de 2x2 até 10x10 e depois só a dificuldade sobe. O robô joga cada rascunho até 40 vezes: sem nenhuma vitória, o rascunho é descartado; com vitórias demais, o próximo fica mais apertado. Assim todo nível tem solução comprovada. O próximo nível é preparado em fatias de poucos milissegundos durante a partida.

Para criar um desafio, adicione um modificador em `Core.MODS`, o nome e a estreia em `src/hardcore.js` e o desenho no quadro de `src/game.js`.

## Chave de assinatura

O Android só aceita atualização assinada com a mesma chave. Ela fica nos segredos `CHAVE_B64` e `CHAVE_SENHA` do GitHub Actions e nunca no código. Guarde uma cópia: sem ela, quem já instalou teria de desinstalar para atualizar.

## Pastas

| Caminho | Conteúdo |
| --- | --- |
| `src/core.js` | Regras, desafios do Pântano (`Core.MODS`), gerador de fases e bot, sem tela |
| `src/levels.js` | As 120 fases calibradas |
| `src/progresso.js` | Recordes, medalhas, biomas, ranking e migração de saves, sem tela |
| `src/social.js` | Perfil, amigos, pedidos e provedores de login social |
| `src/telas.js` | Barra de navegação e telas Fases, Amigos e Perfil |
| `src/hardcore.js` | Gerador procedural do modo hardcore: tamanhos, desafios, dificuldade medida pelo robô e ranking, sem tela |
| `src/duro.js` | Telas e corrida do modo hardcore |
| `src/pantano.js` | Cores das partidas e desenhos dos desafios do Pântano |
| `src/brejo.js` | Vila do Pântano: áreas, skins, paisagem e mapa |
| `src/tormenta.js` | Cenário do modo hardcore |
| `src/game.js`, `src/page.html` | Tela, som, vila e economia |
| `src/natal.js` | Skins de Natal das construções |
| `src/neve.js` | Paisagem "Montanha de neve" |
| `src/mapa.js` | Mapa do porto visto de cima |
| `src/palco.js` | Anima os cenários num canvas, com imagens prontas |
| `src/nuvem.js` | Login Google e progresso na nuvem (Firebase por REST) |
| `legal/` | Termos, privacidade e exclusão de conta; geram as páginas de `docs/` e os textos do jogo |
| `firebase/firestore.rules` | Regras do banco |
| `config/nuvem.json` | Identificadores públicos do projeto Firebase |
| `android/` | App Android (Gradle) |
| `tools/` | Geração de fases, testes e compilação |

## Comandos

```bash
node tools/testar-regras.js            # regras e fases
node tools/montar-html.js              # gera dist/index.html para abrir no navegador
node tools/testar-progresso.js         # recordes, ranking e saves antigos
node tools/gerar-fases.js 61 120       # recria um intervalo de fases
node tools/testar-hardcore.js          # gerador hardcore: solução garantida, tamanhos e desafios
node tools/testar-pantano.js           # vila do Pântano, aerobarco e corrida hardcore, no navegador
node tools/testar-fases.js             # cronômetro, rejogar e Pântano, no navegador
node tools/testar-social.js            # amigos com servidor simulado
tools/testar-social-regras.sh          # amigos com o Firestore real no emulador (Java 21)
node tools/testar-nuvem.js              # login e sincronização, com servidor simulado
CHAVE=/caminho/chave.jks CHAVE_SENHA=... tools/compilar-apk.sh   # precisa do SDK Android 36 e do Gradle 8.13
```

Fontes Lilita One e Nunito sob a licença OFL, em `assets/fonts`.
