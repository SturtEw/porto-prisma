// Gerador do modo hardcore: tamanhos, solução comprovada, desafios novos, variedade e ranking. Sem tela.
const A = require('assert'); global.Core = require('../src/core.js'); const H = require('../src/hardcore.js');
A.deepEqual(H.TAMANHOS.slice(0, 5), [[2, 2], [2, 3], [3, 3], [3, 4], [4, 4]]); A.deepEqual(H.tamanho(17), [10, 10]); A.deepEqual(H.tamanho(500), [10, 10]);
const soma = s => Core.left(s) + s.tray.length + s.raft.length + s.act.reduce((a, x) => a + (x ? x.l : 0), 0) + s.q.reduce((a, x) => a + x.l, 0) + 6 * s.dep, vistos = {}, ev = {}; let pior = 0; const medias = {};
for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 20, 26, 35, 80]) for (const k of [1, 2, 3]) { const t0 = Date.now(), d = H.nivel(n, n * 7919 + k * 104729); pior = Math.max(pior, Date.now() - t0); (medias[n] = medias[n] || []).push(d.win);
  A.deepEqual([d.W, d.H], H.tamanho(n)); H.desafios(d).forEach(x => vistos[x] = 1); let s = Core.create(d); A.deepEqual(s, Core.create(d)); A(s.b.every(v => v.length), 'pátio cheio ' + n); const cor = {}; s.b.flat().forEach(c => cor[c] = (cor[c] || 0) + 1); Object.values(cor).forEach(q => A.equal(q % 6, 0));
  // A vitória do robô, tocada de novo pelas regras do jogo, esvazia o pátio.
  let toques = 0; for (const i of d.prova) { const r = Core.tap(s, i); A(r.ok, `nível ${n}: toque ${toques} recusado (${r.why})`); s = r.s; toques++; for (const e of r.ev) ev[e.t] = 1; A.equal(soma(s), s.total); A(s.tray.length <= s.T); } A.equal(Core.left(s), 0); A.equal(s.tray.length, 0); if (d.limit) A(d.limit + d.mais * d.N >= d.taps * 1.2, 'tempo possível'); }
for (const k of Object.keys(H.NOMES)) A(vistos[k], 'desafio nunca sorteado: ' + k); for (const k of ['abre', 'gaivota', 'podre']) A(ev[k], 'evento nunca visto: ' + k);
const media = ns => { const v = ns.flatMap(n => medias[n]); return v.reduce((a, b) => a + b) / v.length; }; A(media([1, 2, 3]) > .8); A(media([17, 20, 26, 35, 80]) < .25, 'níveis altos difíceis: ' + media([17, 20, 26, 35, 80])); A(media([7, 8, 9]) < media([1, 2, 3]) && media([15, 16, 17]) < media([7, 8, 9]));
const formas = new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(Core.create(H.nivel(6, i + 1)).b))); A.equal(formas.size, 30);
// Cadeado: não abre por toque; abre com o barco da cor
{ let s = Core.create({ W: 3, H: 3, C: 3, N: 4, M: 2, T: 5, seed: 5 }); s.mod = { cadeado: { em: [0, 0, 0, 0, 0, 0, 0, 0, 0] } }; s.mod.cadeado.em[0] = 3; A.equal(Core.tap(s, 0).why, 'cadeado'); A(!Core.free(s).includes(0)); }
// Recordes e ranking
const S = { hard: 0, corridas: [] }; A(H.registra(S, 4, 1000, 1)); A(!H.registra(S, 3, 500, 2)); for (let i = 3; i < 9; i++) H.registra(S, 2, i, i); A.equal(S.hard, 4); A.deepEqual(S.corridas.map(c => c.n), [4, 3, 2, 2, 2]); A.equal(H.junta(S.corridas, S.corridas).length, 5);
A.deepEqual(H.ranking([{ uid: 'a', hard: 5 }, { uid: 'eu', hard: 9 }, { uid: 'b', hard: 0 }, { uid: 'c', hard: 9 }], 'eu').map(p => [p.uid, p.pos]), [['eu', 1], ['c', 1], ['a', 3]]);
console.log('hardcore: todo nível tem solução, 10 desafios, dificuldade cresce; pior preparo', pior + ' ms');
