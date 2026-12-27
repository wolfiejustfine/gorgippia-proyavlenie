// One unit of length throughout the working plane, independent of CSS zoom,
// screen DPI or the orientation of the paper. 1 real metre = 50 drawing mm.
export const mm=2.4
export const lines=[
  {name:'А',cm:260,width:115,y:53},
  {name:'Б',cm:244,width:95,y:219}
]
export const ruleLength=150*mm,ruleWidth=52,rulePad=16
export const startX=58
export const survey=()=>`<div class="mSurvey mPaper">
  <svg viewBox="0 0 412 388" xmlns="http://www.w3.org/2000/svg" aria-label="Обмерная копия. Два контура в масштабе один к двадцати">
    <defs>
      <pattern id="gridRule" patternUnits="userSpaceOnUse" width="12" height="12"><path d="M12 0H0V12" fill="none" stroke="#25536b" stroke-opacity=".22"/></pattern>
      <pattern id="cutRule" patternUnits="userSpaceOnUse" width="5" height="5"><path d="M0 5 5 0" stroke="#5b412a" stroke-opacity=".55"/></pattern>
    </defs>
    <g fill="#643b26" font-size="12" letter-spacing="1.1"><text x="21" y="25">ГОРГИППИЯ   /   ОБМЕРЫ</text>
      <text x="391" y="26" text-anchor="end" font-size="18" font-weight="600">М  1∶20</text></g>
    <path d="M21 34H391 M21 349H391" stroke="#966b48"/>
    <rect x="41" y="40" width="350" height="303" fill="url(#gridRule)"/>
    ${lines.map(({name,y,cm,width},i)=>{
      const w=cm*mm/2,h=width*mm/2,d=14*mm/2
      return `<g transform="translate(${startX} ${y})">
        <text fill="#813725" x="-35" y="${h/2+6}" font-size="22" font-weight="600">${name}</text>
        <path d="M0 -7V${h+7}M${w} -7V${h+7}" stroke="#87402a" stroke-width=".85"/>
        <rect width="${w}" height="${h}" stroke="#243842" stroke-width="1.5" fill="${i?'url(#cutRule)':'#b89a6622'}"/>
        ${i?`<rect x="${d}" y="${d}" width="${w-2*d}" height="${h-2*d}" fill="#f3e4c5" stroke="#3a4541"/>`:
        `<path d="M0 ${h/2}H${w} M0 0L42 ${h/2} 0 ${h} M${w} 0L${w-42} ${h/2} ${w} ${h}" stroke="#534431" stroke-width=".8" fill="none" stroke-dasharray="7 3"/>`}
        <path d="M-5 -5L5 5M${w-5} -5l10 10" stroke="#8b3821" stroke-width="1.6"/>
      </g>`
    }).join('')}
    <g font-size="11.5" fill="#60402c"><text x="21" y="365">Рабочая реконструкция по размерам из публикации</text>
      <text x="21" y="380">Е. М. Алексеева, 2021 · с. 182 · детали условны</text></g>
  </svg></div>`
export const notes=()=>`<div class="mScratch mPaper"><div class="foliohead">Полевой блокнот <span>Мои пометки</span></div></div>`

export function scale(){
  const ticks=Array.from({length:151},(_,i)=>{
    const x=rulePad+i*mm,cm=i%10===0
    return `<path d="M${x} 0v${cm?17:i%5?7:12}" stroke="${cm?'#2a190d':'#372110'}" stroke-width="${cm?1.15:.72}"/>`+
      (cm?`<text x="${x}" y="32" fill="${i?'#251908':'#85230d'}">${i/10}</text>`:'')
  }).join('')
  return `<svg viewBox="0 0 392 52" aria-label="Линейка 15 сантиметров, деления через миллиметр">
    <g font-size="15" font-weight="600" text-anchor="middle">${ticks}</g>
    <path d="M6 38H386M6 39H386" stroke="#46260875" stroke-width=".6"/>
    <text x="11" y="48" font-size="10">см</text>
    <text x="196" y="48.5" text-anchor="middle" font-size="8" letter-spacing="2.7">1 ММ</text>
    <path d="M15 42h1m7 4h1m267-5h7m30 3h7" stroke="#fff1bc" opacity=".52"/></svg>`
}
