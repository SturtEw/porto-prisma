const C=require('../src/core.js'),L=require('../src/levels.js'),A=require('assert');
const sum=s=>C.left(s)+s.tray.length+s.raft.length+s.act.reduce((a,x)=>a+(x?x.l:0),0)+s.q.reduce((a,x)=>a+x.l,0)+6*s.dep;
A.equal(L.length,60);const r=C.rng(5);let games=0,help={rescue:0,hook:0,tide:0},wins=0,resc=0,rescW=0;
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
console.log('ok',{games,wins,...help});
