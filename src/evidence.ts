import {roman} from './stories'

export const study='https://museumanapa.ru/wp-content/uploads/2024/02/alekseeva_2021.pdf'
export const titles=['Золотой лист','Полевая опись','Мерная книжка','Два склепа','Раскладки']
export const prompt=[
  'Одинаков ли узор с обеих сторон?',
  'В какой строке описан этот предмет?',
  'Какие следы оставила расчистка?',
  'Где лежал предмет?',
  'Могли ли листья лежать иначе?'
]
export const hints=[
  ['Вглядитесь в границу света и тени на жилках.','Потяните плафон, подведите лупу и переверните образец.'],
  ['Сравните очертания и способ обработки металла.','Смахните пыль с трёх строк. Приложите образец или нажмите на строку.'],
  ['Мерная книжка и лист обмеров из одной папки. У деталей разные длины.','Перелистните книжку до конца. На листе III⁺ совместите ноль линейки с риской. Сантиметр копии соответствует двадцати на месте.'],
  ['На бумаге и кальке повторяются три знака.','Совместите кресты с помощью поворота и переноса. Выберите место на кальке.'],
  ['Сколько листьев уместится на каждой ленте, если разделить набор поровну?','Переносите листья или двигайте ползунок. Сравните равные группы с полотном.']
]
export const observations=[
  'Три лопасти. На лицевой стороне жилки выступают, на обороте остаются бороздки. Это оттиск на тонком листе.',
  'В полевой описи № 4 — две пары наглазников, № 5 — две пары круглых нагрудников. Под № 8 числятся 26 штампованных трилистников из золотой фольги.',
  'В одном саркофаге нашли серебряный кубок и предметы под № 8. Сам ящик длиной 244 см, крышка — 260 см. При расчистке положение вещей нарушилось.',
  'На плане два ящика. У одного подписана длина, у второго отмечены розетки. Обозначения склепов даны на кальке.',
  'На лентах получилось по 13 листьев. Тот же набор разместился на ткани. Это пробные раскладки.'
]
export const trail=['Форма и штамп','Номер и количество','Вместе с кубком','Номер на плане','Две раскладки']
export const fields=[
  {name:'Полевая опись',options:['№ 5','№ 8','№ 4'],key:1,compare:'Узор на металле и описания в описи',refs:[0,1]},
  {name:'Сколько таких предметов нашли',options:['13','4','26'],key:2,compare:'Число находок и разные раскладки',refs:[1,4]},
  {name:'Место находки',options:['II-75 · саркофаг № 1','I-75 · расписной склеп','II-75 · саркофаг № 2'],key:0,compare:'Длину ящика в книжке и подписи на кальке',refs:[2,3]},
  {name:'Как использовали',options:['Только на венках','Только на покрывале','Обе версии возможны'],key:2,compare:'Сохранность расположения вещей и две раскладки',refs:[2,4]}
]
export const shape='M50 3 Q68 16 66 40 Q81 28 96 32 Q99 62 77 73 Q59 80 50 96 Q38 80 24 74 Q0 61 4 32 Q17 28 34 41 Q30 16 50 3Z'
export const leafIcon=`<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" aria-hidden="true"><path d="${shape}M50 92V23M50 73 18 46M50 73 82 46M50 51 39 36M50 51 61 36"/></svg>`

export function inventory(){
  return `<div class="mDust mPaper" data-grip="dust">
    <div class="foliohead">Горгиппия · 1975 <span>Выборка</span></div>
    <h3>Листовое золото</h3>
    <div class="mList">${[['4','Наглазники','Прорези для глаз','2 пары'],['5','Нагрудники','Круг с точкой в центре','2 пары'],['8','Трилистники','Штампованные жилки','26 шт.']].map(([n,name,caption,count],j)=>`<button disabled data-case-act="line${j}"><em>№ ${n}</em><strong>${name}<small>${caption}</small></strong><em>${count}</em></button>`).join('')}</div>
    <small>Полевая нумерация · По Е. М. Алексеевой</small>
    <canvas width="840" height="600" aria-hidden="true"></canvas>
    <svg class="mBrush" viewBox="0 0 128 165" aria-hidden="true"><defs><linearGradient id="wood"><stop stop-color="#4c2413"/><stop offset=".45" stop-color="#c18147"/><stop offset="1" stop-color="#482518"/></linearGradient><linearGradient id="cuff"><stop stop-color="#513928"/><stop offset=".37" stop-color="#efcd87"/><stop offset=".54" stop-color="#a68851"/><stop offset="1" stop-color="#443426"/></linearGradient></defs>
    <g transform="translate(23 26) rotate(-38)"><path fill="url(#wood)" d="M-9 22 Q-9 72 -5 144Q0 154 5 144Q9 72 9 22Z"/>
    ${Array.from({length:42},(_,j)=>`<path stroke="hsl(32 46% ${31+(17*j)%30}%)" stroke-width="1.5" d="M${(j-21)*.48} 17 Q${(j-21)*.56} 6 ${(j-21)*.62} ${-11+Math.sin(j)*3}"/>`).join('')}
    <rect x="-11" y="12" width="22" height="28" rx="1" fill="url(#cuff)"/><path d="M-11 34H11M-11 15H11" stroke="#382616"/></g></svg>
  </div>`
}
const leaves=[
  ['Вещи','Кубок из серебра','В одном каменном ящике с кубком оказались и изделия под № 8. Через разбитую крышку внутрь попала жидкая глина.','Запись по материалам раскопок.'],
  ['Обмер','Ящик с кубком','До верхнего края — 95 см. Ширина такая же. Длина ящика — 244 см. Крышка длиннее и выступает за его края.','Крышка · 260 × 115 см'],
  ['Расчистка','Что уцелело?','Жидкую глину вычерпывали. Предметы сдвинулись. Порядок, в котором они лежали изначально, установить нельзя.','Где лежало каждое изделие?']
]
export const sheet=(i:number)=>`<div class="mSheet mPaper"><div class="foliohead">${leaves[i][0]}<span>${i+1} / 3</span></div>
  <h3>${leaves[i][1]}</h3>
  <p>${leaves[i][2]}</p><em>${leaves[i][3]}</em></div>`
