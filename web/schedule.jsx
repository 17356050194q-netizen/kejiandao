import {useState,useRef,useEffect,useLayoutEffect} from 'preact/hooks'
import {ChevronDown, ChevronLeft, ChevronRight, Plus, Download, PenLine, Search, BookOpen, ArrowDownToLine, MapPin, Clock3, CalendarDays, GraduationCap, Check, Copy, History, AlarmClock, CalendarPlus, Ellipsis, Trash2, Sun, Moon, ListChecks, RotateCcw, ArrowRightLeft, BookMarked, UserRound, NotebookPen} from 'lucide-preact'
import {useApp,Sheet,Row,Selector,Field,TextEntry,Note,Blank,Palette,CourseRow,IconButton,Section,Tabs,Cat} from './shared.jsx'
import {artStyle,cardVars,alpha,isPhoto,styleFor,cardStyles} from './skins.js'
import {Motif} from './cards.jsx'
import {isoDay,dateLabel,dateOf,weekOf,weekday,shortDay,days,allWeeks,blocksFor,periodText,weeksText,timeText,minutes,activeDay,shift,asDate,canonicalCourse,int,intersects,uid,clean,newTable} from './domain.js'
import {native,campus,copy,appName,tap} from './platform.js'
import {PictureInPicture2} from 'lucide-preact'
import {widgetStatus} from './widget-help.js'

function WidgetButton(){
  const {push}=useApp()
  const [linked,setLinked]=useState(()=>widgetStatus(native).ids.length>0)
  useEffect(()=>{
    const refresh=()=>setLinked(widgetStatus(native).ids.length>0)
    window.addEventListener('island:resume',refresh)
    window.addEventListener('island:widgetAdded',refresh)
    return ()=>{
      window.removeEventListener('island:resume',refresh)
      window.removeEventListener('island:widgetAdded',refresh)
    }
  },[])
  return <button class="quick-widget" onClick={()=>{tap();push('widget',{quick:!linked})}}>
    <PictureInPicture2 size={16}/>{linked?'桌面组件':'添加到桌面'}
  </button>
}

