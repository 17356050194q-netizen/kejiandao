import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {toPackage,fromPackage} from '../web/skins.js'
import {sampleText,parseText} from '../web/importer.js'
import {directory,sitesFor,normalizeAddress} from '../web/schools.js'
import {guides,fillApp} from '../web/guide-content.js'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
await fs.mkdir('output',{recursive:true})
await fs.mkdir('docs',{recursive:true})
const wallpaper=await fs.readFile('art/ocean.png')
const photo='data:image/png;base64,'+wallpaper.toString('base64')
const examples=[
  {name:'海盐手账',art:'pixel',mode:'light',accent:'#087e81',cardStyle:'tape',widgetOpacity:84,
    palette:['#109c9e','#f18c82','#6f9beb','#f6ad45','#8cc95b','#a18ce6','#e68cbc','#54c9dd']},
  {name:'鲸海自习室',art:'photo',mode:'dark',accent:'#71ddff',cardStyle:'pixel',widgetOpacity:78,
    palette:['#69c9ff','#ff8da7','#46dbb2','#ffc365','#a9ec7c','#c79aff','#ff9065','#66d9df'],
    placement:'full',opacity:69,x:50,y:0,zoom:100}
]
for(const item of examples){
  const pack=toPackage(item,undefined,item.art==='photo'?photo:undefined)
  const raw=JSON.stringify(pack,null,2)+'\n'
  assert.ok(Buffer.byteLength(raw)<=4000000)
  const restored=fromPackage(JSON.parse(raw))
  for(const [key,v] of Object.entries(item))assert.deepEqual(restored[key],v)
  if(item.art==='photo')assert.equal(restored.preview,photo)
  await fs.writeFile('output/'+item.name+'.kjskin',raw)
}
await fs.writeFile('output/鲸海自习室-手机壁纸.png',wallpaper)
const csv='\ufeff'+sampleText.replace(/\n/g,'\r\n')+'\r\n'
assert.equal(parseText(csv).courses.length,3)
await fs.writeFile('output/课表模板.csv',csv)
const all=directory.map(s=>sitesFor(s))
const lines=[
  '# 学校入口清单','',
  '两个版本使用同一份目录，南工课表优先显示南昌工学院。共 '+all.length+' 所学校、'+all.flat().length+' 个网址，其中 '+all.filter(a=>a.length>1).length+' 所还可选用教务、办事大厅或校园门户等入口。','',
  '2026 年 12 月整理自学校官网公开链接。入口可用性会随网络和学校系统调整而改变。学校名称出现在清单中不代表登录后一定能提取课表。请核对学校域名，按学校要求使用校园网。南昌工学院可选「智慧校园」或「教务系统」。若其中一个打不开，可在连接页直接切换。','',
  '找不到学校时，在「导入课表 → 从学校教务系统导入 → 填写其他学校的教务网址」输入学校公布的 HTTPS 入口。','',
  '| 学校 | 可选入口 |','| --- | --- |'
]
for(const links of all) {
  const cells=links.map(s=>'['+s.kind+' · '+new URL(s.url).host+']('+normalizeAddress(s.url)+')')
  lines.push('| '+links[0].name+' | '+cells.join(' <br> ')+' |')
}
await fs.writeFile('docs/学校入口.md',lines.join('\n')+'\n')
const how=['# 课间岛与南工课表 · 分步使用教程','',
  '在手机中打开「设置 → 使用教程」可以直接搜索。下文用课间岛举例，校园版请在桌面查找南工课表。','']
let current=''
for(const g of guides){
  assert.ok(g.related.every(id=>guides.some(t=>t.id===id)))
  if(current!==g.section){how.push('## '+g.section,'');current=g.section}
  how.push('### '+g.title,'',...g.steps.map((v,i)=>(i+1)+'. '+fillApp(v)),'','> '+fillApp(g.tip),'')
}
await fs.writeFile('output/分步教程.md',how.join('\n')+'\n')
console.log('Validated two importable skin examples, CSV and '+all.flat().length+' school links.')