export function book(){
  return `<div class="mBook" data-grip="page"><div class="mUnder"></div><div class="mFront"></div>
  <div class="mCorner"></div></div>`
}
const crosses=`<path d="M46 59h28m-14-14v28M417 380h28m-14-14v28M81 350h28m-14-14v28" stroke-width="3" fill="none"/>`
export function drawing(){
  return `<div class="mPlan mPaper" data-grip="trace">
  <svg viewBox="0 0 500 450" class="basePlan">
    <defs><pattern id="grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="#3a6175" opacity=".21"/></pattern>
    <pattern id="hash" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6 6 0" stroke="#75543c" opacity=".5"/></pattern></defs>
    <rect width="500" height="450" fill="url(#grid)"/>
    <g stroke="#452e19">${crosses}</g>
    <path d="M172 0V64H358V0M340 0V46H190V0" fill="url(#hash)" stroke="#654120" stroke-width="2"/>
    <text x="265" y="30">Росписи</text>
    <path d="M117 93L397 96 391 391 116 385Z M136 112V367L373 372 376 115Z" fill-rule="evenodd" stroke-width="2" fill="url(#hash)" stroke="#54422e"/>
    <g stroke="#2e4751" stroke-width="2" fill="#ecddbc">
    <rect x="149" y="137" width="79" height="203" transform="rotate(-2 188 230)"/>
    <rect x="275" y="137" width="83" height="209" transform="rotate(2 317 240)"/>
    </g>
    <g fill="#283f42" font-size="21">
      <text x="191" y="246" transform="rotate(-90 191 246)">244 см</text>
      <text x="322" y="240" transform="rotate(-90 322 240)">11 розеток</text>
      <path d="M60 242V163M48 189 60 163 72 189" fill="none" stroke="#293b3b" stroke-width="3"/>
      <text x="60" y="147">С</text>
    </g>
    <text x="250" y="429" font-size="15">СХЕМА · БЕЗ МАСШТАБА</text>
  </svg>
  </div>`
}
export function tracing(){
  return `<div class="mPlan"><svg viewBox="0 0 500 450" class="overlayPlan">
    <g stroke="#993e25">${crosses}</g>
    <g fill="#833019" font-weight="bold">
      <text x="420" y="35">I-75</text>
      <text x="250" y="90">II-75</text>
      <text x="188" y="170">№ 1</text>
      <text x="315" y="170">№ 2</text>
    </g>
    <path d="M380 40l-27 4m-125 50h53M164 178h44m87 0h44" fill="none" stroke="#983f28" stroke-width="2"/>
  </svg></div>`
}
export function assembly(){
  return `<div class="mArrangement" data-grip="arrange">
    <div class="mFabric"></div><div class="mBand"></div><div class="mBand second"></div>
    ${Array.from({length:26},()=>`<i>${leafIcon}</i>`).join('')}
    <strong class="mBalance"></strong><strong class="mBalance right"></strong>
    <div class="mCaption" role="status"></div>
    <div class="mRail"><span>Вправо</span><input aria-label="Число листьев на левой ленте" type="range" min="0" max="26" value="9"><span>Влево</span></div>
  </div>`
}
export const templates=[()=>'<div class="specimen" data-grip="leaf" aria-label="Модель листа из фольги"></div>',inventory,book,drawing,assembly]

export const record=(i:number,mark=roman[i])=>`<article><b>${mark} · ${i===4?'Опыт':'Наблюдение'} · ${trail[i]}</b><p>${observations[i]}</p></article>`
