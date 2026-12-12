'use strict';
// A single query runs on a new in-memory database for each input set.
function runQuery(SQL,schema,tables,query){
 if(!/^\s*(SELECT|WITH)\b/i.test(query))throw Error('Начни с SELECT или WITH. Здесь выполняется один запрос на чтение.');
 const db=new SQL.Database();
 try{
  db.run(schema);
  for(const name of ['board','booking']){
   const rows=tables[name];
   const params=rows[0].map(()=>'?').join(',');
   for(const row of rows)db.run('INSERT INTO '+name+' VALUES ('+params+')',row)
  }
  db.run('PRAGMA query_only=ON');
  const iter=db.iterateStatements(query);
  const statement=iter.next().value;
  if(!statement)throw Error('Сначала введи запрос.');
  const columns=statement.getColumnNames(),values=[];
  if(columns.length>12)throw Error('Оставь только нужные столбцы.');
  while(statement.step()){
    if(values.length===50)throw Error('Получилось больше 50 строк. Проверь условие соединения таблиц.');
    const row=statement.get();
    if(row.some(x=>x!=null&&(!['number','string'].includes(typeof x)||String(x).length>600)))throw Error('В таблице можно показать числа и короткий текст.');
    values.push(row);
  }
  if(!iter.next().done)throw Error('Оставь один запрос. Разделить вычисление на шаги можно через WITH.');
  return {columns,values};
 }finally{db.close()}
}
function sqlWorker(){
 self.onmessage=async({data})=>{
  try{
   const SQL=await self.sqliteSource();
   const results=data.inputs.map(tables=>self.runQuery(SQL,data.schema,tables,data.query));
   self.postMessage({results})
  }catch(error){self.postMessage({error:error.message||String(error)})}
 }
}
let sqliteScript;
function loadSQLite(){
 if(window.sqliteSource)return Promise.resolve();
 if(!sqliteScript)sqliteScript=new Promise((yes,no)=>{
  const t=document.createElement('script');
  t.src='vendor/sqlite.js';t.onload=yes;t.onerror=()=>{sqliteScript=null;no(Error('Не удалось загрузить SQLite. Проверь файл vendor/sqlite.js.'))};
  document.head.append(t)
 });
 return sqliteScript
}
function tableMarkup({columns,values},caption){
 return `<div class="scrolltable" tabindex="0"><table><caption>${esc(caption)}</caption>
 <thead><tr>${columns.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')}</tr></thead>
 <tbody>${values.map(row=>'<tr>'+row.map(x=>'<td>'+(x===null?'<em>NULL</em>':esc(x))+'</td>').join('')+'</tr>').join('')||'<tr><td colspan="'+columns.length+'">Нет строк</td></tr>'}</tbody></table></div>`
}
function compareTable(result,expected){
 if(result.columns.length!==expected.columns.length)return 'Число столбцов должно быть '+expected.columns.length+'. Проверь список после SELECT.';
 const wrong=result.columns.findIndex((v,i)=>v.toLowerCase()!==expected.columns[i].toLowerCase());
 if(wrong>=0)return 'Столбец '+(wrong+1)+' должен называться '+expected.columns[wrong]+'. Проверь имя, порядок и псевдоним AS.';
 if(result.values.length!==expected.values.length)return 'Нужно строк — '+expected.values.length+', получено — '+result.values.length+'. Проверь фильтр и число совпадений по ключу.';
 for(let i=0;i<result.values.length;i++){
  const j=result.values[i].findIndex((v,j)=>v!==expected.values[i][j]);
  if(j!==-1)return 'Проверь строку '+(i+1)+', поле '+expected.columns[j]+'. Сравни порядок, значение и тип данных.';
 }
 return ''
}
function sqlLesson(n){
 const [title,idea,example,task,hint,extra,week]=SQL_TRACK[n-1];
 const nextLink=n<SQL_TRACK.length?link('#sql/'+(n+1),'Следующая задача'):link('#week/16','К транзакциям');
 return trail('sql','Все задачи SQL')+label('SQL в браузере · '+n+' из '+SQL_TRACK.length)+
 `<h1>${esc(title)}</h1><div class="layout practice sql-layout"><article>
 <button class="jump to-code">К редактору ↓</button><p>${esc(idea)}</p>
 <div class="sql-question"><h3>Твоя задача</h3><p>${esc(task)}</p></div>
 <div class="row"><h3>Исходные таблицы</h3><select aria-label="Учебный набор" id="sample"><option value="0">Набор А</option><option value="1">Набор Б</option></select></div>
 <div id="db-preview"></div>
 <details><summary>Посмотреть схему базы</summary>${code(WORKSHOP.schema)}</details>
 <details><summary>Подсказка</summary><p>${esc(hint)}</p></details>
 ${n===7&&state['sql/6']&&state.query6?`<details><summary>Мой запрос из задачи 6</summary>${code(state.query6)}</details>`:''}
 <details><summary>Ожидаемая таблица</summary><div id="expected"></div></details>
 <h3>Если хочется сложнее</h3><p>${esc(extra)}</p><a href="#week/${week}">Вернуться к неделе ${week} →</a>
 </article>
 <aside><button class="jump to-task">↑ К заданию</button><div class="editor"><div class="row"><b>workshop.sql</b><button id="reset">Вернуть пример</button></div>
 <textarea id="query" aria-label="Запрос SQL" spellcheck="false" autocapitalize="off" maxlength="8000">${esc(state['query'+n]??example)}</textarea>
 <div class="actions"><button id="runSQL" class="btn">▷ Выполнить</button><button id="testSQL" class="btn light">Проверить</button></div>
 <div id="response" aria-live="polite">${state['query'+n]?'Открыт твой сохранённый запрос. Нажми «Выполнить», чтобы увидеть результат.':'Запусти пример, сравни результат с заданием и измени запрос.'}</div></div>
 <p class="muted">SQLite работает в браузере. «Выполнить» использует выбранный набор, «Проверить» сравнивает заголовки, значения и порядок строк на обоих наборах. Запрос сохраняется у тебя. Совпадение на двух наборах не доказывает правильность для всех данных.</p>
 ${n===8||n===9?'<p class="muted">13 декабря 2026 года обновили набор Б. Если решал задачу раньше, проверь запрос ещё раз.</p>':''}
 </aside></div>
 <div class="row end"><b id="passed">${state['sql/'+n]?'✓ Оба набора пройдены':''}</b>${nextLink}</div>`
}
function sqlIndex(){
 return trail('course','К программе')+heading('Перед неделями 13–16 · Без установки','SQL в браузере','В мастерской есть платы и журнал бронирований. Начни со списка оборудования и собери отчёт о загрузке. Данные в примерах учебные.')+
 `<div class="layout"><div>${SQL_TRACK.map(([name],i)=>rowLink('sql',i+1,name)).join('')}</div>
 <aside class="box"><h3>От строки до отчёта</h3><p>${count('sql')} из ${totals.sql} задач</p>${meter(count('sql'),totals.sql)}
 ${link('#'+next('sql'),count('sql')?'Продолжить':'К первой задаче')}
 <p>Научишься фильтровать записи, связывать две таблицы и находить первую бронь каждой платы.</p>
 <p>Здесь выполняются запросы SQLite. Даты в учебных данных записаны текстом. Для транзакций с двумя подключениями используй PostgreSQL по инструкции курса.</p>
 ${out('https://www.sqlite.org/lang_select.html','Справочник SELECT')}${out('https://www.sqlite.org/windowfunctions.html','Оконные функции')}${out('https://www.sqlite.org/datatype3.html','Типы и порядок сравнения текста')}</aside></div>`
}
function initSQL(n){
 const key='sql/'+n, area=$('#query'), sample=$('#sample'), response=$('#response');
 let revision=0;
 function preview(){
   const data=WORKSHOP.cases[+sample.value];
   $('#db-preview').innerHTML=tableMarkup({columns:['id','name'],values:data.tables.board},'board · платы')+
     tableMarkup({columns:['id','board_id','day','start_min','end_min'],values:data.tables.booking},'booking · брони');
   $('#expected').innerHTML=tableMarkup(data.expected[n-1],'Цель · '+sample.selectedOptions[0].textContent)
 }
 function cancel(){revision++;pyWorker?.terminate();pyWorker=null}
 sample.onchange=()=>{preview();cancel();response.textContent='Набор изменён. Выполни запрос ещё раз.'};
 preview();
 area.oninput=()=>{
   cancel();state['query'+n]=area.value;delete state[key];save();
   $('#passed').textContent='';response.textContent='Запрос изменён. Выполни его ещё раз.';
 };
 $('#reset').onclick=()=>{if(area.value!==SQL_TRACK[n-1][2]&&confirm('Заменить твой запрос исходным примером?')){area.value=SQL_TRACK[n-1][2];area.oninput()}};
 async function run(test){
   cancel();const rev=revision, query=area.value,selected=+sample.value;
   response.textContent='Выполняется…';
   try{
    await loadSQLite();
    if(rev!==revision||!area.isConnected)return;
    const source='self.sqliteSource='+sqliteSource.toString()+';self.runQuery='+runQuery.toString()+';('+sqlWorker.toString()+')();';
    const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
    const worker=pyWorker=new Worker(url); URL.revokeObjectURL(url);
    const timer=setTimeout(()=>finish({error:'Превышено время. Проверь размер соединения и условия завершения.'}),5500);
    function finish({error,results}){
     clearTimeout(timer);worker.terminate();
     if(pyWorker!==worker||!area.isConnected||rev!==revision)return;
     pyWorker=null;
     if(error){
       const clues=[['no such column','Проверь названия столбцов и кавычки вокруг строк.'],['no such table','Сравни имя таблицы с board и booking.'],['ambiguous','Укажи перед именем поля псевдоним таблицы и точку.'],['aggregate','Проверь GROUP BY и HAVING.'],['syntax','Проверь запятые, скобки и порядок частей запроса.']];
       response.textContent=error+' '+(clues.find(([s])=>error.includes(s))?.[1]||'');return
     }
     let show=selected, verdict='';
     if(test){
      const issues=results.map((r,i)=>compareTable(r,WORKSHOP.cases[i].expected[n-1]));
      const bad=issues.findIndex(Boolean);
      if(bad>=0){show=bad;sample.value=String(show);preview()}
      state[key]=bad===-1;save();
      $('#passed').textContent=state[key]?'✓ Оба набора пройдены':'';
      verdict=state[key]?'✓ Оба набора совпали. Объясни, почему запрос сработал на разных данных.':'Набор '+(bad?'Б':'А')+' · '+issues[bad]
     }
     response.innerHTML=tableMarkup(results[test?show:0],'Твой результат · '+(show?'Б':'А'))+'<div>'+esc(verdict)+'</div>'
    }
    worker.onmessage=e=>finish(e.data);worker.onerror=()=>finish({error:'Браузер не смог открыть SQLite. Проверь поддержку WebAssembly.'});
    worker.postMessage({schema:WORKSHOP.schema,query,inputs:(test?WORKSHOP.cases:[WORKSHOP.cases[selected]]).map(x=>x.tables)})
   }catch(e){if(area.isConnected)response.textContent=e.message}
 }
 $('#runSQL').onclick=()=>run(false);$('#testSQL').onclick=()=>run(true);
 area.onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();run(false)}};
}
