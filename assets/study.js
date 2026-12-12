'use strict';
// A reading aid for the example shown above the editor. Only the editor executes Python.
function traceBox(n,source){
 const [question,frames,challenge]=TRACES[n-1];
 const lines=source.split('\n').map((line,i)=>`<span class="trace-line"><b>${i+1}</b><span>${esc(line)||' '}</span></span>`).join('');
 return `<section class="trace" aria-label="Разбор примера"><div class="row"><strong>Читаем по строкам</strong><small id="frame-count">0 / ${frames.length}</small></div>
 <pre>${lines}</pre><div id="frame" aria-live="polite"><p>${esc(question)}</p></div>
 <div class="row trace-nav"><button id="trace-prev" disabled>← Назад</button><button id="trace-next">Начать разбор →</button></div>
 <p hidden id="trace-more">${esc(challenge)}</p></section>`
}
function initTrace(n){
 const [question,frames]=TRACES[n-1];
 let index=-1;
 function showFrame(i){
  index=i;
  const [line,value,reason]=frames[i]||[];
  document.querySelectorAll('.trace-line').forEach((el,j)=>el.classList.toggle('highlight',j+1===line));
  $('#frame-count').textContent=(i+1)+' / '+frames.length;
  $('#frame').innerHTML=i<0?'<p>'+esc(question)+'</p>':`<code>${esc(value)}</code><p>${esc(reason)}</p>`;
  $('#trace-prev').disabled=i<0;
  $('#trace-more').hidden=i!==frames.length-1;
  $('#trace-next').textContent=i===frames.length-1?'Сначала ↺':i<0?'Начать разбор →':'Дальше →';
 }
 $('#trace-prev').onclick=()=>showFrame(Math.max(-1,index-1));
 $('#trace-next').onclick=()=>showFrame(index===frames.length-1?-1:index+1);
}
function foundationsFor(id,n){
 return FOUNDATIONS.filter(f=>(id==='week'?f.weeks:f.labs)?.includes(n))
}
function foundationMarkup(id,n){
 return foundationsFor(id,n).map(f=>`<details class="walk basis">
  <summary>${esc(f.title)}</summary>
  <p>${esc(f.idea)}</p><p class="muted">${f.go?'Сохрани в отдельной пустой папке как demo.go. Выполни go run demo.go.':'Сохрани как demo.py в пустой папке. Выполни python demo.py.'}</p>
  ${code(f.go||f.python)}
  <div class="observation"><b>Вывод</b>${code(f.shows)}</div>
  <p>${esc(f.why)}</p><p><b>Проверь себя.</b> ${esc(f.tryIt)}</p>
  ${out(f.url,'Подробнее по теме')}
 </details>`).join('')
}
function getWeek(id,n){
 return (id==='week'?BACKEND:PROJECTS).flatMap(m=>m.weeks)[n-1]
}
function guideFor(id,n){
 if(id==='lab')return window.GUIDE_PROJECTS?.[n-1];
 return n<=48?window.GUIDE_PYTHON?.[n-1]:window.GUIDE_GO?.[n-49]
}
function lessonTitle(k){
 const [id,n]=k.split('/');
 return (id==='week'?'Неделя ':'Практикум ')+n+' · '+getWeek(id,+n).title
}
function guideMarkup(k,example,g){
 if(!g)return code(example);
 return `<div class="predict"><b>До запуска</b><p>${esc(g.predict)}</p></div>
 <div class="snippet"><button id="copy-example" type="button">Скопировать пример</button>${code(example)}</div>
 <label class="note-label" for="notebook">Мой прогноз и наблюдения <small>Профиль ${slot+1}</small></label>
 <textarea id="notebook" maxlength="1600" rows="2" placeholder="Что получится и почему? После проверки допиши, что тебя удивило.">${esc(state['note:'+k]||'')}</textarea>
 <details class="walk"><summary>Показать разбор по шагам</summary><ol>${g.walk.map(line=>'<li>'+esc(line)+'</li>').join('')}</ol>
 <div class="observation"><b>Что должно получиться</b><div>${esc(g.result)}</div></div></details>`
}
function troubleshoot(w,g){
 return `<details class="walk problem"><summary>Если застрял</summary><p>${esc(w.hint)}</p>${g?`<h3>Как выглядит ошибка</h3><p>${esc(g.pitfall)}</p><h3>Что проверить</h3><p>${esc(g.debug)}</p>`:''}</details>`
}
function relatedPractice(id,n){
 let links=[];
 if(id==='week'){
  if(n<=8)links.push(['#start/'+[2,7,5,8,6,5,9,7][n-1],'Освежить Python в браузере']);
  if(n>=5&&n<=8)links.push(['#lab/1','Попробовать GameShelf']);
  if((n>=9&&n<=12)||(n>=65&&n<=68)){
    links.push([location.protocol==='file:'||local?'exercises/boards-api/README.md':'https://github.com/statura-v/coding_teach/tree/main/exercises/boards-api','Один API на Python и Go']);
    const part=n<49?'python':'go';
    links.push([location.protocol==='file:'||local?'exercises/boards-api/'+part+'/README.md':'https://github.com/statura-v/coding_teach/tree/main/exercises/boards-api/'+part,'Тесты каталога · '+(n<49?'FastAPI':'Go')])
  }
  if(n>=9&&n<=12)links.push(['#lab/11','Шесть шагов с FastAPI']);
  if(n>=13&&n<=16)links.push(['#lab/8','Хранение попыток в QuizLab']);
  if(n>=17&&n<=24)links.push(['#lab/17','Бронирование в GameClub']);
  const pythonWeek=({49:1,50:5,51:3,52:4,53:26,54:7,55:7,56:8,65:9,66:10,67:11,68:22})[n];
  if(pythonWeek)links.push(['#week/'+pythonWeek,'Сравнить с Python · неделя '+pythonWeek]);

  if(n===23||n===24||n===36||n>=85&&n<=88)links.push(['#ops/'+({23:4,24:5,36:7,85:6,86:6,87:8,88:8}[n]),'Попробовать в DevOps']);
 }
 const sqlAt=id==='lab'?{3:1,4:2,8:5,9:6,10:7,15:3,18:5,19:6,20:8,24:4}[n]:{13:1,14:4,15:9,16:10,33:5,44:8,69:6,83:9}[n];
 if(sqlAt)links.push(['#sql/'+sqlAt,'SQL в браузере · задача '+sqlAt]);
 if(id==='lab'&&n>=22)links.push([location.protocol==='file:'||local?'exercises/club/README.md':'https://github.com/statura-v/coding_teach/tree/main/exercises/club','Наборы для проверки импорта']);
 return links.length?`<div class="box practice-links"><h3>Закрепи на практике</h3>${links.map(([href,t])=>link(href,t,'inline')).join('')}</div>`:''
}
function initGuide(k,w){
 const area=$('#notebook');
 if(!area)return;
 area.oninput=()=>{
  if(area.value)state['note:'+k]=area.value;else delete state['note:'+k];
  save();
 };
 $('#copy-example').onclick=async e=>{
  const button=e.currentTarget;
  try{
   await navigator.clipboard.writeText(w.example);button.textContent='Скопировано ✓'
  }catch{
   const range=document.createRange();range.selectNodeContents($('.snippet code'));
   const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
   button.textContent='Текст выделен · Ctrl+C'
  }
 }
}
// A wrong answer puts the question in review. Repeated clicks in the lesson cannot clear it.
const learningKeys=()=>[...ids('week'),...ids('lab')];
const queueKeys=()=>learningKeys().filter(k=>state['review:'+k]===true);
const noteKeys=()=>learningKeys().filter(k=>state['note:'+k]?.trim());
function practiceMenu(){
 const amount=queueKeys().length;
 return `<div class="practice-menu">
 <a href="#labs"><b>Игровой клуб</b><span>25 занятий · от игры до API</span></a>
 <a href="#sql"><b>SQL в браузере</b><span>10 задач · две выборки</span></a>
 <a href="#review"><b>Тетрадь и повторение</b><span>${amount?'Вопросов на повторение · '+amount:'Записи и трудные вопросы'}</span></a>
 </div>`
}
function review(){
 const keys=queueKeys(),notes=noteKeys();
 return trail('course','К программе')+heading('Профиль '+(slot+1),'Тетрадь и повторение','Сначала ответь вслух. Попробуй объяснить, что изменится на других данных. Ответы с ошибкой остаются здесь до успешного повторения.')+
 `<div class="layout"><div>
 <h2 class="flush">Повторить · ${keys.length}</h2><div id="review-area" aria-live="polite"></div>
 <h2>Мои записи · ${notes.length}</h2>
 ${notes.map(k=>`<div class="box notebook"><a href="#${k}">${esc(lessonTitle(k))} →</a><p>${esc(state['note:'+k])}</p></div>`).join('')||'<p>Запиши свой прогноз перед разбором в любом уроке бэкенда или игрового клуба. Здесь можно будет к нему вернуться.</p>'}
 </div><aside class="box"><h3>Что повторить вдвоём</h3><p>Один называет входные данные. Второй объясняет результат без запуска. Поменяйтесь ролями и найдите случай, на котором программа ошибается.</p>
 <a href="#progress">Скачать или перенести записи →</a><a href="#models">Открыть опыты →</a></aside></div>`
}
function reviewInit(){
 const pending=queueKeys();
 let pos=0;
 function display(){
  const k=pending[pos];
  if(!k){
   $('#review-area').innerHTML=`<div class="callout"><h3>${pos?'На сегодня всё':'Сейчас нет вопросов'}</h3><p>${pos?'Вернись к записям и сравни рассуждения.':'Добавляй вопросы из уроков вручную. Ошибочные ответы попадут сюда автоматически.'}</p>${link('#'+next('week'),'Вернуться к занятиям','inline')}</div>`;
   return
  }
  const [id,n]=k.split('/'),w=getWeek(id,n),q=w.quiz;
  const order=q.options.map((_,i)=>(i+1)%q.options.length);
  $('#review-area').innerHTML=`<article><a href="#${k}">${esc(lessonTitle(k))} ↗</a><p>${esc(q.q)}</p>
  <div id="answers">${order.map(i=>`<button data-repeat="${i}">${esc(q.options[i])}</button>`).join('')}</div><p id="feedback"></p>
  <button class="btn light" id="more">Оставить на потом</button></article>`;
  document.querySelectorAll('[data-repeat]').forEach(button=>button.onclick=()=>{
    const ok=+button.dataset.repeat===q.correct;
    button.className=ok?'right':'wrong';
    $('#feedback').textContent=ok?'Верно. '+q.why:'Попробуй ещё раз. '+w.hint;
    if(ok){
      delete state['review:'+k];save();
      $('.flush').textContent='Повторить · '+queueKeys().length;
      document.querySelectorAll('[data-repeat]').forEach(b=>b.disabled=true);
      $('#more').textContent='Дальше →'
    }
  });
  $('#more').onclick=()=>{
   pos++;
   if(pos>=pending.length&&queueKeys().length){
     $('#review-area').innerHTML='<div class="callout">Оставшиеся вопросы сохранены. <button id="again">Пройти ещё раз</button></div>';
     $('#again').onclick=reviewInit;
   }else display();
  }
 }
 display()
}
function flagForReview(k){
 state['review:'+k]=true;save();
 const b=$('#flag');
 b.textContent='✓ В списке повторения';b.disabled=true
}

