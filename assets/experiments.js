// Self-contained teaching models. They do not open sockets or run a real DBMS.
const demos=[
 ['Чья бронь?', [2,3,7,8,50,54,55], 'Измени начало и конец новой записи. Обрати внимание на бронь, начинающуюся ровно в 12. У занятого интервала правая граница открыта.',
  [['Начало новой записи',8,16,11],['Конец новой записи',9,18,14]],
  ([start,stop])=>{
   const strip=(a,b,t)=>`<div>${t}</div><div class="strip"><span style="left:${(a-8)*10}%;width:${(b-a)*10}%"></span></div>`;
   return strip(10,12,'Занято · 10–12')+(stop>start?strip(start,stop,'Заявка · '+start+'–'+stop):'')+
     (stop<=start?'Проверь порядок границ.':start<12&&stop>10?'Есть пересечение. Найди первый общий час.':'Свободно. У интервалов нет общей минуты.')
  }],
 ['Запрос в клуб', [9,10,11,18,20,22,25,65,66,67,68], 'Смоделируй запрос на запись. В клубе всего одно место. Переключатель «Уже занято» задаёт его состояние до запроса. Сравни ошибку проверки данных с конфликтом уже занятого места.',
  [['Метод',['GET','POST'],1],['Мест в заявке',0,3,1],['Уже занято',['нет','да'],0]],
  ([m,n,t])=>{
   const [status,msg]=m===0?[200,'Список мест']:n<1?[422,'Количество должно быть положительным']:n>1-t?[409,'Недостаточно мест']:[201,'Бронь создана'];
   return code((m?'POST /bookings\n{"seats": '+n+'}':'GET /bookings')+'\n↓\nHTTP '+status+'\n'+JSON.stringify(m?{message:msg}:{free:1-t},null,2))+(m?'Код ответа определяется правилами нашего API.':'GET запрашивает состояние. Размер заявки на него не влияет.')
  }],
 ['Связи таблиц', [13,14,15,28,33,44,69,83], 'В таблице people есть Аня (1) и Ира (2). Брони связаны с Аней по person_id. Выбери тип соединения и сосчитай строки до запуска.',
  [['Соединение',['INNER JOIN','LEFT JOIN'],1],['Броней у Ани',0,3,2]],
  ([left,howMany])=>{
   let rows=Array.from({length:howMany},(_,i)=>'Аня     '+(101+i));
   if(left){if(!howMany)rows.push('Аня     NULL');rows.push('Ира     NULL')}
   return code('SELECT p.name, b.id\nFROM people p\n'+(left?'LEFT':'INNER')+' JOIN bookings b\nON b.person_id = p.id\nORDER BY p.id, b.id;\n\nname    id\n'+rows.join('\n'))+
   'Строк в результате — '+rows.length+'. COUNT(b.id) даст '+howMany+'. NULL не участвует в этом подсчёте.'
  }],
 ['Два клиента, один билет',[16,19,27,42,59,70,71,77,78], 'Клиенты А и Б отправили запрос одновременно. Перемещай ползунок от чтения до подтверждения. Сравни две записи старого значения с условным обновлением строки.',
  [['Запись',['По старому остатку','Условное UPDATE'],0],['Шаг',0,4,0]],
  ([atomic,n])=>{
   const log=['В базе одно место','А видит одно место','Б видит одно место','А занимает место и фиксирует запись',atomic?'Б выполняет условное обновление. Свободных мест уже нет, изменено 0 строк.':'Б записывает 1 − 1 по старому снимку. Обе брони подтверждены.'];
   return code(log.slice(0,n+1).join('\n'))+'Мест осталось '+(n>=3?0:1)+'. Подтверждений '+(n<3?0:n===4&&!atomic?2:1)+'. '+(atomic?'Проверку остатка и списание выполняет одна команда. Подтверждать можно только успешное списание.':'По одному остатку нельзя заметить двойную продажу.')
  }],
 ['Ожидание ввода',[12,34,57,60,61,62,64,72,84,91], 'Все запросы готовы в момент 0. Каждый занимает один слот, пока ждёт ответ. Локальные вычисления считаем мгновенными. Проверь, почему ожидание удаётся совмещать.',
  [['Запросов',1,5,4],['Слотов',1,5,2],['Ожидание, мс',10,200,50]],
  ([n,p,ms])=>Array.from({length:n},(_,i)=>`<div>№ ${i+1} · ${Math.floor(i/p)*ms}–${(Math.floor(i/p)+1)*ms} мс</div><div class="strip"><span style="left:${100*Math.floor(i/p)/n}%;width:${100/n}%"></span></div>`).join('')+'Завершение через '+Math.ceil(n/p)*ms+' мс. Когда ожидание блокирует единственный поток цикла событий, сравнивай с одним слотом.'
 ],
 ['Очередь и перегрузка',[30,37,38,39,43,58,63,76,79,80,85,88], 'Каждую секунду сначала приходят заявки. Если очередь уже заполнена, лишние отклоняются. Затем обработчик забирает свою порцию. Лимит очереди — 10.',
  [['Поступает в секунду',1,8,4],['Обработано за секунду, до',1,8,3],['Длительность, с',1,10,6]],
  ([a,b,n])=>{
   let lines=[],size=0,dropped=0;
   for(let i=1;i<=n;i++){
    dropped+=Math.max(0,size+a-10);size=Math.max(0,Math.min(10,size+a)-b);
    lines.push(i+' с   '+('■'.repeat(size)+'·'.repeat(10-size))+'   '+size)
   }
   return code(lines.join('\n'))+'Отклонено за период — '+dropped+'. Чем поможет увеличение очереди, если поступает больше, чем можно обработать?'
  }]
];
function demo(id){
 const [title,,desc,inputs]=demos[id];
 return `<section class="demo" data-demo="${id}">${label('Интерактивная модель')}<h3>${title}</h3><p>${desc}</p>
 ${inputs.map(([name,lo,hi,v])=>`<label>${name} ${Array.isArray(lo)?'<select>'+lo.map((x,idx)=>'<option value="'+idx+'" '+(idx===hi?'selected':'')+'>'+x+'</option>').join('')+'</select>':'<b></b><input type="range" min="'+lo+'" max="'+hi+'" value="'+v+'">'}</label>`).join('')}<div class="answer" aria-live="polite"></div></section>`
}
function demosInit(){
 document.querySelectorAll('[data-demo]').forEach(x=>{
  function recalc(){
   const values=[...x.querySelectorAll('input,select')].map(e=>{
    if(e.type==='range')e.previousElementSibling.textContent=' · '+e.value;
    return +e.value
   });
   x.querySelector('.answer').innerHTML=demos[x.dataset.demo][4](values)
  }
  x.oninput=recalc;recalc()
 })
}
