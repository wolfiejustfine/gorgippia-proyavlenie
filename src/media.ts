import desk from './assets/desk.webp'
import room from './assets/room.webp'
import dig from './assets/dig.webp'
import street from './assets/archive0.webp'
import glass from './assets/archive1.webp'
import pot from './assets/archive2.webp'
import vessels from './assets/archive3.webp'
import portrait from './assets/portrait.webp'
import gather from './assets/gather.webp'
export const art={desk,room,dig,street,glass,pot,vessels,portrait,gather}
export const phases=['home','letter','film','bath','print','back','book','album','group','timer','end'] as const
export type Phase=typeof phases[number]
export const times=[0,0,11.3,18,32,40.8,48,60,69,77,81,90]
export const names=['Проявление','Конверт','Негатив','Фотолаборатория','Отпечаток','На обороте','Воспоминания','Фотоальбом','Общий снимок','Автоспуск','Посвящение']
export const captions=[
  [0,4.95,'3 октября 1975 года.'],
  [4.95,10.96,'Во двор будущего заповедника привезли последний камень пола склепа Геракла.'],
  [11.4,15.2,'Археологи уехали. Корреспонденты тоже.'],
  [15.2,17.35,'А кто остался?'],
  [32,37.05,'В 1977 году здесь создали заповедник.'],
  [37.05,40.65,'Теперь эти улицы предстояло сохранить.'],
  [48,52.6,'О том октябрьском дне написала Зоя Николаевна Лемякина.'],
  [52.6,58.4,'В 2000 году музей издал её воспоминания.'],
  [69,72.05,'Все собрались для общего снимка.'],
  [72.05,76.4,'А как же тот, кто держит фотоаппарат?'],
  [82,85.4,'Тем, кто оставался после экспедиции.'],
  [85.4,89.9,'И тем, кто открывает музей сегодня.']
] as const
export const photos=[
 {url:dig,author:'Alexxx1979',title:'Двор заповедника',date:'2 мая 2021',file:'Anapa._The_archaeological_site_of_Gorgippia_P5020637_2350.jpg'},
 {url:street,author:'Александр Байдуков',title:'Античная улица',date:'28 августа 2017',file:'Anapa._The_ancient_city_of_Gorgippia_(archaeological_site).jpg'},
 {url:glass,author:'MikSed',title:'За стеклом витрины',date:'15 июля 2021',file:'Музей_Горгиппия._Экспонат._(63).jpg'},
 {url:pot,author:'MikSed',title:'Фрагменты и швы',date:'15 июля 2021',file:'Музей_Горгиппия._Экспонат._(14).jpg'},
 {url:vessels,author:'MikSed',title:'Сосуды из коллекции',date:'15 июля 2021',file:'Музей_Горгиппия._Экспонат._(66).jpg'}
]
export const article="https://museumanapa.ru/wp-content/uploads/2021/07/Горгиппийский-сборник.-2000-г.-2.pdf#page=9"
