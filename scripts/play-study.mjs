import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
const root='docs/proyavlenie/play/'
const assets={
  gather:'src/assets/gather.webp', portrait:'src/assets/portrait.webp',
  head:'node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-cyrillic-500-normal.woff2',
  body:'node_modules/@fontsource-variable/golos-text/files/golos-text-cyrillic-wght-normal.woff2',
  numbers:'node_modules/@fontsource-variable/golos-text/files/golos-text-latin-wght-normal.woff2'
}
let html=read(root+'proof.html','utf8')
for(const [id,path] of Object.entries(assets))
  html=html.replaceAll('@'+id+'@','data:'+(path.endsWith('.webp')?'image/webp':'font/woff2')+';base64,'+read(path).toString('base64'))
for(const path of ['@fontsource/cormorant-garamond','@fontsource-variable/golos-text'])
  html+='<template>'+read('node_modules/'+path+'/LICENSE','utf8').replaceAll('<','&lt;')+'</template>'
mkdirSync('output/play',{recursive:true})
write('output/play/За кадром.html',html)
