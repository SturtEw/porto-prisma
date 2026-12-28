// Junta fontes, regras, fases e jogo em um único HTML, usado na web e no APK.
// Uso: node tools/montar-html.js <número da versão>
const fs = require('fs'), path = require('path'); process.chdir(path.join(__dirname, '..'));
const r = f => fs.readFileSync(f, 'utf8'), b = f => fs.readFileSync(f).toString('base64');
const put = (h, k, v) => { if (!h.includes('/*' + k + '*/')) throw Error('marcador ausente: ' + k); return h.replace('/*' + k + '*/', () => v); };
const font = (n, w, f) => `@font-face{font-family:${n};${w}src:url(data:font/woff2;base64,${b('assets/fonts/' + f)}) format("woff2")}`;
// Documentos legais: um texto só, usado dentro do jogo e nas páginas públicas em docs/
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;'), inl = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>');
function md(f, top) { const o = []; let l = ''; const fecha = () => { if (l) { o.push(`</${l}>`); l = ''; } }; for (const x of r(f).split('\n')) { const t = x.trim(), li = /^(- |\d+\. )(.*)/.exec(t); if (li) { const k = li[1] === '- ' ? 'ul' : 'ol'; if (l !== k) { fecha(); o.push(`<${k}>`); l = k; } o.push(`<li>${inl(li[2])}</li>`); continue; } fecha(); if (!t) continue; if (t.startsWith('## ')) o.push(`<h${top + 1}>${inl(t.slice(3))}</h${top + 1}>`); else if (t.startsWith('# ')) o.push(`<h${top}>${inl(t.slice(2))}</h${top}>`); else o.push(`<p>${inl(t)}</p>`); } fecha(); return o.join('\n'); }
const versao = r('legal/termos.md').match(/Versão (.+)\./)[1] + ' / ' + r('legal/privacidade.md').match(/Versão (.+)\./)[1];
fs.mkdirSync('docs', { recursive: true });
const pag = { termos: 'Termos de uso', privacidade: 'Política de Privacidade', 'excluir-conta': 'Excluir conta' };
const casca = (titulo, corpo) => `<!DOCTYPE html>\n<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo} · Porto Prisma</title><style>body{margin:0;background:#fff;color:#12304a;font:17px/1.6 system-ui,sans-serif}header{background:#17a9c4;padding:18px max(16px,calc(50vw - 340px))}nav{display:flex;flex-wrap:wrap;gap:6px 20px}header a{color:#062536;font-weight:700}main{max-width:680px;margin:auto;padding:12px 16px 60px}h1{font-size:34px;line-height:1.1}h2{font-size:21px;margin-top:32px}a{color:#0b5fa8}</style></head><body><header><nav><a href="index.html">Porto Prisma</a>${Object.entries(pag).map(([k, v]) => `<a href="${k}.html">${v}</a>`).join('')}</nav></header><main>${corpo}</main></body></html>\n`;
for (const k in pag) fs.writeFileSync(`docs/${k}.html`, casca(pag[k], md(`legal/${k}.md`, 1)));
fs.writeFileSync('docs/index.html', casca('Início', '<h1>Porto Prisma</h1><p>Puzzle de organizar cores para celular: toque nas pilhas, encha os barcos e não deixe o cais lotar.</p><p><a href="https://github.com/SturtEw/porto-prisma/releases/latest">Baixar para Android</a></p><p>Contato: ewscompany16@gmail.com</p>'));
// Ponte entre o login do Facebook, que só volta para https, e o app. Não guarda nem envia nada.
fs.writeFileSync('docs/facebook.html', '<!DOCTYPE html>\n<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>Voltar ao Porto Prisma</title><style>body{font:18px/1.5 system-ui,sans-serif;text-align:center;padding:20vh 20px;color:#12304a}a{display:inline-block;padding:14px 22px;background:#f0452f;color:#fff;border-radius:14px;text-decoration:none;font-weight:700}</style></head><body><p>Voltando ao Porto Prisma…</p><p><a id="v" href="portoprisma://facebook">Abrir o jogo</a></p><script>var q=location.hash.slice(1)||location.search.slice(1),u="portoprisma://facebook#"+q;document.getElementById("v").href=u;history.replaceState(null,"",location.pathname);location.href=u;</script></body></html>\n');
let h = r('src/page.html');
h = put(h, 'FONTS', font('"Lilita One"', '', 'lilita-one-latin-400-normal.woff2') + '\n' + font('Nunito', 'font-weight:200 1000;', 'nunito-latin-wght-normal.woff2'));
h = put(h, 'CORE', `const BUILD = ${parseInt(process.argv[2]) || 1};\n` + r('src/core.js'));
h = put(h, 'LEVELS', r('src/levels.js')); h = put(h, 'LEGAL', 'const LEGAL = ' + JSON.stringify({ versao, termos: md('legal/termos.md', 2), privacidade: md('legal/privacidade.md', 2) }).replace(/<\//g, '<\\/') + ';');
h = put(h, 'NUVEM', 'const NUVEM_CONFIG = ' + r('config/nuvem.json').trim() + ';\n' + r('src/nuvem.js'));
h = put(h, 'PROGRESSO', r('src/progresso.js')); h = put(h, 'SOCIAL', r('src/social.js')); h = put(h, 'PANTANO', r('src/pantano.js') + '\n' + r('src/brejo.js') + '\n' + r('src/tormenta.js') + '\n' + r('src/hardcore.js'));
h = put(h, 'NATAL', r('src/natal.js'));
h = put(h, 'NEVE', r('src/neve.js'));
h = put(h, 'MAPA', r('src/mapa.js'));
h = put(h, 'PALCO', r('src/palco.js'));
h = put(h, 'GAME', r('src/game.js')); h = put(h, 'DURO', r('src/duro.js')); h = put(h, 'TELAS', r('src/telas.js'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/index.html', h); console.log('dist/index.html', h.length);
