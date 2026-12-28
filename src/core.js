// Porto Prisma: regras puras, sem tela. O mesmo arquivo roda no jogo, nos testes e no gerador de fases.
const Core = (() => {
  const CAP = 6, MAXRUN = 3;
  const rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  // ---------- Desafios ----------
  // Cada desafio é um modificador independente. Só entra na partida se a fase tiver o campo dele.
  //   cria(s, valor, escolhe)  prepara o estado, guardado em s.mod[nome]
  //   zarpa(s, m, ev, cor)     roda quando um barco sai, com a cor dele
  //   toque(s, m, ev, zarpou)  roda depois de cada toque válido. Tudo é determinístico: o robô e a Dica enxergam igual.
  /** @typedef {{ cria: Function, toque?: Function, zarpa?: Function }} Modificador @type {Object<string, Modificador>} */
  const MODS = {
    // Uma faixa de névoa esconde as cores de algumas colunas e anda 1 coluna a cada `passo` toques.
    nevoa: { cria: (s, larg) => ({ col: 0, larg, dir: 1, passo: 3, falta: 3 }),
      toque(s, m, ev) { if (--m.falta) return; m.falta = m.passo; if (m.col + m.dir < 0 || m.col + m.dir + m.larg > s.W) m.dir = -m.dir; m.col += m.dir; ev && ev.push({ t: 'nevoa', col: m.col }); } },
    // Se nenhum barco zarpar em `k` toques, a corrente leva o barco menos cheio e traz o próximo da fila com outra cor.
    corrente: { cria: (s, k) => ({ k, falta: k }),
      toque(s, m, ev, zarpou) { if (zarpou) { m.falta = m.k; return; } if (--m.falta > 0) return; m.falta = m.k; const [a, b] = s.act; if (!a || !b) return; const i = b.l < a.l ? 1 : 0, j = s.q.findIndex(x => x.c !== a.c && x.c !== b.c); if (j < 0) return;
        const vem = s.q[j]; s.q[j] = s.act[i]; s.act[i] = vem; ev && ev.push({ t: 'corrente' }, { t: 'swap', act: s.act.map(x => x && { ...x }) }); settle(s, [], ev); } },
    // Pilha sobre vitória-régia: livre e parada por 6 toques, afunda. Volta à tona depois que 2 barcos zarpam.
    regia: { cria(s, n, escolhe) { const v = Array(s.b.length).fill(0), m = Array(s.b.length).fill(0); escolhe(n, m, 1, 0); for (let i = 0; i < m.length; i++) if (m[i]) v[i] = 6; return { em: m, v }; },
      toque(s, m, ev) { const f = free(s); let livres = f.length; for (const i of f) if (m.em[i]) { if (m.v[i] > 1) { m.v[i]--; continue; } if (livres < 3) continue; livres--; m.v[i] = 6; s.ice[i] = 2; ev && ev.push({ t: 'afunda', cell: i }); } } },
    // ---------- Só no modo hardcore ----------
    // Pilha trancada: só abre quando zarpa um barco da cor do cadeado. em[i] = cor + 1.
    cadeado: { cria(s, n, escolhe) { const em = Array(s.b.length).fill(0), fila = [...s.act.filter(Boolean), ...s.q].map(x => x.c), cores = fila.filter((c, i) => fila.indexOf(c) === i); escolhe(n, em, 1, 0); let j = 0; for (let i = 0; i < em.length; i++) if (em[i]) em[i] = cores[j++ % cores.length] + 1; return { em }; },
      zarpa(s, m, ev, cor) { for (let i = 0; i < m.em.length; i++) if (m.em[i] === cor + 1) { m.em[i] = 0; ev && ev.push({ t: 'abre', cell: i }); } } },
    // A cada `k` toques, a gaivota leva a caixa de cima da pilha livre mais alta para a pilha livre mais baixa.
    gaivota: { cria: (s, k) => ({ k, falta: k }),
      toque(s, m, ev) { if (--m.falta) return; m.falta = m.k; const f = free(s).filter(i => !s.hid[i]).sort((a, b) => s.b[b].length - s.b[a].length || a - b); if (f.length < 2) return; const de = f[0], para = f[f.length - 1]; if (s.b[de].length < 2) return; const c = s.b[de].pop(); s.b[para].push(c); ev && ev.push({ t: 'gaivota', de, para, c }); } },
    // A cada `k` barcos, uma tábua do cais quebra e some uma vaga. Nunca sobram menos de 3.
    podre: { cria: (s, k) => ({ k, falta: k, piso: Math.max(3, s.T - 2) }),
      toque(s, m, ev, zarpou) { if (!zarpou || s.T <= m.piso) return; m.falta -= zarpou; if (m.falta > 0 || s.tray.length >= s.T) return; m.falta = m.k; s.T--; ev && ev.push({ t: 'podre' }); } } };
  const presa = (s, i) => !!s.ice[i] || !!(s.mod && s.mod.cadeado && s.mod.cadeado.em[i]);
  const ativos = s => s.mod ? Object.keys(s.mod) : [];
  const nublada = (s, i) => { const n = s.mod && s.mod.nevoa; if (!n) return false; const x = i % s.W; return x >= n.col && x < n.col + n.larg; };

  // Cria uma fase a partir da seed. d: {W,H,C cores,N barcos,M mistura,T vagas,seed,tarp lonas,ice gelos,limit segundos,mais segundos por barco} e os campos de MODS
  function create(d) {
    const { W, H, C, N, M } = d, r = rng(d.seed), n = W * H;
    const boats = Array.from({ length: N }, (_, i) => i < C ? i : Math.floor(r() * C));
    for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [boats[i], boats[j]] = [boats[j], boats[i]]; }
    const seq = [];
    for (let k = 0; k < N; k++) for (let j = 0; j < CAP; j++) seq.push([k * CAP + j + r() * M * CAP * 2 * k / N, boats[k]]);
    seq.sort((a, b) => a[0] - b[0]);
    const cells = Array.from({ length: n }, (_, i) => [Math.floor(i / W) + 1.2 * r(), i]).sort((a, b) => a[0] - b[0]);
    const b = Array.from({ length: n }, () => []), base = Math.floor(seq.length / n), extra = seq.length % n;
    let k = 0;
    cells.forEach(([, cell], j) => { const m = base + (j < extra ? 1 : 0); for (let z = 0; z < m; z++) b[cell].unshift(seq[k++][1]); });
    const hid = Array(n).fill(0), ice = Array(n).fill(0);
    const pick = (count, arr, val, from) => { let g = 0; while (count > 0 && g++ < 400) { const c = W * from + Math.floor(r() * (n - W * from)); if (!hid[c] && !ice[c] && b[c].length) { arr[c] = val; count--; } } };
    pick(d.ice || 0, ice, 3, 1); pick(d.tarp || 0, hid, 1, 1);
    const s = { W, H, T: d.T || 5, b, hid, ice, act: [{ c: boats[0], l: 0 }, N > 1 ? { c: boats[1], l: 0 } : null], q: boats.slice(2).map(c => ({ c, l: 0 })), tray: [], raft: [], dep: 0, total: seq.length }; for (const k in MODS) if (d[k]) (s.mod = s.mod || {})[k] = MODS[k].cria(s, d[k], pick); return s;
  }
  const clone = s => ({ ...s, b: s.b.map(x => x.slice()), hid: s.hid.slice(), ice: s.ice.slice(), act: s.act.map(x => x && { c: x.c, l: x.l }), q: s.q.map(x => ({ c: x.c, l: x.l })), tray: s.tray.slice(), raft: s.raft.slice(), ...(s.mod ? { mod: copiaMod(s.mod) } : {}) });
  const copiaMod = m => { const o = {}; for (const k in m) { const c = o[k] = { ...m[k] }; for (const j in c) if (Array.isArray(c[j])) c[j] = c[j].slice(); } return o; };
  const left = s => { let n = 0; for (const x of s.b) n += x.length; return n; };
  const near = (s, i) => { const x = i % s.W, o = []; if (x) o.push(i - 1); if (x < s.W - 1) o.push(i + 1); if (i >= s.W) o.push(i - s.W); if (i + s.W < s.b.length) o.push(i + s.W); return o; };

  // Pilhas alcançáveis pela frente. Gelo e cadeado bloqueiam a própria pilha.
  function free(s) {
    const seen = new Uint8Array(s.b.length), st = [], out = [];
    for (let x = 0; x < s.W; x++) st.push(x);
    while (st.length) { const c = st.pop(); if (seen[c]) continue; seen[c] = 1; if (s.b[c].length) { if (!presa(s, c)) out.push(c); continue; }
      const x = c % s.W; if (x) st.push(c - 1); if (x < s.W - 1) st.push(c + 1); if (c >= s.W) st.push(c - s.W); if (c + s.W < s.b.length) st.push(c + s.W); }
    return out;
  }
  const run = v => { let n = 1; const k = v.length; while (n < MAXRUN && n < k && v[k - 1 - n] === v[k - 1]) n++; return n; };

  // Embarca caixas (balsa, cais, mão) até nada mudar. Devolve quantos barcos zarparam.
  function settle(s, hand, ev) {
    let chain = 0, go = true;
    while (go) { go = false;
      for (let i = 0; i < 2; i++) { const a = s.act[i]; if (!a) continue;
        for (const [name, src] of [['raft', s.raft], ['tray', s.tray], ['hand', hand]])
          while (a.l < CAP) { const k = src.indexOf(a.c); if (k < 0) break; src.splice(k, 1); ev && ev.push({ t: 'board', from: name, berth: i, c: a.c, slot: a.l }); a.l++; go = true; }
        if (a.l === CAP) { go = true; chain++; s.dep++; s.act[i] = s.q.shift() || null; ev && ev.push({ t: 'depart', berth: i, c: a.c, next: s.act[i] && { ...s.act[i] } });
          for (let c = 0; c < s.ice.length; c++) if (s.ice[c]) { s.ice[c]--; ev && ev.push({ t: 'ice', cell: c, left: s.ice[c] }); }
          for (const k of ativos(s)) MODS[k].zarpa && MODS[k].zarpa(s, s.mod[k], ev, a.c); }
      } }
    return chain;
  }
  function reveal(s, i, ev) { if (s.b[i].length) return; for (const j of near(s, i)) if (s.hid[j]) { s.hid[j] = 0; ev && ev.push({ t: 'reveal', cell: j }); } }

  // Aplica um toque em s. Só chame com pilha livre. Devolve false, sem garantia de estado, se estourar o cais: use tap().
  function apply(s, i, ev) {
    const v = s.b[i], n = run(v), c = v[v.length - 1], hand = Array(n).fill(c); v.length -= n;
    ev && ev.push({ t: 'lift', cell: i, n, c }); reveal(s, i, ev);
    const chain = settle(s, hand, ev);
    if (s.tray.length + hand.length > s.T) return false;
    for (const h of hand) { s.tray.push(h); ev && ev.push({ t: 'toTray', c: h }); }
    ev && chain && ev.push({ t: 'chain', n: chain }); for (const k of ativos(s)) MODS[k].toque && MODS[k].toque(s, s.mod[k], ev, chain); return true;
  }
  function tap(s, i) {
    if (!s.b[i] || !s.b[i].length) return { ok: false, why: 'empty' };
    if (s.ice[i]) return { ok: false, why: 'ice' };
    if (presa(s, i)) return { ok: false, why: 'cadeado' };
    if (!free(s).includes(i)) return { ok: false, why: 'blocked' };
    const n = clone(s), ev = []; if (!apply(n, i, ev)) return { ok: false, why: 'full' };
    return { ok: true, s: n, ev };
  }
  function moves(s) { const o = []; for (const i of free(s)) { const n = clone(s); if (apply(n, i)) o.push([i, n]); } return o; }

  // Ajudas
  function rescue(s, count = 99) { const n = clone(s), ev = []; const mv = n.tray.splice(0, Math.min(count, n.tray.length)); for (const c of mv) { n.raft.push(c); ev.push({ t: 'toRaft', c }); } const ch = settle(n, [], ev); ch && ev.push({ t: 'chain', n: ch }); return { s: n, ev }; }
  function hook(s, i) { if (!s.b[i] || !s.b[i].length) return null; const n = clone(s), ev = [], v = n.b[i], k = run(v), c = v[v.length - 1]; v.length -= k; n.ice[i] = 0; n.hid[i] = 0; ev.push({ t: 'lift', cell: i, n: k, c }); reveal(n, i, ev);
    for (let j = 0; j < k; j++) { n.raft.push(c); ev.push({ t: 'handRaft', c }); } const ch = settle(n, [], ev); ch && ev.push({ t: 'chain', n: ch }); return { s: n, ev }; }
  function newTide(s) {
    const cnt = {}; for (const i of free(s)) { const v = s.b[i]; cnt[v[v.length - 1]] = (cnt[v[v.length - 1]] || 0) + run(v); }
    const all = [...s.act.map((b, i) => b && { b, k: i - 2 }), ...s.q.map((b, i) => ({ b, k: i }))].filter(Boolean), best = [], used = {};
    for (const o of all.slice().sort((x, y) => (cnt[y.b.c] || 0) - (cnt[x.b.c] || 0) || x.k - y.k)) if (!used[o.b.c] && best.length < 2) { used[o.b.c] = 1; best.push(o); }
    if (best.length < 2 || best.every(o => o.k < 0) || !best.some(o => o.k >= 0 && cnt[o.b.c])) return null;
    const n = clone(s), pickB = best.map(o => o.k < 0 ? n.act[o.k + 2] : n.q[o.k]), out = n.act.filter(a => a && !pickB.includes(a));
    n.q = [...out, ...n.q.filter(x => !pickB.includes(x))];
    const stay = n.act.map(a => a && pickB.includes(a) ? a : null), inc = pickB.filter(x => !stay.includes(x)); n.act = stay.map(a => a || inc.shift());
    const ev = [{ t: 'swap', act: n.act.map(a => ({ ...a })) }], ch = settle(n, [], ev); ch && ev.push({ t: 'chain', n: ch }); return { s: n, ev };
  }

  // Bot
  function play(s, skill, r) { let taps = 0;
    while (left(s)) { const m = moves(s); if (!m.length) return { win: false, s, taps }; taps++;
      if (r() > skill) { s = m[Math.floor(r() * m.length)][1]; continue; }
      let best = 1e9, bs = null; for (const [, n] of m) { let nx = 0; for (const i of free(n)) { const v = n.b[i], c = v[v.length - 1]; if ((n.act[0] && n.act[0].c === c) || (n.act[1] && n.act[1].c === c)) nx++; } const v = n.tray.length - .3 * Math.min(4, nx) + .01 * r(); if (v < best) { best = v; bs = n; } } s = bs; }
    return { win: true, s, taps }; }
  /** Um toque do robô. Devolve [pilha, estado] ou null se não houver jogada. */
  function passo(s, skill, r) { const m = moves(s); if (!m.length) return null; if (r() > skill) return m[Math.floor(r() * m.length)];
    let best = 1e9, bs = null; for (const x of m) { const n = x[1]; let nx = 0; for (const i of free(n)) { const v = n.b[i], c = v[v.length - 1]; if ((n.act[0] && n.act[0].c === c) || (n.act[1] && n.act[1].c === c)) nx++; } const v = n.tray.length - .3 * Math.min(4, nx) + .01 * r(); if (v < best) { best = v; bs = x; } } return bs; }
  const SK = [1, .95, .9, .8];
  function solvable(s, tries = 200, ms = 1e9, seed = 1) { const r = rng(seed), t0 = Date.now(); for (let i = 0; i < tries; i++) { if (play(s, SK[i % 4], r).win) return true; if (Date.now() - t0 > ms) break; } return false; }
  // Primeiros toques de uma partida que o bot consegue vencer a partir daqui. null = nenhuma encontrada.
  function guide(s, n = 3, ms = 600, seed = 1) { const r = rng(seed), t0 = Date.now(); for (let i = 0; i < 400; i++) { let q = s; const path = []; while (left(q)) { const m = moves(q); if (!m.length) break; let pick = null; if (r() > SK[i % 4]) pick = m[Math.floor(r() * m.length)]; else { let best = 1e9; for (const x of m) { let nx = 0; for (const j of free(x[1])) { const v = x[1].b[j], c = v[v.length - 1]; if (x[1].act.some(a => a && a.c === c)) nx++; } const v = x[1].tray.length - .3 * Math.min(4, nx) + .01 * r(); if (v < best) { best = v; pick = x; } } } path.push(pick[0]); q = pick[1]; } if (!left(q)) return path.slice(0, n); if (Date.now() - t0 > ms) break; } return null; }
  // Modelo paramétrico: usado se uma fase ainda não estiver no registro. Sempre a mesma para o mesmo número, sempre com solução.
  function modelo(l) { const d = { l, tier: 'normal', W: 5, H: 5, C: 6, N: 12, M: 3, T: 5, seed: l * 100000, win: .8, taps: 48, modelo: true }; if (l > 60) d[['nevoa', 'corrente', 'regia'][l % 3]] = [2, 8, 4][l % 3]; while (!solvable(create(d), 60)) d.seed++; return d; }
  return { CAP, MODS, nublada, modelo, guide, create, clone, left, free, run, tap, moves, rescue, hook, newTide, play, solvable, rng, near, presa, passo };
})();
if (typeof module !== 'undefined') module.exports = Core;
