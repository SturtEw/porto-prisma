// Modo hardcore: níveis sem fim criados na hora. Só lógica, sem tela.
// Cada nível nasce de uma semente aleatória. O robô joga o rascunho várias vezes: se nunca vence, o rascunho é descartado;
// se vence demais, o próximo rascunho aperta. Por isso todo nível tem ao menos uma solução comprovada e nenhum se repete.
/**
 * @typedef {{ hc: number, W: number, H: number, C: number, N: number, M: number, T: number, seed: number, win: number, taps: number, prova: number[] }} Nivel
 *   mais os campos dos desafios (Core.MODS), `cega` (fila oculta), `limit` e `mais` (lampião). prova: pilhas tocadas numa vitória do robô.
 */
const Hardcore = (() => {
  const TAMANHOS = []; for (let w = 2; w <= 10; w++) { TAMANHOS.push([w, w]); if (w < 10) TAMANHOS.push([w, w + 1]); }
  const MAXIMO = 9999;
  /** Largura e profundidade do nível: 2x2, 2x3, 3x3, 3x4 ... 10x10, e fica em 10x10. */
  const tamanho = n => TAMANHOS[Math.min(n, TAMANHOS.length) - 1];
  // Nível em que cada desafio estreia. Depois disso ele pode voltar em qualquer nível.
  const ESTREIA = { tarp: 4, cadeado: 5, gaivota: 6, ice: 7, cega: 8, lampiao: 9, nevoa: 10, podre: 11, corrente: 12, regia: 13 };
  const NOMES = { tarp: ['Lona', 'A cor fica escondida até uma pilha vizinha sair.'], cadeado: ['Cadeado', 'A pilha só abre quando zarpa um barco da cor do cadeado.'], gaivota: ['Gaivota', 'De tempos em tempos ela leva a caixa de cima da pilha livre mais alta para a mais baixa.'], ice: ['Gelo', 'A pilha solta depois que 3 barcos zarpam.'], cega: ['Fila oculta', 'Você não vê quais barcos vêm a seguir.'],
    lampiao: ['Lampião', 'Há um relógio. Cada barco que zarpa devolve alguns segundos.'], nevoa: ['Névoa', 'Esconde as cores de algumas colunas e anda a cada 3 toques.'], podre: ['Cais podre', 'De tantos em tantos barcos, o cais perde uma vaga.'], corrente: ['Correnteza', 'Sem barco zarpando, ela troca o barco menos cheio por outro.'], regia: ['Vitória-régia', 'Pilha solta sobre a folha afunda se ficar parada por 6 toques.'] };
  const FORCA = { tarp: (W, H, n) => Math.ceil(W * H * Math.min(.3, .1 + n * .008)), cadeado: (W, H, n) => Math.ceil(W * H * Math.min(.16, .06 + n * .004)), gaivota: (W, H, n) => Math.max(4, 9 - Math.floor(n / 6)), ice: (W, H) => Math.ceil(W * H * .08), cega: () => 1, lampiao: () => 1,
    nevoa: W => Math.max(2, Math.round(W * .4)), podre: (W, H) => Math.max(4, Math.round(W * H / 9)), corrente: (W, H, n) => Math.max(6, 10 - Math.floor(n / 8)), regia: W => W - 1 };
  /** Desafios do nível: a estreia, se houver, e sorteados entre os já conhecidos. */
  function sorteia(n, r) { const nova = Object.keys(ESTREIA).find(k => ESTREIA[k] === n), velhos = Object.keys(ESTREIA).filter(k => ESTREIA[k] < n), quer = n < 4 ? 0 : n < 7 ? 1 : n < 14 ? 2 : Math.min(6, 3 + Math.floor((n - 14) / 4)), o = nova ? [nova] : [];
    if (n >= 22) o.push('lampiao'); while (o.length < quer) { const v = velhos.filter(k => !o.includes(k)); if (!v.length) break; o.push(v[Math.floor(r() * v.length)]); } return o; }
  /** Faixa de vitórias do robô que o nível deve ter. Cai a cada nível, mas nunca chega a zero. */
  const faixa = n => { const topo = Math.max(.1, 1.12 - n * .055); return [Math.max(.025, topo - .35), topo]; };
  /** Monta um rascunho. aperto: de -1 (folgado) a 2 (cruel). */
  function rascunho(n, seed, desafios, aperto) { const [W, H] = tamanho(n), por = 2.5 + Math.max(0, Math.min(1.1, .02 * n + .3 * aperto)), N = Math.max(2, Math.round(W * H * por / 6));
    const d = { hc: n, tier: 'normal', W, H, N, C: Math.min(8, N, Math.max(2, Math.round(W * .8) + 1)), M: Math.max(1, Math.min(7, 2 + n * .12 + aperto * 1.6)), T: 5, seed }; for (const k of desafios) if (k !== 'lampiao') d[k] = FORCA[k](W, H, n); return d; }
  /** Gerador em passos curtos: chame next() até done. Assim o celular prepara o nível sem travar a tela. @returns {Generator<void, Nivel>} */
  function* prepara(n, seed) { const r = Core.rng(seed), [min, max] = faixa(n), JOGOS = 40, FOLEGO = 14000; let gasto = 0, des = sorteia(n, r), aperto = 0, melhor = null, nota = 9;
    for (let t = 0, seco = 0; ; t++) { if (melhor && gasto > FOLEGO) break; if (!melhor && ++seco > (gasto > FOLEGO ? 1 : 3)) { seco = 0; des = des.slice(0, -1); aperto = Math.min(aperto, 0) - .5; }
      const d = rascunho(n, Math.floor(r() * 4294967296), des, aperto), ini = Core.create(d); let v = 0, j = 0, prova = null;
      for (; j < JOGOS; j++) { let s = ini; const p = [], hab = [1, .97, .93, .88][j % 4]; while (Core.left(s)) { const m = Core.passo(s, hab, r); if (!m) break; p.push(m[0]); s = m[1]; gasto++; yield; } if (!Core.left(s)) { v++; if (!prova || p.length < prova.length) prova = p; } if (v > max * JOGOS || !v && j === (min > .3 || gasto > FOLEGO ? 11 : 27) || j >= 19 && v && v <= max * j && min < .1) { j++; break; } }
      const w = v / j, q = !prova ? 9 : w > max ? w - max : w < min ? (min - w) * 2 : 0; if (prova && q < nota) { nota = q; melhor = { ...d, win: +w.toFixed(2), taps: prova.length, prova }; } if (nota === 0) break;
      aperto = Math.max(-1.5, Math.min(2.5, aperto + (w > max ? .5 : !v ? -.8 : w < min ? -.4 : 0))); }
    if (des.includes('lampiao')) { const total = melhor.taps * Math.max(1.3, 3.3 - n * .06) + 12; melhor.limit = Math.round(total * .45); melhor.mais = Math.max(2, Math.ceil(total * .55 / melhor.N)); }
    return melhor; }
  /** Prepara de uma vez. Usado nos testes e quando não dá para esperar. */
  function nivel(n, seed) { const g = prepara(n, seed); let p; do p = g.next(); while (!p.done); return p.value; }
  /** Nomes dos desafios presentes num nível pronto. */
  const desafios = d => Object.keys(NOMES).filter(k => k === 'lampiao' ? d.limit : d[k]);
  const estreia = d => desafios(d).find(k => ESTREIA[k] === d.hc) || '';
  /** Guarda o maior nível alcançado e as 5 melhores corridas. Devolve se é recorde. */
  function registra(S, n, ms, em = Date.now()) { const antes = S.hard; S.hard = Math.max(S.hard, n); S.corridas = junta(S.corridas, [{ n, t: Math.round(ms), em }]); return n > antes; }
  const boa = c => c && c.n >= 1 && c.n <= MAXIMO && c.t >= 0;
  const junta = (a, b) => { const v = [...(a || []), ...(b || [])].filter(boa).sort((x, y) => y.n - x.n || x.t - y.t || x.em - y.em); return v.filter((c, i) => v.findIndex(x => x.em === c.em && x.n === c.n) === i).slice(0, 5); };
  /** Ranking por maior nível. Empate divide a posição. */
  function ranking(lista, eu) { const v = lista.filter(p => p.hard > 0).map(p => ({ uid: p.uid, apelido: p.apelido, avatar: p.avatar, n: p.hard, eu: p.uid === eu })).sort((a, b) => b.n - a.n || (b.eu ? 1 : 0) - (a.eu ? 1 : 0)); v.forEach((p, i) => { p.pos = i && v[i - 1].n === p.n ? v[i - 1].pos : i + 1; }); return v; }
  return { TAMANHOS, MAXIMO, NOMES, ESTREIA, tamanho, faixa, prepara, nivel, desafios, estreia, registra, junta, ranking };
})();
if (typeof module !== 'undefined') module.exports = Hardcore;
