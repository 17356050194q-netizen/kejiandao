import {render} from 'preact'
import {useState,useRef,useEffect,useLayoutEffect,useMemo} from 'preact/hooks'
import {CalendarDays, ListChecks, Shirt, Settings, X} from 'lucide-preact'
import {initialState,weekOf,isoDay,uid,int,weekday,validDate,canonicalCourse} from './domain.js'
import {native,campus,load,save,exportFile,appName,skinPreview,setTop,tap} from './platform.js'
import {skinOf,skinVars,skinTokens,luminance} from './skins.js'
import {AppContext,Confirm} from './shared.jsx'
import {Guide} from './guide.jsx'
import {Labels} from './cards.jsx'
import {Schedule,WeekPicker,DayView,SearchCourses,Details,Conflicts,CourseEditor,AddMenu} from './schedule.jsx'
import {Imports,Schools,PortalInfo,TextImport,Review,ChooseSheet,IncomingPdf} from './import.jsx'
import {academicTerm} from './importer.js'
import {Looks,SkinEditor,WidgetEditor,TryOn} from './looks.jsx'
import {Tasks,TaskEdit,Preferences,Tables,Term,Slots,Reminder,About,Backup,CalendarExport} from './more.jsx'
import './style.css'

const init=load()
const tabItems=[['week','课表',CalendarDays],['tasks','待办',ListChecks],['looks','换肤',Shirt],['settings','设置',Settings]]
const sheets={guide:Guide,labels:Labels,week:WeekPicker,day:DayView,search:SearchCourses,details:Details,overlap:Conflicts,course:CourseEditor,add:AddMenu,
  imports:Imports,incoming:IncomingPdf,schools:Schools,portal:PortalInfo,text:TextImport,review:Review,chooseSheet:ChooseSheet,confirm:Confirm,
  skin:SkinEditor,tryOn:TryOn,widget:WidgetEditor,task:TaskEdit,tables:Tables,term:Term,slots:Slots,reminder:Reminder,about:About,backup:Backup,calendar:CalendarExport}
