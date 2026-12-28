// Amigos, pedidos e ranking no Firestore, pelas APIs REST. Sem SDK.
// Coleções: perfis/{uid}, codigos/{codigo}, amizades/{uidMenor_uidMaior}, pedidos/{de_para}, facebook/{idFacebook}.
// O documento do perfil já leva os tempos das 120 fases: uma leitura por amigo serve o ranking de todas.
/**
 * Contrato de um provedor de rede social. Troque a implementação sem mexer no resto.
 * @typedef {Object} SocialAuthProvider
 * @property {string} id  provedor no Firebase, por exemplo 'facebook.com'
 * @property {() => boolean} disponivel
 * @property {() => Promise<string>} conectar  devolve o token de acesso; rejeita com { codigo: 'cancelado' | 'falha' }
 * @property {(token: string) => Promise<{ id: string, nome: string }[]>} amigos  só quem também usa o jogo
 *
 * @typedef {{ uid: string, apelido: string, codigo: string, avatar: number, fase: number, concluidas: number, fb: boolean, tempos: Object<string, number>, visto: number, origem?: string }} Perfil
 * @typedef {{ id: string, de: string, para: string, apelido: string, codigo: string, avatar: number, origem: string, estado: string }} Pedido
 */
const erroSocial = (codigo, msg) => Object.assign(Error(msg || codigo), { codigo });