function catHint(t,today,now) {
  const mins=now.getHours()*60+now.getMinutes()
  const fmt=n=>n>=60?Math.floor(n/60)+' 小时'+(n%60?' '+n%60+' 分钟':''):n+' 分钟'
  for(const c of activeDay(t,today)){
    const [begin,end]=[minutes(t.slots[c.from-1][0]),minutes(t.slots[c.to-1][1])]
    if(mins<begin)return `还有 ${fmt(begin-mins)}上${c.name}${c.room?' · '+c.room:''}`
    if(mins<end)return `${c.name}上课中 · 还有 ${fmt(end-mins)}下课`
  }
  const tom=activeDay(t,shift(today,1))[0]
  if(tom)return `明早第一节 ${t.slots[tom.from-1][0]} · ${tom.name}`.replace('明早',tom.from>4?'明天':'明早')
  const lines=['今天的空闲，留一点给喜欢的事吧。','这一刻适合晒太阳，也适合发呆。','下一站，去图书馆还是去吃点心？']
  return lines[Math.floor(Math.random()*lines.length)]
}
function Header({outside,backToday}){
  const {state,t,skin,tokens,week,thisWeek,push,now,today,notice}=useApp()
  const [bounce,setBounce]=useState(false)
  const start=dateOf(t,week),end=dateOf(t,week,7)
  const photo=isPhoto(skin),full=photo&&skin.placement==='full'
  const title=t.school||t.name
  return <header class={'hero hero-'+skin.art+' '+(photo?'photo ':'')+(tokens.dark?'low-light ':'')+(full?'full':'')} style={{backgroundColor:full?'transparent':tokens.sky}}>
    {!full&&<div class="hero-scene" style={artStyle(skin)}/>}
    {skin.art==='paper'&&<div class="paper-lines"/>}
    {photo&&<div class="hero-mask" style={{background:`linear-gradient(100deg, ${alpha(tokens.surface,.94)} 0%, ${alpha(tokens.surface,.68)} 37%, ${alpha(tokens.surface,.04)} 78%),linear-gradient(180deg,${alpha(tokens.surface,.52)},transparent 55%)`}}/>}
    <div class="hero-toolbar">
      <button class={'identity'+(t.demo&&t.school?' has-demo':'')} onClick={()=>push('tables')} aria-label="切换课表">
        <img src="images/cat.webp" alt=""/><b>{title}</b>
        {t.demo&&t.school&&<small>示例</small>}<ChevronDown size={15} strokeWidth={2.6}/>
      </button>
      <div class="hero-actions">
        <WidgetButton/>
        <button class="quick-import" aria-label="导入课表" onClick={()=>push('imports')}><ArrowDownToLine size={17} strokeWidth={2.25}/><span>导入<span class="import-subject">课表</span></span></button>
        <IconButton icon={Plus} size={23} title="添加" onClick={()=>push('add')}/>
      </div>
    </div>
    <div class="week-title">
      <button class="week-trigger" onClick={()=>push('week')} aria-label="选择教学周">
        <strong>第<span>{week}</span>周</strong><ChevronDown size={19} strokeWidth={2.8}/>
      </button>
      {thisWeek!==week&&!outside&&<button class="return" onClick={backToday}>回本周</button>}
    </div>
    <button class="date-range" onClick={()=>push(outside?'term':'week')}>
      {outside?(thisWeek<1?'学期未开始 · 修改日期':'学期已结束 · 修改日期'):`${dateLabel(start)} – ${dateLabel(end)}`}
    </button>
    <button class={'cat-hotspot '+(bounce?'bounce':'')} aria-label="查看下一节课" onClick={()=>{
      tap();setBounce(true);setTimeout(()=>setBounce(false),720);notice(catHint(t,today,now),3800)
    }}>{bounce&&<span class="pop-heart">♥</span>}{skin.art==='paper'&&<Cat/>}</button>
  </header>
}
function DayColumn({day,pos,realDay,top,slotHeight,divider}){
  const {t,week,tokens,state,push,skin}=useApp()
  const press=useRef(null)
  const list=blocksFor(t.courses,week,day)
  const open=period=>{tap();push('course',{initial:{day,from:period,to:Math.min(t.slots.length,period+1)}})}
  function cancel(){clearTimeout(press.current)}
  useEffect(()=>cancel,[])
  return <div class={'day-column '+(realDay?'is-today':'')} style={{gridColumn:pos}}>
    {t.slots.map((slot,i)=><button type="button" key={i} aria-label={`周${days[day-1]}第${i+1}节添加课程`}
      style={{top:top(i+1)+'px',height:slotHeight+'px'}} class="cell-open"
      onPointerDown={()=>{cancel();press.current=setTimeout(()=>open(i+1),520)}}
      onPointerUp={cancel} onPointerCancel={cancel} onPointerLeave={cancel}
      onContextMenu={e=>e.preventDefault()} onClick={e=>{if(e.detail===0)open(i+1)}}
      onDblClick={()=>open(i+1)}/>)}
    {list.map(b=>{
      const c=b.items[0],len=b.to-b.from+1,many=b.items.length>1
      const height=top(b.to)+slotHeight-top(b.from)-5
      const room=c.room.replace(/^([^\s]{1,3})\s+([A-Za-z]?\d{2,4})$/,'$1\n$2')
      const style=styleFor(skin,state.prefs,c)
      return <button key={c.id} class={'lesson card-'+style+' '+(len===1?'single ':'')+(many?'collision ':'')+(height<93?'short':'')}
        style={{...cardVars(tokens.cards[c.color||0]),top:top(b.from)+2+'px',height:height+'px'}}
        aria-label={`周${days[c.day-1]} ${periodText(c)} ${c.name} ${c.room}${many?' 等'+b.items.length+'门课':''}`}
        onClick={()=>{
          const date=dateOf(t,week,day)
          if(many)push('overlap',{items:b.items,date})
          else push('details',{course:c,date})
        }}>
          <strong>{c.name}</strong>
          {style==='pixel'&&height>104&&!state.prefs.showTeacher&&c.name.length<=6&&c.room.length<10&&<Motif color={c.color||0}/>}
          {many?<span class="more-classes">共{b.items.length}门</span>:<>
            {c.room&&height>60&&<span class="location">{room}</span>}
            {state.prefs.showTeacher&&c.teacher&&height>=96&&<span class="location teacher">{c.teacher}</span>}
          </>}
      </button>
    })}
  </div>
}
export function Schedule(){
  const {state,t,week,setWeek,tokens,skin,thisWeek,today,push,notice,now}=useApp()
  const gridRef=useRef(null),touch=useRef(null),[height,setHeight]=useState(510)
  const outside=thisWeek<1||thisWeek>t.weeks
  const weekends=state.prefs.weekends || t.courses.some(c=>c.day>=6&&c.weeks.includes(week))
  const count=weekends?7:5
  const full=isPhoto(skin)&&skin.placement==='full'
  const row=state.prefs.compact?int((height-45)/t.slots.length,43,66):int((height-26)/Math.min(8,t.slots.length),55,79)
  const breaks=t.slots.map((s,i)=>i>0?minutes(s[0])-minutes(t.slots[i-1][1]):0)
  const divider=i=>i>=1&&breaks[i]>=45?state.prefs.compact?15:23:0
  const top=period=>(period-1)*row+breaks.slice(0,period).reduce((n,b,i)=>n+divider(i),0)
  const end=top(t.slots.length)+row
  const noCourses=!t.courses.some(c=>c.weeks.includes(week))
  const near=noCourses?allWeeks(t.weeks).filter(w=>t.courses.some(c=>c.weeks.includes(w))).sort((a,b)=>Math.abs(a-week)-Math.abs(b-week))[0]:0
  const start=dateOf(t,week),isCurrent=week===thisWeek
  const todayIndex=weekday(today)
  const currentSlot=isCurrent?t.slots.findIndex(s=>minutes(s[0])<=now.getHours()*60+now.getMinutes()&&minutes(s[1])>now.getHours()*60+now.getMinutes()):-1
  const goBack=()=>setWeek(int(thisWeek,1,t.weeks))
  useLayoutEffect(()=>{
    const el=gridRef.current
    if(!el)return
    function measure(){if(el.clientHeight)setHeight(el.clientHeight)}
    measure()
    if(window.ResizeObserver){
      const r=new ResizeObserver(measure);r.observe(el);return ()=>r.disconnect()
    }
    window.addEventListener('resize',measure)
    return ()=>window.removeEventListener('resize',measure)
  },[t.id,t.courses.length])
  useEffect(()=>{if(gridRef.current)gridRef.current.scrollTop=0},[week,t.id])
  function swipe(e){
    const pos=touch.current
    if(!pos||Date.now()-pos.time>650)return
    touch.current=null
    const dx=e.changedTouches[0].clientX-pos.x,dy=e.changedTouches[0].clientY-pos.y
    if(Math.abs(dx)<48||Math.abs(dx)<1.7*Math.abs(dy))return
    const next=week+(dx<0?1:-1)
    if(next<1||next>t.weeks)notice(next<1?'已经是第一周':'已经是最后一周')
    else {tap();setWeek(next)}
  }
  return <div class={'schedule '+(weekends?'seven':'five')+(full?' custom-bg':'')} style={{'--days':count,'--row':row+'px'}}>
    {full&&<div class="wallpaper" style={artStyle(skin)}/>}
    <Header outside={outside} backToday={goBack}/>
    <div class="board" style={full?{backgroundColor:alpha(tokens.surface,skin.opacity/100)}:{}}
      onTouchStart={e=>{touch.current=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY,time:Date.now()}:null}}
      onTouchEnd={swipe}>
      <div class="weekdays grid-layout">
        <button class="month" aria-label="搜索课程" onClick={()=>push('search')}><span>{+start.slice(5,7)}月</span><Search size={16} strokeWidth={2.2}/></button>
        {allWeeks(count).map(d=>{
          const date=dateOf(t,week,d)
          return <button key={d} class={'weekday '+(today===date?'today ':'')+(d>5?'weekend':'')} aria-label={dateLabel(date)+' 周'+days[d-1]} onClick={()=>push('day',{date})}>
            <span>{days[d-1]}</span><b>{+date.slice(8)}</b>
          </button>
        })}
      </div>
      <div ref={gridRef} class="grid-scroll">
        {!t.courses.length?<Blank title="这张课表还是空的" sub="登录教务系统导入，或手动添加课程"><button class="primary" onClick={()=>push('imports')}>导入课表</button><button class="text-action" onClick={()=>push('course')}>手动添加</button></Blank>:<>
          {noCourses&&<div class="vacation"><Cat/><span>第 {week} 周暂时没有课</span>{near?<button onClick={()=>setWeek(near)}>查看第 {near} 周</button>:<button onClick={()=>push('course')}>添加</button>}</div>}
          <div key={week} class="grid-body grid-layout" style={{height:end+'px'}}>
            <div class="periods">
              {t.slots.map((s,i)=><button key={i} class={'period '+(currentSlot===i?'current':'')} style={{top:top(i+1)+'px',height:row+'px'}} onClick={()=>push('slots')}>
                <b>{i+1}</b><span>{s[0]}</span>{!state.prefs.compact&&<span>{s[1]}</span>}
              </button>)}
            </div>
            {allWeeks(count).map(d=><DayColumn key={d} day={d} pos={d+1} top={top} slotHeight={row} realDay={isCurrent&&todayIndex===d} divider={divider}/>)}
            {breaks.map((n,i)=>divider(i)>0&&<div key={i} class="break" style={{top:top(i+1)-divider(i)+'px',height:divider(i)+'px'}}>
              <i/>{minutes(t.slots[i][0])<17*60?<Sun size={13}/>:<Moon size={12}/>}
              <span>{minutes(t.slots[i][0])<17*60?'午休':'晚间'}</span><i/>
            </div>)}
          </div>
          <div class="grid-end"><button onClick={()=>push('slots')}>编辑作息</button><span>长按空白格快速加课</span></div>
        </>}
      </div>
    </div>
  </div>
}
export function WeekPicker(){
  const {week,setWeek,t,thisWeek,pop,push}=useApp()
  function choose(n){tap();setWeek(n);pop()}
  return <Sheet title="选择教学周" sub={t.name+' · '+t.weeks+' 周'} footer={<button class="secondary" onClick={()=>push('term')}>设置开学日期和学期周数</button>}>
    <div class="switch-week">
      <IconButton title="上一周" icon={ChevronLeft} disabled={week===1} onClick={()=>choose(week-1)}/>
      <button class="text-action" disabled={thisWeek<1||thisWeek>t.weeks} onClick={()=>choose(thisWeek)}>回到本周</button>
      <IconButton title="下一周" icon={ChevronRight} disabled={week===t.weeks} onClick={()=>choose(week+1)}/>
    </div>
    <div class="week-options">{allWeeks(t.weeks).map(w=><button key={w} class={(week===w?'selected ':'')+(thisWeek===w?'actual':'')} onClick={()=>choose(w)}>
      <b>{w}</b><small>{shortDay(dateOf(t,w))}</small></button>)}</div>
  </Sheet>
}
export function DayView({date}){
  const {t,push,replace}=useApp()
  const list=activeDay(t,date),week=weekOf(t,date)
  return <Sheet title={dateLabel(date)+'  周'+days[weekday(date)-1]} sub={week>0&&week<=t.weeks?'第 '+week+' 周 · '+list.length+' 节课':'学期外'}
    footer={<button class="primary" onClick={()=>push('course',{initial:{day:weekday(date)},initialWeek:week})}>添加课程</button>}>
    <div class="switch-week">
      <button class="text-action" onClick={()=>replace('day',{date:shift(date,-1)})}><ChevronLeft size={16}/>前一天</button>
      <button class="text-action" onClick={()=>replace('day',{date:shift(date,1)})}>后一天<ChevronRight size={16}/></button>
    </div>
    {list.length?list.map(c=><CourseRow key={c.id} course={c} sub={[timeText(t,c),c.room,c.teacher].filter(Boolean).join(' · ')} click={()=>push('details',{course:c,date})}/>):<Blank title="这天没有课啦" sub="留一点时间给自己"/>}
  </Sheet>
}
export function SearchCourses(){
  const [q,setQ]=useState('')
  const {t,push,week}=useApp()
  const list=t.courses.filter(c=>[c.name,c.room,c.teacher].join(' ').toLowerCase().includes(q.trim().toLowerCase())).sort((a,b)=>a.day-b.day||a.from-b.from)
  return <Sheet title="全部课程" sub="可以搜索课名、教室或老师">
    <input aria-label="搜索课程" type="search" placeholder="输入关键词" value={q} onInput={e=>setQ(e.currentTarget.value)}/>
    {!list.length&&<Blank title="没有匹配的课程"/>}
    {list.map(c=><CourseRow key={c.id} course={c} sub={`周${days[c.day-1]} ${periodText(c)} · ${c.room||weeksText(c.weeks)}`}
      click={()=>push('details',{course:c,date:dateOf(t,c.weeks.find(w=>w>=week)||c.weeks[0],c.day)})}/>)}
  </Sheet>
}
export function Conflicts({items,date}){
  const {push,t}=useApp()
  return <Sheet title="同时段课程" sub="点击课程查看或调整时间">
    {items.map(c=><CourseRow key={c.id} course={c} sub={timeText(t,c)+' · '+(c.room||'未填教室')} click={()=>push('details',{course:c,date})}/>)}
  </Sheet>
}
export function AddMenu(){
  const {replace}=useApp()
  return <Sheet title="添加"><div class="menu-list">
    <Row label="添加课程" icon={BookOpen} click={()=>replace('course')}/>
    <Row label="添加待办" icon={ListChecks} click={()=>replace('task')}/>
    <Row label="导入课表" icon={Download} click={()=>replace('imports')}/>
    <Row label="添加到桌面" icon={PictureInPicture2} sub="今日课表小组件" click={()=>replace('widget',{quick:true})}/>
    <Row label="新建空白课表" icon={CalendarPlus} click={()=>replace('term',{create:true})}/>
  </div></Sheet>
}