function searchBar(){
 return '<div class="search-panel"><label for="lesson-search">Найти занятие</label><input id="lesson-search" type="search" maxlength="80" placeholder="Например, JOIN, ошибка Python или горутины" autocomplete="off"><div id="matches" aria-live="polite"></div></div>'
}
function initSearch(){
 const names={week:'Неделя',lab:'Клуб',sql:'SQL',start:'Python',ops:'DevOps'};
 const records=[];
 const normalize=value=>value.toLowerCase().replaceAll('ё','е');
 function add(id,n,title,details){
  const key=id+'/'+n,tag=names[id]+' '+n;
  records.push({key,title,tag,head:normalize(title),body:normalize(tag+' '+details.join(' '))});
 }
 for(const [id,modules] of [['week',BACKEND],['lab',PROJECTS]]){
  modules.flatMap(m=>m.weeks).forEach((w,i)=>{
   const guide=guideFor(id,i+1);
   add(id,i+1,w.title,[w.theory,w.task,...w.steps,w.example,guide?.pitfall,guide?.debug,...foundationsFor(id,i+1).flatMap(f=>[f.title,f.idea,f.why,f.go||f.python]),id==='week'?(i<48?'Python':'Go')+' '+REFERENCES[i][0]:'']);
  })
 }
 for(const [id,lessons] of [['start',START],['ops',OPS],['sql',SQL_TRACK]]){
  lessons.forEach(([title,...content],i)=>add(id,i+1,title,content));
 }
 $('#lesson-search').oninput=e=>{
  const value=normalize(e.target.value.trim());
  if(!value){$('#matches').replaceChildren();return}
  const words=value.split(/\s+/);
  const results=records.filter(r=>words.every(w=>(r.head+' '+r.body).includes(w)));
  const score=r=>words.filter(w=>r.head.includes(w)).length;
  results.sort((a,b)=>score(b)-score(a));
  $('#matches').innerHTML='<p class="muted">'+(results.length?'Найдено занятий · '+results.length:'Совпадений нет. Попробуй одно слово или его часть.')+'</p>'+
   results.map(r=>'<a class="lessonrow" href="#'+r.key+'"><small>'+r.tag+'</small><span>'+esc(r.title)+'</span><span>→</span></a>').join('');
 }
}

function checkpoint(module,id,index){
 const [probe,evidence,repeat]=CHECKPOINTS[id][index];
 const current=id==='week'?(index+1)*4:PROJECTS.slice(0,index+1).reduce((a,m)=>a+m.weeks.length,0);
 return `<section class="exam"><h2>Контрольная без ИИ</h2><p>${esc(module.exam)}</p>
 <details class="walk"><summary>Вторая попытка с напарником</summary>
 <p>Пусть напарник изменит одно условие. Если работаешь один, открой этот блок после первой попытки.</p>
 <h3>Новый случай</h3><p>${esc(probe)}</p>
 <h3>Что показать</h3><p>${esc(evidence)}</p>
 ${current===repeat?'<p>Сравни результат с проверкой выше. Зафиксируй вывод в тетради.</p>':link('#'+id+'/'+repeat,'Если не получилось, повтори тему','inline')}
 </details></section>`
}
