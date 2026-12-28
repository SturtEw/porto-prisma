// Uso: node tools/gerar-fases.js [de] [até]   Recria só o intervalo pedido em src/levels.js. Sem argumentos, recria tudo.
const C = require('../src/core.js'), fs = require('fs'), arq = require('path').join(__dirname, '../src/levels.js');
const de = +process.argv[2] || 1, ate = +process.argv[3] || 120, atuais = fs.existsSync(arq) ? require(arq) : [];

const band = { easy: [.9, 1.01], alivio: [.9, 1.01], normal: [.78, .93], media: [.62, .78], dificil: [.38, .52], super: [.18, .32] };
const cyc = ['alivio', 'normal', 'normal', 'media', 'dificil', 'alivio', 'normal', 'media', 'super', 'alivio'];
const early = [[3, 3, 3, 3, .5], [4, 3, 3, 4, 1], [4, 4, 3, 6, 1], [4, 4, 4, 6, 2], [5, 4, 4, 8, 2], [5, 5, 5, 10, 2], [5, 5, 5, 10, 3], [5, 5, 5, 10, 3], [5, 5, 6, 12, 3], [5, 5, 5, 10, 3]];
const cfg = { alivio: [5, 5, 5, 10, 3], normal: [5, 5, 6, 12, 4], media: [5, 6, 7, 14, 4], dificil: [5, 6, 7, 14, 6], super: [5, 6, 8, 14, 6] };
function porto(l) { let tier = l <= 10 ? 'easy' : cyc[(l - 1) % 10], [W, H, K, N, M] = l <= 10 ? early[l - 1] : cfg[tier], tarp = 0, ice = 0, tide = 0;
  if (l === 11) { [W, H, K, N, M] = [4, 4, 4, 6, 2]; tarp = 4; } else if (l > 11 && l < 21) tarp = { 12: 5, 13: 6, 14: 6, 15: 4, 17: 7, 18: 6, 19: 5 }[l] || 0;
  if (l === 21) { [W, H, K, N, M] = [4, 4, 4, 6, 2]; ice = 2; } else if (l > 21 && l < 36) { ice = { 22: 3, 23: 3, 24: 4, 25: 3, 27: 3, 28: 4, 29: 3, 32: 4, 34: 3, 35: 4 }[l] || 0; tarp = { 28: 4, 30: 4, 33: 6, 34: 4 }[l] || 0; }
  if (l === 36) { [W, H, K, N, M] = [5, 4, 4, 8, 2]; tide = 1; } else if (l > 36) { tide = [37, 38, 39, 43, 48, 52, 55, 58].includes(l) ? 1 : 0; ice = { 42: 4, 44: 4, 45: 3, 48: 3, 49: 4, 54: 4, 57: 4, 58: 3, 59: 4 }[l] || 0; tarp = { 41: 5, 44: 5, 47: 8, 50: 5, 53: 7, 55: 5, 57: 5, 60: 6 }[l] || 0; }
  return { l, tier, W, H, C: K, N, M, T: 5, tarp, ice, tide }; }
// Pântano: um desafio novo a cada 10 fases, primeiro sozinho e em tabuleiro menor. Da 101 em diante, combinados.
const NOVO = { 61: ['nevoa', 2], 71: ['corrente', 8], 81: ['regia', 4], 91: ['lampiao', 1] };
const MIX = [['nevoa'], ['corrente'], ['regia'], ['nevoa', 'regia'], ['corrente', 'regia'], ['lampiao'], ['nevoa', 'corrente'], ['lampiao', 'regia'], ['nevoa', 'corrente', 'regia'], ['lampiao', 'nevoa']];
function pantano(l) { const tier = cyc[(l - 1) % 10], [W, H, K, N, M] = NOVO[l] ? [5, 4, 4, 8, 2] : cfg[tier], d = { l, tier, W, H, C: K, N, M, T: 5, tarp: 0, ice: 0 }, forte = l > 90 ? 1 : 0, val = { nevoa: tier === 'super' || tier === 'dificil' ? 3 : 2, corrente: 8 - forte - (tier === 'super' ? 1 : 0), regia: (tier === 'alivio' ? 3 : 5) + forte, lampiao: 1 };
  if (NOVO[l]) { d[NOVO[l][0]] = NOVO[l][1]; return d; }
  const i = (l - 1) % 10, bloco = Math.floor((l - 61) / 10), novo = ['nevoa', 'corrente', 'regia', 'lampiao'][bloco];
  if (bloco < 4) { if (i !== 5) d[novo] = val[novo]; if (bloco && i % 3 === 0) { const v = ['nevoa', 'corrente', 'regia'][(bloco + i) % bloco]; d[v] = val[v]; } }
  else for (const k of MIX[(i + bloco * 3) % 10]) d[k] = val[k];
  if (i === 5 || i === 7) d.tarp = 5; if (i === 3) d.ice = 3; return d; }
const spec = l => l <= 60 ? porto(l) : pantano(l), out = atuais.filter(o => o.l < de || o.l > ate);
for (let l = de; l <= ate; l++) { const d = spec(l), [lo, hi] = band[d.tier]; let best = null;
  for (let k = 0; k < 1500; k++) { d.seed = l * 100000 + k; const s = C.create(d), r = C.rng(d.seed ^ 77);
    const rate = n => { let w = 0, t = 0; for (let i = 0; i < n; i++) { const p = C.play(s, .75, r); if (p.win) { w++; t += p.taps; } } return [w / n, w ? t / w : 0]; };
    const q = rate(24)[0]; if (q < lo - .12 || q > hi + .12) continue; const [w, t] = rate(160); if (w < lo || w > hi) continue; if (!C.solvable(s)) continue; best = { w, t, k }; break; }
  if (!best) { console.error('SEM FASE', l, d.tier); continue; }
  const o = { l, tier: d.tier, W: d.W, H: d.H, C: d.C, N: d.N, M: d.M, T: 5, seed: d.seed, win: +best.w.toFixed(2), taps: Math.round(best.t) }; if (d.tarp) o.tarp = d.tarp; if (d.ice) o.ice = d.ice; if (d.tide) o.limit = Math.round(best.t * 2.2 / 5) * 5;
  // Lampião: começa com pouco tempo e cada barco que zarpa devolve segundos. No total dá uns 2,4 s por toque.
  if (d.lampiao) { o.mais = 6; o.limit = Math.max(30, Math.round((best.t * 2.4 - (d.N - 2) * 6) / 5) * 5); }
  for (const k in C.MODS) if (d[k]) o[k] = d[k]; out.push(o); console.log(l, d.tier, best.w.toFixed(2), 'seed+' + best.k, JSON.stringify(Object.fromEntries(['nevoa', 'corrente', 'regia', 'limit', 'tarp', 'ice'].filter(k => o[k]).map(k => [k, o[k]])))); }
out.sort((a, b) => a.l - b.l);
fs.writeFileSync(arq, '// Fases escolhidas pelo bot dentro da faixa de vitória de cada tipo. win: taxa do bot; taps: toques por vitória.\n// 1 a 60: Porto. 61 a 120: Pântano, com os desafios de Core.MODS (nevoa, corrente, regia) e lampião (limit + mais).\nconst LEVELS = [\n' + out.map(o => '  ' + JSON.stringify(o)).join(',\n') + '\n];\nif (typeof module !== "undefined") module.exports = LEVELS;\n');
