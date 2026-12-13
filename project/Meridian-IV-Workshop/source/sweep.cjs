// node sweep.cjs     Relative sensitivity, no fitted material parameters.
// Peak load is fraction of assumed hand capacity. A failed case ends at first refusal.
const {WaxBench,BENCH}=require('./mechanics.js'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
function trial({k,plow,n,runout=0,jump=0,mode='ring',depth=.1,rate=.18,phase=0,uneven=false}) {
 const s=new WaxBench();
 s.wax={...s.wax,k,plow};
 const {angles,hz}=BENCH;
 // Initial zero is highest spot. Use sinusoidal radial deficit for eccentric stock.
 if(runout)for(let i=0;i<s.surface.length;i++)s.surface[i]=runout*(.5-.5*Math.cos(phase+2*Math.PI*(i%angles)/angles));
 let axisPeak=0,axial=false,peak=0,force=0,chip=0,need=0;
 const probe=s.probe.bind(s);
 s.probe=(...a)=>{let q=probe(...a);
 if(axial)axisPeak=Math.max(axisPeak,q.load);
 if(q.load>peak){peak=q.load;force=q.force;need=peak*BENCH.handN}
 chip=Math.max(chip,q.thick);return q};
 s.x=s.sx=mode==='band'?6:0;s.d=s.sd=0;
 if(n===0){s.d=s.sd=depth;s.collar()}
 s.crank();s.tick(1.5);
 const start=s.turns,finish=depth+runout; // advance past low point by desired depth
 const perTurn=depth/n;
 let jumped=false;
 for(let i=0;n&&s.spinning&&i<hz*70;i++){
  const t=s.turns-start;
  const progress=uneven?t-.85*Math.sin(2*Math.PI*t)/(2*Math.PI):t;
  if(t>=n/2)jumped=true;
  s.d=s.sd=Math.min(finish,perTurn*progress)+(jumped?jump:0);
  s.step();
  if(t>=finish/perTurn+1.1)break;
 }
 if(mode==='band'&&!s.jammed){
  assert(s.crank());assert(s.collar());assert(s.crank());s.tick(1.4);
  if(!s.jammed){axial=true;assert(s.gotoX(-6));s.speed=rate;s.tick(12/rate+1.5)}
  if(!s.jammed)assert(Math.abs(s.x+6)<.001);
 }
 return {mode,k,plow,depth,n,runout,phase,uneven,jump,rate:mode==='band'?rate:0,peak,axisPeak,need,force,chip,result:s.jammed?s.message:'clear'};
}
const rows=[];
for(const k of [3.5,6.3,8.2,10.3])for(const plow of [.045,.10])for(const n of [0,1,2,4,8])rows.push(trial({k,plow,n}));
for(const k of [3.5,6.3,8.2,10.3])for(const plow of [.045,.10])for(const depth of [.05,.10])for(const rate of [.09,.18,.30])rows.push(trial({k,plow,depth,mode:'band',n:depth*40,rate}));
for(const k of [3.5,6.3,8.2,10.3])for(const plow of [.045,.10])for(const runout of [0,.1,.2])for(const phase of (runout?[0,Math.PI/2,Math.PI,3*Math.PI/2]:[0]))for(const uneven of [false,true])for(const jump of [0,.025,.05,.10])rows.push(trial({k,plow,runout,phase,n:4,uneven,jump}));
const keys=Object.keys(rows[0]);
fs.writeFileSync(path.join(__dirname,'..','reports','sweep.csv'),keys.join(',')+'\n'+rows.map(r=>keys.map(k=>typeof r[k]==='number'?+r[k].toFixed(6):r[k]).join(',')).join('\n')+'\n');
console.log(rows.length,'trials');
for(const k of [3.5,6.3,8.2,10.3]){
 for(const n of [0,1,2,4,8])console.log(k,n,rows.find(r=>r.n===n&&r.k===k).peak.toFixed(3));
 console.log('band .18',rows.filter(r=>r.mode==='band'&&r.k===k&&r.rate===.18).map(r=>r.peak.toFixed(3)));
 console.log('jump',rows.filter(r=>r.mode==='ring'&&r.n===4&&r.k===k&&r.plow===.045&&r.runout===0).map(r=>r.peak.toFixed(3)))
}
// End-to-end checks in manual.cjs. Exercise both keyed and free cuts.
for(const keyed of [true,false]){
 const s=new WaxBench();
 if(keyed)assert(s.toggleKey());
 else{assert(s.gotoX(6));s.tick(2)}
 assert(s.depth(.1));assert(s.crank());assert(s.depth(.1));
 s.tick(6.5);assert.equal(s.d,.1);assert(s.seated>=144);assert(!s.jammed);
 if(!keyed){assert(s.gotoX(-6));s.tick(70);assert.equal(s.x,-6);assert(s.volume>90)}
 else assert(!s.travel(-1));
 assert(s.crank());assert(s.withdraw());s.tick(2);assert.equal(s.d,-.1);
}
console.log('controls passed')