export function Details({course:c,date}){
  const {state,t,push,clear,patchTable,notice,tokens,now}=useApp()
  const w=weekOf(t,date)
  const [before,setBefore]=useState(state.prefs.reminder||10)
  const when=new Date(date+'T'+t.slots[c.from-1][0]+':00')
  const diff=(+when-+now)-before*60000
  const cls=tokens.cards[c.color||0]
  const remove=one=>{
    push('confirm',{title:one?'只停这一次课？':'删除此项课程安排？',text:one?dateLabel(date)+'的「'+c.name+'」将被移除，其他周次不变。':'将删除周'+days[c.day-1]+' '+periodText(c)+'的「'+c.name+'」，同名课程的其他安排保留。',danger:true,ok:one?'停课一次':'确认删除',
      action:()=>{
        const other=t.courses.filter(x=>x.id!==c.id)
        if(one&&c.weeks.length>1)other.push({...c,weeks:c.weeks.filter(n=>n!==w)})
        if(patchTable({courses:other})){clear();notice(one?'已移除本次课程':'已删除这项安排')}
      }})
  }
  const [tools,setTools]=useState(false)
  return <Sheet title="课程详情" sub={`${dateLabel(date)}  周${days[c.day-1]} · 第 ${w} 周`}
    footer={<div class="actions"><button class="secondary" onClick={()=>push('course',{course:c,once:w})}><ArrowRightLeft size={17}/>临时调课</button><button class="primary" onClick={()=>push('course',{course:c})}><PenLine size={17}/>编辑课程</button></div>}>
    <div class="detail-banner" style={cardVars(cls)}><h2>{c.name}</h2>
      <p><Clock3 size={16}/>{timeText(t,c)} · {periodText(c)}</p>
      {c.room&&<button onClick={()=>{copy(c.room);notice('教室已复制')}}><MapPin size={16}/>{c.room}<Copy size={15}/></button>}
    </div>
    <div class="menu-list detail-info">
      <Row label={c.teacher||'未填任课教师'} icon={UserRound}/>
      <Row label={weeksText(c.weeks)} icon={CalendarDays}/>
      {c.note&&<Row label={c.note} icon={NotebookPen}/>}
    </div>
    <Row label="记一件待办" icon={ListChecks} click={()=>push('task',{course:c.name})}/>
    <Row label="日历和闹钟" icon={AlarmClock} click={()=>setTools(!tools)} end={tools?'收起':''}/>
    {tools&&<div class="detail-tools">
      <button class="secondary" onClick={()=>native?native.scheduleIntent('calendar',c.id,date,0):notice('请在安卓手机上使用系统日历')}>添加这节课到手机日历</button>
      <button class="secondary" onClick={()=>push('calendar',{course:c,date})}><Download size={16}/>只导出这节课为 .ics</button>
      <div class="pair"><Selector label="闹钟提前时间" value={before} change={v=>setBefore(+v)} items={[0,5,10,15,20,30,45,60].map(n=>[n,n?'提前 '+n+' 分钟':'准点'])}/>
        <button class="secondary" disabled={diff<=0||diff>=86400000} onClick={()=>native?native.scheduleIntent('clock',c.id,date,before):notice('请在手机上使用闹钟')}>设闹钟</button></div>
      <p class="helper">闹钟只适用于未来 24 小时，实际保存和响铃由手机时钟管理。改课后请同步修改已添加的闹钟或日历。</p>
    </div>}
    <div class="detail-danger">{c.weeks.length>1&&<button onClick={()=>remove(true)}>只停本次</button>}<button onClick={()=>remove(false)}>删除课程安排</button></div>
  </Sheet>
}

