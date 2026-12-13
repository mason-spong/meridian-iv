const {WaxBench,BENCH}=require('./mechanics.js'),a=require('node:assert/strict');
const near=(l,r)=>a(Math.abs(l-r)<1e-6,l+' vs '+r);
for(const n of [1,8,720]){
 const s=new WaxBench();a(s.takeWheel('crank'));
 for(let i=0;i<n;i++)a(s.twist('crank',-172.5/n));
 s.dropWheel('crank');near(s.degrees('crank'),-172.5);near(s.volume,0);
 a(s.indexBy('crank',172.5));s.tick(1);near(s.turns,0);
 a(s.twist('depth',14.4));a(s.takeWheel('crank'));a(s.twist('depth',3.6));near(s.d,.025);
 for(let i=0;i<n;i++)a(s.twist('crank',360/n));
 s.dropWheel('crank');const vol=s.volume;a(vol>2);
 a(s.indexBy('crank',-360));s.tick(2);near(s.volume,vol);near(s.turns,0);
 a(s.collar());a(!s.lock);s.tick(2);a(s.lock);a(!s.twist('depth',1));a(s.collar());s.tick(2);
 near(s.clip,1);near(s.thread,1.5625);a(!s.lock);
 a(s.withdraw());s.tick(1);near(s.d,-.1);
 a(s.twist('feed',26.4));near(s.x,.02);a(s.twist('feed',-12));near(s.x,.02);a(s.twist('feed',-18));near(s.x,-.03);
 console.log('manual reversal, linkage and angular indexing passed',n,vol)
}
const s=new WaxBench();a(s.toggleKey());a(!s.twist('feed',120));a(!s.indexBy('feed',-100));a(s.toggleKey());
a(s.indexBy('feed',-6));s.tick(.5);near(s.x,-.05);a(!s.toggleKey());
a(s.indexBy('depth',14.4));a(s.crank());a(!s.twist('depth',26));a(s.jammed&&!s.spinning);near(s.volume,0);
a(s.withdraw());s.tick(2);a(!s.jammed);near(s.d,-.1);a(s.crank());s.depth(.1);s.tick(6);s.depth(.4);s.tick(22);near(s.d,.4);a(s.volume>30);
a(s.depth(-.1));near(s.d,.4);a(s.depth(-.5));near(s.d,.29);a(s.spinning);
console.log('key, hard bite, recovery, beyond 0.30 mm and live reversal passed')
for(const wall of [.5,0]){
 const m=new WaxBench(26,0,.2,wall);
 let swept=0;
 m.shavings={record(model,x,d,width,area,vol,strip){
   const v=strip.samples.reduce((total,b)=>total+BENCH.dx*Math.PI*(b.before**2-b.after**2)/BENCH.angles,0);
   near(vol,v);swept+=v
 }};
 m.depth(.1);m.crank();m.depth(.5);m.tick(19);a(!m.parted);m.tick(6);near(swept,m.volume);
 a.equal(!!m.parted,!!wall);if(wall)a.equal(m.through[m.parted.i],144);
 const prev=m.volume;m.tick(2);near(prev,m.volume);
 console.log('volume and full circumference passed',wall,m.volume)
}
const u=new WaxBench();a(u.indexBy('crank',7560));u.tick(25);near(u.turns,21);
u.depth(.1);u.crank();u.depth(.05);u.tick(4);a(u.travel(-1,true));u.tick(1);a(u.x<-.15);a(u.travel(1,true));u.tick(2);a(u.x>-.1);
console.log('long turn, unlocked manual feed, backlash and direction change passed')

// Trigger at either rotation direction, retraction through backlash and a
// clipped feed contact must never bypass the seats, even on a coarse clock.
for(const diameter of [24,25,26])for(const x of [-28,-.025,0,7.1,28])for(const dir of [-1,1]){
 const m=new WaxBench(diameter,0,.2,.5);
 m.sx=m.x=x;m.depth(.1);m.indexBy('crank',dir*9400);m.depth(.5);m.tick(31);
 const c=m.parted;
 a(c&&!m.spinning&&m.theta===c.turns*144&&c.angle===0);
 a(!m.takeWheel('crank')&&!m.twist('feed',x>0?-60:60)&&!m.depth(.05));
 m.withdraw();m.tick(.12);a.equal(c.angle,0);
 for(let j=0;j<128;j++){
  const prev=c.angle;m.tick(1/240);
  a(c.angle>=prev&&c.angle<=c.limit);
  a(186-c.arm*Math.cos(c.angle)-(c.B+m.R)*Math.sin(c.angle)>c.left);
 }
 a(c.angle===c.limit&&m.clearOfStock&&c.angle>0);
 const volume=m.volume;
 a(!m.depth(.2));m.tick(10);near(volume,m.volume);
}
console.log('seated breakthrough, reverse, withdrawal and rim clearance passed')
