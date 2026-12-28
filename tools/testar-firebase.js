// Consulta o Firebase de verdade: o login existe e quem não tem conta não lê, grava nem apaga nada.
const C = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../config/nuvem.json')));
const O = 'https://appassets.androidplatform.net', doc = `https://firestore.googleapis.com/v1/projects/${C.projectId}/databases/(default)/documents/saves/teste-sem-conta`;
let falhas = 0;
async function confere(nome, url, opt, http, texto) { const r = await fetch(url, { ...opt, headers: { Origin: O, 'Content-Type': 'application/json', ...(opt.headers || {}) } }), t = await r.text(), cors = r.headers.get('access-control-allow-origin'), ok = r.status === http && t.includes(texto) && (cors === '*' || cors === O);
  if (!ok) falhas++; console.log(`::${ok ? 'notice' : 'error'}::Firebase, ${nome}: ${ok ? 'ok' : 'FALHOU'} (HTTP ${r.status}, ${(t.match(/"message": "([^"]*)/) || [])[1] || ''}, CORS ${cors})`); }
(async () => {
  await confere('login recusa token falso', `https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=${C.apiKey}`, { method: 'POST', body: JSON.stringify({ postBody: 'id_token=falso&providerId=google.com&nonce=x', requestUri: 'http://localhost', returnSecureToken: true }) }, 400, 'INVALID');
  await confere('renovação recusa token falso', `https://securetoken.googleapis.com/v1/token?key=${C.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=x' }, 400, 'INVALID_REFRESH_TOKEN');
  await confere('leitura sem conta bloqueada', doc, {}, 403, 'PERMISSION_DENIED');
  await confere('gravação sem conta bloqueada', doc, { method: 'PATCH', body: JSON.stringify({ fields: { dados: { stringValue: '{}' }, versao: { integerValue: '1' } } }) }, 403, 'PERMISSION_DENIED');
  await confere('exclusão sem conta bloqueada', doc, { method: 'DELETE' }, 403, 'PERMISSION_DENIED');
  for (const c of ['perfis', 'codigos', 'pedidos', 'amizades', 'facebook']) await confere(c + ' sem conta bloqueado', doc.replace('/saves/', '/' + c + '/'), {}, 403, 'PERMISSION_DENIED');
  process.exit(falhas ? 1 : 0); })();
