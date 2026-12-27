# Porto Prisma

Puzzle de organizar cores para celular: toque nas pilhas, encha os barcos e não deixe o cais lotar. Protótipo com 60 fases, 3 boosters, sequência de vitórias, vidas e uma vila com 18 peças. Anúncios e compras são simulados.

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

## Google Play

A política do Google Play só permite atualizar pelo próprio Google Play. O app detecta quando foi instalado por lá e desliga a atualização pelo GitHub. Cada release traz também o `porto-prisma.aab`, formato pedido pelo Play Console. Se o Google Play assinar o app, cadastre no Firebase também a digital SHA-1 da chave do Google Play, ou o login falhará.

### Venda de pérolas

O código usa o Google Play Billing e só liga no app instalado pelo Google Play. No Play Console, crie dois produtos únicos ativos, com estes IDs exatos: `perolas_300` (sugestão R$ 1,99) e `perolas_900` (sugestão R$ 4,99). O jogo mostra o preço cadastrado lá.

## Chave de assinatura

O Android só aceita atualização assinada com a mesma chave. Ela fica nos segredos `CHAVE_B64` e `CHAVE_SENHA` do GitHub Actions e nunca no código. Guarde uma cópia: sem ela, quem já instalou teria de desinstalar para atualizar.

## Pastas

| Caminho | Conteúdo |
| --- | --- |
| `src/core.js` | Regras, gerador de fases e bot, sem tela |
| `src/levels.js` | As 60 fases calibradas |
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
node tools/gerar-fases.js              # recria as fases
node tools/testar-nuvem.js              # login e sincronização, com servidor simulado
CHAVE=/caminho/chave.jks CHAVE_SENHA=... tools/compilar-apk.sh   # precisa do SDK Android 36 e do Gradle 8.13
```

Fontes Lilita One e Nunito sob a licença OFL, em `assets/fonts`.
