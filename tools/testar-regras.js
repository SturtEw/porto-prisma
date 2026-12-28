const C=require('../src/core.js'),L=require('../src/levels.js'),A=require('assert');
const sum=s=>C.left(s)+s.tray.length+s.raft.length+s.act.reduce((a,x)=>a+(x?x.l:0),0)+s.q.reduce((a,x)=>a+x.l,0)+6*s.dep;
A.equal(L.length,120);L.forEach((d,i)=>A.equal(d.l,i+1));L.slice(0,60).forEach(d=>A(!C.create(d).mod,'desafio do Pântano no Porto'));for(const k of ['nevoa','corrente','regia'])A(L.slice(60).some(d=>d[k]),k);for(const k of ['cadeado','gaivota','podre'])A(!L.some(d=>d[k]),k+' é só do hardcore');A(L.slice(60).some(d=>d.mais));const r=C.rng(5);let games=0,help={rescue:0,hook:0,tide:0},wins=0,resc=0,rescW=0;
for(const d of L){A.deepEqual(C.create(d),C.create(d));const o=C.create(d);A(C.solvable(o),'sem solução '+d.l);const per={};o.b.flat().forEach(c=>per[c]=(per[c]||0)+1);Object.values(per).forEach(n=>A.equal(n%6,0));
 for(let g=0;g<17;g++){let s=C.clone(o),conts=0;games++;for(;;){A.equal(sum(s),s.total);A(s.tray.length<=s.T);if(!C.left(s)){A.equal(s.tray.length+s.raft.length,0);A(!s.act[0]&&!s.act[1]);wins++;break}
  const f=C.free(s);for(const i of f)A(!s.hid[i],'livre e oculta');const m=C.moves(s);
  if(m.length&&r()<.04){const h=C.hook(s,m[0][0]);s=h.s;help.hook++;continue}
  if(m.length&&r()<.04){const h=C.newTide(s);if(h){s=h.s;help.tide++;continue}}
  if(!m.length){if(conts++<3){resc++;s=C.rescue(s).s;help.rescue++;continue}break}
  const i=f[Math.floor(r()*f.length)],before=JSON.stringify(s),t=C.tap(s,i);A.equal(JSON.stringify(s),before);if(!t.ok){A.equal(t.why,'full');s=m[0][1];continue}
  const lift=t.ev[0];A(lift.n<=3);s=t.s}}}
// flood fill: vão interno isolado não libera vizinhos
const z=C.create(L[9]);z.b[12]=[];A(!C.free(z).includes(11));z.b[2]=[];z.b[7]=[];A(C.free(z).includes(11)||z.ice[11]);
// Desafios do Pântano
const novo=(k,v)=>C.create({l:0,W:4,H:4,C:4,N:8,M:2,T:5,seed:7,[k]:v}),anda=(s,n,f)=>{for(let i=0;i<n&&C.left(s);i++){const m=C.moves(s);if(!m.length)break;const a=s;s=m[i%m.length][1];f(a,s)}return s};
{const s=novo('nevoa',2);A(C.nublada(s,0)&&C.nublada(s,1)&&!C.nublada(s,2));const cols=new Set();anda(s,20,(a,b)=>{const n=b.mod.nevoa;A(n.col>=0&&n.col+n.larg<=b.W);cols.add(n.col)});A(cols.size>1,'névoa parada')}
{let trocas=0;for(let q=1;q<60;q++){const s=C.create({l:0,W:5,H:5,C:6,N:12,M:4,T:9,seed:q,corrente:4});anda(s,30,(a,b)=>{A(b.mod.corrente.falta>=1&&b.mod.corrente.falta<=4);if(b.dep===a.dep&&a.mod.corrente.falta===1)trocas++;if(b.dep>a.dep)A.equal(b.mod.corrente.falta,4)})}A(trocas>5,'corrente nunca trocou')}
{let af=0;for(let q=1;q<80;q++){const s=C.create({l:0,W:5,H:5,C:6,N:12,M:4,T:9,seed:q,regia:6});anda(s,40,(a,b)=>{const caiu=b.ice.filter((x,i)=>x&&!a.ice[i]).length;af+=caiu;if(caiu)A(C.free(b).length>=2,'afundou a última pilha livre')})}A(af>5,'nada afundou')}
console.log('ok',{games,wins,...help});
