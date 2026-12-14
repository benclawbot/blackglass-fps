// Pure arcade rules. Numbers are fictional gameplay units.
export const targetCount=6;
export function newRound(mode='mission'){return {mode:['sandbox','mission'].includes(mode)?mode:'mission',charge:12,remaining:targetCount,health:100,breaks:0,result:'',elapsed:0};}
export function pulse(r){if(r.result||r.charge===0)return false;r.charge--;return true;}
export function recharge(r){if(!r.result)r.charge=12;}
export function neutralize(r){r.remaining=Math.max(0,r.remaining-1);}
export function hurt(r,n){if(r.mode==='sandbox'||r.result)return;r.health=Math.max(0,r.health-n);if(!r.health)r.result='lost';}
export function extract(r){if(r.mode==='mission'&&!r.result&&!r.remaining)r.result='won';return r.result==='won';}
export function fracture(hit,amount=1){if(hit.open||hit.hp<=0)return false;hit.hp=Math.max(0,hit.hp-amount);return hit.hp===0;}
