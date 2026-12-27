import {art,photos,names,article,type Phase} from './media'

const svg=(d:string)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>'
export const icons={
  play:svg('M6 4l14 8-14 8Z'),pause:svg('M8 5v14M16 5v14'),
  arrow:svg('M3 12h17M14 5l7 7-7 7'),prev:svg('M15 5l-7 7 7 7'),
  next:svg('M9 5l7 7-7 7'),menu:svg('M3 5h18M3 12h18M3 19h18'),
  close:svg('M5 5l14 14m-14 0L19 5'),
  flip:svg('M3 12a9 9 0 1 1 3 6.7M3 5v7h7'),
  expand:svg('M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6'),
  reduce:svg('M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3'),
  camera:svg('M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0'),
  wave:svg('M2 8q2-3 5 0t5 0 5 0 5 0M2 13q2-3 5 0t5 0 5 0 5 0M2 18q2-3 5 0t5 0 5 0 5 0'),
  gallery:svg('M3 4h7v7H3zm11 0h7v7h-7zM3 15h7v6H3zm11 0h7v6h-7z')
}
const url=(url:string,label:string)=>'<a href="'+encodeURI(url)+'" target="_blank" rel="noopener noreferrer">'+label+'</a>'
const source=(i:number)=>url("https://commons.wikimedia.org/wiki/File:"+photos[i].file,photos[i].author)+' · '+(i<2?url('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0'):url('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0'))
export const photoCard=(i:number)=>`
  <h2 id="dialogTitle">${photos[i].title}</h2><img src="${photos[i].url}" alt="${photos[i].title}">
  <p>Анапа, ${photos[i].date} г.<br>${source(i)} · Wikimedia Commons</p>
  <button id="return" data-close>Вернуться к альбому</button>`
