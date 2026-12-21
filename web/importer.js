import { canonicalCourse, clean, dedupe, allWeeks, validDate, validateSlots, monday, int, newTable, extendSlots } from './domain.js'
import {where,anyItem} from './school-compat.js'

const normalize=s=>String(s??'').normalize('NFKC').replace(/[﹣−—–~～至]/g,'-').replace(/[，、]/g,',').replace(/\u00a0/g,' ').trim()
const textOf=s=>normalize(s).replace(/\s+/g,' ')
const numCn='日一二三四五六日'
export function parseDay(value) {
  const txt=textOf(value).replace(/礼\s*拜|星\s*期/g,'周').replace(/天/g,'日')
  const match=txt.match(/周\s*([1-7一二三四五六日])/) || txt.match(/^([1-7一二三四五六日])(?:\s|$)/)
  if(!match) return 0
  return Number(match[1])||numCn.indexOf(match[1])||7
}
export function parsePeriod(value,allowBare=true) {
  const txt=normalize(value).replace(/第/g,'').replace(/\s+/g,'')
  let m=txt.match(/(\d{1,2}(?:[-,]\d{1,2})*)节/)
  if(!m && allowBare) m=txt.match(/^(\d{1,2}(?:[-,]\d{1,2})*)$/)
  if(!m) return null
  const series=m[1].split(/[,-]/).map(Number)
  const from=series[0],to=series[series.length-1]
  if(from<1||to<from||to>18||anyItem(series,(n,i)=>i&&n<=series[i-1])) return null
  if(m[1].includes(',') && (to-from+1!==series.length || m[1].includes('-')))return null
  return {from,to}
}
export function parseWeeks(value,limit=20) {
  const raw=normalize(value).replace(/第|[\s{}【】]/g,'').replace(/[\(\[]?\d+(?:[-,]\d+)*节[\)\]]?/g,'').replace(/周[一二三四五六日天]/g,'')
  if(!raw) return []
  if(/^(全|全学期|每|全部|所有|整学期)周?$/.test(raw))return allWeeks(limit)
  if(/^[(（]?(单|双)周?[)）]?$/.test(raw))return where(allWeeks(limit),n=>n%2===Number(raw.includes('单')))
  const str=raw.replace(/\(周\)/g,'周').replace(/\((单|双)周?\)/g,'$1').replace(/周(?=\d)/g,',').replace(/周/g,'').replace(/[;；/]/g,',')
  const parts=where(str.split(','),Boolean)
  const commonParity=where(parts,s=>/单|双/.test(s)).length===1 && !/周[,，、]/.test(raw) && /[单双][周)]*$/.test(raw) ? (raw.includes('单')?'单':'双'):''
  const result=new Set()
  for(const item of parts) {
    const m=item.match(/^(\d{1,2})(?:-(\d{1,2}))?([单双])?$/)
    if(!m)return []
    let lo=+m[1],hi=+(m[2]||m[1]),parity=m[3]||commonParity
    if(lo<1||hi>40||lo>hi) return []
    for(let n=lo;n<=hi;n++) if(!parity || n%2===Number(parity==='单'))result.add(n)
  }
  return [...result].sort((a,b)=>a-b)
}
export function weekExpression(text) {
  const str=textOf(text).replace(/\s/g,'').replace(/([\(【\[])?第?\d+(?:[-,]\d+)*节([\)】\]])?/g,' ')
  const match=str.match(/第?\d{1,2}(?:-\d{1,2})?(?:,\d{1,2}(?:-\d{1,2})?)*(?:\(周\)|周)(?:\(?[单双]周?\)?)?(?:[,;]\d+(?:-\d+)?周(?:\(?[单双]周?\)?)?)*/) ||
    str.match(/第?\d{1,2}-\d{1,2}(?:\([单双]\))?(?![-:\d])/) || str.match(/(?:每|单|双)周/)
  return match?.[0] || ''
}
const headerPatterns={
  name:/^(课程(名称|名|信息)?|教学科目|科目|课名|课程名称\(中文\)|name|course|kcmc)$/i,
  day:/^(星期[几码]?|周几|上课星期[几]?|周[几日]?|星期数|weekday|day|xqj)$/i,
  from:/^(开始节次|起始节|起节|from|start)$/i,to:/^(结束节次|结束节|止节|to|end)$/i,
  period:/^(节次|节数|上课节次|上课节数|节次信息|节|period|jcs|jc)$/i,
  weeks:/^(周次|教学周|上课周次|起止周|起止周次|周数|weeks?|zcd|zc)$/i,
  room:/^(上课地点|地点|教室|上课教室|教室名称|场地|场地名称|教学场地|room|location|cdmc|jsmc)$/i,
  teacher:/^(任课教师|任课老师|授课教师|教师|教师姓名|教师名称|上课教师|老师|主讲教师|teacher|xm|jsxm)$/i,
  time:/^(上课时间(地点)?|时间(地点)?|授课时间|上课日期|时间安排|上课安排|周次节次|周次[/(]节次\)?|节次[/(]周次\)?|时间段|星期节次|上课时间及地点)$/i
}
export function headerMap(row) {
  const map={}
  for(let i=0;i<row.length;i++){
    const s=textOf(row[i]).replace(/[\s*：:]/g,'')
    for(const key in headerPatterns) if(headerPatterns[key].test(s) && map[key]==null) map[key]=i
  }
  return map
}
export function collector(limit=20){
  const courses=[],warnings=new Set()
  let skipped=0,assumed=0
  const warn=s=>{if(warnings.size<8)warnings.add(s)}
  function skip(){skipped++}
  function add(raw) {
    if(courses.length>=600){warn('仅保留前 600 个上课安排');return}
    const name=clean(raw.name,64)
    if(!name || /^(?:备注|理论|实验|时间|节次|星期[一二三四五六日]|周次|说明|空|无|午休|课程名称|——+|[-/]+)$/.test(name))return
    const when=textOf(raw.time)
    const period=raw.periodObj || parsePeriod(raw.period) || parsePeriod(when,false)
    const day=parseDay(raw.day)||parseDay(when)
    const wk=raw.weeks || weekExpression(when)
    const weeks=Array.isArray(wk)?wk:parseWeeks(wk,limit)
    if(!day || !period || (wk && !weeks.length)){skip();return}
    if(!weeks.length){assumed++;weeks.push(...allWeeks(limit))}
    const c=canonicalCourse({...raw,name,day,...period,weeks})
    if(c) courses.push(c);else skip()
  }
  return {add,skip,warn,finish(){
    const notes=[...warnings]
    if(assumed)notes.push(`${assumed} 条未标明周次，暂按 1–${limit} 周，请核对`)
    if(skipped)notes.push(`${skipped} 条缺少有效的星期、节次或周次，已跳过`)
    return {courses:dedupe(courses),warnings:notes}
  }}
}
function flatRows(rows,head,index,out,spans) {
  const inherited=new Map()
  for(let i=index+1;i<rows.length;i++) {
    const row=rows[i].slice()
    // A list may share a weekday, course title or teacher across a rowspan.
    // Only fill cells for the declared span, never unrelated later rows.
    for(const column of Object.values(head)){
      const previous=inherited.get(column)
      if(!row[column]&&previous?.until>i)row[column]=previous.text
      const span=spans[i+':'+column]
      if(span>1&&row[column])inherited.set(column,{until:i+span,text:row[column]})
    }
    const val=k=>textOf(row[head[k]])
    if(!val('name') || headerPatterns.name.test(val('name')))continue
    let time=String(row[head.time]||'')
    const times=where(time.split(/[;；\n|]+/g),t=>t.trim())
    const locations=String(row[head.room]||'').split(/[;；\n|]+/g)
    const groups=where(times,t=>parseDay(t)&&parsePeriod(t,false))
    if(groups.length>1) {
      groups.forEach((t,i)=>out.add({name:val('name'),time:t,weeks:val('weeks'),room:locations[i]||locations[0],teacher:val('teacher')}))
    } else out.add({name:val('name'),time,day:val('day'),period:val('period') || (val('from')?val('from')+'-'+(val('to')||val('from')):''),weeks:val('weeks'),room:val('room'),teacher:val('teacher')})
  }
}
export function cellDetails(raw) {
  const s=normalize(raw).replace(/(?:<br\s*\/?>|\\n)/gi,'\n')
  const lines=where(s.split(/[\n|]+/g).map(t=>t.trim()),Boolean)
  const lead=lines[0]||''
  const wk=weekExpression(s)
  const visibleName=lead.split(/(?:\(?第?\d{1,2}(?:[,-]\d{1,2})*节|第?\d{1,2}(?:[,-]\d{1,2})*周|周[一二三四五六日天]|星期[一二三四五六日天]|[\[\]【】])/)[0]
  const name=visibleName.replace(/^(?:课程名称|课名|课程)[:\s]+/,'').replace(/\s*[★☆◆◇○◎▲△●△]+/g,'').replace(/(?:\((?:必修|选修|理论|实践|实验|考查|考试)\))$/g,'').trim()
  const metadata=s.replace(/\n(?=:)/g,'')
  const teacher=metadata.match(/(?:^|[\s;|/])(?:教师姓名|任课教师|主讲教师|授课教师|教师|老师)[: \t]+\s*([^;|/\n]+?)(?=\s*(?:[/;|\n]|(?:上课地点|教室|场地|地点|教学班|校区|周次):|$))/)?.[1]
  const room=metadata.match(/(?:^|[\s;|/])(?:上课地点|地点|上课教室|教室|场地名称|教学场地|场地)[: \t]+\s*([^;|/\n]+?)(?=\s*(?:[/;|\n]|(?:老师|教师|任课教师|教学班|校区|周次):|$))/)?.[1]
  const others=where(lines.slice(1),l=>!/(?:周|节|校区|学分|考查|必修|选修|教学班|班级|课程|备注|教师|老师[:]|地点|教室[:]|总学时|课程性质|上课人数)/.test(l))
  const likelyRoom=others.find(l=>/\d{2,}|教室|场|馆|楼|机房|实验室|线上|网络课/.test(l))
  const likelyTeacher=others.find(l=>l!==likelyRoom && /^[\u3400-\u9fff·]{2,6}$/.test(l))
  const tail=lead.includes(wk)&&wk&&!lead.includes('/')?where(lead.split(wk).pop().replace(/^[\]}\s:;,)]+/,'').split(/\s+/),Boolean):[]
  return {name,time:s,weeks:wk,teacher:teacher||likelyTeacher||tail[1],room:room||likelyRoom||tail[0]}
}
export function addCell(cell,day,period,out) {
  const raw=typeof cell==='object'?cell.text:cell
  if(!raw || /^(?:\s|[-/]|无|空|休息|午休|自习|晚休|[第\d节]+|[上中下晚]午)+$/.test(textOf(raw)))return
  const pieces=where(String(raw).split(/(?:-{3,}|={3,}|─{3,}|【分隔】|\n\s*\n(?=[\u4e00-\u9fa5\w]))/g),t=>t.trim())
  for(const t of pieces) {
    const rawData=cellDetails(t)
    const custom=pieces.length===1 && typeof cell==='object'?cell:{}
    out.add({...rawData,day,name:custom.name||rawData.name,teacher:custom.teacher||rawData.teacher,room:custom.room||rawData.room,
      weeks:custom.weeks||rawData.weeks,periodObj:parsePeriod(custom.period||t,false)||period})
  }
}
function gridColumns(row) {
  const cols=[]
  row.forEach((t,i)=>{
    const s=textOf(t).replace(/星\s*期\s*/g,'星期').replace(/(周|礼拜)\s*/g,'$1')
    if(/^(?:(?:星期|周|礼拜)\s*)?[一二三四五六日天](?:\s|$|\d|\()/.test(s) || /^(?:星期|周)[1-7]$/.test(s)){
      const day=parseDay(s.slice(0,s.startsWith('星期')||s.startsWith('礼拜')?3:s.startsWith('周')?2:1))
      if(day) cols.push({i,day})
    }
  })
  return new Set(cols.map(c=>c.day)).size>=3?cols:[]
}
export function gridInfo(rows) {
  for(let i=0;i<Math.min(rows.length,20);i++){
    const cols=gridColumns(rows[i])
    if(cols.length) return {index:i,cols}
  }
  return null
}
export function rowPeriod(row,firstCol,fallback=0) {
  const prefix=row.slice(0,firstCol).map(textOf)
  for(let j=prefix.length-1;j>=0;j--){
    const txt=prefix[j].replace(/[上中下]午|晚上|晚间|早上/g,'').trim()
    const result=parsePeriod(txt) || parsePeriod(txt.split(' ')[0])
    if(result)return result
    const cn=txt.match(/^第?([一二三四五六七八九十])节?$/)
    if(cn){const n=' 一二三四五六七八九十'.indexOf(cn[1]);return {from:n,to:n}}
  }
  if(fallback>0&&fallback<=18)return {from:fallback,to:fallback}
  return null
}
export function collectRows(rows,out,spans={}) {
  const info=gridInfo(rows)
  if(info){
    const {index,cols}=info
    for(let i=index+1;i<rows.length;i++){
      const row=rows[i]
      if(gridColumns(row).length)continue
      const period=rowPeriod(row,cols[0].i,i-index)
      for(const {day,i:col} of cols) {
        if(!row[col])continue
        const size=spans[i+':'+col]||1
        const pos=period?{from:period.from,to:Math.max(period.to,period.from+size-1)}:null
        addCell(row[col],day,pos,out)
      }
    }
    return true
  }
  for(let i=0;i<Math.min(16,rows.length);i++){
    const head=headerMap(rows[i])
    if(head.name!==undefined && (head.day!==undefined || head.time!==undefined || head.period!==undefined)) {
      flatRows(rows,head,i,out,spans)
      return true
    }
  }
  return false
}
export function parseMatrix(rows,limit=20,spans={}) {
  const out=collector(limit)
  collectRows(rows,out,spans)
  return out.finish()
}
function csvRows(text,sep) {
  let current='',quoted=false,rows=[],row=[]
  for(let i=0;i<text.length;i++){
    const ch=text[i]
    if(ch==='"' && quoted && text[i+1]==='"'){current+='"';i++}
    else if(ch==='"' && (quoted || !current))quoted=!quoted
    else if(!quoted && (ch===sep||ch==='\n')) {
      row.push(current);current=''
      if(ch==='\n'){rows.push(row);row=[]}
    } else current+=ch
  }
  if(current||row.length)rows.push([...row,current])
  if(rows.length>3000||rows.some(r=>r.length>160))throw Error('表格过大，请只保留本学期课表')
  return rows
}
export function parseStructured(data,limit=20) {
  const out=collector(limit)
  if(data?.format==='kejiandao.table'){
    if(data.version!==1)throw Error('这份备份版本不支持，请检查应用版本')
    const t=data.table
    if(!t||!validDate(t.start)||monday(t.start)!==t.start||!validateSlots(t.slots)||!Number.isInteger(t.weeks)||t.weeks<1||t.weeks>40||!Array.isArray(t.courses)) throw Error('备份中的学期或节次信息不完整')
    // Backup records have a known structure. Avoid guesses, name filters and
    // de-duplication used for loosely formatted third-party spreadsheets.
    const courses=t.courses.map(raw=>raw&&canonicalCourse(raw))
    if(courses.some(c=>!c||c.to>t.slots.length||c.weeks.some(w=>w>t.weeks)))throw Error('备份有无效的课程或周次，请检查原文件')
    return {courses,warnings:[],settings:{school:clean(t.school,38),name:clean(t.name,36),start:t.start,weeks:t.weeks,slots:t.slots}}
  }
  const root=data
  const list=Array.isArray(root)?root:(root?.kbList||root?.data?.kbList||root?.courses||root?.data?.courses||root?.rows||root?.data||root?.items)
  if(!Array.isArray(list))throw Error('未找到课程列表，请选择教务课表或课间岛备份')
  if(list.length>800)throw Error('一个学期最多导入 800 条记录')
  if(Array.isArray(list[0]))return parseMatrix(list,limit)
  for(const item of list) {
    if(!item || typeof item!=='object'){out.skip();continue}
    const name=item.kcmc||item.name||item.courseName||item['课程名称']||item['课程']
    const day=item.xqj||item.day||item.weekday||item.weekDay||item['星期']
    const period=item.jcs||item.jc||item.period||item['节次']||
      (item.from?item.from+'-'+(item.to||item.from):item.startUnit?item.startUnit+'-'+(item.endUnit||item.startUnit):'')
    const weeks=item.zcd||item.weeks||item.weekStr||item.zc||item['周次']
    out.add({name,day,period,weeks,room:item.cdmc||item.jsmc||item.room||item.location||item['教室']||item['地点'],
      teacher:item.xm||item.jsxm||item.teacher||item['教师']||item['老师'],time:item.time,note:item.note,color:item.color,cardStyle:item.cardStyle})
  }
  return out.finish()
}
export function parseText(input,limit=20) {
  const source=String(input||'').replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').trim()
  if(!source)throw Error('请先粘贴课表内容')
  if(source.length>2500000)throw Error('内容过多，请只保留课表部分')
  if(/^[\[{]/.test(source)){
    let obj
    try{obj=JSON.parse(source)}catch{if(source.startsWith('{'))throw Error('JSON 格式不完整')}
    if(obj) return parseStructured(obj,limit)
  }
  const out=collector(limit)
  const sep=source.includes('\t')?'\t':source.includes('|')?'|':source.includes('，')&&!source.includes(',')?'，':','
  const rows=csvRows(source,sep)
  if(!collectRows(rows,out)) {
    for(const r of rows){
      if(r.length>=3 && parseDay(r[1]) && parsePeriod(r[2])) {
        out.add({name:r[0],day:r[1],period:r[2],weeks:r[3],room:r[4],teacher:r[5]})
        continue
      }
      const line=textOf(r.join(' ')).replace(/[;|]/g,' ')
      if(!line)continue
      const begin=line.match(/(?:周|星期|礼拜)\s*[一二三四五六日天1-7]/)
      if(!begin) {out.skip();continue}
      const name=line.slice(0,begin.index).trim(),after=line.slice(begin.index+begin[0].length).trim()
      const period=after.match(/^(?:第)?\s*(\d{1,2}(?:\s*[-,]\s*\d{1,2})*)\s*节?/)
      if(!period || !name){out.skip();continue}
      let rest=after.slice(period[0].length).trim()
      let weeks=weekExpression(rest) || rest.match(/^\d+(?:-\d+)?(?=\s|$)/)?.[0] || ''
      rest=rest.replace(weeks,'').replace(/^[\s,(){}:]+/,'').trim()
      const pieces=rest.split(/\s+/)
      const teacher=pieces.length>1 && /^[\u3400-\u9fff·]{2,7}$/.test(pieces[pieces.length-1])?pieces.pop():''
      out.add({name,day:begin[0],period:period[1],weeks,room:pieces.join(' '),teacher})
    }
  }
  return out.finish()
}
// Retain the academic term only. Other page titles and filenames may contain
// personal identifiers, so they must never become course or table names.
export function academicTerm(raw) {
  const s=normalize(raw).replace(/\s+/g,'')
  const m=s.match(/((?:19|20)\d\d)[-/]((?:19|20)\d\d)(?:(?:学年[度]?(?:第)?|[-/])([一二12春秋])(?!\d)(?:季)?(?:学期)?)/)
  if(!m || +m[1]<1990 || +m[2]!==+m[1]+1)return null
  return m[1]+'-'+m[2]+' 学年第'+('一1秋'.includes(m[3])?'1':'2')+'学期'
}
export function termTable(school,raw) {
  const term=academicTerm(raw)
  return term?newTable(school,term.endsWith('1学期')?term.slice(0,4)+'-09-01':term.slice(5,9)+'-03-01'):newTable(school)
}
export function tableFromResult(result,school,base) {
  if(!result?.courses?.length && !result?.settings) throw Error('没有识别到课程，请确认打开了整学期的个人课表，或改用文件导入')
  const courses=result.courses.map(c=>canonicalCourse(c)).filter(Boolean)
  if(courses.length!==result.courses.length)throw Error('课程中有无效的数据，请先检查周次和节次')
  const t={...termTable(school,result.term),...(base||{}),...result.settings,courses,demo:false}
  t.weeks=Math.max(t.weeks,...courses.map(c=>Math.max(...c.weeks)))
  const maxSlot=Math.max(1,...courses.map(c=>c.to))
  t.slots=extendSlots(t.slots,maxSlot)
  if(t.slots.length<maxSlot) {
    const step=Math.floor(900/maxSlot)
    const fmt=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
    t.slots=allWeeks(maxSlot).map(n=>[fmt(450+(n-1)*step),fmt(450+n*step-5)])
    result.warnings.push('课表节数较多，已自动分配作息，请按学校时间修改')
  }
  return t
}
export const sampleText='课程名称,星期,节次,周次,教室,教师\n高等数学,周一,1-2,1-16周,教一302,陈老师\n大学英语,周三,3-4,1-15周(单),外语205,王老师\n数字电路,周五,5-6,2-16周(双),实验301,林老师'

