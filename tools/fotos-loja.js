// Capturas para a página das lojas, 1080x1920, tiradas do jogo de verdade.
// Uso: CHROME=/caminho/do/chrome node tools/fotos-loja.js  (depois de montar dist/index.html)
const { chromium } = require('playwright'); process.chdir(require('path').join(__dirname, '..'));
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] }), p = await b.newPage({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5 }); p.on('pageerror', e => { console.error(e); process.exitCode = 1; });
  const K = 'porto-prisma-1', foto = n => p.screenshot({ path: `dist/loja/${n}.png` }), got = { hc: 1 }; for (let i = 0; i < 125; i++) got[i] = got['i' + i] = 1; for (const k of ['tarp', 'cadeado', 'gaivota', 'ice', 'cega', 'lampiao', 'nevoa', 'podre', 'corrente', 'regia']) got['h' + k] = 1;
  const natal = de => Object.fromEntries(Array.from({ length: 18 }, (_, i) => [de + i, 'natal'])), base = { lvl: 121, pant: 1, coins: 2480, pearls: 640, lives: 5, built: 18, built2: 18, boost: [3, 2, 4, 2], got, hard: 17, vest: {}, skins: {}, barcos: ['natal'], barco: '', fundos: ['neve', 'geada'], fundo: '', fundo2: '', run: null, hrun: null };
  const poe = async o => { await p.evaluate(([o, K]) => { Object.assign(PP.S, o); localStorage.setItem(K, JSON.stringify(PP.S)); }, [{ ...base, ...o }, K]); await p.reload(); await p.waitForTimeout(900); };
  // Joga n toques com o robô e para num momento com o cais em uso.
  const joga = async n => { for (let i = 0; i < n; i++) { const xy = await p.evaluate(() => { const m = Core.passo(PP.run.s, 1, Math.random); return m && !PP.over && Core.left(m[1]) ? PP.cell(m[0]) : null; }); if (!xy) break; await p.mouse.click(...xy); await p.waitForTimeout(420); } await p.waitForTimeout(2600); };
  const fase = async (n, l, toques, o = {}) => { await poe({ lvl: l, bio: l > 60 ? 2 : 1, ...o }); await p.click('#play'); await p.waitForTimeout(1300); await joga(toques); await foto(n); };
  await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.click('[data-a=ok]');
  await fase('01-fase-porto', 24, 8);
  await poe({ bio: 1, hrun: { hc: 17, tt: 0 } }); await p.click('[data-bio="3"]'); await p.waitForTimeout(300); await p.click('#play'); await p.waitForFunction(() => PP.run && PP.run.hc === 17 && document.querySelector('#md').hidden, null, { timeout: 90000 }); await p.waitForTimeout(1000); await joga(12); await foto('02-hardcore-10x10');
  await poe({ bio: 1 }); await p.click('#irmapa'); await p.waitForTimeout(1500); await foto('03-mapa-porto');
  await fase('04-fase-pantano', 78, 7);
  await poe({ bio: 2 }); await p.click('#irmapa'); await p.waitForTimeout(1500); await foto('05-mapa-pantano');
  await fase('06-fase-dificil', 57, 9);
  await poe({ bio: 1, vest: { ...natal(0), sol: 'natal', car: 'natal' }, skins: natal(0), barco: 'natal', fundo: 'neve' }); await p.click('#irmapa'); await p.waitForTimeout(1500); await foto('07-mapa-natal');
  await fase('08-treno-de-natal', 112, 8, { barco: 'natal' });
  await poe({ bio: 1, hrun: { hc: 9, tt: 0 } }); await p.click('[data-bio="3"]'); await p.waitForTimeout(300); await p.click('#play'); await p.waitForFunction(() => PP.run && PP.run.hc === 9 && document.querySelector('#md').hidden, null, { timeout: 90000 }); await p.waitForTimeout(1000); await joga(7); await foto('09-hardcore-6x6');
  await poe({ bio: 2, built2: 9, coins: 2480 }); await foto('10-vila-pantano');
  await b.close(); })().catch(e => { console.error(e); process.exit(1); });
