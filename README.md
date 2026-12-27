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

## Chave de assinatura

O Android só aceita atualização assinada com a mesma chave. Ela fica nos segredos `CHAVE_B64` e `CHAVE_SENHA` do GitHub Actions e nunca no código. Guarde uma cópia: sem ela, quem já instalou teria de desinstalar para atualizar.

## Pastas

| Caminho | Conteúdo |
| --- | --- |
| `src/core.js` | Regras, gerador de fases e bot, sem tela |
| `src/levels.js` | As 60 fases calibradas |
| `src/game.js`, `src/page.html` | Tela, som, vila e economia |
| `android/` | App Android |
| `tools/` | Geração de fases, testes e compilação |

## Comandos

```bash
node tools/testar-regras.js            # regras e fases
node tools/montar-html.js              # gera dist/index.html para abrir no navegador
node tools/gerar-fases.js              # recria as fases
CHAVE=chave.jks CHAVE_SENHA=... tools/compilar-apk.sh
```

Fontes Lilita One e Nunito sob a licença OFL, em `assets/fonts`.
