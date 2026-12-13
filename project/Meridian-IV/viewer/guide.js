// The guide isolates finished joints, not simultaneous installation motion.
const lessons=[
 ['Saddle and guide','40 · 44–46 · 52 · 53','Check 52 on the way first. Seat 44 flush on 40 and insert both keys from the right. Align 53 on the left before fitting the feed screw.',[40,44,45,46,52,53],[146,-34,39,142,89,-.86,.52]],
 ['Capture the feed','40–46 · 51–54','Thread 41 through from the right. Slip 42 over the left pin. Seat the thrust collar in 43 and close the split with 51.',[40,41,42,43,44,45,46,51,52,53,54],[163,-43,40,260,116,.31,.61]],
 ['Thrust bearing','41 · 43 · 49–51 · 54','Feed 54 from the front with its marks up. Begin loose, about 12 mm projecting. Check free travel before reducing endplay.',[41,43,49,50,51,54],[209,-60,32,80,66,.63,.49]],
 ['Seat the feed','01 · 40–54','Slide the assembly onto the bare bed from the right. Align the bearings, then snug bolts 47–50. Try the full stroke by hand.',[1,...range(40,54)],[173,-44,31,284,152,-.36,.49]],
 ['Headstock','10–17','Insert 11 from the work side. Fit 13, 14 and 17 from the left and adjust play. Put grip 16 on axle 15, install it and seat nose 12.',range(10,17),[25,0,78,194,166,-.67,.36]],
 ['Tailstock','20–23','Thread ring 23 onto the quill first. Install 22 from the right. Keep 21 supported whenever the work is absent.',range(20,23),[262,0,76,182,140,-.55,.36]],
 ['Align the stocks','70–77 · 80–87','Insert the eight studs from below. Align both axes to the bed and check center height. Tighten the crowns in opposite pairs.',[1,...range(10,17),...range(20,23),...range(40,54),...range(70,77),...range(80,87)],[142,0,62,426,179,-.28,.33]],
 ['Depth mechanism','60 · 62 · 64 · 66 · 68 · 69','Install 66 first. Thread 62 into 60 from the front. Add 64, 69 and 68 in that order over the cone from behind.',[60,62,64,66,68,69],[146,-94,47,191,113,.92,.32]],
 ['Trap the depth screw','44 · 60 · 62–64 · 66–69','Center the saddle. Slide the group onto 44 from the front. Insert 63 from the right over the neck. Set 68, jam it with 69 and check for free motion.',[44,60,62,63,64,66,67,68,69],[146,-94,41,143,90,-1.47,-.27]],
 ['Working edge','60 · 61 · 65','First prove the seat with blunt 90. Seat the heel in the V against the wall. Press 65 in from the right, small end first. Inspect for lift and key drift.',[60,61,65],[146,-45,86,92,63,.86,.52]],
 ['Dial and index','62 · 64 · 67','Slide the pointer in from the front. Release the rear lock clockwise. Counterclockwise advances the tool. Re-lock and verify the position with the crank stopped.',[60,61,62,63,64,65,66,67,68,69],[146,-148,44,95,76,.36,.39]],
 ['Dry inspection','54 assembled parts','Check full rotation, insertion, clearances and locks. Use the field book. The loose wheel key, fixtures and wax are omitted here.',bodies.filter(b=>b.color!=='Wax').map(b=>parseInt(b.part)),[141,-30,65,429,199,-.52,.31]]
];
function range(a,b){return Array.from({length:b-a+1},(_,i)=>a+i)}
let lesson=-1;
function leaveGuide(){
 if(lesson<0)return;
 lesson=-1;selectCut(0,'end');$('#lesson').hidden=true;document.body.classList.remove('learning');
 clearPan();state.home=true;[state.az,state.el]=angles.home;refreshLayout();
}
function teach(i=0){
 if(i<0||i>=lessons.length){leaveGuide();return}
 running(false);parts(false);state.solo=false;inspection='';$('#backToLathe').hidden=true;
 state.explode=0;state.expanded=false;$('#explode').setAttribute('aria-pressed','false');$('#explode span').textContent='Explode';
 cut.mode='tour';cut.scene=-1;selectCut(0,'end');cut.push=0;cut.stop=0;
 lesson=i;const [title,numbers,note,ids,frame]=lessons[i];
 document.body.classList.add('learning');$('#lesson').hidden=false;$('#chapter').textContent=(i+1)+' / '+lessons.length+'   ·   '+numbers;
 $('#lessonTitle').textContent=title;$('#lessonText').textContent=note;$('#forward').textContent=i===lessons.length-1?'Done':'Next';
 $('#prior').disabled=i===0;
 state.home=false;clearPan();state.detail=frame.slice(0,5);state.az=frame[5];state.el=frame[6];
 refreshLayout();
}
