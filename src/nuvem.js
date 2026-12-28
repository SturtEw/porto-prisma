// Conta Google e progresso na nuvem, pelas APIs REST do Firebase. Sem SDK.
const Nuvem = (() => {
  const K = 'porto-prisma-conta', C = NUVEM_CONFIG; let conta = null, token = '', expira = 0;
  try { conta = JSON.parse(localStorage.getItem(K)); } catch (e) {}
  const guarda = () => { try { conta ? localStorage.setItem(K, JSON.stringify(conta)) : localStorage.removeItem(K); } catch (e) {} };
  const sair = () => { conta = null; token = ''; expira = 0; guarda(); };
  async function pede(url, method, body, auth) {
    const h = {}; if (body) h['Content-Type'] = typeof body === 'string' ? 'application/x-www-form-urlencoded' : 'application/json'; if (auth) h.Authorization = 'Bearer ' + auth;
    const r = await fetch(url, { method, headers: h, body: body && (typeof body === 'string' ? body : JSON.stringify(body)) }), j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = Error((j.error && j.error.message) || 'HTTP ' + r.status); e.http = r.status; e.st = j.error && j.error.status; throw e; } return j; }
  const id = m => `https://identitytoolkit.googleapis.com/v1/accounts:${m}?key=${C.apiKey}`;
  const doc = () => `https://firestore.googleapis.com/v1/projects/${C.projectId}/databases/(default)/documents/saves/${conta.uid}`;
  async function entrar(idToken, nonce) {
    const j = await pede(id('signInWithIdp'), 'POST', { postBody: `id_token=${encodeURIComponent(idToken)}&providerId=google.com&nonce=${encodeURIComponent(nonce)}`, requestUri: 'http://localhost', returnSecureToken: true });
    const mesma = conta && conta.uid === j.localId; conta = { uid: j.localId, refresh: j.refreshToken, email: j.email || '', rev: mesma ? conta.rev : '', sent: mesma ? conta.sent : '' };
    token = j.idToken; expira = Date.now() + (j.expiresIn - 300) * 1000; guarda(); return conta; }
  async function acesso() {
    if (token && Date.now() < expira) return token;
    try { const j = await pede(`https://securetoken.googleapis.com/v1/token?key=${C.apiKey}`, 'POST', 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(conta.refresh)); token = j.id_token; conta.refresh = j.refresh_token; expira = Date.now() + (j.expires_in - 300) * 1000; guarda(); return token; }
    catch (e) { if (/TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/.test(e.message)) { sair(); e.saiu = true; } throw e; } }
  async function baixar() { const t = await acesso(); try { const j = await pede(doc(), 'GET', null, t); return { dados: JSON.parse(j.fields.dados.stringValue), rev: j.updateTime }; } catch (e) { if (e.http === 404) return null; throw e; } }
  // Só grava se a nuvem ainda estiver na versão conhecida. Caso contrário, erro com conflito = true.
  async function enviar(texto, rev) { const t = await acesso(), q = rev ? 'currentDocument.updateTime=' + encodeURIComponent(rev) : 'currentDocument.exists=false';
    try { const j = await pede(doc() + '?' + q, 'PATCH', { fields: { dados: { stringValue: texto }, versao: { integerValue: String(BUILD) } } }, t); anota(j.updateTime, texto); }
    catch (e) { if (e.http === 409 || /FAILED_PRECONDITION|ALREADY_EXISTS|NOT_FOUND/.test(e.st)) e.conflito = true; throw e; } }
  const anota = (rev, texto) => { if (conta) { conta.rev = rev; conta.sent = texto; guarda(); } };
  // Chame logo após um login novo: o Google exige autenticação recente para excluir.
  async function excluir() { const t = await acesso(); await pede(doc(), 'DELETE', null, t); await pede(id('delete'), 'POST', { idToken: t }); sair(); }
  // Junta outro login (Facebook) a esta conta. Devolve o identificador lá. O Firebase recusa se já for de outra conta.
  async function vincula(prov, acessoToken) { const t = await acesso(), j = await pede(id('signInWithIdp'), 'POST', { idToken: t, postBody: `access_token=${encodeURIComponent(acessoToken)}&providerId=${prov}`, requestUri: 'http://localhost', returnSecureToken: true }); if (j.localId !== conta.uid || j.errorMessage) throw Error(j.errorMessage || 'FEDERATED_USER_ID_ALREADY_LINKED'); renova(j); return identidade(prov); }
  async function desvincula(prov) { renova(await pede(id('update'), 'POST', { idToken: await acesso(), deleteProvider: [prov], returnSecureToken: true })); }
  const renova = j => { if (j.refreshToken) conta.refresh = j.refreshToken; if (j.idToken) { token = j.idToken; expira = Date.now() + ((j.expiresIn || 3600) - 300) * 1000; } else expira = 0; guarda(); };
  /** Identificador desta conta em outro provedor, lido do próprio token. '' se não houver. */
  async function identidade(prov) { const t = await acesso(); try { const p = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))), i = p.firebase && p.firebase.identities && p.firebase.identities[prov]; return i && i[0] || ''; } catch (e) { return ''; } }
  return { pede, acesso, vincula, desvincula, identidade, get conta() { return conta; }, ligada: () => !!(C.apiKey && C.projectId && C.webClientId && window.PPNative && PPNative.login), entrar, baixar, enviar, anota, excluir, sair, clientId: C.webClientId };
})();
