'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
global.window=global;
for (let file of ['backend','references','projects','extra','start'])require(path.join(root,'curriculum',file+'.js'));
assert.equal(BACKEND.length,24);
assert.equal(REFERENCES.length,96);
assert.equal(new Set(REFERENCES.map(x=>x[1])).size,96);
for(const [title,ref] of REFERENCES)assert.ok(title&&new URL(ref).protocol==='https:');
let unique=new Set();
for (const course of [BACKEND,PROJECTS]){
 for(const m of course){
  assert(m.project&&m.exam&&m.intro&&m.title);
  assert(new URL(m.source).protocol==='https:');
  if(course===BACKEND)assert.equal(m.weeks.length,4);
  for(const w of m.weeks){
   assert(!unique.has(w.title),w.title);unique.add(w.title);
   assert(w.title&&w.task&&w.theory&&w.example&&w.check&&w.hint&&w.steps.length>=3,w.title);
   const q=w.quiz;
   assert(q.why&&q.q&&q.options.length>=2&&q.options[q.correct],w.title);
   assert.equal(new Set(q.options).size,q.options.length)
  }
 }
}
assert.equal(unique.size,121);
assert.equal(OPS.length,8);
assert.equal(START.length,9);
assert(START.every(s=>s[6].length&&s[4].length===3));
for (const [,file] of fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/(?:src|href)="([^"#]+)"/g)){
 if(!file.startsWith('http'))assert(fs.statSync(path.join(root,file)).isFile(),file);
}
console.log('96 недель, 96 ссылок, 25 практикумов, 9 заданий Python и 8 занятий DevOps. Структура в порядке.');

// Test the trend function against synthetic arithmetic sequences, separate from the public data.
const vm=require('node:vm');
const context={};
vm.runInNewContext(fs.readFileSync(path.join(root,'assets/market.js'),'utf8'),context);
const observations=Array.from({length:30},(_,i)=>({
 date:new Date(Date.UTC(2026,1,1-i)).toISOString().slice(0,10),rows:[{id:'python',count:50-i}]
}));
assert(context.forecast(observations.slice(0,20)).includes('появится'));
assert(context.forecast(observations).includes('≈ 57'));
assert(context.forecast(observations.filter((_,i)=>!(i%7))).includes('≈ 57'));
assert(context.forecast(observations.slice(0,1)).includes('появится'));
console.log('Проверено короткое окно, ежедневные и еженедельные замеры.');