const current=t=>int(weekOf(t),1,t.weeks)
function PixelIcon({id,active}){
  // Pixel-sized foreground and single-stroke outlines, drawn at 24px.
  const fill=active?'var(--accent)':'currentColor'
  return <svg aria-hidden="true" class="pixel-icon" width="24" height="24" viewBox="0 0 24 24" shape-rendering="crispEdges">
    {id==='week'&&<>
      <path fill={fill} fill-rule="evenodd" d="M6 1h2v3h8V1h2v3h3v2h2v14h-2v2H3v-2H1V6h2V4h3zM3 6v14h18V6z"/>
      <path fill={active?'#7dcefa':fill} d="M3 7h18v2H3z"/><path fill={fill} d="M6 11h3v3H6zm5 0h3v3h-3zm5 0h2v3h-2zM6 16h3v2H6zm5 0h3v2h-3z"/>
    </>}
    {id==='tasks'&&<>
      <path fill={fill} fill-rule="evenodd" d="M8 1h8v2h4v2h2v15h-2v2H4v-2H2V5h2V3h4zM4 5v15h16V5h-3v2H7V5zM9 3v2h6V3z"/>
      <path fill={active?'#26ae87':fill} d="M6 12h2v2h2v2h2v-2h2v-2h2v-2h2v3h-2v2h-2v2h-2v1h-3v-2H7v-2H6z"/>
    </>}
    {id==='looks'&&<>
      <path fill={fill} fill-rule="evenodd" d="M6 2h4v2h4V2h4v2h3v2h2v6h-2v2h-3v8H6v-8H3v-2H1V6h2V4h3zM7 4v2H4v2H3v3h4V9h1v11h8V9h1v2h4V8h-1V6h-3V4h-1v2H8V4z"/>
      <path fill={active?'#f88391':fill} d="M9 11h2v1h2v-1h2v3h-1v1h-1v1h-2v-1h-1v-1H9z"/>
    </>}
    {id==='settings'&&<>
      <path fill={fill} fill-rule="evenodd" d="M9 1h6v3h3V3h2v2h2v3h-2v2h3v5h-3v2h2v2h-2v2h-3v-2h-2v4H9v-4H7v2H4v-2H2v-2h2v-2H1v-5h3V8H2V5h2V3h2v1h3zM11 3v3H6v1h1v5H3v1h4v5h1v-1h3v4h2v-4h3v1h1v-5h4v-1h-4V7h1V6h-5V3z"/>
      <path fill={fill} fill-rule="evenodd" d="M10 8h4v1h2v6h-2v1h-4v-1H8V9h2zm0 2v4h4v-4z"/>
    </>}
  </svg>
}
function App(){
  const [state,setState]=useState(init.state),currentState=useRef(state)
  const t=state.tables.find(x=>x.id===state.active)
  const [week,setWeek]=useState(()=>current(t)),[now,setNow]=useState(new Date())
  const [tab,setTab]=useState('week'),[stack,setStack]=useState([])
  const [toast,setToast]=useState(''),[broken,setBroken]=useState(!!init.readError)
  const timer=useRef(),clockDate=useRef(isoDay())
  const today=isoDay(now),thisWeek=weekOf(t,today)
  const skin=useMemo(()=>skinPreview(skinOf(state)),[state.skins,state.theme])
  const tokens=useMemo(()=>skinTokens(skin),[skin])
  function notice(text,ms=2650){
    clearTimeout(timer.current);setToast(text);timer.current=setTimeout(()=>setToast(''),ms)
  }
  function update(fn){
    const prev=currentState.current
    const next=typeof fn==='function'?fn(prev):{...prev,...fn}
    if(broken || !save(next)){notice('未保存，请检查可用存储空间',4200);return false}
    currentState.current=next;setState(next);return true
  }
  const pref=values=>update(s=>({...s,prefs:{...s.prefs,...values}}))
  function patchTable(values){
    return update(s=>({...s,tables:s.tables.map(x=>x.id===t.id?{...x,...values}:x)}))
  }
  function setData(next,active,notify,previewWeek){
    if(!update(next))return false
    setWeek(previewWeek||current(active));setTab('week');clear()
    if(notify)notice(notify)
    return true
  }
  function selectTable(id){
    const target=state.tables.find(a=>a.id===id)
    if(target)setData({...state,active:id},target,'已切换到'+target.name)
  }
  function push(type,p={}){
    const row={type,p,key:uid()}
    setStack(v=>[...v,row])
  }
  function replace(type,p={}){
    const row={type,p,key:uid()}
    setStack(v=>[...v.slice(0,-1),row])
  }
  const pop=()=>setStack(v=>v.slice(0,-1))
  const clear=()=>setStack([])
  function back(){
    if(stack.length){pop();return true}
    if(tab!=='week'){setTab('week');return true}
    if(week!==current(t)){setWeek(current(t));return true}
    return false
  }
  function openDay(day,course) {
    if(!validDate(day))return
    const n=weekOf(t,day)
    setTab('week');clear()
    if(n>=1&&n<=t.weeks)setWeek(n)
    const item=t.courses.find(c=>c.id===course && c.weeks.includes(n) && c.day===weekday(day))
    if(item)push('details',{course:item,date:day})
    else if(day!==today)push('day',{date:day})
    else setWeek(current(t))
  }
  const notifyHandler=useRef(()=>{})
  function tick(){
    const next=isoDay()
    if(next!==clockDate.current){
      if(week===int(weekOf(t,clockDate.current),1,t.weeks))setWeek(current(t))
      clockDate.current=next
    }
    setNow(new Date())
  }
  function event(name,data){
    if(name==='insets'){setTop(data);return}
    if(['pin','resume','calendar','export'].includes(name))window.dispatchEvent(new CustomEvent('island:'+name,{detail:data}))
    if(name==='calendar'&&!stack.some(entry=>entry.type==='calendar')){
      try{notice(JSON.parse(data).message,4200)}catch{}
    }
    if(name==='toast')notice(data)
    if(name==='resume')tick()
    if(name==='notify')notifyHandler.current(data==='yes')
    try{
      if(name==='open'){const obj=JSON.parse(data);openDay(obj.day,obj.course)}
      if(name==='portal'){
        const p=JSON.parse(data)
        if(p.chooseFile){clear();push('imports');return}
        if(p.pdf||p.pdfError){
          push('incoming',{token:p.pdf,error:p.pdfError,school:p.school,site:p.url?{name:p.school,url:p.url}:null})
          return
        }
        const courses=p.courses.map(c=>canonicalCourse(c)).filter(Boolean)
        if(!courses.length)throw Error()
        push('review',{result:{courses,term:academicTerm(p.term),warnings:Array.isArray(p.warnings)?p.warnings.filter(s=>typeof s==='string').slice(0,10).map(s=>s.slice(0,120)):[]},school:p.school,site:{name:p.school,url:p.url}})
      }
    }catch{notice('课表未能读取，请重新打开个人课表再试')}
  }
  useLayoutEffect(()=>{window.kjd={on:event,back}})
  useEffect(()=>{
    document.title=appName
    const id=setInterval(()=>{window.kjd.on('resume','')},30000)
    const keys=e=>{if(e.key==='Escape')window.kjd.back()}
    window.addEventListener('keydown',keys)
    return ()=>{clearInterval(id);window.removeEventListener('keydown',keys)}
  },[])
  useLayoutEffect(()=>{
    native?.systemBars(tab==='week'&&skin.art!=='photo'?luminance(tokens.sky)<.3:tokens.dark,tokens.surface)
    document.body.style.backgroundColor=tokens.surface
  },[skin,tab])
  const ctx={state,update,t,week,setWeek,now,thisWeek,today,tab,setTab,tokens,skin,notice,push,pop,clear,replace,selectTable,patchTable,pref,setData,notifyHandler}
  const Page={week:Schedule,tasks:Tasks,looks:Looks,settings:Preferences}[tab]
  return <AppContext.Provider value={ctx}><main class={'app art-'+skin.art+(tokens.dark?' dark':'')+(state.prefs.compact?' compact':'')} style={skinVars(skin)}>
    <div class="mainview" inert={stack.length?'':undefined}><Page key={tab}/></div>
    <nav class="navbar" aria-label="主导航">
      {tabItems.map(([key,label,Icon])=><button key={key} class={'tab '+(tab===key?'active':'')} aria-current={tab===key?'page':undefined}
        onClick={()=>{tap();if(tab===key && key==='week')setWeek(current(t));setTab(key)}}>
        <span>{['pixel','night'].includes(skin.art)?<PixelIcon id={key} active={key===tab}/>:<Icon size={23}/>}
          {key==='tasks'&&state.tasks.some(task=>!task.done&&task.due<=today)&&<i class="ping"/>}</span>{label}
      </button>)}
    </nav>
    {stack.map((sheet,i)=>{
      const Panel=sheets[sheet.type]
      return <div key={sheet.key} class="layer" hidden={i!==stack.length-1}><Panel {...sheet.p}/></div>
    })}
    {broken&&<div class="veil"><section class="sheet recovery"><h2>本地课表暂时无法读取</h2><p>为了保护原始数据，应用已暂停写入。可先导出原文件，再重新初始化。</p>
      {init.raw&&<button class="secondary" onClick={()=>exportFile('原始数据.json',init.raw)}>导出原始数据</button>}
      <button class="primary" onClick={()=>{if(!confirm('确定重建本机课表？请先备份原始数据。'))return
        const next=initialState(campus)
        if(save(next)){currentState.current=next;setState(next);setBroken(false)}else notice('存储空间不足')}}>重建课表</button>
    </section></div>}
    {toast&&<button class="toast" role="status" onClick={()=>setToast('')}>{toast}</button>}
  </main></AppContext.Provider>
}
render(<App/>,document.getElementById('app'))

