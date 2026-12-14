import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const root=new URL('../dist/',import.meta.url);
test('Shipping entry point and modules resolve without remote script imports',()=>{
 for(const name of ['index.html','game.css','game.js','round.js','world.js','move.js','effects.js','cover.svg','vendor/three.module.js','vendor/three.core.min.js','vendor/HDRLoader.js','env/industrial-sunset.hdr'])assert.ok(fs.statSync(new URL(name,root)).size>0,name);
 const html=fs.readFileSync(new URL('index.html',root),'utf8'),game=fs.readFileSync(new URL('game.js',root),'utf8');
 for(const m of game.matchAll(/\bby\('([^']+)'\)/g))assert.match(html,new RegExp('id="'+m[1]+'"'),'UI target '+m[1]);
 assert.doesNotMatch(html,/<script[^>]+src="https?:/i);
});
