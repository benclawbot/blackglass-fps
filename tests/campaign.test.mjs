import test from 'node:test';import assert from 'node:assert/strict';
import {chapters,difficulties,freshProgress,loadProgress,completeChapter,grade,stepGoal} from '../dist/campaign.js';
const store=()=>{let s;return {getItem:()=>s,setItem:(k,v)=>s=v}};
test('Six levels include pickup, relay, timed defense and a boss finale',()=>{
 assert.equal(chapters.length,6);const kinds=chapters.flatMap(x=>x.steps.map(s=>s.type));
 assert.deepEqual(new Set(kinds),new Set(['clear','recover','relay','hold']));
 assert.equal(chapters.at(-1).steps.at(-1).boss,true);
 assert.ok(difficulties.story.damage<difficulties.field.damage&&difficulties.field.damage<difficulties.signal.damage);
 assert.equal(stepGoal({type:'hold',seconds:22},1,3.4),'19 s UPLINK · Stay inside the ring');
});
test('Saves unlock the next chapter, reject skips and retain a better result',()=>{
 const memory=store(),p=loadProgress(memory);assert.deepEqual(p,freshProgress());
 const best=grade({seconds:49,health:100,shots:12,hits:12,breaks:4},0,'field');
 const worse=grade({seconds:160,health:24,shots:38,hits:3,breaks:17},0,'field');
 assert.equal(completeChapter(p,2,'field',best,memory),false);
 assert.equal(completeChapter(p,0,'field',best,memory),true);
 assert.equal(completeChapter(p,0,'field',worse,memory),true);
 const q=loadProgress(memory);assert.equal(q.unlocked,1);assert.equal(q.bests['0:field'].score,best.score);
 for(let i=1;i<6;i++)assert.ok(completeChapter(q,i,'field',best,memory));
 assert.equal(loadProgress(memory).unlocked,5);
});
test('Malformed and denied local storage do not block the campaign',()=>{
 assert.deepEqual(loadProgress({getItem:()=>'{'}),freshProgress());
 const p=freshProgress();assert.equal(completeChapter(p,0,'story',{score:1100,seconds:90,rank:'B'},null),false);assert.equal(p.unlocked,1);
});
