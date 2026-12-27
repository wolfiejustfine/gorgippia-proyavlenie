import {launch,score} from './director-qa.mjs'
const {p,b,check,goto,result,save,unchanged}=await launch('chrome',{width:1280,height:720})
const wait=ms=>p.waitForTimeout(ms)
const key=k=>p.keyboard.press(k)
const play=()=>p.getAttribute('#stage','data-director')
const current=()=>p.getAttribute('#stage','data-take')
const time=()=>p.locator('#dmSeek').evaluate(e=>e.valueAsNumber)
const seek=async t=>{
  await p.locator('#dmSeek').evaluate((e,t)=>{e.value=String(t);e.dispatchEvent(new Event('input',{bubbles:true}))},t)
}
const visibility=async hidden=>p.evaluate(hidden=>{
  if(hidden)Object.defineProperty(document,'hidden',{configurable:true,get:()=>true})
  else delete document.hidden
  document.dispatchEvent(new Event('visibilitychange'))
},hidden)
try{
  await goto()
  await p.click('#dmGo');await wait(900)
  await p.mouse.move(580,440)
  await visibility(true)
  const t=await time()
  await wait(1100)
  check(await time()===t,'Событие скрытия вкладки замораживает показ')
  await visibility(false);await wait(850)
  await key('Space')
  check(await time()>t+.35&&await time()<t+1.6,'После возврата вкладки нет пропуска времени')
  await visibility(true);await wait(240);await visibility(false)
  const held=await time();await wait(400)
  check(await time()===held,'Скрытие вкладки сохраняет явную паузу')
  await key('m')
  await seek(58)
  check((await p.innerText('#dmText'))===score.voice.find(([a,b])=>58>=a&&58<b)[2],'С выключенным звуком есть текст')
  await p.click('#dmGive')
  check(await play()==='guest','В автоматическом режиме доступна передача с паузы')
  await key('Escape');await wait(180);await key('Space')
  check(await play()==='play'&&await current()==='flap','Выход из ручного режима с клавиатуры')
  await key('m')
  const indexes=[...score.shots.keys()]
  const order=indexes.filter(i=>i%2===0).reverse().concat(indexes.filter(i=>i%2))
  for(const index of order){
    const [a,,id]=score.shots[index],end=score.shots[index+1]?.[0]??score.duration
    const t=(a+end)/2
    await seek(t)
    const active=score.voice.find(([a,b])=>t>=a&&t<b)
    const expected=active&&!(t>=343&&t<353)?active[2]:''
    const values=await p.evaluate(()=>[document.getElementById('stage').dataset.take,document.getElementById('dmText').textContent])
    if(values[0]!==id||values[1]!==expected)throw Error('Incorrect seek at '+t+' '+JSON.stringify(values)+' '+expected)
  }
  check(true,'Прямые переходы без проигрывания предыдущих планов · '+order.length)
  await seek(335)
  await key('h')
  check(await p.isVisible('#jubilee')&&await p.getAttribute('#stage','data-jubilee')==='yard','Передача у документального снимка открывает двор')
  await key('Escape');await wait(350);await key('Space')
  await seek(315);await key('h')
  check(await p.isVisible('#jubilee .jTicket'),'Передача на вкладыше открывает маршрут гостя')
  await p.click('#dmReturn');await wait(320);await key('Space')
  await seek(152.7);await p.setViewportSize({width:1024,height:768});await wait(280)
  check(await p.locator('.kQuote[data-excerpt]').isVisible()&&await time()===152.7,'Смена размера окна на паузе не перелистывает страницу')
  await seek(301);await key('h');check(!await p.isVisible('[data-j=leave]'),'Недоступен переход в личный альбом из гостевого сеанса');await key('Escape')
  check(await play()==='play','Выход из показа альбома возвращает к истории')
  await key('Escape')
  check(await unchanged(),'Семь ключей профиля прежние после перемоток и передачи')
  check(!result.errors.length,'Нет сетевых обращений, исключений и ошибок')
  save('boundaries')
}finally{await b.close()}

