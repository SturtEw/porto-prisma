// Junta fontes, regras, fases e jogo em um único HTML, usado na web e no APK.
// Uso: node tools/montar-html.js <número da versão>
const fs = require('fs'), path = require('path'); process.chdir(path.join(__dirname, '..'));
const r = f => fs.readFileSync(f, 'utf8'), b = f => fs.readFileSync(f).toString('base64');
const put = (h, k, v) => { if (!h.includes('/*' + k + '*/')) throw Error('marcador ausente: ' + k); return h.replace('/*' + k + '*/', () => v); };
const font = (n, w, f) => `@font-face{font-family:${n};${w}src:url(data:font/woff2;base64,${b('assets/fonts/' + f)}) format("woff2")}`;
let h = r('src/page.html');
h = put(h, 'FONTS', font('"Lilita One"', '', 'lilita-one-latin-400-normal.woff2') + '\n' + font('Nunito', 'font-weight:200 1000;', 'nunito-latin-wght-normal.woff2'));
h = put(h, 'CORE', `const BUILD = ${parseInt(process.argv[2]) || 1};\n` + r('src/core.js'));
h = put(h, 'LEVELS', r('src/levels.js')); h = put(h, 'GAME', r('src/game.js'));
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/index.html', h); console.log('dist/index.html', h.length);
