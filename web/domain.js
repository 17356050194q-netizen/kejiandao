import {anyItem} from './school-compat.js'

// Calendar math uses local dates at noon. Taking daylight saving into account
// keeps Monday stable even after a timezone change.
export const days = ['一','二','三','四','五','六','日']
export const pad = n => String(n).padStart(2,'0')
export const clamp = (n,min,max) => Math.max(min,Math.min(max,Number(n) || 0))
export const int = (x,min,max) => Math.round(clamp(x,min,max))
export const clean = (text, len=80) => typeof text === 'string' || typeof text === 'number'
  ? String(text).replace(/[\u0000-\u001F\u007F\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,len) : ''
export const uid = () => Date.now().toString(36)+Math.random().toString(36).slice(2,10)
export const asDate = d => d instanceof Date ? new Date(d) : new Date(d+'T12:00:00')
export function isoDay(d=new Date()) {
  const a=asDate(d)
  return [a.getFullYear(),pad(a.getMonth()+1),pad(a.getDate())].join('-')
}
export const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && isoDay(s)===s && s>='1990-01-01' && s<='2100-12-31'
export const weekday = d => (asDate(d).getDay()+6)%7+1
export function shift(d,count) {
  const a=asDate(d)
  a.setDate(a.getDate()+count)
  return isoDay(a)
}
export const monday = d => shift(d,1-weekday(d))
export const dayDiff = (a,b) => Math.round((asDate(isoDay(a))-asDate(isoDay(b)))/86400000)
export const weekOf = (t,d=isoDay()) => Math.floor(dayDiff(d,t.start)/7)+1
export const dateOf = (t,w,day=1) => shift(t.start,7*(w-1)+day-1)
export const dateLabel = d => `${+d.slice(5,7)}月${+d.slice(8)}日`
export const shortDay = d => `${+d.slice(5,7)}.${d.slice(8)}`
export const allWeeks = n => Array.from({length:n},(_,i)=>i+1)
export const minutes = hm => +hm.slice(0,2)*60+(+hm.slice(3))
export const hhmm = m => pad(Math.floor(m/60))+':'+pad(m%60)
export const DEFAULT_SLOTS = [
  ['08:00','08:45'],['08:55','09:40'],['10:00','10:45'],['10:55','11:40'],
  ['14:00','14:45'],['14:55','15:40'],['16:00','16:45'],['16:55','17:40'],
  ['19:00','19:45'],['19:55','20:40'],['20:50','21:35'],['21:45','22:30']
]
export function validateSlots(slots) {
  return Array.isArray(slots) && slots.length>=1 && slots.length<=18 && slots.every((s,i) =>
    Array.isArray(s) && s.length===2 && s.every(v=>typeof v==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)) &&
    s[0]<s[1] && (!i || slots[i-1][1]<=s[0]))
}
export function extendSlots(slots,n) {
  const arr=slots.map(s=>[...s])
  while(arr.length<n && arr.length<18){
    const end=arr.length ? minutes(arr[arr.length-1][1]) : 0
    if(DEFAULT_SLOTS[arr.length] && minutes(DEFAULT_SLOTS[arr.length][0])>=end) {
      arr.push(DEFAULT_SLOTS[arr.length].slice())
    } else {
      if(end+50>=1440) break
      arr.push([hhmm(end+5),hhmm(end+50)])
    }
  }
  return arr
}
export function weeksText(weeks) {
  if(!weeks?.length) return '未选周次'
  const arr=[...new Set(weeks)].sort((a,b)=>a-b)
  if(arr.length>2 && arr.every((n,i)=> !i || n===arr[i-1]+2))
    return `${arr[0]}–${arr[arr.length-1]}周${arr[0]%2?'（单）':'（双）'}`
  let runs=[],lo=arr[0],hi=lo
  for(const n of arr.slice(1)){
    if(n===hi+1) hi=n
    else {runs.push(lo===hi?lo:lo+'–'+hi);lo=hi=n}
  }
  runs.push(lo===hi?lo:lo+'–'+hi)
  return runs.join('、')+'周'
}
export const periodText = c => `${c.from}${c.to===c.from?'':'–'+c.to}节`
export const timeText = (t,c) => `${t.slots[c.from-1]?.[0] || '?'}–${t.slots[c.to-1]?.[1] || '?'}`
export const matches = (c,w,day) => (!day || c.day===day) && c.weeks.includes(w)
export function activeDay(table,d) {
  let w=weekOf(table,d)
  return table.courses.filter(c=>matches(c,w,weekday(d))).sort((a,b)=>a.from-b.from||a.to-b.to)
}
export function intersects(a,b) {
  return a.id!==b.id && a.day===b.day && a.from<=b.to && a.to>=b.from &&
    a.weeks.some(w=>b.weeks.includes(w))
}
export function conflicts(courses) {
  return courses.filter((a,i)=>courses.slice(i+1).some(b=>intersects(a,b))).length
}
// Overlapping meetings form one tappable stack, so no course can be hidden
// behind an unrelated card on a narrow screen.
export function blocksFor(list,w,day) {
  const result=[]
  for (const c of list.filter(c=>matches(c,w,day)).sort((a,b)=>a.from-b.from || a.to-b.to)) {
    const last=result[result.length-1]
    if (last && last.to>=c.from) {
      last.items.push(c)
      last.to=Math.max(last.to,c.to)
    } else result.push({from:c.from,to:c.to,items:[c]})
  }
  return result
}
export function canonicalCourse(raw) {
  const name=clean(raw.name,64), day=Number(raw.day),from=Number(raw.from),to=Number(raw.to)
  const weeks=Array.isArray(raw.weeks) ? [...new Set(raw.weeks.map(Number))].sort((a,b)=>a-b) : []
  if(!name || !Number.isInteger(day)||!Number.isInteger(from)||!Number.isInteger(to)||day<1||day>7||from<1||to<from||to>18||
    !weeks.length || anyItem(weeks,n=>!Number.isInteger(n)||n<1||n>40)) return null
  return {
    id:uid(),name,day,from,to,weeks,room:clean(raw.room,60),teacher:clean(raw.teacher,45),
    note:clean(raw.note,280),color:raw.color==null ? null : int(raw.color,0,7),
    cardStyle:['pixel','tape','stripe','soft'].includes(raw.cardStyle)?raw.cardStyle:'auto'
  }
}
export function dedupe(list) {
  const unique=new Map(),colors=new Map()
  for(const c of list) {
    const k=JSON.stringify([c.name,c.room,c.teacher,c.day,c.from,c.to,c.note||''])
    if(!colors.has(c.name)) colors.set(c.name,c.color ?? colors.size%8)
    if(!unique.has(k)) unique.set(k,{...c,color:c.color??colors.get(c.name),weeks:[...c.weeks]})
    else {
      const original=unique.get(k)
      original.weeks=[...new Set([...original.weeks,...c.weeks])].sort((a,b)=>a-b)
    }
  }
  return [...unique.values()]
}
// 2026–27 版教学周历，春季第一周周一为 2 月 22 日（2 月 23 日上课）。
// https://jwc.ncpu.edu.cn/xinwenzhongxin/gundongxinwen/html.php?c-4439.html
export const campusTerms=[
  {name:'2026 年秋季学期',start:'2026-08-31',weeks:19},
  {name:'2027 年春季学期',start:'2027-02-22',weeks:19}
]
export function newTable(school='',date=isoDay()) {
  const y=asDate(date).getFullYear(), m=asDate(date).getMonth()+1
  const fall=m>=8 || m===1
  const year=m===1?y-1:y
  const start=monday(`${year}-${fall?'09':'03'}-01`)
  const preset=school==='南昌工学院'&&date>='2026-08-01'&&date<'2027-08-01'?campusTerms[date<'2027-02-01'?0:1]:null
  return {id:uid(),name:`${year} 年${fall?'秋':'春'}季学期`,school,start,weeks:20,slots:DEFAULT_SLOTS.slice(0,10).map(s=>[...s]),courses:[],demo:false,...preset}
}
export function demoTable(campus=false,date=isoDay()) {
  const t=newTable(campus?'南昌工学院':'',date)
  let week=weekOf(t,date)
  if(week<1 || week>18) { t.start=shift(monday(date),-35); week=6 }
  t.demo=true
  t.name='示例课表'
  const meetings=[
    ['高等数学','教一 302','陈老师',1,1,2,0],['大学英语','外语 205','王老师',1,3,4,1],
    ['程序设计','实训 305','李老师',1,5,6,2],['大学物理','教二 206','刘老师',2,3,4,3],
    ['体育','田径场','许老师',2,7,8,4],['离散数学','教三 108','谢老师',2,5,6,5],
    ['高等数学','教一 302','陈老师',3,1,2,0],['艺术鉴赏','艺楼 101','吴老师',3,5,6,6],
    ['数据结构','实训 206','孙老师',3,7,8,7],['大学英语','外语 205','王老师',4,1,2,1],
    ['程序设计','实训 305','李老师',4,3,4,2],['大学物理','教二 206','刘老师',4,7,8,3],
    ['数据结构','实训 206','孙老师',5,3,4,7],['形势与政策','教三 204','张老师',5,5,6,5],
    ['摄影基础','艺楼 201','吴老师',6,3,4,6],['线性代数','教二 306','周老师',2,9,10,0]
  ]
  t.courses=meetings.map(([name,room,teacher,day,from,to,color],i)=>canonicalCourse({
    name,room,teacher,day,from,to,color,
    weeks:allWeeks(18).filter(w=>i===14 || i===13 ? w%2===week%2 : true)
  }))
  return t
}
export function initialState(campus=false) {
  const t=demoTable(campus)
  return {schema:1,tables:[t],active:t.id,tasks:[],skins:[],theme:'pixel',recent:[],
    prefs:{weekends:true,compact:false,showTeacher:false,widgetOpacity:92,widgetSchool:true,
      reminder:0,hideFinished:false,widgetArt:true}}
}
export function validState(v) {
  return v?.schema===1 && Array.isArray(v.tables) && v.tables.some(t=>t.id===v.active) &&
    v.tables.every(t=>validDate(t.start)&&validateSlots(t.slots)&&Array.isArray(t.courses))&&
    Array.isArray(v.tasks) && Array.isArray(v.skins) && !!v.prefs
}
export function calendarFile(t,minutesBefore=0) {
  const escape=s=>String(s||'').replace(/\\/g,'\\\\').replace(/[\n\r]+/g,'\\n').replace(/[,;]/g,a=>'\\'+a)
  const stamp=new Date().toISOString().replace(/[:-]/g,'').replace(/\.\d+Z/,'Z')
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Kejiandao//Timetable 1.0//ZH','CALSCALE:GREGORIAN','X-WR-CALNAME:'+escape(t.name)]
  for(const c of t.courses) for(const w of c.weeks) {
    const day=dateOf(t,w,c.day).replace(/-/g,'')+'T'
    lines.push('BEGIN:VEVENT',`UID:${c.id}-${w}@kejiandao.local`,'DTSTAMP:'+stamp,
      'DTSTART:'+day+t.slots[c.from-1][0].replace(':','')+'00','DTEND:'+day+t.slots[c.to-1][1].replace(':','')+'00',
      'SUMMARY:'+escape(c.name),'LOCATION:'+escape(c.room),'DESCRIPTION:'+escape([c.teacher,c.note].filter(Boolean).join(' ')))
    if(minutesBefore>0)lines.push('BEGIN:VALARM','TRIGGER:-PT'+int(minutesBefore,1,120)+'M','ACTION:DISPLAY','DESCRIPTION:'+escape(c.name),'END:VALARM')
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(line=>{
    let size=0,s=''
    for(const ch of line) {
      const n=new TextEncoder().encode(ch).length
      if(size+n>75){s+='\r\n ';size=1}
      s+=ch;size+=n
    }
    return s
  }).join('\r\n')+'\r\n'
}