/** Facebook de verdade: login pelo navegador do aparelho e amigos pela Graph API. Precisa do facebookAppId em config/nuvem.json. @type {SocialAuthProvider} */
const FacebookReal = { id: 'facebook.com', disponivel: () => !!(NUVEM_CONFIG.facebookAppId && window.PPNative && PPNative.facebook),
  conectar: () => new Promise((ok, falha) => { const estado = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    window.onFacebook = frag => { const q = new URLSearchParams(String(frag || '').replace(/^#/, '')); window.onFacebook = null; if (q.get('state') !== estado) return falha(erroSocial('falha')); const t = q.get('access_token'); t ? ok(t) : falha(erroSocial(q.get('error') === 'access_denied' ? 'cancelado' : 'falha')); }; PPNative.facebook(NUVEM_CONFIG.facebookAppId, estado); }),
  async amigos(token) { const o = []; let u = 'https://graph.facebook.com/v23.0/me/friends?fields=id,name&limit=100'; while (u && o.length < 300) { const r = await fetch(u, { headers: { Authorization: 'Bearer ' + token } }), j = await r.json(); if (!r.ok) throw erroSocial('falha'); for (const x of j.data || []) o.push({ id: x.id, nome: x.name }); const d = j.paging && j.paging.cursors && j.paging.next && j.paging.cursors.after; u = d ? 'https://graph.facebook.com/v23.0/me/friends?fields=id,name&limit=100&after=' + encodeURIComponent(d) : ''; } return o; } };
/** Facebook de mentira, só em localhost e só se a página pedir com window.PP_FACEBOOK_MOCK. Nunca liga no app. @type {SocialAuthProvider} */
const FacebookMock = { id: 'facebook.com', disponivel: () => location.hostname === 'localhost' && !!window.PP_FACEBOOK_MOCK, conectar: async () => { if (window.PP_FACEBOOK_MOCK.erro) throw erroSocial(window.PP_FACEBOOK_MOCK.erro); return 'TOKEN-FB'; }, amigos: async () => window.PP_FACEBOOK_MOCK.amigos || [] };

const Social = (() => {
  const K = 'porto-prisma-social', RAIZ = `projects/${NUVEM_CONFIG.projectId}/databases/(default)/documents`, U = 'https://firestore.googleapis.com/v1/' + RAIZ, VALE = 180000, LIMITE = 200;
  /** @type {{ uid: string, perfil: Perfil|null, amigos: Perfil[], pedidos: Pedido[], enviados: Pedido[], sugestoes: { uid: string, nome: string }[], em: number }} */
  let D = vazio(), erro = '', carregando = null, avisa = () => {}; const provedor = () => FacebookMock.disponivel() ? FacebookMock : FacebookReal;
  function vazio() { return { uid: '', perfil: null, amigos: [], pedidos: [], enviados: [], sugestoes: [], em: 0 }; }
  try { D = { ...vazio(), ...JSON.parse(localStorage.getItem(K)) }; } catch (e) {}
  const guarda = () => { try { localStorage.setItem(K, JSON.stringify(D)); } catch (e) {} };
  const eu = () => Nuvem.conta ? Nuvem.conta.uid : '';
  const confere = () => { if (D.uid !== eu()) { D = { ...vazio(), uid: eu() }; erro = ''; } };
  // Conversão entre objetos comuns e o formato do Firestore
  const enc = v => typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(Math.round(v)) } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: campos(v) } };
  const campos = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));
  const dec = v => 'stringValue' in v ? v.stringValue : 'integerValue' in v ? +v.integerValue : 'booleanValue' in v ? v.booleanValue : v.arrayValue ? (v.arrayValue.values || []).map(dec) : v.mapValue ? abre(v.mapValue.fields) : null;
  const abre = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, dec(v)]));
  const nome = p => RAIZ + '/' + p, fim = d => d.name.split('/').pop(), par = (a, b) => a < b ? a + '_' + b : b + '_' + a;
  const cria = (p, o) => ({ update: { name: nome(p), fields: campos(o) }, currentDocument: { exists: false } }), muda = (p, o) => ({ update: { name: nome(p), fields: campos(o) }, updateMask: { fieldPaths: Object.keys(o) }, currentDocument: { exists: true } }), apaga = p => ({ delete: nome(p) });
  const pede = async (url, m, b) => Nuvem.pede(url, m, b, await Nuvem.acesso());
  const grava = w => pede(U + ':commit', 'POST', { writes: w });
  const le = async p => { try { return await pede(U + '/' + p, 'GET'); } catch (e) { if (e.http === 404) return null; throw e; } };
  // As regras fazem uma consulta por perfil e o Firestore aceita até 20 por pedido: por isso o lote pequeno.
  const leVarios = async (ps, n = 100) => { const o = []; for (let i = 0; i < ps.length; i += n) for (const r of await pede(U + ':batchGet', 'POST', { documents: ps.slice(i, i + n).map(nome) })) if (r.found) o.push(r.found); return o; };
  const filtro = (c, op, v) => ({ fieldFilter: { field: { fieldPath: c }, op, value: enc(v) } });
  const busca = async (col, fs) => (await pede(U + ':runQuery', 'POST', { structuredQuery: { from: [{ collectionId: col }], where: fs.length > 1 ? { compositeFilter: { op: 'AND', filters: fs } } : fs[0], limit: 300 } })).filter(r => r.document).map(r => r.document);
  const perfilDe = d => ({ uid: fim(d), apelido: '', codigo: '', avatar: 0, fase: 1, concluidas: 0, fb: false, tempos: {}, hard: 0, ...abre(d.fields), visto: Date.parse(d.updateTime) || 0 });
  const traduz = e => e.codigo || (e.saiu ? 'sessao' : e instanceof TypeError ? 'offline' : e.http === 403 ? 'negado' : e.http === 429 ? 'cheio' : 'falha');
  const MSG = { offline: 'Sem conexão. Tente de novo quando a internet voltar.', sessao: 'Sua sessão terminou. Entre de novo na conta.', negado: 'O servidor recusou esta ação.', cheio: 'O servidor está ocupado. Tente mais tarde.', falha: 'Não deu certo agora. Tente de novo.', formato: 'Código inválido. Ele tem 8 letras e números, como PP-ABCD-2345.', eu: 'Esse é o seu próprio código.', amigo: 'Vocês já são amigos.', pendente: 'Você já enviou um pedido para essa pessoa.', inexistente: 'Nenhum jogador com esse código.', limite: `O limite é de ${LIMITE} amigos.`, apelido: 'Use de 3 a 16 letras, números ou espaços, sem ofensas.', cancelado: 'Login cancelado.', 'ja-vinculado': 'Esse Facebook já está vinculado a outra conta do jogo.' };
  const diz = e => MSG[traduz(e)] || MSG.falha;

  /** 'sem-app' (navegador), 'sem-conta', 'sem-perfil' ou 'pronto'. */
  const estado = () => { confere(); return !Nuvem.conta ? Nuvem.ligada() ? 'sem-conta' : 'sem-app' : D.perfil ? 'pronto' : D.em ? 'sem-perfil' : erro ? 'erro' : 'carregando'; };
  const resumo = () => ({ fase: Math.min(Progresso.TOTAL + 1, S0().lvl), concluidas: S0().lvl - 1, tempos: Progresso.tempos(S0()) }); let semHard = false; // true se o servidor ainda não aceita o nível hardcore
  let S0 = () => ({ lvl: 1, rec: {} });
  /** Traz perfil, amigos e pedidos. Reaproveita a resposta por 3 minutos, a não ser que force. */
  function atualiza(forca) { confere(); if (!Nuvem.conta) return Promise.resolve(); if (carregando) return carregando; if (!forca && D.em && Date.now() - D.em < VALE) return Promise.resolve(); const uid = eu();
    carregando = (async () => { try { const [p, am, rec, env] = await Promise.all([le('perfis/' + uid), busca('amizades', [filtro('us', 'ARRAY_CONTAINS', uid)]), busca('pedidos', [filtro('para', 'EQUAL', uid), filtro('estado', 'EQUAL', 'pendente')]), busca('pedidos', [filtro('de', 'EQUAL', uid)])]);
        const lig = am.map(d => abre(d.fields)), origem = Object.fromEntries(lig.map(a => [a.us.find(x => x !== uid), a.origem])), ds = lig.length ? await leVarios(Object.keys(origem).map(x => 'perfis/' + x), 15) : []; if (eu() !== uid) return;
        const ped = d => ({ id: fim(d), ...abre(d.fields) }); D.perfil = p ? perfilDe(p) : null; D.amigos = ds.map(d => ({ ...perfilDe(d), origem: origem[fim(d)] })).sort((a, b) => b.visto - a.visto); D.pedidos = rec.map(ped).filter(x => !origem[x.de]); D.enviados = env.map(ped).filter(x => !origem[x.para]); D.sugestoes = D.sugestoes.filter(s => !origem[s.uid] && !D.enviados.some(x => x.para === s.uid)); D.em = Date.now(); erro = ''; guarda(); if (D.perfil) await publica();
      } catch (e) { erro = traduz(e); } finally { carregando = null; avisa(); } })(); avisa(); return carregando; }
  /** Cria o perfil público com um código novo. Perfil e código nascem juntos ou nenhum nasce. */
  async function ativa(apelido, avatar) { const a = Progresso.apelido(apelido); if (!a) throw erroSocial('apelido'); const uid = eu();
    for (let i = 0; i < 4; i++) { const codigo = [...crypto.getRandomValues(new Uint32Array(8))].map(n => Progresso.LETRAS[n % Progresso.LETRAS.length]).join('');
      try { await grava([cria('codigos/' + codigo, { uid }), cria('perfis/' + uid, { apelido: a, codigo, avatar, fb: false, ...resumo() })]); await atualiza(true); return; } catch (e) { if (!(e.http === 409 || /ALREADY_EXISTS|FAILED_PRECONDITION/.test(e.st))) throw e; await atualiza(true); if (D.perfil) return; } } throw erroSocial('falha'); }
  async function edita(m) { if ('apelido' in m) { m.apelido = Progresso.apelido(m.apelido); if (!m.apelido) throw erroSocial('apelido'); } await grava([muda('perfis/' + eu(), m)]); Object.assign(D.perfil, m); guarda(); avisa(); }
  /** Manda fase e tempos se algo mudou. Antes, junta os tempos que já estavam na nuvem: o menor vence. */
  let espera; const agenda = () => { clearTimeout(espera); espera = setTimeout(() => publica().catch(() => {}), 4000); };
  async function publica() { confere(); if (!D.perfil) return; const s = S0(); let mudou = false; for (const k in D.perfil.tempos) if (+k < s.lvl && !(s.rec[k] && s.rec[k].t <= D.perfil.tempos[k])) { s.rec[k] = { t: D.perfil.tempos[k], n: s.rec[k] ? s.rec[k].n : 1, em: 0 }; mudou = true; } if ((D.perfil.hard || 0) > (s.hard || 0)) { s.hard = D.perfil.hard; mudou = true; } if (mudou) aoFundir();
    const r = resumo(), t = { ...D.perfil.tempos, ...r.tempos }; r.tempos = t; r.fase = Math.max(r.fase, 1); const novo = !semHard && s.hard > (D.perfil.hard || 0); if (!novo && JSON.stringify([D.perfil.fase, D.perfil.concluidas, chaves(D.perfil.tempos)]) === JSON.stringify([r.fase, r.concluidas, chaves(t)])) return;
    if (novo) r.hard = s.hard; try { await grava([muda('perfis/' + eu(), r)]); } catch (e) { if (!novo || e.http !== 403) throw e; semHard = true; delete r.hard; await grava([muda('perfis/' + eu(), r)]); } Object.assign(D.perfil, r); guarda(); avisa(); }
  const chaves = o => Object.keys(o).sort((a, b) => a - b).map(k => [k, o[k]]); let aoFundir = () => {};

  async function pedido(para, origem) { if (D.amigos.length >= LIMITE) throw erroSocial('limite'); if (para === eu()) throw erroSocial('eu'); if (D.amigos.some(a => a.uid === para)) throw erroSocial('amigo'); const veio = D.pedidos.find(p => p.de === para); if (veio) { await aceita(veio.id); return 'aceito'; } if (D.enviados.some(p => p.para === para)) throw erroSocial('pendente');
    const o = { de: eu(), para, apelido: D.perfil.apelido, codigo: D.perfil.codigo, avatar: D.perfil.avatar, origem, estado: 'pendente' }; try { await grava([cria(`pedidos/${o.de}_${para}`, o)]); } catch (e) { if (e.http === 409 || /ALREADY_EXISTS|FAILED_PRECONDITION/.test(e.st)) throw erroSocial('pendente'); throw e; } D.enviados.push({ id: o.de + '_' + para, ...o }); D.sugestoes = D.sugestoes.filter(s => s.uid !== para); guarda(); avisa(); return 'enviado'; }
  /** Pedido pelo código digitado. Devolve 'enviado' ou 'aceito', se a outra pessoa já tinha pedido. */
  async function adiciona(texto) { const c = Progresso.normaliza(texto); if (!c) throw erroSocial('formato'); if (c === D.perfil.codigo) throw erroSocial('eu'); if (D.amigos.some(a => a.codigo === c)) throw erroSocial('amigo'); const d = await le('codigos/' + c); if (!d) throw erroSocial('inexistente'); return pedido(abre(d.fields).uid, 'id'); }
  async function aceita(id) { const p = D.pedidos.find(x => x.id === id); if (!p) return; if (D.amigos.length >= LIMITE) throw erroSocial('limite'); await grava([cria('amizades/' + par(p.de, p.para), { us: [p.de, p.para].sort(), origem: p.origem }), apaga('pedidos/' + p.id)]); D.pedidos = D.pedidos.filter(x => x !== p); D.amigos.unshift({ uid: p.de, apelido: p.apelido, codigo: p.codigo, avatar: p.avatar, fase: 0, concluidas: 0, fb: false, tempos: {}, hard: 0, visto: 0, origem: p.origem }); guarda(); avisa(); atualiza(true); }
  async function recusa(id) { await grava([muda('pedidos/' + id, { estado: 'recusado' })]); D.pedidos = D.pedidos.filter(x => x.id !== id); guarda(); avisa(); }
  async function cancela(id) { await grava([apaga('pedidos/' + id)]); D.enviados = D.enviados.filter(x => x.id !== id); guarda(); avisa(); }
  /** Desfaz a amizade dos dois lados. Bloquear impede pedidos novos dessa pessoa. */
  async function remove(uid, bloqueia) { const a = D.amigos.find(x => x.uid === uid), w = [apaga('amizades/' + par(uid, eu()))]; if (bloqueia) w.push({ update: { name: nome(`pedidos/${uid}_${eu()}`), fields: campos({ de: uid, para: eu(), apelido: a.apelido, codigo: a.codigo, avatar: a.avatar, origem: 'id', estado: 'recusado' }) } }); await grava(w); D.amigos = D.amigos.filter(x => x !== a); guarda(); avisa(); }

  async function vincula() { const f = provedor(), token = await f.conectar(); let id; try { id = await Nuvem.vincula(f.id, token); } catch (e) { throw /ALREADY_LINKED|EMAIL_EXISTS|CREDENTIAL_ALREADY/.test(e.message) ? erroSocial('ja-vinculado') : e; }
    await grava([{ update: { name: nome('facebook/' + id), fields: campos({ uid: eu() }) } }, muda('perfis/' + eu(), { fb: true })]); D.perfil.fb = true; guarda(); await sugere(f, token); }
  async function sugere(f, token) { const am = await f.amigos(token), nomes = Object.fromEntries(am.map(a => [a.id, a.nome])), ds = am.length ? await leVarios(am.map(a => 'facebook/' + a.id)) : []; const ja = new Set([eu(), ...D.amigos.map(a => a.uid), ...D.enviados.map(p => p.para)]); D.sugestoes = ds.map(d => ({ uid: abre(d.fields).uid, nome: nomes[fim(d)] })).filter(s => !ja.has(s.uid)); guarda(); avisa(); return D.sugestoes.length; }
  async function buscaFacebook() { const f = provedor(); return sugere(f, await f.conectar()); }
  async function desvincula() { const id = await Nuvem.identidade('facebook.com'); await grava([...(id ? [apaga('facebook/' + id)] : []), muda('perfis/' + eu(), { fb: false })]); await Nuvem.desvincula('facebook.com'); D.perfil.fb = false; D.sugestoes = []; guarda(); avisa(); }
  /** Apaga tudo que é social antes de excluir a conta. */
  async function apagaTudo() { const uid = eu(), [am, a, b, id, p] = await Promise.all([busca('amizades', [filtro('us', 'ARRAY_CONTAINS', uid)]), busca('pedidos', [filtro('para', 'EQUAL', uid)]), busca('pedidos', [filtro('de', 'EQUAL', uid)]), Nuvem.identidade('facebook.com'), le('perfis/' + uid)]); const w = [...(p ? [apaga('codigos/' + abre(p.fields).codigo), apaga('perfis/' + uid)] : []), ...(id ? [apaga('facebook/' + id)] : []), ...am.map(d => apaga('amizades/' + fim(d))), ...[...a, ...b].map(d => apaga('pedidos/' + fim(d)))]; for (let i = 0; i < w.length; i += 400) await grava(w.slice(i, i + 400)); esquece(); }
  const esquece = () => { clearTimeout(espera); D = vazio(); erro = ''; try { localStorage.removeItem(K); } catch (e) {} avisa(); };
  const ranking = l => { confere(); const uid = eu() || 'eu'; return Progresso.ranking([...D.amigos, { uid, apelido: D.perfil ? D.perfil.apelido : 'Você', avatar: D.perfil ? D.perfil.avatar : 0, tempos: Progresso.tempos(S0()) }], uid, l); };
  const rankingHard = () => { confere(); const uid = eu() || 'eu'; return Hardcore.ranking([...D.amigos, { uid, apelido: D.perfil ? D.perfil.apelido : 'Você', avatar: D.perfil ? D.perfil.avatar : 0, hard: S0().hard }], uid); };
  return { rankingHard, estado, atualiza, ativa, edita, agenda, adiciona, pedido, aceita, recusa, cancela, remove, vincula, buscaFacebook, desvincula, apagaTudo, esquece, ranking, diz, facebook: () => provedor().disponivel(),
    get dados() { confere(); return D; }, get erro() { return erro; }, get carregando() { return !!carregando; }, get textoErro() { return MSG[erro] || ''; }, liga(s, tela, fundiu) { S0 = s; avisa = tela; aoFundir = fundiu; } };
})();