export const info=()=>`
  <h2 id="dialogTitle">Проявление</h2>
  <p>Демонстрационная версия к 50-летию археологического заповедника «Горгиппия» в Анапе. История о тех, кто продолжает работу после окончания раскопок.</p>
  <h3>Почти невидимый шов · 2017–2026</h3>
  <p>Пятая коробка посвящена реставрационной лаборатории Анапского археологического музея. Из материалов о терракотовой протоме сложится последний разворот. В основе истории — статья художника-реставратора Полины Шляховой. Учебные рисунки сделаны для игры. В блокноте можно открыть источники.</p>
  <h3>Тайна золотого листа · 2007–2016</h3>
  <p>Коробка IV посвящена альбому-каталогу «Золото Горгиппии». За одним столом можно исследовать модель находки, сверить этикетку и составить четвёртый разворот. Пять вкладок папки открываются в любом порядке. В каждом из пяти дел свой блокнот.</p>
  <h3>Последний камень · 1997–2006</h3>
  <p>В коробке III лежит «Горгиппийский сборник». Для юбилейного альбома нужно разобраться с подписями к снимкам. В блокноте есть ссылки на издание, биографию и фотографии.</p>
  <h3>Два Неокла · 1987–1996</h3>
  <p>Коробка II посвящена экспозиции «Античный город Горгиппия». В ней вы сравниваете две музейные фотографии и готовите второй разворот альбома. Источники и сведения о снимках можно открыть в досье.</p>
  <h3>Улица под ногами · 1977–1986</h3>
  <p>Коробка I посвящена первому десятилетию археологического заповедника. Вы готовите страницу юбилейного альбома. «Магнолия», фотопробы и выписки созданы для игры. История участка взята из ${url(article.replace("page=9","page=5"),"воспоминаний Зои Лемякиной, с. 6")}.</p>
  <h3>Архивная версия · Тайна золотого листа</h3>
  <p>В «Архивной версии» внизу заставки сохранено исходное дело с пятью коробками. За крышку и папку можно потянуть. Все действия дублируются кнопками. В блокноте хранятся наблюдения и черновик этикетки. Источник и научный комментарий доступны в развязке. Все модели и документы расследования созданы для игры.</p>
  <h3>Кабинет · Пять историй</h3>
  <p>Выберите «Пять историй» внизу заставки. Цифрами 1–5 выбирайте коробки, 1–4 — кадры на плёнке. Клавиша Esc возвращает к коробкам. В альбоме можно перечитать записи или начать заново. Подсказки и повторные попытки доступны без ограничений.</p>
  <p>Годы на папках относятся к истории музея. Фотографии 2017 и 2021 годов иллюстрируют задания. Письмо и архивные карточки созданы для игры. В каждой записи есть ссылка на источник.</p>
  <h3>Как смотреть</h3>
  <p>Откройте конверт, выберите негатив, покачайте кювету. Любое действие можно выполнить кнопкой. В автопоказе история займёт 90 секунд.</p>
  <p>Пробел — пауза. Стрелки — по сценам. Клавиша M — звук. Esc — закрыть окно. В оглавлении можно уменьшить движение.</p>
  <p>В режиме 3D выберите предмет мышью, касанием или клавишами 1, 2, 3. Стрелками поворачивайте предмет, меняйте ракурс или ведите линзу по плёнке. Колесо, щипок и клавиши + и − меняют масштаб. R сбрасывает ракурс, Esc возвращает предмет.</p><h3>Документы</h3>
  <p>${url(article,'З. Н. Лемякина. «О чем не писали в отчетах…»')}. Горгиппийский сборник. Анапа, 2000, с. 10. Источник сведений о 3 октября 1975 года. В проекте показан фрагмент в авторской вёрстке.</p>
  <p>${url('https://museumanapa.ru/с-чего-начинается-знакомство-с-горгип/','История заповедника')} · ${url('https://felicina.ru/news/segodnya-otmechaet-jubilej-zasluzhennyj-rabotnik-kultury-kubani-zoya-nikolaevna-lemyakina/','Зоя Лемякина и музей')} · ${url('https://museumanapa.ru/история-исследования-горгиппии/','Юбилейная выставка')}</p>
  <h3>Фотографии Горгиппии</h3>
  <p>Пять современных снимков из Wikimedia Commons. В демонстрации изменены формат, кадрирование и тон отпечатков. Производные изображения доступны на условиях соответствующих лицензий.</p>
  ${photos.map((p,i)=>'<p>'+p.title+' · '+p.date+' г.<br>'+source(i)+'</p>').join('')}
  <h3>Авторы и постановка</h3>
  <p>Кабинет и реквизит — художественная постановка. Модели ключа и корпуса лупы созданы в Tripo. Использованы материалы Poly Haven. Эскиз кабинета, вид из окна, фотолаборатория и две репетиционные фотографии созданы с помощью ImageGen. Люди в финале вымышлены. Современный авторский пересказ озвучен голосом Grigory в ElevenLabs v4. Шум моря, шелест бумаги и плеск воды созданы в Sound.</p>
  <p>Графика на Three.js. Шрифты Cormorant Garamond и Golos Text. Для демонстрации доступ в интернет не требуется. Внешние ссылки открываются при наличии сети.</p>
  <button id="return" data-close>Закрыть</button>`
export const menu=(reduce:boolean,playing:boolean,archive=false)=>`
  <h2 id="dialogTitle">Оглавление</h2>
  ${archive?'<button data-street>Улица под ногами · Коробка I</button><button data-neokl>Два Неокла · Коробка II</button><button data-stone>Последний камень · Коробка III</button><button data-gold>Тайна золотого листа · Коробка IV</button><button data-seam>Почти невидимый шов · Коробка V</button><button data-jubilee>Юбилейный альбом · Общий снимок</button><button data-case>Архивная версия · Тайна листа</button><button data-archive>Кабинет · Пять историй</button><h3>История · 1:30</h3>':''}
  ${[1,2,3,4,5,6,7,8,10].map(i=>'<button data-goto="'+i+'"><small>'+String(i===10?9:i).padStart(2,'0')+'</small>'+names[i]+'</button>').join('')}
  <label><input id="less" type="checkbox" ${reduce?'checked':''}>Уменьшить движение</label>
  <button data-simple>${location.hash==='#lite'?'Включить 3D и вернуться к началу':'Упрощённый режим с начала'}</button>
  <button data-auto>Автопоказ с начала · 1:30</button>
  <button data-about>О проекте и источники</button>
  ${playing?'<button data-goto="0">На главный экран</button>':''}`
