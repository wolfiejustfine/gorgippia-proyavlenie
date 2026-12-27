import {spawnSync} from 'node:child_process'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const files={street:'first',neokl:'second',stone:'third',gold:'fourth',seam:'fifth',jubilee:'checks'}
const sha256=createHash('sha256').update(readFileSync('output/director/Проявление.html')).digest('hex')
mkdirSync('.qa/director',{recursive:true})
const failures=[]
for(const [id,report] of Object.entries(files)){
  if(process.argv.length>2&&!process.argv.includes(id))continue
  console.log(new Date().toISOString(),id)
  const {status,stdout,stderr}=spawnSync(process.execPath,['scripts/verify-'+id+'.mjs','--director'],{encoding:'utf8',timeout:330000})
  writeFileSync('.qa/director/'+id+'.log',stdout+'\n'+stderr)
  if(status!==0){failures.push(id);console.error(id,stderr.slice(-1300));continue}
  const out=JSON.parse(readFileSync('docs/proyavlenie/qa-3d/director/'+report+'.json','utf8'))
  if(out.sha256!==sha256)throw Error('HTML changed during regression')
  console.log(out.checks.length+' checks')
}
if(failures.length)throw Error('Regression: '+failures.join(', '))
