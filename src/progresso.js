// Progresso por fase: recordes, medalhas, biomas e migração de saves antigos. Só lógica, sem tela.
/**
 * @typedef {{ t: number, n: number, em: number }} Recorde  t: melhor tempo em ms, n: vitórias cronometradas, em: data do recorde
 * @typedef {Object<string, Recorde>} Recordes  chave = número da fase
 * @typedef {{ uid: string, apelido: string, avatar: number, tempos: Object<string, number> }} Corredor
 */
const Progresso = (() => {
  const TOTAL = 120, MAX = 6e6 - 1;
  const BIOMAS = [{ id: 1, nome: 'Porto Prisma', curto: 'Porto', de: 1, ate: 60 }, { id: 2, nome: 'Pântano', curto: 'Pântano', de: 61, ate: 120 }];
  const modelos = {};
  /** Fase do registro. Se faltar, usa o modelo paramétrico, para nunca travar o jogador. */
  const fase = l => LEVELS[l - 1] && LEVELS[l - 1].l === l ? LEVELS[l - 1] : modelos[l] || (modelos[l] = Core.modelo(l));
  const bioma = l => BIOMAS[l > 60 ? 1 : 0];
  /** Aceita saves de qualquer versão. Não tira nada: fases 1 a 60 vencidas continuam vencidas, só sem tempo. */
  function migra(S) { S.lvl = Math.max(1, Math.min(TOTAL + 1, Math.floor(S.lvl) || 1)); const r = {}; for (const k in S.rec || {}) { const x = S.rec[k], l = +k; if (l >= 1 && l <= TOTAL && l < S.lvl && x && x.t > 0 && x.t <= MAX) r[l] = { t: Math.round(x.t), n: x.n || 1, em: x.em || 0 }; } S.rec = r; S.bio = S.bio === 3 ? 3 : S.bio === 2 && S.lvl > 60 ? 2 : 1; const teto = (n, m) => Math.max(0, Math.min(m, Math.floor(n) || 0)); S.built2 = teto(S.built2, 18); S.hard = teto(S.hard, 9999); while (S.boost.length < 4) S.boost.push(0); if (S.run && !(S.run.ms >= 0)) S.run.ms = null; return S; }
  const estado = (S, l) => l < S.lvl ? 'concluida' : l === S.lvl ? 'atual' : 'bloqueada';
  /** mm:ss.mmm */
  const formata = ms => { const t = Math.max(0, Math.round(ms)), p = (n, c) => String(n).padStart(c, '0'); return p(Math.floor(t / 60000), 2) + ':' + p(Math.floor(t / 1000) % 60, 2) + '.' + p(t % 1000, 3); };
  /** Metas de medalha, em ms, pela quantidade de toques que o robô gasta na fase. */
  const metas = l => { const n = fase(l).taps; return { ouro: Math.round(n * 1.1 + 4) * 1000, prata: Math.round(n * 1.9 + 6) * 1000 }; };
  const medalha = (l, ms) => { if (!(ms > 0)) return ''; const m = metas(l); return ms <= m.ouro ? 'ouro' : ms <= m.prata ? 'prata' : 'bronze'; };
  /** Só troca o recorde se o tempo novo for menor. */
  function registra(S, l, ms, em = Date.now()) { const a = S.rec[l], t = Math.round(ms); if (!(t > 0) || t > MAX) return { recorde: false, antes: a ? a.t : 0, valido: false }; const melhor = !a || t < a.t; S.rec[l] = { t: melhor ? t : a.t, n: (a ? a.n : 0) + 1, em: melhor ? em : a.em }; return { recorde: melhor, antes: a ? a.t : 0, valido: true }; }
  /** Junta recordes de dois aparelhos: fica o menor tempo de cada fase. */
  function funde(a, b) { const o = {}; for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) { const x = (a || {})[k], y = (b || {})[k]; o[k] = !y ? x : !x ? y : { ...(y.t < x.t ? y : x), n: Math.max(x.n, y.n) }; } return o; }
  /** Ranking de uma fase entre os corredores dados, do menor para o maior tempo. Empate divide a posição. */
  function ranking(lista, eu, l) { const v = lista.filter(p => p.tempos && p.tempos[l] > 0).map(p => ({ uid: p.uid, apelido: p.apelido, avatar: p.avatar, t: p.tempos[l], eu: p.uid === eu })).sort((a, b) => a.t - b.t || (b.eu ? 1 : 0) - (a.eu ? 1 : 0)); v.forEach((p, i) => { p.pos = i && v[i - 1].t === p.t ? v[i - 1].pos : i + 1; }); return v; }
  /** Fase sugerida no bioma: a próxima nova; depois, a primeira sem tempo; depois, a de pior medalha. */
  function sugerida(S, b) { const B = BIOMAS[b - 1]; if (S.lvl <= B.ate) return Math.max(B.de, S.lvl); const nota = { '': 0, bronze: 1, prata: 2, ouro: 3 }; let melhor = B.de, n = 9; for (let l = B.de; l <= B.ate; l++) { const q = nota[medalha(l, S.rec[l] && S.rec[l].t)]; if (q < n) { n = q; melhor = l; } } return melhor; }
  const tempos = S => { const o = {}; for (const k in S.rec) o[k] = S.rec[k].t; return o; };
  // Código de amigo: 8 caracteres sem os que se confundem (0, O, 1, I, L).
  const LETRAS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  const normaliza = t => { let c = String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length === 10 && c.startsWith('PP')) c = c.slice(2); return c.length === 8 && [...c].every(x => LETRAS.includes(x)) ? c : ''; };
  const mostraCodigo = c => c ? `PP-${c.slice(0, 4)}-${c.slice(4)}` : '';
  const RUIM = /(put[ao]|caralh|porra|merd|buce|cu[zs]|viad|fdp|fod[ae]|piroc|pint[oã]o|nazi|hitler|estupr|fuck|shit|bitch|nigg|porn|sexo)/i;
  /** Devolve o apelido limpo ou '' se não servir. */
  const apelido = t => { const a = String(t || '').normalize('NFC').replace(/\s+/g, ' ').trim(); return /^[\p{L}\p{N} _.-]{3,16}$/u.test(a) && !RUIM.test(a.replace(/[ _.-]/g, '')) && !/@|www|https?/i.test(a) ? a : ''; };
  return { TOTAL, BIOMAS, LETRAS, fase, bioma, migra, estado, formata, metas, medalha, registra, funde, ranking, sugerida, tempos, normaliza, mostraCodigo, apelido };
})();
if (typeof module !== 'undefined') module.exports = Progresso;
