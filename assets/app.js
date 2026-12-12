'use strict';
const $ = s=>document.querySelector(s), root=$('main');
const esc = s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const out=(url,title)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ↗</a>`;
const n2=n=>String(n).padStart(2,'0');
const label=t=>`<div class="eyebrow">${t}</div>`;
const link=(url,title,cl='btn')=>`<a class="${cl}" href="${url}">${title} <span>→</span></a>`;
const heading=(k,h,p)=>`<div class="intro">${label(k)}<h1>${h}</h1><p>${p}</p></div>`;
const local=location.hostname==='127.0.0.1'&&location.port==='8765';
const hardware=id=>(location.protocol==='file:'?'../put-samuraya/docs/':local?'/hardware/':'https://statura-v.github.io/put-samuraya/')+'tracks.html#'+id;
const paths=[
['backend','Бэкенд','Python · FastAPI · Go','Создай сервис бронирования и научи его обрабатывать одновременные запросы.','#course','96 недель','M4 5h24v10H4zM4 19h24v10H4zM8 10h1m0 14H8m12-14h4m-4 14h4'],
['embedded','Embedded','C · Микроконтроллеры','Прочитай сигнал кнопки и научись управлять устройством с помощью кода.',hardware('embedded'),'16 недель','M7 7h18v18H7zM12 12h8v8h-8zM11 3v4m5-4v4m5-4v4M11 25v4m5-4v4m5-4v4M3 11h4m-4 5h4m-4 5h4m18-10h4m-4 5h4m-4 5h4'],
['rtl','FPGA и RTL','Verilog · Zynq','Спроектируй цифровую схему и проследи, как данные проходят по тактам.',hardware('rtl'),'16 недель','M2 23h6V8h8v15h8V8h6M2 28h28'],
['ops','DevOps','Linux · Docker · CI','Запусти веб-сервис, найди причину сбоя и проверь восстановление.','#ops','8 недель','M10 25a7 7 0 1 1 1-14 8 8 0 0 1 15 3 6 6 0 1 1-2 11H10ZM13 16l-3 3 3 3m4 0h4']
];
const totals={start:START.length,sql:SQL_TRACK.length,week:BACKEND.length*4,ops:OPS.length,lab:(window.PROJECTS||[]).reduce((a,b)=>a+b.weeks.length,0)};
let state={}, slot=0, pyWorker, activePage='', pollTimer;
function loadState(){
  try {slot=Number(localStorage.getItem('ct-profile')==='1');state=JSON.parse(localStorage.getItem('ct-v1-'+slot)||'{}')}catch{}
}
loadState();
function save(){
  try {localStorage.setItem('ct-v1-'+slot,JSON.stringify(state));localStorage.setItem('ct-profile',slot)}
  catch {$('#notice')?.remove();document.body.insertAdjacentHTML('beforeend','<div id="notice">Браузер не сохранил прогресс. Скачай копию в «Мой прогресс».</div>')}
  updateCircle();
}
const ids=(id)=>Array.from({length:totals[id]},(_,i)=>id+'/'+(i+1));
const count=id=>ids(id).filter(k=>state[k]===true).length;
const next=id=>ids(id).find(k=>!state[k])||id+'/1';
function updateCircle(){
  const done=Object.keys(totals).reduce((s,k)=>s+count(k),0);
  $('#circle').setAttribute('stroke-dasharray',100*done/Object.values(totals).reduce((x,y)=>x+y,0)+' 100')
}
const pathsHTML=()=>`<div class="cards">${paths.map(([id,t,s,d,u,w,icon],i)=>`<a class="path c${i}" href="${u}">
  <div class="row"><svg class="symbol" viewBox="0 0 32 32"><path d="${icon}"/></svg><span class="time">${w}</span></div>
  <h3>${t}</h3><div class="tech">${s}</div><p>${d}</p><div class="open">Открыть курс <span>${i===1||i===2?'↗':'→'}</span></div></a>`).join('')}</div>`;
function home(){
  const resume=state.last && !state[state.last]?state.last:state.last&&totals[state.last.split('/')[0]]>count(state.last.split('/')[0])?next(state.last.split('/')[0]):count('start')===totals.start?next('week'):next('start');
  return `<section class="hero"><div>${label('<b></b> Практикум для начинающих')}<h1>Начни с <em>Python</em></h1>
   <p>Напиши первую программу прямо в браузере. Попробуй четыре направления и выбери, чем тебе хочется заниматься.</p>
   <div class="actions">${link('#'+esc(resume),state.last?'Продолжить':'Первое занятие')}<a class="btn light" href="#choose">Как выбрать путь?</a></div>
   </div><img src="assets/stack.svg" alt="Python объединяет программирование и работу с оборудованием"></section>
   <section><div class="row title"><h2>Четыре направления</h2><a href="#market">Сравнить вакансии <span>↗</span></a></div>${pathsHTML()}</section>
   <section class="feature"><div>${label('Основной курс · 2 года')}<h2>От Python до сервиса на Go</h2><p>Первый год — приложения, базы данных и первые собеседования. Второй — Go, конкурентность и надёжность.</p></div>${link('#course','Программа курса')}</section>${practiceMenu()}`
}
function trail(url,title){return `<a class="back" href="#${url}">← ${title}</a>`}
function chapter(m,i,key,offset,open=false){
 const num=m.weeks.filter((w,j)=>state[key+'/'+(offset+j+1)]).length;
 return `<details class="chapter" ${open?'open':''}><summary><span class="index">${n2(i+1)}</span><strong>${esc(m.title)}</strong><small>${num} / ${m.weeks.length}</small></summary><div>
 <p>${esc(m.intro)}</p>${m.weeks.map((w,j)=>rowLink(key,offset+j+1,w.title)).join('')}<p class="muted"><b>Результат</b> · ${esc(m.project)}</p></div></details>`
}
function rowLink(id,n,t){
 const k=id+'/'+n;
 return `<a class="lessonrow" href="#${k}"><span class="status ${state[k]?'done':''}">${state[k]?'✓':n2(n)}</span><span>${esc(t)}</span><span>→</span></a>`
}
const meter=(num,total)=>`<progress value="${num}" max="${total}"></progress>`;
function course(){
 const offset=Math.min(+next('week').split('/')[1]-1,95);
 return `${heading('Основная программа · 8–12 часов в неделю','Бэкенд с нуля','96 учебных недель. Сначала научишься собирать и проверять приложения на Python. На втором году перенесёшь этот опыт в Go. Если ты впервые пишешь код, начни с девяти вводных уроков в разделе 00.')}
 ${searchBar()}${practiceMenu()}
 <div class="layout"><div>
 <details class="chapter" ${count('start')===0?'open':''}><summary><span class="index">00</span><strong>Попробуй Python в браузере</strong><small>${count('start')} / ${START.length}</small></summary><div>${START.map((s,i)=>rowLink('start',i+1,s[0])).join('')}</div></details>
 ${BACKEND.map((m,i)=>(i===0?'<h2>Год 1 · Python и FastAPI</h2>':i===12?'<h2>Год 2 · Go и архитектура</h2>':'')+chapter(m,i,'week',i*4,i===Math.floor(offset/4))).join('')}</div>
 <aside><div class="box"><h3>Твой маршрут</h3><p>${count('week')} из ${totals.week} недель</p>${meter(count('week'),totals.week)}${link('#'+(count('start')<totals.start?next('start'):next('week')),'Продолжить')}<a href="#setup">Настроить компьютер →</a><a href="#models">Интерактивные опыты →</a><a href="#shelf">Учебники и видео →</a></div>
 <div class="box"><h3>Ритм недели</h3><p>1. Разбери пример и запиши прогноз до запуска.</p><p>2. Выполни шаги в своей папке. Каждую работающую версию сохрани в Git.</p><p>3. Попробуй сломать решение. Объясни его брату без подсказок и ИИ.</p></div></aside></div>`
}
function getBooks(n){return BOOKS.find(x=>n<=x[0])}
function readings(group){return group[2].map(([kind,t,url,note])=>`<div class="reading">${label(kind)}${out(url,t)}<p>${esc(note)}</p></div>`).join('')}
function shelf(){
 return heading('Библиотека','Что читать и смотреть','Ресурсы идут в порядке курса. Выбирай один материал под конкретную задачу и проверяй новую идею в коде. Большинство первоисточников на английском.')+
 BOOKS.map((g,i)=>`<section>${label('Недели '+((BOOKS[i-1]?.[0]||0)+1)+'–'+g[0])}<h2>${g[1]}</h2><div class="library">${readings(g)}</div></section>`).join('')
}
function setup(){
 return trail('course','К программе')+heading('Перед первой неделей','Рабочее место','В браузере можно пройти весь вводный практикум. Для проектов понадобятся Python 3.11 или новее, Git и редактор.')+
 `<article><h2>01 · Установи инструменты</h2><p>${out('https://www.python.org/downloads/','Python')} · ${out('https://git-scm.com/downloads','Git')} · ${out('https://code.visualstudio.com/','VS Code')}. При установке Python в Windows проверь, что интерпретатор доступен из терминала. Перезапусти редактор.</p>
 <h2>02 · Выбери папку</h2><p>В редакторе ты пишешь код, в терминале запускаешь его, а Python исполняет команды программы. Если перед курсором видишь &gt;&gt;&gt;, введи exit(), чтобы вернуться из Python в терминал. В редакторе открой пустую папку workshop и выбери «Терминал → Создать терминал». Выполни команды по одной. Первые две показывают версии, третья начинает локальную историю изменений.</p>
 ${code('python --version\ngit --version\ngit init')}<p>Если первая команда не найдена, попробуй py -3 в Windows или python3 в Linux и macOS. Сохрани в файле hello.py строку print("OK"). Выполни python hello.py. Если файл не найден, проверь текущую папку и расширение файла.</p>
 <h2>03 · Отдели зависимости</h2><p>Виртуальное окружение хранит библиотеки конкретного проекта. Создай его в папке workshop один раз. В PowerShell для Windows выполни команды по одной. Если выше сработало только py -3, замени им python в первой команде.</p>
 ${code('python -m venv .venv\n.\\.venv\\Scripts\\python.exe -m pip install pytest ruff mypy\n.\\.venv\\Scripts\\python.exe hello.py')}
 <p>В Linux, macOS и WSL используй эти команды.</p>${code('python3 -m venv .venv\n.venv/bin/python -m pip install pytest ruff mypy\n.venv/bin/python hello.py')}
 <h3>Как возвращаться к занятиям</h3>
 <p>В новом терминале открой ту же папку и активируй окружение. В PowerShell введи .\\.venv\\Scripts\\Activate.ps1, в bash или zsh — source .venv/bin/activate. Проверь путь к интерпретатору.</p>
 ${code('python -c "import sys; print(sys.executable)"\npython -m pytest --version')}
 <p>В первом ответе должен быть путь к .venv, во втором — версия pytest. Если PowerShell не разрешает запуск скрипта, просто используй .\\.venv\\Scripts\\python.exe вместо python из корня проекта, как на шаге 03. Например, для недели 9 из корня проекта используй .\\.venv\\Scripts\\python.exe -m uvicorn main:app --reload. В редакторе укажи тот же интерпретатор. Подробнее в ${out('https://docs.python.org/3/library/venv.html','руководстве по venv')}.</p>
 <h2>04 · Сохрани первую версию</h2>
 <p>Создай файл .gitignore в папке workshop. Перечисли в нём локальные файлы и каталоги, которые не должны попасть в историю проекта.</p>
 ${code('.venv/\n__pycache__/\n.pytest_cache/\n.ruff_cache/\n.mypy_cache/\n.env\n*.db\n*.sqlite*')}
 <p>Добавь hello.py и .gitignore в будущий коммит. Просмотри изменения. Если Git открыл просмотрщик, клавиша q вернёт тебя в терминал.</p>
 ${code('git status\ngit add hello.py .gitignore\ngit diff --cached\ngit commit -m "Run first Python script"')}
 <p>Если Git запросил имя и почту, укажи их в этом проекте командами git config user.name "Твоё имя" и git config user.email "Твой адрес". Подставь свои данные. Для публикации подойдёт noreply-адрес из настроек GitHub. Повтори команду коммита и проверь git log --oneline.</p>
 <h2>05 · Когда понадобятся остальные инструменты</h2>
 <p>До девятой недели достаточно Python, Git и установленных выше пакетов. На неделе 9 установишь FastAPI. К неделе 13 понадобятся ${out('https://www.postgresql.org/download/','PostgreSQL')} и клиент psql. Проверь psql --version и подключение к локальному серверу, например psql -d postgres -U postgres, если при установке создана эта роль. Внутри psql введи SELECT 1; и выйди через \\q. Базу workshop создашь в самом уроке.</p>
 <p>На неделе 23 используется ${out('https://docs.docker.com/compose/install/','Docker Compose')}. Сначала запусти Docker и проверь docker compose version. Перед неделей 49 установи ${out('https://go.dev/doc/install','Go')} и выполни go version в новом терминале. Примеры с маршрутами HTTP требуют Go 1.22 или новее. Модуль создадим один раз на неделе 49.</p>
 ${link('#week/1','Начать первую неделю')}</article>`
}
function code(txt){return `<pre><code>${esc(txt)}</code></pre>`}
function steps(k,arr){return arr.map((s,j)=>`<label class="step"><input type="checkbox" data-mark="${k}:${j}" ${state[k+':'+j]?'checked':''}><span>${esc(s)}</span></label>`).join('')}
function end(k,id,n){
 const to=n<totals[id]?id+'/'+(n+1):({start:'setup',week:'progress',ops:'choose',lab:'course'}[id]);
 return `<div class="row end">${id!=='start'?`<button class="btn light" id="mark">${state[k]?'✓ Пройдено':'Отметить пройденным'}</button>`:`<b id="passed">${state[k]?'✓ Тесты пройдены':''}</b>`}${link('#'+to,n<totals[id]?'Дальше':id==='start'?'Перейти к настройке':'К маршруту')}</div>`
}
function lesson(id,n){
 const k=id+'/'+n;
 state.last=k;save();
 if(id==='sql')return sqlLesson(n);
 const goBack={week:'course',lab:'labs',ops:'ops',start:'course'}[id];
 const name={week:'Неделя',lab:'Практикум',ops:'DevOps · Неделя',start:'Первые шаги · Урок'}[id];
 const suffix=label(name+' '+n+' из '+totals[id]);
 const before=trail(goBack,'К программе');
 if(id==='start'){
   const s=START[n-1], [t,p,ex,desc,a,stub,cases,debug]=s;
   return before+suffix+`<h1>${t}</h1><div class="layout practice"><article><button class="jump to-code">К редактору ↓</button><p>${p}</p>${traceBox(n,ex)}<p>${desc}</p><h2>Твоя задача</h2>${steps(k,a)}
   <details><summary>Посмотреть открытые тесты</summary>${cases.map(([input,expect])=>code((input?input+'\n':'')+'Ожидаемый вывод → '+expect)).join('')}</details>
   <h3>Опыт с ошибкой</h3><p>${debug}</p>${out('https://docs.python.org/3/tutorial/','Документация Python')}</article>
   <aside><button class="jump to-task">↑ К заданию</button><div class="editor"><div class="row"><b>practice.py</b><button id="reset">Вернуть заготовку</button></div>
   <textarea aria-label="Редактор Python" spellcheck="false" autocapitalize="off" id="py">${esc(state['code'+n]??stub)}</textarea>
   <div class="actions"><button id="run" class="btn">▷ Запустить</button><button id="test" class="btn light">Проверить</button></div>
   ${label('Консоль · Python / Skulpt')}<pre aria-live="polite" id="result">Здесь появится результат.</pre></div><p class="muted">Черновик сохраняется в этом браузере. Проверка запускает твой код на примерах из тестов.${s[8]?' Оставь каждую входную переменную на отдельной строке без отступа. Тесты подставят свои значения.':n>=7?' «Запустить» выполняет только твой код. «Проверить» добавляет вызовы функции из тестов. Перед проверкой убери отладочный вывод.':''}</p></aside></div>`+end(k,id,n)
 }
 if(id==='ops'){
   const [t,p,e,a,c,u]=OPS[n-1];
   return before+suffix+`<article><h1>${t}</h1><p>${p}</p>${code(e)}<h2>Практика</h2><p>${a}</p><h3>Как проверить</h3><p>${c}</p>${out(u,'Первоисточник')} · <a href="#setup">Рабочее место</a>${n===5?' · <a href="#start/8">Функция page</a>':''}${end(k,id,n)}</article>`
 }
 const modules=id==='lab'?PROJECTS:BACKEND;
 let j=n-1,mi=0;
 while(j>=modules[mi].weeks.length){j-=modules[mi].weeks.length;mi++}
 const m=modules[mi], w=m.weeks[j],q=w.quiz;
 const exp=id==='week'?demos.findIndex(d=>d[1].includes(n)):-1;
 const lang=n>48?'go':'python';
 const path='exercises/backend/'+lang+'/README.md';
 const refs=id==='week'?getBooks(n):getBooks(mi<2?8:24);
 const g=guideFor(id,n);
 return before+suffix+`<h1>${esc(w.title)}</h1><div class="layout course-lesson"><article>
 <p class="lead">${esc(w.task)}</p>
 ${g?.files?`<div class="work-files"><b>Рабочие файлы</b><div>${esc(g.files)}</div></div>`:''}
 <p>${esc(w.theory)}</p>${foundationMarkup(id,n)}
 <h2>Разбери пример</h2>${guideMarkup(k,w.example,g)}${exp>=0?demo(exp):""}
 <h2>Сделай по шагам</h2>${steps(k,w.steps)}
 ${troubleshoot(w,g)}
 <div class="callout"><h3>Как проверить себя</h3><p>${esc(w.check)}</p></div>
 <h2>Проверь понимание</h2><p>${esc(q.q)}</p><div id="answers">${q.options.map((o,i)=>`<button data-choice="${i}">${esc(o)}</button>`).join('')}</div><p aria-live="polite" id="why"></p>
 <div class="row memorise"><button id="flag" ${state['review:'+k]?'disabled':''}>${state['review:'+k]?'✓ В списке повторения':'+ Повторить позже'}</button><a href="#review">Моя тетрадь →</a></div>
 ${g?`<div class="vary"><h3>Измени одно условие</h3><p>${esc(g.transfer)}</p></div>`:''}
 ${j===m.weeks.length-1?checkpoint(m,id,mi):''}
 ${end(k,id,n)}</article>
 <aside><div class="box"><h3>${esc(m.title)}</h3>${m.weeks.map((el,idx)=>rowLink(id,n-j+idx,el.title)).join('')}
 <p>Проект · ${esc(m.project)}</p>
 ${id==='week'?out(REFERENCES[n-1][1],REFERENCES[n-1][0]):''}
 ${out(w.source||m.source,'Материал модуля')}
 ${id==='week'&&[16,19,42,70].includes(n)?out('https://www.postgresql.org/docs/current/transaction-iso.html','Уровни изоляции в PostgreSQL'):''}
 ${id==='week'&&[37,38,77].includes(n)?out('https://www.rabbitmq.com/docs/confirms','Два вида подтверждений RabbitMQ'):''}
 ${id==='week'&&n===20?out('https://www.postgresql.org/docs/current/sql-update.html','Условное обновление и RETURNING'):''}
 ${id==='lab'&&n>=12&&n<=21&&n!==17?'<a href="#lab/'+(n<17?11:17)+'">Команда PY и окружение →</a>':''}
 ${id==='week'&&n>=4&&n<=8?'<a href="exercises/backend/python/bookings.txt" download="bookings.txt">Скачать журнал bookings.txt ↓</a>':''}
 ${id==='week'&&[2,7,8,50,54,55,56].includes(n)?out(location.protocol==='file:'||local?path:'https://github.com/statura-v/coding_teach/blob/main/'+path,'Заготовка и автотесты'):''}
 ${id==='week'&&n===47?'<a href="#market">Текущий срез вакансий →</a>':''}
 ${id==='week'?([1,2,3,4,5,6,7,8,9,13,16,23,49,65].includes(n)?'<a href="#setup">Как запустить код →</a>':'')+'<a href="#labs">Задачи игрового клуба →</a>':''}</div>
 ${relatedPractice(id,n)}<details class="box"><summary>Что читать и смотреть</summary>${readings(refs)}</details></aside></div>`
}
function practice(id,n){
 const s=START[n-1], k=id+'/'+n, area=$('#py');
 const persist=()=>{
   pyWorker?.terminate();pyWorker=null;
   state['code'+n]=area.value;delete state[k];$('#passed').textContent='';
   $('#result').textContent='Код изменился. Запусти его или проверь ещё раз.';save()
 };
 area.oninput=persist;
 area.onkeydown=e=>{
  if(e.key==='Tab'&&!e.shiftKey&&!e.ctrlKey&&!e.altKey&&area.selectionStart===area.selectionEnd){e.preventDefault();area.setRangeText('    ',area.selectionStart,area.selectionEnd,'end');persist()}
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey))$('#run').click();
 };
 $('#reset').onclick=()=>{if(area.value===s[5]||confirm('Заменить текущий код заготовкой?')){area.value=s[5];persist()}};
 function workerBody(){
   self.onmessage=async({data})=>{
     let result='';
     try {
       for(let [i,[program,expect]] of data.entries()){
         let buf='';
         Sk.configure({__future__:Sk.python3,execLimit:1200,output:t=>{buf+=t;if(buf.length>6000)throw Error('Слишком много строк. Проверь цикл.')}});
         await Sk.misceval.asyncToPromise(()=>Sk.importMainWithBody('<practice>',false,program,true));
         if(expect===null){result=buf||'Код выполнен. Для вывода вызови print().';break}
         const ok=buf.replace(/\n$/, '')===expect;
         result+=(ok?'✓ ':'× ')+'Тест '+(i+1)+(ok?'':' · ждали '+JSON.stringify(expect)+', получено '+(buf?JSON.stringify(buf.replace(/\n$/, '')):'пусто'))+'\n';
         if(!ok){self.postMessage({result});return}
       }
       self.postMessage({result,success:data[0][1]!==null});
     }catch(e){
       const error=String(e);
       const help=[
         ['SyntaxError','Проверь парные кавычки и скобки, а также двоеточие перед блоком.'],
         ['IndentationError','Сверь отступы соседних строк. Внутри блока добавь четыре пробела.'],
         ['NameError','Проверь написание имени, регистр и порядок строк. Строки текста заключай в кавычки.'],
         ['TypeError','Проверь типы значений. Убедись, что функция действительно возвращает результат.'],
         ['IndexError','Сравни индекс с длиной списка. Что произойдёт при пустом списке?'],
         ['KeyError','Перед чтением поля выясни, есть ли такой ключ в словаре.'],
         ['ValueError','Посмотри, какое значение пришло на вход и можно ли его преобразовать.']
       ].find(([name])=>error.includes(name));
       self.postMessage({result:result+error+(help?'\n'+help[1]:'')})
     }
   }
 }
 function execute(test){
   const src=area.value;
   let tasks;
   try {tasks=test?practiceCases(src,s):[[src,null]]}
   catch(e){$('#result').textContent=e.message;return}
   const workerSrc='('+skulptWorker.toString()+').call(self);('+workerBody.toString()+')();';
   const url=URL.createObjectURL(new Blob([workerSrc],{type:'text/javascript'}));
   if(pyWorker)pyWorker.terminate();
   const w=pyWorker=new Worker(url); URL.revokeObjectURL(url);
   $('#result').textContent='Выполняется…';
   const timer=setTimeout(()=>finish('Превышено время. Проверь условие выхода из цикла.'),5000);
   function finish(result,passed){
     w.terminate();clearTimeout(timer);
     if(pyWorker!==w||!$('#result'))return;
     pyWorker=null;$('#result').textContent=result;
     if(test && src===area.value){
       state[k]=Boolean(passed);$('#passed').textContent=passed?'✓ Тесты пройдены':'';save()
     }
   }
   w.onmessage=e=>finish(e.data.result,e.data.success);
   w.onerror=e=>finish('Ошибка запуска. '+e.message);w.postMessage(tasks)
 }
 $('#run').onclick=()=>execute(false);$('#test').onclick=()=>execute(true);
}
function choose(){
 const trials=[
 ['Выдать последнее место','В клубе одно свободное место. Обработай по очереди две заявки, а затем повтор от первого участника.','#start/9'],
 ['Уместить число в байт','Сравни, что произойдёт при сложении 255 и 1 на Python и в переменной из восьми бит.',hardware('embedded')],
 ['Поймать такт','Проследи, как регистр хранит значение между фронтами тактового сигнала. Определи, когда изменится выход.',hardware('rtl/2')],
 ['Вернуть сервис','Запусти локальную страницу и воспроизведи сбой. Объясни, что изменилось после остановки процесса.','#ops/1']];
 return heading('Профессиональные пробы','Что тебе интереснее делать?','Попробуй по одной задаче из каждого направления. После каждой оцени, насколько хочется продолжать. Записывай оценки отдельно для каждого профиля.')+
 `<div class="library two">${trials.map(([t,d,u],i)=>`<div class="box c${i}">${label(paths[i][1])}<h3>${t}</h3><p>${d}</p>${link(u,'Открыть пробу','inline')}
 <label>Моя оценка<select data-score="${i}">${['Ещё не пробовал','1 · Не хочется возвращаться','2 · Скорее скучно','3 · Пока не знаю','4 · Хочу ещё','5 · Сделаю свой проект'].map((v,j)=>`<option value="${j}" ${+state['score'+i]===j?'selected':''}>${v}</option>`).join('')}</select></label></div>`).join('')}</div>
 <div class="callout" id="advice"></div><h2>Все маршруты</h2>${pathsHTML()}`
}
function advice(){
 const scores=paths.map((_,i)=>+state['score'+i]||0),max=Math.max(...scores);
 const best=paths.filter((_,i)=>scores[i]===max);
 $('#advice').innerHTML=(!scores.every(Boolean)?'Осталось проб — '+scores.filter(s=>!s).length+'. У всех направлений одинаковый вес.':max<3?'Попробуй поменять тему проекта. Пока нет явного интереса.':'По твоим оценкам стоит продолжить '+best.map(t=>link(t[4],t[1],'inline')).join(', ')+'. Сравни ещё одну задачу и обсуди результат с братом.')+' <a href="#market">Посмотреть вакансии →</a>';
}
function progress(){
 return heading('Мой прогресс','Два профиля для занятий','Отметки и код сохраняются в этом браузере. Для переноса на другое устройство скачай копию своего профиля.')+
 `<div class="actions">${[0,1].map(i=>`<button data-slot="${i}" class="btn ${i===slot?'':'light'}">Профиль ${i+1}</button>`).join('')}</div>
 ${practiceMenu()}<div class="library two">${Object.entries({sql:'SQL в браузере',start:'Старт на Python',week:'Бэкенд',lab:'Игровой клуб',ops:'DevOps'}).map(([k,t])=>`<div class="box"><h3>${t}</h3><p>${count(k)} из ${totals[k]}</p>${meter(count(k),totals[k])}${link('#'+next(k),'Перейти','inline')}</div>`).join('')}</div>
 <p>Книга по МК и RTL хранит свои отметки отдельно.</p><div class="actions"><button id="backup" class="btn">Скачать прогресс</button><button id="load" class="btn light">Загрузить из файла</button><input id="upload" type="file" accept=".json" hidden></div>`
}
function download(text,name,type='application/json'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function profiles(){
 document.querySelectorAll('[data-slot]').forEach(x=>x.onclick=()=>{save();localStorage.setItem('ct-profile',x.dataset.slot);loadState();render()});
 $('#backup').onclick=()=>download(JSON.stringify({version:1,state}),'coding-teach-'+(slot+1)+'.json');
 $('#load').onclick=()=>$('#upload').click();
 $('#upload').onchange=async e=>{
 try{
  const file=e.target.files[0];if(!file)return;if(file.size>2000000)throw Error();
  const data=JSON.parse(await file.text());
  if(data.version!==1||!data.state||typeof data.state!=='object'||Array.isArray(data.state))throw Error();
  for(const [k,v] of Object.entries(data.state)){
    if(!((/^(start|lab|week|ops|sql)\/\d+(:\d+)?$/.test(k)&&typeof v==='boolean')||
    (/^code\d+$/.test(k)&&typeof v==='string')||
    (/^query\d+$/.test(k)&&typeof v==='string'&&v.length<=8000)||
    (/^note:(week|lab)\/\d+$/.test(k)&&typeof v==='string'&&v.length<=1600)||
    (/^review:(week|lab)\/\d+$/.test(k)&&typeof v==='boolean')||(/^score[0-3]$/.test(k)&&/^[0-5]$/.test(v))||
    (k==='last'&&/^(start|lab|week|ops|sql)\/\d+$/.test(v))))throw Error()
  }
  if(confirm('Заменить отметки и черновики профиля '+(slot+1)+'?')){state=data.state;save();render()}
 }catch{alert('Файл прогресса не распознан. Профиль не изменён.')}
 }
}
function render(){
 clearTimeout(pollTimer);pyWorker?.terminate();pyWorker=null;
 let [id,n]=location.hash.slice(1).split('/');n=Number(n);activePage=id||'home';
 let view={course,setup,home,shelf,choose,progress,market:marketView,sql:sqlIndex,review,
 models:()=>trail('course','К программе')+heading('Шесть опытов','Как работает бэкенд','Меняй параметры и сравнивай результат со своим прогнозом. Это учебные модели. Запускай настоящие сервисы и SQL в практикумах.')+'<div class="library two">'+demos.map((d,i)=>demo(i)).join('')+'</div>',
 labs:()=>heading('Практика по мотивам Python Growth Kit','Игровой клуб','От библиотеки игр до API клуба. Делай по одной функции за занятие. Каждый проект можно пройти без исходного архива.')+PROJECTS.map((m,i)=>chapter(m,i,'lab',PROJECTS.slice(0,i).reduce((a,b)=>a+b.weeks.length,0),i===0)).join(''),
 ops:()=>heading('Обзорный курс · 8 недель','DevOps на практике','Начни с локального сервера. Пройди путь от запуска до диагностики и восстановления.')+OPS.map((w,i)=>rowLink('ops',i+1,w[0])).join('')};
 const valid=Object.hasOwn(totals,id)&&n>0&&n<=totals[id]&&Number.isInteger(n);
 root.innerHTML=valid?lesson(id,n):Object.hasOwn(view,activePage)?view[activePage]():home();
 const current=({start:'course',setup:'course',lab:'course',labs:'course',week:'course',sql:'course',review:'progress',models:'course',ops:'choose'})[id]||activePage;
 document.querySelectorAll('header a').forEach(x=>{x.classList.toggle('active',x.hash==='#'+current)});
 document.title=($('h1')?.textContent||'Учимся')+' · Coding Teach';
 updateCircle();window.scrollTo(0,0);
 if(valid){
   const k=id+'/'+n;
   document.querySelectorAll('[data-mark]').forEach(x=>x.onchange=()=>{state[x.dataset.mark]=x.checked;save()});
   if(id==='start'){practice(id,n);initTrace(n)}
   if(id==='sql')initSQL(n);
   if($('.to-code')){
     $('.to-code').onclick=()=>$('.practice aside').scrollIntoView({block:'start'});
     $('.to-task').onclick=()=>$('.practice article h2, .sql-question').scrollIntoView({block:'start'})
   }
   if($('#mark'))$('#mark').onclick=()=>{state[k]=!state[k];save();$('#mark').textContent=state[k]?'✓ Пройдено':'Отметить пройденным'};
   if($('#answers')){
     const w=getWeek(id,n),q=w.quiz;
     initGuide(k,w);
     $('#flag').onclick=()=>flagForReview(k);
     document.querySelectorAll('[data-choice]').forEach(x=>x.onclick=()=>{
       const ok=+x.dataset.choice===q.correct;
       $('#answers').querySelectorAll('button').forEach(b=>b.className='');
       x.className=ok?'right':'wrong';
       if(!ok)flagForReview(k);
       $('#why').textContent=ok?'Верно. '+q.why:'Попробуй ещё раз. '+w.hint;
     })
   }
 }
 demosInit();if(id==='market')marketInit();
 if($('#lesson-search'))initSearch();
 if(id==='progress')profiles();
 if(id==='review')reviewInit();
 if(id==='choose'){advice();document.querySelectorAll('[data-score]').forEach(x=>x.onchange=()=>{state['score'+x.dataset.score]=x.value;save();advice()})}
}
window.addEventListener('hashchange',render);
render();
