'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
global.window=global;
for (let file of ['backend','references','projects','extra','start','guide-python','guide-go','guide-projects','sql','traces','checkpoints','foundations'])require(path.join(root,'curriculum',file+'.js'));
require(path.join(root,'data','workshop.js'));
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
assert.deepEqual([GUIDE_PYTHON.length,GUIDE_GO.length,GUIDE_PROJECTS.length],[48,48,25]);
const guides=[...GUIDE_PYTHON,...GUIDE_GO,...GUIDE_PROJECTS];
for(const guide of guides){
 for(const field of ['predict','result','pitfall','debug','transfer']){
   assert(typeof guide[field]==='string' && guide[field].trim(),field);
 }
 assert(guide.walk.length>=2&&guide.walk.every(step=>typeof step==='string'&&step.trim()));
}
assert.equal(new Set(guides.map(g=>g.predict)).size,guides.length);
assert(GUIDE_PROJECTS.every(g=>g.files));
assert.equal(TRACES.length,START.length);
const pageCases=START[7][6];
assert(pageCases.find(([call])=>call.includes(' 07 ')));
assert(pageCases.filter(([call])=>call.includes('repr(')).length>=6);
TRACES.forEach(([question,frames,challenge],i)=>{
 const lines=START[i][2].split('\n');
 assert(question&&challenge&&frames.length>=2);
 for(const [number,value,why] of frames)assert(lines[number-1]?.trim()&&value&&why,START[i][0]);
});
assert.equal(SQL_TRACK.length,10);
assert.equal(WORKSHOP.cases.length,2);
assert.equal(FOUNDATIONS.length,12);
for(const f of FOUNDATIONS){
 assert(f.title&&f.idea&&f.shows&&f.tryIt&&f.why&&new URL(f.url).protocol==='https:');
 assert(Boolean(f.python)!==Boolean(f.go),f.title);
 assert(f.weeks.length&&f.weeks.every(n=>n>0&&n<=96),f.title);
 assert((f.labs||[]).every(n=>n>0&&n<=25),f.title);
}
// A set of only pairs cannot distinguish "at least two" from "exactly two".
assert(WORKSHOP.cases.some(c=>c.expected[7].values.some(([, ,n])=>n>2)));
// Require a value equal to the average so that >= cannot pass as >.
assert(WORKSHOP.cases.some(({expected})=>{
 const totals=expected[3].values;
 const avg=totals.reduce((sum,[,n])=>sum+n,0)/totals.length;
 return totals.some(([,n])=>n===avg)&&
  JSON.stringify(expected[8].values)===JSON.stringify(totals.filter(([,n])=>n>avg));
}));
for(const {tables,expected} of WORKSHOP.cases){
 assert.equal(expected.length,SQL_TRACK.length);
 assert(tables.booking.every(r=>tables.board.some(b=>b[0]===r[1])&&r[3]<r[4]));
 expected.forEach(({columns,values})=>assert(values.length&&values.every(row=>row.length===columns.length)));
}
for(const item of ['vendor/sqlite.js','vendor/SQLJS-LICENSE.txt','exercises/boards-api/go/catalog_test.go',
 'exercises/boards-api/python/test_boards.py','exercises/club/check.py']){
 assert(fs.statSync(path.join(root,item)).isFile(),item);
}
console.log('Разборов:',guides.length,'Шагов:',guides.reduce((sum,g)=>sum+g.walk.length,0),'Задач SQL с двумя наборами:',SQL_TRACK.length);
for(const [id,count] of [['week',24],['lab',5]]){
 const group=CHECKPOINTS[id];assert.equal(group.length,count);
 for(const [probe,evidence,repeat] of group)assert(probe&&evidence&&repeat>=1&&repeat<=(id==='week'?96:25));
}
const journal=fs.readFileSync(path.join(root,'exercises/backend/python/bookings.txt'),'utf8').trim().split(/\r?\n/).map(line=>line.split(','));
assert.equal(journal.length,6);
assert(journal.every(row=>row.length===4));
assert.deepEqual(journal.map(row=>row[0]),['101','102','103','104','105','105']);
assert(Number.isNaN(Number(journal[1][2])));
assert.equal(journal[0][3],journal[3][2]);
assert.deepEqual(journal[0].slice(2),journal[2].slice(2));
assert.notEqual(journal[0][1],journal[2][1]);
assert.notEqual(journal[4][1],journal[5][1]);
assert.equal(OPS.length,8);
assert.equal(START.length,9);
assert(START.every(s=>s[6].length&&s[4].length===3));
for(const s of START){
 const testPrograms=practiceCases(s[5],s);
 assert.equal(testPrograms.length,s[6].length);
 assert.equal(new Set(testPrograms.map(([src])=>src)).size,testPrograms.length,s[0]);
 if(s[8]){
  for(const [i,[src,expected]] of testPrograms.entries()){
   assert(src.startsWith(s[6][i][0]+'\n'),s[0]);
   assert.equal(expected,s[6][i][1]);
  }
 }
}
const sample='# my notes\n\nbooked=2\ncapacity = 8\nprint("sample")';
assert.equal(practiceCases(sample,START[1])[1][0],'# my notes\n\nbooked = 4\ncapacity = 4\nprint("sample")');
assert.throws(()=>practiceCases('capacity == 8\nbooked = 2',START[1]),/capacity/);
for(const [title,goal,example,task,check,source] of OPS){
 assert(title&&goal&&example&&task&&check&&new URL(source).protocol==='https:');
}
assert.equal(BOOKS.at(-1)[0],REFERENCES.length);
for(const [until,title,items] of BOOKS){
 assert(until>0&&title&&items.every(([kind,t,url,note])=>kind&&t&&note&&new URL(url).protocol==='https:'));
}
for (const [,file] of fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/(?:src|href)="([^"#]+)"/g)){
 if(!file.startsWith('http'))assert(fs.statSync(path.join(root,file)).isFile(),file);
}
console.log('96 недель, 96 ссылок, 25 практикумов, 9 заданий Python и 8 занятий DevOps. Структура в порядке.');

// Test the trend function against synthetic arithmetic sequences, separate from the public data.
const vm=require('node:vm');
const models={code:text=>text};
vm.runInNewContext(fs.readFileSync(path.join(root,'assets/experiments.js'),'utf8')+'\nthis.models=demos',models);
const [overlap,http,join,seat,wait,queue]=models.models.map(m=>m[4]);
assert.match(overlap([12,14]),/Свободно/);
assert.match(overlap([11,14]),/Есть пересечение/);
assert.match(overlap([14,14]),/порядок/);
assert.match(http([0,2,1]),/HTTP 200/);
assert.match(http([1,1,0]),/HTTP 201/);
assert.match(http([1,1,1]),/HTTP 409/);
assert.match(http([1,0,0]),/HTTP 422/);
assert.match(join([0,0]),/результате — 0/);
assert.match(join([1,0]),/результате — 2.*даст 0/);
assert.match(join([1,2]),/результате — 3.*даст 2/);
assert.match(seat([0,4]),/Подтверждений 2/);
assert.match(seat([1,4]),/Подтверждений 1/);
assert.match(wait([5,2,50]),/через 150 мс/);
assert.match(queue([8,1,2]),/за период — 5/);
console.log('Проверены открытые случаи Python и граничные условия шести интерактивных моделей.');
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