export function CourseEditor({course,initial={},once=0,initialWeek,onSave,table}){
  const {t:active,week:shown,push,notice,pop,clear,state,patchTable,setData,setWeek,skin}=useApp()
  const t=table||active,edit=!!course,newReal=!table&&!edit&&t.demo
  const [name,setName]=useState(course?.name||'')
  const [room,setRoom]=useState(course?.room||'')
  const [teacher,setTeacher]=useState(course?.teacher||'')
  const [note,setNote]=useState(course?.note||'')
  const [day,setDay]=useState(course?.day||initial.day||1)
  const [from,setFrom]=useState(course?.from||initial.from||1)
  const [to,setTo]=useState(course?.to||initial.to||Math.min(t.slots.length,Math.max(initial.from||1,2)))
  const [weeks,setWeeks]=useState(once?[once]:course?.weeks||(initialWeek>0&&initialWeek<=t.weeks?[initialWeek]:allWeeks(t.weeks)))
  const [color,setColor]=useState(course?.color??(newReal?0:t.courses.length%8))
  const [cardStyle,setCardStyle]=useState(course?.cardStyle||'auto')
  const [error,setError]=useState('')
  const fallback=int(shown,1,t.weeks)
  const others=newReal?[]:t.courses.filter(x=>x.id!==course?.id)
  if(once&&course.weeks.length>1)others.push({...course,weeks:course.weeks.filter(w=>w!==once)})
  const raw={name,room,teacher,note,day,from,to,weeks,color,cardStyle}
  const overlaps=others.filter(c=>intersects(raw,c))
  function submit(){
    const c=canonicalCourse(raw)
    if(!name.trim()){setError('请填写课程名称');return}
    if(!weeks.length){setError('请选择至少一个上课周次');return}
    if(!c||c.to>t.slots.length){setError('请检查上课节次和周次');return}
    if(edit&&!once)c.id=course.id
    if(onSave){onSave(c);pop();return}
    const merged=[...others,c]
    if(newReal){
      if(state.tables.length>=24){setError('最多保存 24 张课表，请先移除不用的课表');return}
      const updated={...newTable(t.school),start:t.start,weeks:t.weeks,slots:t.slots,courses:[c]}
      if(!setData({...state,active:updated.id,tables:[updated,...state.tables]},updated))return
    }else {
      if(!patchTable({courses:merged}))return
      clear()
    }
    setWeek(c.weeks.includes(fallback)?fallback:c.weeks[0])
    tap();notice(once?'本次课程已调整':edit?'课程已更新':'课程已添加')
  }
  const all=allWeeks(t.weeks)
  const choose=w=>setWeeks(weeks.includes(w)?weeks.filter(n=>n!==w):[...weeks,w].sort((a,b)=>a-b))
  return <Sheet title={once?'临时调课':edit?'编辑课程':'添加课程'} sub={once?'仅修改原定第 '+once+' 周的这一次课':newReal?'将新建你的课表，示例课程不会混入':t.name}
    footer={<>{error&&<p class="error">{error}</p>}<button class="primary" onClick={submit}>{once?'保存本次调整':overlaps.length?'确认重叠并保存':'保存课程'}</button></>}>
    <TextEntry label="课程名称" max={64} value={name} set={v=>{setName(v);setError('')}} placeholder="例如 高等数学"/>
    <div class="pair"><TextEntry label="教室" max={60} value={room} set={setRoom} placeholder="教学楼 302"/>
      <TextEntry label="老师" max={45} value={teacher} set={setTeacher} placeholder="选填"/></div>
    <div class="field"><span class="field-label">星期</span>
      <div class="day-options">{days.map((d,i)=><button key={d} type="button" class={i+1===day?'selected':''} onClick={()=>setDay(i+1)}>{d}</button>)}</div>
    </div>
    <div class="field"><span class="field-label">上课时间 <small>{t.slots[from-1]?.[0]} – {t.slots[to-1]?.[1]}</small></span>
      <div class="pair"><Selector label="开始节" items={allWeeks(t.slots.length).map(n=>[n,`第 ${n} 节开始`])} value={from} change={v=>{const count=to-from;setFrom(+v);setTo(int(+v+count,+v,t.slots.length))}}/>
        <Selector label="结束节" items={allWeeks(t.slots.length).filter(n=>n>=from).map(n=>[n,`第 ${n} 节结束`])} value={to} change={v=>setTo(+v)}/></div>
    </div>
    <div class="field"><span class="field-label">{once?'调整到第几周':'上课周次'}<small>{weeksText(weeks)}</small></span>
      {!once&&<div class="presets">{[['全部',all],['单周',all.filter(i=>i%2===1)],['双周',all.filter(i=>i%2===0)],['本周',[fallback]],['清空',[]]].map(([label,list])=><button key={label} onClick={()=>setWeeks(list)}>{label}</button>)}</div>}
      <div class="weeks-list">{all.map(n=><button key={n} aria-pressed={weeks.includes(n)} class={weeks.includes(n)?'selected':''} onClick={()=>{setError('');once?setWeeks([n]):choose(n)}}>{n}</button>)}</div>
    </div>
    {overlaps.length>0&&<Note warn>与 {overlaps.map(c=>c.name).slice(0,3).join('、')} 时间重叠，保存后可点课表查看所有课程。</Note>}
    <div class="field"><span class="field-label">课程颜色</span><Palette palette={skin.palette} value={color} select={setColor}/></div>
    <Field label="这门课的标签样式"><Selector label="这门课的标签样式" value={cardStyle} items={[['auto','跟随课表'],...cardStyles]} change={setCardStyle}/></Field>
    <TextEntry label="备注" max={280} value={note} set={setNote} placeholder="教材、调课说明等"/>
  </Sheet>
}
