'use strict';
const titles={python:'Python',go:'Go',devops:'DevOps / SRE',embedded:'Embedded',rtl:'FPGA / RTL',cpp:'C++'};
const levels={junior:'Junior и стажёры',middle:'Middle',senior:'Senior',lead:'Lead и выше',unknown:'Без уровня'};
const ladder={
 python:['Исправить обработчик и написать тест','Сделать API с миграцией и планом отката','Разрешить гонку двух броней и измерить нагрузку','Отвечать за границы сервисов и развитие команды','черновики CRUD и тестов','правила бронирования и разбор реального инцидента'],
 go:['Добавить обработчик HTTP','Ограничить число горутин и время запроса','Найти источник задержки и доказать улучшение профилем','Согласовать контракты нескольких сервисов','структуры, конвертеры и примеры тестов','границы отказа и корректность конкурентной записи'],
 devops:['Повторить сборку и найти ошибку в логах','Настроить доставку и восстановление','Связать SLO с мониторингом и стоимостью отказа','Проектировать платформу для нескольких команд','заготовки конфигураций и сводки логов','решение об откате при неполных данных'],
 embedded:['Обработать событие таймера','Написать драйвер и проверить обмен','Разобрать редкий сбой по трассе на стенде','Согласовать электронику, прошивку и серию испытаний','шаблон драйвера и разбор документации','измерения на физической плате и проверка ограничений'],
 rtl:['Написать счётчик и тестбенч','Собрать FIFO с управлением потоком','Закрыть тайминг и проверить переходы между доменами','Выбрать архитектуру, бюджет памяти и план верификации','наборы входов, свойства и тестбенчи','временные ограничения и поведение после размещения'],
 cpp:['Найти ошибку в обработке буфера','Спроектировать владение ресурсами','Доказать корректность при конкурентном доступе','Управлять архитектурой и совместимостью библиотеки','тестовые данные и шаблонные адаптеры','границы времени жизни и эксплуатация под нагрузкой']
};
const ruRanges={python:[[61,154],[123,284],[204,402],[224,499]],go:[[72,204],[169,354],[254,468],[304,547]],embedded:[[102,164],[164,223],[223,252],[331,381]],cpp:[[59,164],[123,294],[164,420],[204,521]],devops:[[102,204],[204,319],[319,402],[402,443]]};
const fmt=v=>v==null?'нет данных':Number(v).toLocaleString('ru-RU',{maximumFractionDigits:1});
let db,chosenMarket='ru',job='python',metric='count',grade='all',dateIndex=0;
function select(id,options,current){
 return `<select id="${id}">${Object.entries(options).map(([v,t])=>`<option value="${v}" ${current==v?'selected':''}>${esc(t)}</option>`).join('')}</select>`
}
function marketView(){
 return `<div class="row heading">${heading('Россия и мир · Аналитика','Рынок труда','Сравни объявления, зарплаты и задачи на каждом уровне. Сначала посмотри, сколько мест доступно начинающим.')}<button id="refresh" class="btn">↻ Обновить</button></div>
 <div id="live" role="status"></div>
 <div class="filters"><label>Рынок${select('region',{ru:'Россия',world:'Мир · удалёнка'},chosenMarket)}</label><label>Дата среза<select id="dates"></select></label>
 <label>Уровень${select('grade',{all:'Все уровни',...levels},grade)}</label>
 <label>Показатель${select('metric',{count:'Вакансии',median:'Медиана «от»',highMedian:'Медиана «до»',highP90:'Верхний сегмент · P90 «до»',remote:'Удалённые вакансии'},metric)}</label></div>
 <div id="charts"></div><details><summary>Как устроен сбор данных</summary>
 <p>Кнопка запускает два независимых поиска по списку ключевых слов. Для РФ используется открытый API «Работы России», для зарубежной удалёнки — Himalayas. Названия объявлений фильтруются по роли. Специализированная должность имеет приоритет перед языком. Повторный ID и похожие объявления одного работодателя убираются. Дата и объём выдачи влияют на результат.</p>
 <p>Денежные суммы — предложения работодателей. Налоговый статус неизвестен. Медиана делит упорядоченные значения пополам. Нижние и верхние границы обрабатываются отдельно. P90 — значение под номером ⌈0,9 × n⌉ в отсортированном ряду. Показываем его при n ≥ 10. У вакансии без верхней суммы её нельзя вывести из нижней. Зарплата без указанного уровня не попадает в Junior.</p>
 <p>В выдаче не представлены все компании. Нельзя сравнивать абсолютный размер двух рынков по этим графикам. По вакансиям нельзя узнать число соискателей или вероятность трудоустройства. ${out('https://github.com/statura-v/coding_teach/tree/main/research/job-market','Методика и снимки')}</p></details>`
}
function snapshots(){
 return db.filter(s=>s.market===chosenMarket).sort((a,b)=>b.capturedAt.localeCompare(a.capturedAt))
}
function when(s){return new Date(s.capturedAt).toLocaleString('ru-RU',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})}
function seriesRow(r){return grade==='all'?r:r.grades.find(g=>g.id===grade)}
function sample(r){
 if(metric==='median')return r.paid;
 if(metric.startsWith('high'))return r.highPaid;
 return null;
}
function bars(records,unit=''){
 const max=Math.max(1,...records.map(x=>x[1]||0));
 return `<div class="bars">${records.map(([name,v,n,id])=>`<${id?'button data-job="'+id+'"':'div'} class="bar ${id&&job===id?'sel':''}">
 <span>${esc(name)}</span><i><b style="width:${(v||0)*100/max}%"></b></i>
 <strong>${v==null?'—':fmt(v)+unit}${n!=null?`<small>n = ${n}${n<5?' *':''}</small>`:''}</strong>
 </${id?'button':'div'}>`).join('')}</div>`
}
function drawMarket(){
 const list=snapshots();
 $('#dates').innerHTML=list.map((s,i)=>`<option value="${i}" ${dateIndex===i?'selected':''}>${when(s)}</option>`).join('');
 const s=list[dateIndex];
 if(!s){$('#charts').innerHTML='<p>Нет доступного среза. Запусти сбор.</p>';return}
 const ru=s.market==='ru',unit=ru?' ₽':' $',period=ru?'₽ в месяц':'$ в год';
 const valUnit=['count','remote'].includes(metric)?'':unit;
 const rows=s.rows.map(r=>[r.id,seriesRow(r)]),chosen=s.rows.find(r=>r.id===job);
 const total=key=>rows.reduce((a,[,r])=>a+r[key],0);
 const toplist=rows.map(([id,r])=>[titles[id],r[metric],sample(r),id]).sort((a,b)=>(b[1]??-1)-(a[1]??-1));
 const all=list.slice(dateIndex).filter(x=>x.method===s.method);
 const byDay=all.filter((x,i)=>all.findIndex(y=>y.date===x.date)===i);
 const points=byDay.slice(0,12).reverse().map(x=>{
   const r=seriesRow(x.rows.find(y=>y.id===job));return [x.date,r[metric],sample(r)]
 });
 const gradeBars=chosen.grades.map(g=>[levels[g.id],g[metric],sample(g)]);
 const named=$('#metric').selectedOptions[0].textContent+(valUnit?' · '+period:'');
 const career=ladder[job],range=ruRanges[job];
 const skillId=job==='go'?'week/49':job==='python'?'week/1':job==='devops'?'ops':'choose';
 $('#charts').innerHTML=`
 <div class="source">${out(s.url,s.source)} · ${esc(s.coverage)} ${esc(s.note)}</div>
 <div class="stats">${[['Вакансий в выборке',total('count')],['С суммой «от»',total('paid')],['С суммой «до»',total('highPaid')],['С пометкой об удалёнке',total('remote')]].map(([l,v])=>`<div>${label(l)}<b>${fmt(v)}</b></div>`).join('')}</div>
 <div class="library two"><section class="box"><h3>${esc(named)}</h3><p>Выбери строку для разбора профессии</p>${bars(toplist,valUnit)}</section>
 <section class="box"><h3>${titles[job]} · все уровни</h3><p>${esc(named)}</p>${bars(gradeBars,valUnit)}</section></div>
 <p class="muted">* Менее пяти зарплат. Прочерк означает, что данных недостаточно. Границы вилок рассчитаны отдельно, налоги неизвестны. Для P90 нужно хотя бы 10 верхних границ. Зарплаты в РФ и за рубежом указаны за разные периоды.</p>
 <div class="row title"><h2>${titles[job]} · динамика</h2><button class="btn light" id="csv">Скачать CSV ↓</button></div>
 <div class="library two"><section class="box"><h3>История срезов</h3><p>${esc(named)} · ${esc($('#grade').selectedOptions[0].textContent)}</p>
 ${bars(points,valUnit)}
 <p>Последний замер за каждые сутки UTC, до 12 дат по выбранный срез включительно. ${points.length<2?'Чтобы увидеть изменение, повтори сбор в другой день.':'Поиск и порядок выдачи могут меняться.'}</p>
 ${forecast(byDay)}
 </section>
 <section class="box"><h3>${ru?'Создание':'Обновление'} объявлений</h3><p>Только сохранившиеся до среза · все уровни</p>${bars(Object.entries(chosen.monthly))}<p>Последний месяц может быть неполным. Старые объявления успевают закрыться. По этому графику нельзя судить о росте числа вакансий.</p></section></div>
 <h2>Карьерный рост · ${titles[job]}</h2><div class="library two"><section class="box"><h3>Как растёт ответственность</h3>${career.slice(0,4).map((v,i)=>`<p><b>${['Junior','Middle','Senior','Lead / эксперт'][i]}</b> · ${v}</p>`).join('')}
 <p>Дальше можно углублять техническую экспертизу или отвечать за людей и сроки. Переход зависит от результатов работы.</p>${link('#'+skillId,'Перейти к практике','inline')}</section>
 <section class="box"><h3>${ru?'Доход по уровням · РФ':'Верхние границы · мир'}</h3>
 ${ru?(range?`<p>${job==='devops'?'DevOps / Cloud':titles[job]} · тыс. ₽ в месяц на руки</p><div class="bars">${range.map(([lo,hi],i)=>`<div class="bar"><span>${['Junior','Middle','Senior','Lead'][i]}</span><i><b style="margin-left:${lo/5.5}%;width:${(hi-lo)/5.5}%"></b></i><strong>${lo}–${hi}</strong></div>`).join('')}</div>`:'<p>В справочнике нет отдельного ряда по FPGA / RTL. Данные Embedded сюда не переносим.</p>')+`<p>Отдельное исследование ${out('https://www.idagent.pro/reports/salary-russia-2026.pdf','ID Agent · 2026, с. 7–8')}. Диапазоны для разных людей, без размера каждой группы в сводке. Обновляются с выходом отчёта. Верхняя отметка не ограничивает доход.</p>`:
 `<p>Медиана «до» · $ в год, все уровни</p>${bars(chosen.grades.map(g=>[levels[g.id],g.highMedian,g.highPaid]),' $')}<p>По USD на Himalayas. Это верхняя граница предложения, а не предел заработка специалиста.</p>`}
 </section></div>
 <h2>Перспективы и автоматизация</h2>
 <div class="library two"><section class="box"><h3>Сценарии · ${titles[job]}</h3>
 <div class="filters compact">${select('year',{2028:'2027–2028',2030:'2030',2035:'2035',2040:'2040'},2030)}${select('scenario',{base:'Базовый',fast:'Быстрое внедрение ИИ',slow:'Медленное внедрение'},'base')}</div>
 <p id="scenarioText"></p><p>Авторская гипотеза. Размер штата, рост дохода и число мест для новичков из неё не следуют.</p></section>
 <section class="box"><h3>Прогноз занятости · США</h3><p>Изменение числа занятых за 2025–2035 годы</p>${bars([['Разработка ПО',10.2],['Аппаратура ЭВМ',9.1],['Сетевые архитекторы',7.7],['Электроника¹',3.7]],' %')}
 <p>¹ Кроме компьютерной техники. ${out('https://www.bls.gov/emp/tables/occupational-projections-and-characteristics.htm','BLS · таблица 1.2')}, коды 15-1252, 17-2061, 15-1241, 17-2072. Это широкие группы США. Отдельных прогнозов по Go, RTL или РФ здесь нет.</p></section></div>`;
 function scenario(){
 const t=$('#year').value,fast=$('#scenario').value;
 $('#scenarioText').textContent=({2028:'Ближний горизонт. Сравни требования стажировок в двух соседних кварталах.',2030:'Средний горизонт. Отслеживай долю начальных вакансий и новые требования к проверке кода.',2035:'Высокая неопределённость. Следи за инвестициями в команды и инфраструктуру.',2040:'Очень высокая неопределённость. Представь, как изменится работа при другой стоимости вычислений.'}[t])+' '+
 ({base:'Помощники ускоряют часть задач, например '+career[4]+'. Полезно уметь проверить результат.',fast:'Если ИИ надёжно берёт на себя '+career[4]+', рутинных заданий для новичков может стать меньше. Покажи, как выявляешь ошибки.',slow:'Если автоматизация ограничена, в ручной практике по-прежнему важны '+career[4]+'.'}[fast])+' Зона ответственности инженера — '+career[5]+'. '+(ru?(['embedded','rtl'].includes(job)?'Для РФ проверь наличие компонентов, стендов и заказов в регионе.':'В РФ проверь локальные стеки и доступность стажировок в своём городе.'):'Для удалёнки проверь языковые, часовые и страновые ограничения.')
 }
 $('#year').onchange=$('#scenario').onchange=scenario;scenario();
 document.querySelectorAll('[data-job]').forEach(x=>x.onclick=()=>{job=x.dataset.job;drawMarket()});
 $('#csv').onclick=()=>{
 const lines=['capturedAt,source,role,grade,count,remote,currency,period,tax,nLow,medianLow,p90Low,nHigh,medianHigh,p90High'];
 all.forEach(snap=>snap.rows.forEach(r=>[r,...r.grades].forEach(g=>lines.push([snap.capturedAt,snap.source,r.id,g===r?'all':g.id,g.count,g.remote,snap.currency,snap.period,snap.tax,g.paid,g.median,g.p90,g.highPaid,g.highMedian,g.highP90].join(',')))));
 download('\uFEFF'+lines.join('\r\n'),'jobs-'+chosenMarket+'.csv','text/csv;charset=utf-8');
 };
}
function forecast(snapshots){
 // One observation per UTC date. Preserve at least three weeks even with daily refreshes.
 const latest=Date.parse(snapshots[0].date)/86400000;
 const series=snapshots.map(s=>[Date.parse(s.date)/86400000,seriesRow(s.rows.find(r=>r.id===job))[metric]]).filter(([t,v])=>v!=null&&latest-t<=90);
 if(series.length<4||series[0][0]-series.at(-1)[0]<21||series[0][0]!==Date.parse(snapshots[0].date)/86400000)return '<p><b>Оценка на 7 дней</b> появится после 4 дат с данными за период от 21 дня, включая выбранную дату. Берём срезы за последние 90 дней.</p>';
 const slopes=[];
 series.forEach(([t,y],i)=>series.slice(i+1).forEach(([a,b])=>slopes.push((y-b)/(t-a))));
 slopes.sort((a,b)=>a-b);
 const slope=(slopes[Math.floor(slopes.length/2)]+slopes[Math.floor((slopes.length-1)/2)])/2;
 return '<p><b>Через 7 дней ≈ '+fmt(Math.max(0,Math.round(series[0][1]+7*slope)))+'</b>. К последнему значению прибавлен медианный суточный наклон всех пар в окне 90 дней за '+series.length+' дат × 7. Нижний предел — ноль. Это экстраполяция выборки без сезонности, неопределённость высокая.</p>'
}
function marketInit(){
 db=window.MARKET||[];dateIndex=0;
 $('#region').onchange=e=>{chosenMarket=e.target.value;dateIndex=0;drawMarket()};
 $('#dates').onchange=e=>{dateIndex=+e.target.value;drawMarket()};
 $('#metric').onchange=e=>{metric=e.target.value;drawMarket()};
 $('#grade').onchange=e=>{grade=e.target.value;drawMarket()};
 drawMarket();
 async function poll(force=false){
  clearTimeout(pollTimer);
  if(activePage!=='market')return;
  try{
   if(force){
    $('#refresh').disabled=true;$('#live').textContent='Запускаю оба поиска…';
    if(!(await fetch('/api/refresh',{method:'POST',headers:{'X-Course':'refresh'}})).ok)throw Error()
   }
   const response=await fetch('/api/status',{cache:'no-store'});
   if(!response.ok)throw Error();
   const data=await response.json();
   if(activePage!=='market')return;
   const pending=Object.values(data.status).some(s=>s.running);
   $('#refresh').disabled=pending;
   $('#refresh').textContent=pending?'Собираю…':'↻ Обновить';
   $('#live').textContent=Object.entries(data.status).map(([m,s])=>(m==='ru'?'Россия':'Мир')+' · '+(s.error||(s.running?'запрос '+(s.term||'начат')+', страниц '+s.pages+', записей до отбора '+s.raw:s.completed?'обновлено '+when({capturedAt:s.completed}):'сохранённый срез'))).join('   /   ')+(pending?'   Сбор занимает несколько минут. Можно продолжать учиться.':'');
   if(db.length!==MARKET.length+data.history.length){db=[...MARKET,...data.history];dateIndex=0;drawMarket()}
   if(pending)pollTimer=setTimeout(()=>poll(),2300);
  }catch{if($('#live')){$('#refresh').disabled=false;$('#live').textContent='Нет связи с локальным парсером. Запусти start.cmd и повтори. Сохранённые срезы доступны.'}}
 }
 if(local){$('#refresh').onclick=()=>poll(true);poll()}
 else{
  $('#refresh').textContent='Открыть парсер ↗';
  $('#live').innerHTML='Это статическая копия. Для сбора с площадок открой start.cmd в распакованном проекте (Python 3.11+) и нажми «Обновить» на локальной странице. '+out('https://github.com/statura-v/coding_teach/archive/refs/heads/main.zip','Скачать проект');
  $('#refresh').onclick=()=>window.open('http://127.0.0.1:8765/#market','_blank','noopener')
 }
}