export function objects(phase:Phase){
  switch(phase){
    case 'letter':return `
      <button class="letter paper" data-go aria-label="Достать плёнку">
       <i class="strip"></i><span>АНАПА &nbsp;·&nbsp; НАБЕРЕЖНАЯ, 4</span>
       <strong>3 октября 1975</strong>
       <em>Последний камень<br>склепа Геракла</em>
       <b>ГОРГИППИЯ</b>
      </button>`
    case 'film':return `
      <div class="negative">
        <div class="filmtrack">
          ${[art.pot,art.street,art.dig,art.vessels,art.glass].map((src,i)=>'<button data-frame="'+i+'" aria-label="Негатив '+(i+1)+'" tabindex="-1"><img src="'+src+'" alt=""><b>0'+(i+1)+' &nbsp; А</b></button>').join('')}
        </div><div class="mask"></div>
      </div>
      <div class="frames"><button id="leftFrame" class="icon" aria-label="Предыдущий кадр">${icons.prev}</button>
      <span id="frameLabel"></span><button id="rightFrame" class="icon" aria-label="Следующий кадр">${icons.next}</button></div>`
    case 'bath':return '<div id="slosh"></div><div id="developMsg" aria-live="polite"></div>'
    case 'print':case 'back':return `
      <button data-go class="print ${phase==='back'?'reverse':''}" aria-label="${phase==='back'?'Открыть сборник':'Перевернуть снимок'}">
        <span class="paper face"><img id="imageFront" alt="Отпечаток из фотоальбома"><i id="printPlace"></i></span>
        <span class="paper verso"><b>АНАПА &nbsp; / &nbsp; ГОРГИППИЯ</b><strong id="backTitle"></strong>
          <em id="credit"></em><small>С 1979 года обязанности заведующей отделом археологии исполняла Зоя Николаевна Лемякина. Она участвовала в создании лапидария под открытым небом.</small>
          <i>Кто сохранил историю 3 октября?</i></span>
      </button>`
    case 'book':return `
      <button data-go class="book" aria-label="Открыть фотоальбом">
       <span class="paper leftPage"><b>АНАПСКИЙ АРХЕОЛОГИЧЕСКИЙ МУЗЕЙ</b><em>Горгиппийский<br>сборник</em><small>АНАПА &nbsp;·&nbsp; 2000</small></span>
       <span class="paper rightPage"><i class="strip"></i><b>З. Н. ЛЕМЯКИНА</b>
       <em>О чем не писали<br>в отчетах…</em>
       <q>…уже не было<br>ни археологов,<br>ни корреспондентов…</q><small>10</small></span>
      </button>`
    case 'album':return `
      <div class="album">${photos.map((p,i)=>`<button class="paper albumPhoto" style="--i:${i}" data-photo="${i}"><img src="${p.url}" alt="${p.title}"><i>${p.title}</i></button>`).join('')}
        <button data-go class="albumPhoto blank" aria-label="Общий снимок">${icons.camera}<i>2027</i></button>
      </div>`
    case 'group':case 'timer':return `
      <button data-go class="viewfinder" aria-label="Включить автоспуск">
        <img src="${art.gather}" alt="Репетиция финала. Шесть человек позируют у раскопа">
        <span></span><i>1/250 &nbsp; &nbsp; F 5.6 &nbsp; &nbsp; ISO 100</i>
      </button><div id="count"></div>`
    case 'end':return `
      <div class="dedication"><button class="finalPhoto paper" data-portrait aria-label="Рассмотреть постановочное фото"><img src="${art.portrait}" alt="Репетиция финала. Фотограф успел встать вместе с шестью коллегами"><i>Анапа &nbsp;·&nbsp; 2027</i></button>
        <div><small>1977 &nbsp;—&nbsp; 2027</small><h2>Проявление</h2><em>50 лет Горгиппии</em></div>
      </div>`
    default:return ''
  }
}
