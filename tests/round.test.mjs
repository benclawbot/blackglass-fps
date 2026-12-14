import test from 'node:test';import assert from 'node:assert/strict';import * as R from '../dist/round.js';
test('Pulse spends a charge, never goes below zero, and recharges',()=>{const s=R.newRound();for(let i=0;i<12;i++)assert.equal(R.pulse(s),true);assert.equal(R.pulse(s),false);assert.equal(s.charge,0);R.recharge(s);assert.equal(s.charge,12)});
test('Mission blocks early extraction and ends only after all targets clear',()=>{const s=R.newRound();assert.equal(R.extract(s),false);for(let i=0;i<6;i++)R.neutralize(s);assert.equal(R.extract(s),true);assert.equal(R.pulse(s),false)});
test('Sandbox is invulnerable and failure disables actions in mission',()=>{const a=R.newRound('sandbox'),b=R.newRound();R.hurt(a,200);R.hurt(b,200);assert.equal(a.health,100);assert.equal(b.result,'lost');assert.equal(R.pulse(b),false)});
test('Each panel fractures once',()=>{const a={hp:2};assert.equal(R.fracture(a),false);assert.equal(R.fracture(a),true);assert.equal(R.fracture(a),false)});
