// Authored objectives inside a fictional arcade district. Nothing models real structures.
export const difficulties={
  story:{label:'Story',damage:4,health:2,gap:2.4,rank:135},
  field:{label:'Field',damage:7,health:3,gap:1.82,rank:115},
  signal:{label:'Signal Lost',damage:11,health:4,gap:1.4,rank:97}
};
const clear=(positions)=>({type:'clear',positions});
const recover=(positions)=>({type:'recover',positions});
const hold=(at,seconds,positions)=>({type:'hold',at,seconds,positions});
const relay=(positions)=>({type:'relay',positions});
export const chapters=[
 {title:'01 · Last Rounds',note:'Clear the southern approaches and extract where you entered.',start:[0,24],exit:[0,28],steps:[clear([[0,14],[-4,8],[4,1],[0,-8]])],par:84},
 {title:'02 · Black Boxes',note:'Recover three recorders from the service strip. The patrols are optional.',start:[0,24],exit:[0,25],steps:[{...recover([[-4,13],[4,0],[0,-15]]),patrol:[[3,13],[-3,2],[4,-12]]}],par:113},
 {title:'03 · Broken Circuit',note:'Activate the two fail-safe pads with a pulse. They are tucked away from the main road.',start:[0,-17],exit:[0,-18],steps:[{...relay([[-4,-10],[4,12]]),patrol:[[-3,-8],[4,4],[-3,16]]},clear([[0,12],[3,-3]])],par:111},
 {title:'04 · The Long Minute',note:'Stay in the transmitter ring until the signal stabilizes. Leaving pauses the link.',start:[0,24],exit:[0,-18],steps:[hold([0,6],31,[[-4,10],[4,15],[-4,-3],[3,-11]])],par:118},
 {title:'05 · Cold Storage',note:'Recover both cores, then take out the machines guarding the exit.',start:[0,-17],exit:[0,28],steps:[{...recover([[-4,-11],[4,14]]),patrol:[[3,-13],[-3,6]]},clear([[-4,16],[4,11],[0,6],[3,-7],[-4,-13]])],par:148},
 {title:'06 · Cut the Feed',note:'Disable the relay, hold the uplink and shut down the Warden. Then go home.',start:[0,25],exit:[0,28],steps:[{...relay([[0,-16]]),patrol:[[-3,15],[3,7],[-3,-3]]},hold([0,-7],23,[[-4,2],[4,-14],[0,-17]]),{...clear([[0,0],[4,11],[-4,12]]),boss:true}],par:190}
];
export function freshProgress(){return {unlocked:0,bests:{}};}
export function loadProgress(storage){
 try{const raw=JSON.parse(storage.getItem('blackglass:campaign:v1'));if(!raw||typeof raw!=='object')return freshProgress();
 const p=freshProgress();p.unlocked=Math.max(0,Math.min(chapters.length-1,Number.isInteger(raw.unlocked)?raw.unlocked:0));
 for(let i=0;i<chapters.length;i++)for(const key of Object.keys(difficulties)){
   const b=raw.bests?.[i+':'+key];
   if(b&&Number.isFinite(b.seconds)&&b.seconds>=0&&b.seconds<86400&&['S','A','B','C'].includes(b.rank)&&Number.isInteger(b.score)&&b.score>=0)p.bests[i+':'+key]=b;
 }return p;}catch{return freshProgress();}
}
export function grade({seconds,health,shots,hits,breaks},i,key){
 const accuracy=shots?hits/shots:0,rule=difficulties[key]||difficulties.field;
 const efficiency=chapters[i].par*(rule.rank/115);
 const score=Math.round(Math.max(0,900-5*Math.max(0,seconds-efficiency))+health*4+accuracy*230+Math.min(breaks,24)*4);
 const rank=score>=1480?'S':score>=1280?'A':score>=1030?'B':'C';
 return {score,rank,seconds:Math.round(seconds*10)/10,accuracy:Math.round(accuracy*100)};
}
export function completeChapter(p,i,key,result,storage){
 if(!Number.isInteger(i)||i<0||i>=chapters.length||i>p.unlocked||!Object.hasOwn(difficulties,key))return false;
 p.unlocked=Math.min(chapters.length-1,Math.max(p.unlocked,i+1));
 const id=i+':'+key,b=p.bests[id];
 if(!b||result.score>b.score||(result.score===b.score&&result.seconds<b.seconds))p.bests[id]=result;
 try{storage.setItem('blackglass:campaign:v1',JSON.stringify(p));return true;}catch{return false;}
}
export const stepGoal=(step,left,held)=>!step?'EXTRACT':step.type==='clear'?left+' HOSTILES ACTIVE':step.type==='hold'?Math.ceil(Math.max(0,step.seconds-held))+' s UPLINK · Stay inside the ring':left+(step.type==='relay'?' RELAYS · Pulse the amber cores':' RECORDERS · Walk up to recover');
