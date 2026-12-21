import {collector,addCell,collectRows,gridInfo,rowPeriod,parseDay,parsePeriod,weekExpression,academicTerm} from './importer.js'
import {isLoginPage,where} from './school-compat.js'

// Only read course text and timetable captions. Never scrape form fields, page
// source, script data, or hidden attributes used by the authentication service.
const ignore='script,style,noscript,template,button,form,textarea,input,select,option,svg,img,object,iframe,canvas'
const block=/^(DIV|P|LI|SECTION|BR|HR|H[1-6]|TR|TD|TH)$/
const candidates='.timetable_con,.timetable-con,.kbcontent,.kbcontent1,.kb-item,.course-item,.kb-item-content,.course-block,.kb_con,.kb_content,.kb-item-box,.kbcontent-detail'
const titles='.title,.kcmc,.courseName,.course-name,.course-title,.kb-title,[title="课程名称"],[data-field="kcmc"]'
function lines(node){
  let parts=[]
  function walk(el,depth){
    if(parts.length>500||depth>32)return
    if(el.nodeType===3){parts.push(el.nodeValue.replace(/[\t\r\n]+/g,' '));return}
    if(el.nodeType!==1||el.matches(ignore)||el.hidden||el.getAttribute('aria-hidden')==='true'||(el!==node&&el.style.display==='none'))return
    if(el.nodeName==='HR'){parts.push('\n----\n');return}
    if(block.test(el.nodeName)) parts.push('\n')
    for(const n of el.childNodes)walk(n,depth+1)
    if(block.test(el.nodeName)) parts.push('\n')
  }
  if(node)walk(node,0)
  return where(parts.join('').split('\n').map(s=>s.trim()),Boolean).join('\n').slice(0,4000)
}
const rejoin=text=>text.replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g,'$1').replace(/\n/g,'').trim()
function field(root,selector){
  const matches=Array.from(root.querySelectorAll(selector)).slice(0,35)
  // Zhengfang renders either <span title="教师">...</span> or an empty
  // labelled icon followed by an unlabelled text node.
  for(const el of matches){
    let v=lines(el)
    if(!v||/^(?:教师|场地|上课地点|周次|课名|课程名称|节\/周|老师)[:：]?$/.test(v)){
      v=''
      for(let n=el.nextSibling;n&&!v;n=n.nextSibling){
        if(n.nodeType===1&&(n.matches('br,hr,button,input,textarea,select,[title]')||n.hidden))break
        v=lines(n)
      }
    }
    if(v)return v.replace(/^(?:教师|场地|上课地点|周次|课名|课程名称|节\/周|老师)[:：]/,'').trim()
  }
  return ''
}
function details(el){
  const text=lines(el)
  let name=field(el,titles)
  const room=field(el,'[title="教学场地"],[title="教室"],[title="教室名称"],[title="上课地点"],[title="场地"],[title="场地名称"],[title="地点"],.cdmc,.room,.location,.jsmc,.classroom')
  const teacher=field(el,'[title="教师"],[title="上课教师"],[title="授课教师"],[title="任课老师"],[title="任课教师"],[title="教师姓名"],[title="老师"],.teacher,.jsxm,.jsxmxx')
  const timing=field(el,'[title="节/周"],[title*="周次"],[title="周/节"],[title="周数"],[title="节次"],[title="上课时间"],.zcd,.weeks,.jcs')
  if(!name&&/^(?:[^\n]{1,2}\n){2,}/.test(text)){
    const front=text.split(/[（(【[]?第?\d{1,2}(?:[、,\-]\d{1,2})*[节周]/)[0]
    if(front!==text)name=front
  }
  name=rejoin(name.split(/(?:\n?[（(【[]?第?\d{1,2}(?:[-,、]\d{1,2})*[节周]|\/场地|\/教师)/)[0]).replace(/[★☆◆◇◎○●△▲]+/g,'').trim()
  return {text,name,teacher:rejoin(teacher),room:rejoin(room),period:timing,weeks:weekExpression(timing)}
}
function tableGrid(table) {
  const rows=[],nodes=[],spans={}
  let total=0
  const list=Array.from(table.rows).slice(0,420)
  for(let y=0;y<list.length;y++){
    const tr=list[y]
    rows[y] ||= []; nodes[y]=[]
    let x=0
    for(const td of Array.from(tr.cells).slice(0,100)) {
      while(rows[y][x]!==undefined&&x<100)x++
      if(x>=100||total++>7600)break
      const h=Math.max(1,Math.min(td.rowSpan||1,40)),w=Math.max(1,Math.min(td.colSpan||1,40))
      for(let j=y;j<y+h;j++) {
        rows[j] ||= []
        for(let k=x;k<x+w;k++)rows[j][k]=''
      }
      rows[y][x]=lines(td)
      nodes[y][x]=td
      spans[y+':'+x]=h
      x+=w
    }
  }
  return {rows,nodes,spans}
}
function cellCoordinate(cell){
  const id=cell.id.match(/^(?:kb_?|td_?)?([1-7])[-_](\d{1,2})(?:[-_]\d+)?$/i)
  const day=parseDay(cell.dataset.weekday||cell.dataset.day||cell.dataset.xqj||id?.[1])
  const period=parsePeriod(cell.dataset.period||cell.dataset.section||cell.dataset.jcs||id?.[2])
  if(!day||!period)return null
  return {day,period:{from:period.from,to:Math.max(period.to,period.from+(cell.rowSpan||1)-1)}}
}
function tableCourses(el,out) {
  if(el.closest('form')?.querySelector('input[type=password]')||el.querySelector('input[type=password]'))return
  const {rows,nodes,spans}=tableGrid(el)
  const info=gridInfo(rows)
  let identified=false
  const done=new Set()
  // A frozen header may be a separate table or have different column spans.
  // A day-unit coordinate on a course cell is more precise than the header.
  nodes.forEach((row,r)=>row.forEach((cell,j)=>{
    const coord=cellCoordinate(cell)
    if(!coord||!rows[r][j]||cell.colSpan>2)return
    if(!cell.querySelector(candidates+','+titles)&&!/节|周/.test(rows[r][j])&&!info)return
    // Some systems encode unit-day instead of day-unit. Prefer the header
    // when the explicit unit and the visible weekday both support reversal.
    if(info&&/^\d+[-_]\d+$/.test(cell.id)){
      const weekday=info.cols.find(c=>c.i===j)?.day
      const period=parsePeriod(rows[r][j],false)||rowPeriod(rows[r],info.cols[0].i)
      if(weekday&&period&&coord.day===period.from&&coord.period.from===weekday&&coord.day!==weekday){
        coord.day=weekday
        coord.period={from:period.from,to:Math.max(period.to,period.from+cell.rowSpan-1)}
      }
    }
    identified=true;done.add(cell)
    addMeetings(cell,coord.day,coord.period,out)
  }))
  if(!info){
    if(!identified)collectRows(rows,out,spans)
    return
  }
  const {index,cols}=info
  for(let y=index+1;y<nodes.length;y++){
    if(!nodes[y]||gridInfo([rows[y]]))continue
    const p=rowPeriod(rows[y],cols[0].i,y-index)
    for(const {i,day} of cols){
      const cell=nodes[y][i]
      if(!cell||done.has(cell)||cell.colSpan>2||!rows[y][i]||cell.hidden||cell.style.display==='none')continue
      const period=p?{from:p.from,to:Math.max(p.to,p.from+(cell.rowSpan||1)-1)}:null
      addMeetings(cell,day,period,out)
    }
  }
}
function addMeetings(cell,day,period,out) {
  const groups=where(cell.querySelectorAll(candidates),el=>!el.querySelector(candidates)&&!el.hidden)
  const items=where(groups,el=>el.style.display!=='none')
  const use=items.length?items:groups
  for(const el of use.length?use:[cell]){
    if(el.querySelector('input[type=password]'))continue
    const v=details(el)
    if(!v.text||/^(?:显示|展开|收起|点击|编辑|暂无课程|无课程|第?\d{1,2}节|\+)$/.test(v.text))continue
    if(!v.name&&!v.weeks&&!v.teacher&&!v.room&&!/节|周|\n/.test(v.text)&&!period)continue
    addCell(v,day,period,out)
  }
}
function readTerm(root){
  for(const el of Array.from(root.querySelectorAll('caption,.kb-title,.kb_title,.kbtit,.table-title,h1,h2,h3,.timetable-title,table tr:first-child th[colspan]')).slice(0,40)){
    const t=academicTerm(lines(el))
    if(t)return t
  }
  // Selected, visible term labels only. Avoid hidden values and other controls.
  const year=root.querySelector('select#xnm,select[name="xnm"],select#xnd')
  const part=root.querySelector('select#xqm,select[name="xqm"],select#xqd')
  if(year&&part&&!year.closest('form')?.querySelector('input[type=password]')){
    const a=year.selectedOptions[0]?.textContent?.trim()||''
    const b=part.selectedOptions[0]?.textContent?.trim()||''
    const y=a.match(/(19\d\d|20\d\d)/)?.[1]
    const n=b.match(/^(?:第)?([12一二])(?:学期)?$/)?.[1]
    if(y&&n)return academicTerm(y+'-'+(+y+1)+'学年第'+n+'学期')
  }
  return null
}
export function collectDocument(doc,limit=20,live=false) {
  const out=collector(limit)
  let frames=0,blocked=false,seen=0,term=null
  const hidden=[]
  function visit(root) {
    if(!root||++frames>18)return
    if(live&&isLoginPage(root))return
    term ||= readTerm(root)
    for(const t of root.querySelectorAll('table')){
      if(++seen>100)break
      if(live&&!t.getClientRects().length){
        if(t.matches('#kbtable,#kbtable1,.timetable,#kbTable')||t.querySelector(candidates))hidden.push(t)
        continue
      }
      try{tableCourses(t,out)}catch{out.warn('有一张表格格式特殊，未能完整识别')}
    }
    const cards=root.querySelectorAll('[data-weekday][data-period],[data-day][data-section],[data-xqj][data-jcs],.course-card,.timetable-item,.kb-list-item,.timetable_con,.course-item')
    for(const card of Array.from(cards).slice(0,500)) {
      if(card.closest('table')||card.closest('form')?.querySelector('input[type=password]') || (live&&!card.getClientRects().length))continue
      const d=details(card),coord=cellCoordinate(card)
      const day=coord?.day||parseDay(d.text)
      const p=coord?.period||parsePeriod(d.period)||parsePeriod(d.text,false)
      if(day&&p)addCell(d,day,p,out)
    }
    if(live) for(const f of Array.from(root.querySelectorAll('frame,iframe')).slice(0,18)){
      try{
        if(!f.getClientRects().length)continue
        if(f.contentDocument)visit(f.contentDocument);else blocked=true
      }catch{blocked=true}
    }
  }
  visit(doc)
  if(!out.finish().courses.length)for(const table of hidden){
    try{tableCourses(table,out)}catch{}
  }
  const result=out.finish()
  if(term)result.term=term
  if(!result.courses.length && blocked)result.frameHint=true
  return result
}
export function extractCurrent(limit=20) {
  if(isLoginPage(document))
    return JSON.stringify({error:'请先在学校页面登录，再打开个人课表'})
  const result=collectDocument(document,limit,true)
  if(!result.courses.length) return JSON.stringify({error:result.frameHint?
    '内嵌页属于另一个网站。请直接打开教务入口，或导出 PDF 后在本地导入。':'未找到课程。选好学期点「查询」，切到「列表」再提取，或点「输出PDF」。'})
  const text=JSON.stringify(result)
  return text.length<=122000?text:JSON.stringify({error:'当前内容较多，请只显示一个学期的个人课表'})
}
