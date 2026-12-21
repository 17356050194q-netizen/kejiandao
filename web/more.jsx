import {useState,useEffect,useMemo} from 'preact/hooks'
import {ArrowDownToLine,ArrowUpFromLine,CalendarDays,CalendarClock,CalendarPlus,Check,CheckCheck,ChevronRight,Clock3,BellRing,School,BookOpen,BookMarked,BookCopy,Calendar,Settings2,ListChecks,Plus,Trash2,Files,FileSpreadsheet,FolderOpen,Archive,ShieldCheck,AlarmClock,LayoutPanelTop,PenLine,PencilLine,FileDown,Square,SquareCheckBig,Book,ExternalLink,Info,Download,Palette,PictureInPicture2,CalendarRange,GraduationCap,FileUp,ChevronLeft,X,RotateCcw,UserRound,Hourglass,LockKeyhole,Search} from 'lucide-preact'
import {useApp,Row,Field,Section,TextEntry,Head,Sheet,IconButton,Selector,Note,Switch,Tabs,Blank,Cat,Range} from './shared.jsx'
import {appName,campus,native,exportFile,copy,tap} from './platform.js'
import {allWeeks,validDate,newTable,isoDay,dayDiff,dateLabel,shift,clean,uid,weekOf,validateSlots,DEFAULT_SLOTS,hhmm,minutes,calendarFile,int} from './domain.js'
import {StartDate,SchoolTerms} from './import.jsx'
import {alpha,cardVars} from './skins.js'

export function Tasks(){
  const {state,update,push,today,tokens}=useApp()
  const [filter,setFilter]=useState('open')
  const open=state.tasks.filter(x=>!x.done).sort((a,b)=>a.due.localeCompare(b.due))
  const completed=state.tasks.filter(x=>x.done)
  const due=open.filter(x=>x.due<=today)
  const flip=item=>{tap();update({tasks:state.tasks.map(a=>a.id===item.id?{...a,done:!a.done}:a)})}
  const clearDone=()=>push('confirm',{title:'清理已完成的待办？',text:'将删除 '+completed.length+' 条已完成待办，不会改动课表。',ok:'清理',danger:true,action:()=>{if(update({tasks:state.tasks.filter(x=>!x.done)}))window.kjd.back()}})
  function group(name,items){
    if(!items.length)return null
    return <Section name={name} after={filter==='done'&&<button class="text-action danger" onClick={clearDone}>清理</button>}>
      {items.map(item=>{
        const diff=dayDiff(item.due,today)
        const stamp=diff===0?'今天':diff===1?'明天':diff===-1?'昨天':dateLabel(item.due)
        return <div class={'task-row '+(item.done?'completed':'')} key={item.id}>
          <button aria-label={item.done?'取消完成':'标记完成'} class="task-check" onClick={()=>flip(item)}>{item.done?<SquareCheckBig size={22}/>:<Square size={22}/>}</button>
          <button class="task-content" onClick={()=>push('task',{item})}><b>{item.title}</b>
            <small><span class={diff<0&&!item.done?'danger':''}>{stamp}{diff<0&&!item.done?' · 已过期':''}</span>{item.course&&<span> {item.course}</span>}</small>
          </button><ChevronRight size={16} class="arrow"/>
        </div>
      })}
    </Section>
  }
  return <div class="page tasks-page">
    <Head title="待办" sub={due.length?'今天有 '+due.length+' 件事要做':open.length?'今天没有到期事项':'给课后的时间留点计划'}><IconButton icon={Plus} size={24} title="添加待办" cls="round solid" onClick={()=>push('task')}/></Head>
    <Tabs items={[['open','待完成 '+open.length],['done','已完成 '+completed.length]]} value={filter} set={setFilter}/>
    {filter==='done'?group('已经完成',completed):<>
      {group('已过期',open.filter(x=>x.due<today))}
      {group('今天',open.filter(x=>x.due===today))}
      {group('接下来',open.filter(x=>x.due>today))}
    </>}
    {((filter==='done'&&!completed.length)||(filter==='open'&&!open.length))&&
      <Blank title={filter==='done'?'还没有完成记录':completed.length?'全部完成啦':'这里还空着呢'} sub={filter==='done'?'勾选完成的待办会出现在这里':'作业、考试或想看的书，都可以先记下来'}>
        {filter==='open'&&<button class="secondary" onClick={()=>push('task')}><Plus size={18}/>添加待办</button>}
      </Blank>}
  </div>
}
export function TaskEdit({item,course=''}){
  const {t,today,pop,state,update,push,notice,clear}=useApp()
  const [title,setTitle]=useState(item?.title||'')
  const [due,setDue]=useState(item?.due||today)
  const [label,setLabel]=useState(item?.course||course)
  const [memo,setMemo]=useState(item?.memo||'')
  const names=[...new Set([...t.courses.map(c=>c.name),label].filter(Boolean))]
  function save(){
    if(!clean(title,90)||!validDate(due)){notice('请填写待办内容和日期');return}
    const next={id:item?.id||uid(),title:clean(title,90),course:clean(label,64),due,memo:clean(memo,280),done:item?.done||false}
    if(update({tasks:item?state.tasks.map(x=>x.id===item.id?next:x):[next,...state.tasks]})){pop();notice(item?'待办已更新':'已加入待办')}
  }
  function remove(){
    push('confirm',{title:'删除这条待办？',text:title,ok:'删除',danger:true,action:()=>{
      if(update({tasks:state.tasks.filter(x=>x.id!==item.id)})){clear();notice('已删除待办')}
    }})
  }
  return <Sheet title={item?'编辑待办':'添加待办'} footer={<button class="primary" disabled={!title.trim()} onClick={save}>保存待办</button>}>
    <TextEntry label="待办内容" max={90} placeholder="例如 完成实验报告" value={title} set={setTitle}/>
    <Field label="截止日期"><input type="date" value={due} onChange={e=>setDue(e.currentTarget.value)}/></Field>
    <div class="presets">{[['今天',0],['明天',1],['一周后',7]].map(([n,d])=><button key={n} onClick={()=>setDue(shift(today,d))}>{n}</button>)}</div>
    <Field label="关联课程"><Selector label="关联课程" items={[['','不关联'],...names]} value={label} change={setLabel}/></Field>
    <TextEntry label="备注" value={memo} set={setMemo} max={280} placeholder="选填"/>
    {item&&<button class="text-action center danger" onClick={remove}>删除待办</button>}
  </Sheet>
}
export function Preferences(){
  const {state,t,week,push,pref,thisWeek,skin}=useApp()
  const p=state.prefs
  return <div class="page prefs-page">
    <Head title="设置"><button class="text-action guide-link" onClick={()=>push('guide')}><BookOpen size={17}/>使用教程</button><IconButton icon={Info} cls="round" title="关于" onClick={()=>push('about')}/></Head>
    <button class="table-summary" onClick={()=>push('tables')}>
      <Cat/><div><b>{t.name}</b><small>{t.school||appName} · {thisWeek<1?'学期未开始':thisWeek>t.weeks?'学期已结束':'第 '+thisWeek+' 周'}</small></div><ChevronRight size={19}/>
    </button>
    <Section name="课表管理">
      <Row icon={ArrowDownToLine} label="导入课表" end="教务 / PDF" click={()=>push('imports')}/>
      <Row icon={CalendarRange} label="学期与学校" end={t.weeks+' 周'} click={()=>push('term')}/>
      <Row icon={Clock3} label="作息时间" end={t.slots.length+' 节'} click={()=>push('slots')}/>
      <Row icon={BookCopy} label="切换与管理课表" end={state.tables.length+' 张'} click={()=>push('tables')}/>
    </Section>
    <Section name="提醒与桌面">
      <Row icon={BellRing} label="上课提醒" end={p.reminder?'提前 '+p.reminder+' 分钟':'关闭'} click={()=>push('reminder')}/>
      <Row icon={CalendarPlus} label="导出到日历" end="一键写入" click={()=>push('calendar')}/>
      <Row icon={PictureInPicture2} label="桌面小组件" end="今日课表" click={()=>push('widget')}/>
    </Section>
    <Section name="显示">
      <Switch label="显示周末" sub="周末有课时自动显示" active={p.weekends} onChange={weekends=>pref({weekends})}/>
      <Switch label="紧凑课表" sub="缩小行距，显示更多节次" active={p.compact} onChange={compact=>pref({compact})}/>
      <Switch label="显示老师" sub="空间足够时在课程下方显示" active={p.showTeacher} onChange={showTeacher=>pref({showTeacher})}/>
    </Section>
    <Section name="数据与隐私">
      <Row icon={Archive} label="课表备份与恢复" click={()=>push('backup')}/>
      <Row icon={ShieldCheck} label={'关于'+appName} end="1.1.2" click={()=>push('about')}/>
    </Section>
    <p class="page-hint">数据保存在本机。换手机或卸载前请先导出课表。</p>
  </div>
}
export function Tables(){
  const {state,push,selectTable,t,notice,update,clear}=useApp()
  function remove(item){
    const linked=calendarInfo(item.id).calendar
    push('confirm',{title:'移除这张课表？',text:`将删除「${item.name}」的所有课程。`+(linked?'这张课表已写入手机日历。删除课表后日程会保留。如需一起清理，请先切到这张课表，在「导出到日历」里移除日程。':'其他课表、皮肤和待办不受影响。'),ok:'删除',danger:true,action:()=>{
      if(update({tables:state.tables.filter(x=>x.id!==item.id)})){
        clear();notice('已移除课表')
      }
    }})
  }
  return <Sheet title="我的课表" sub="当前课表会同步到桌面小组件与上课提醒" footer={<div class="actions">
    <button class="secondary" onClick={()=>push('term',{create:true})}><Plus size={17}/>新建课表</button>
    <button class="primary" onClick={()=>push('imports')}><Download size={17}/>导入课表</button>
  </div>}>
    {state.tables.map(table=><div class={'table-entry '+(table.id===t.id?'picked':'')} key={table.id}>
      <button onClick={()=>selectTable(table.id)}>
        {table.id===t.id?<Check size={20}/>:<BookOpen size={19}/>}
        <span><b>{table.name}</b><small>{table.school||'未指定学校'} · {table.courses.length} 项安排</small></span>
      </button>
      {table.id===t.id?<IconButton title="编辑当前课表" icon={PenLine} onClick={()=>push('term')}/>:<IconButton title="移除课表" icon={Trash2} size={18} onClick={()=>remove(table)}/>}
    </div>)}
    {t.demo&&<Note>当前显示的是示例。添加自己的第一门课或导入后，会自动切换到新课表。</Note>}
  </Sheet>
}
export function Term({create=false}){
  const {t,state,setData,pop,notice,push}=useApp()
  const [draft,set]=useState(()=>create?{...newTable(t.school),slots:t.slots}:t)
  const [convert,setConvert]=useState(false)
  const change=values=>set(x=>({...x,...values}))
  const minimum=Math.max(1,...draft.courses.map(c=>Math.max(...c.weeks)))
  const n=weekOf(draft)
  function save(){
    if(!clean(draft.name,36)||!validDate(draft.start)){notice('请确认课表名称和开学日期');return}
    if(create&&state.tables.length>=24){notice('最多保存 24 张课表，请先移除不用的课表');return}
    const next={...draft,name:clean(draft.name,36),school:clean(draft.school,38),demo:convert?false:draft.demo}
    const tables=create?[next,...state.tables]:state.tables.map(x=>x.id===t.id?next:x)
    setData({...state,active:next.id,tables},next,create?'已新建空白课表':'学期已更新')
  }
  return <Sheet title={create?'新建空白课表':'学期与学校'} footer={<button class="primary" onClick={save}>{create?'创建课表':'保存设置'}</button>}>
    <TextEntry label="课表名称" max={36} value={draft.name} set={name=>change({name})}/>
    <TextEntry label="学校名称" value={draft.school} max={38} set={school=>change({school})} placeholder="选填，在桌面组件显示"/>
    <SchoolTerms form={draft} change={change} min={minimum}/>
    <StartDate value={draft.start} set={start=>change({start})}/>
    <Field label="学期周数" note={minimum>1?'课程最晚到第 '+minimum+' 周':''}>
      <Selector label="学期周数" items={allWeeks(40).filter(x=>x>=minimum).map(x=>[x,x+' 周'])} value={draft.weeks} change={v=>change({weeks:+v})}/>
    </Field>
    <Note>按这个开学日期，{n<1?'学期还未开始':n>draft.weeks?'这学期已经结束':'今天是第 '+n+' 周'}。修改日期会整体移动上课日。</Note>
    {t.demo&&!create&&<Switch active={convert} label="转为自己的课表" sub="保留示例课程并允许上课提醒" onChange={v=>{setConvert(v);if(v&&draft.name==='示例课表')change({name:'我的课表'})}}/>}
  </Sheet>
}


export function Slots(){
  const {t,patchTable,pop,notice}=useApp()
  const [slots,set]=useState(t.slots.map(a=>[...a]))
  const required=Math.max(1,...t.courses.map(c=>c.to))
  const edit=(i,j,v)=>set(prev=>prev.map((s,n)=>n===i?(j?[s[0],v]:[v,s[1]]):s))
  const save=()=>{
    if(!validateSlots(slots)){notice('请确认每节课的结束时间晚于开始，且与下一节无重叠');return}
    if(patchTable({slots})){pop();notice('课表和提醒时间已更新')}
  }
  function add(){
    const last=slots[slots.length-1]
    if(!validateSlots(slots)){notice('请先检查已有节次');return}
    const end=minutes(last[1])
    const preset=DEFAULT_SLOTS[slots.length]
    if(preset&&minutes(preset[0])>end)set([...slots,preset])
    else if(end<1390)set([...slots,[hhmm(end+5),hhmm(end+49)]])
    else notice('没有足够的剩余时间，请先调整前面节次')
  }
  const restore=()=>set(DEFAULT_SLOTS.slice(0,Math.max(10,required)))
  return <Sheet title="作息时间" sub="默认是通用作息，请按学校实际安排调整" footer={<button class="primary" onClick={save}>保存作息</button>}>
    <div class="slot-list">{slots.map((slot,i)=><div class={'slot '+((slot[0]>=slot[1]||i&&slot[0]<slots[i-1][1])?'invalid':'')} key={i}>
      <b>第 {i+1} 节</b><input aria-label={'第'+(i+1)+'节开始'} type="time" value={slot[0]} onInput={e=>edit(i,0,e.currentTarget.value)}/>
      <span>–</span><input aria-label={'第'+(i+1)+'节结束'} type="time" value={slot[1]} onInput={e=>edit(i,1,e.currentTarget.value)}/>
    </div>)}</div>
    <div class="actions"><button class="secondary" disabled={slots.length<=required} onClick={()=>set(slots.slice(0,-1))}>移除末节</button>
      <button class="secondary" disabled={slots.length>=18} onClick={add}><Plus size={17}/>添加一节</button></div>
    {required<=12&&<button class="text-action center" onClick={restore}>恢复通用作息</button>}
  </Sheet>
}
export function Reminder(){
  const {state,t,pref,notice,pop,push,notifyHandler,now}=useApp()
  const [minutesBefore,set]=useState(state.prefs.reminder)
  const [denied,setDenied]=useState(false)
  const allowed=native?native.notifications():false
  const alarm=native?.alarmCapability?.()||'standard'
  function store(){
    if(pref({reminder:minutesBefore})){
      pop();notice(minutesBefore?'将提前 '+minutesBefore+' 分钟提醒':'已关闭上课通知')
    }
  }
  function ensure(done){
    if(!native){notice('请在安卓手机上设置通知');return}
    if(native.notifications()){done();return}
    notifyHandler.current=ok=>{if(ok){setDenied(false);done()}else setDenied(true)}
    native.requestNotify()
  }
  useEffect(()=>()=>{notifyHandler.current=()=>{}},[])
  return <Sheet title="上课提醒" sub="只提醒当前课表的课程" footer={<button class="primary" onClick={()=>minutesBefore?ensure(store):store()}>保存提醒</button>}>
    <div class="choice-group">{[0,5,10,15,20,30,45,60].map(n=><button key={n} class={minutesBefore===n?'selected':''} onClick={()=>set(n)}>{n?'提前 '+n+' 分钟':'不提醒'}</button>)}</div>
    {t.demo&&<Note warn>示例课表不发送正式提醒。导入或创建自己的课表后，所选设置会生效。</Note>}
    <div class="menu-list">
      <Row icon={BellRing} label="发送测试通知" sub={allowed?'检查手机能否收到消息':'首次使用会申请通知权限'} click={()=>ensure(()=>native.testNotify())}/>
      {alarm!=='standard'&&<Row icon={AlarmClock} label="精确提醒" end={alarm==='granted'?'已允许':'可选'}
        sub={alarm==='granted'?'系统已允许按课前时间调度':'允许「闹钟和提醒」可减少延迟。未开启时仍使用普通通知。'}
        click={()=>native.alarmSettings()}/>}
      {(denied||!allowed)&&<Row icon={Settings2} label="手机通知设置" end={denied?'需手动开启':''} click={()=>native?.notificationSettings()}/>}
      <Row icon={CalendarPlus} label="用手机日历提醒" sub="整学期一键写入系统日历" click={()=>push('calendar')}/>
    </div>
    <Note>开启时已进入提醒时段、但还没上课，会补发一次。通知由安卓系统调度，省电模式、强制停止或后台限制可能导致延迟或漏发。重要课程可在课程详情另设系统闹钟。</Note>
  </Sheet>
}
function calendarInfo(id){
  try{return JSON.parse(native?.calendarInfo(id)||'{}')}catch{return {}}
}
export function CalendarExport({course,date}){
  const {t,state,notice,push,pop}=useApp()
  const calendar=course?{...t,name:course.name+'-'+date,courses:[{...course,weeks:[weekOf(t,date)]}]}:t
  const [binding,bound]=useState(()=>course?{}:calendarInfo(t.id))
  const [lead,set]=useState(binding.lead??(state.prefs.reminder?0:10))
  const [result,show]=useState(null),[file,receipt]=useState(null),[busy,working]=useState(false)
  const count=calendar.courses.reduce((sum,c)=>sum+c.weeks.length,0)
  const example=t.demo&&!course
  useEffect(()=>{
    const done=e=>{
      const value=JSON.parse(e.detail)
      if(value.table!==t.id)return
      working(false);bound(calendarInfo(t.id));show(value)
    }
    const saved=e=>{
      const value=JSON.parse(e.detail)
      if(value.calendar)receipt(value)
    }
    window.addEventListener('island:calendar',done)
    window.addEventListener('island:export',saved)
    return ()=>{window.removeEventListener('island:calendar',done);window.removeEventListener('island:export',saved)}
  },[t.id])
  function run(){
    if(count>5500){notice('日程数量过多，请按学期分开导出');return}
    receipt(null)
    exportFile(calendar.name.replace(/[\\/:*?"<>|]/g,'_')+'.ics',calendarFile(calendar,lead))
  }
  function sync(op='write',target=0){
    if(!native){notice('请在安卓 App 中写入日历，或保存下方文件');return}
    if(busy||example)return
    working(true);show(null)
    native.calendarSync(op,t.id,lead,target)
  }
  function remove(){
    push('confirm',{title:'移除本课表的日程？',text:`仅移除「${binding.name}」里由本应用一键写入的「${t.name}」日程。课表和其他日程会保留。手动导入的 .ics 不受影响。`,
      ok:'确认移除',danger:true,action:()=>{pop();sync('remove')}})
  }
  function select(item){
    push('confirm',{title:'写入这个日历？',text:`将向「${item.title}」写入 ${count} 条上课日程。账号日历可能同步到云端，名称、时间、地点和教师会一同写入。`,
      ok:'确认写入',action:()=>{pop();sync('write',item.id)}})
  }
  return <Sheet title="导出到手机日历" sub={calendar.name+' · '+count+' 条日程'} cls={course?'':'calendar-panel'}
    footer={example?<button class="primary" onClick={()=>push('imports')}>先导入自己的课表</button>:course?
      <button class="primary" disabled={!count} onClick={run}><FileDown size={18}/>保存 .ics 文件</button>:
      <button class="primary" disabled={busy||!count||count>5500||binding.unverified} onClick={()=>sync()}><CalendarPlus size={19}/>{busy?'正在处理日历…':binding.calendar?'更新系统日历':'一键写入系统日历'}</button>}>
    {example?<><Note warn>当前是示例课表。为防止日历里多出 {count} 条示例日程，请先导入自己的课表，或切换到已有课表。</Note>
      <Row label="切换课表" icon={BookCopy} click={()=>push('tables')}/></>:<>
    {!course&&<div class="recognition" role="status">
      <b><CalendarClock size={18}/>{binding.name||'直接写入手机日历'}</b>
      <p>{busy?'正在处理，请等待完成。':result?.message||(binding.pending?'上次操作尚未完成，请检查日历并重试。':binding.calendar?
        '上次写入 '+binding.count+' 条。调课或停课后，点「更新系统日历」同步修改。':'首次使用会申请日历权限，优先新建本机日历。无需下载文件。')}</p>
      {result?.state==='denied'&&<button class="text-action" onClick={()=>native.appSettings()}>去手机设置开启日历权限</button>}
      {result?.options?.map(o=><Row key={o.id} label={o.title} click={()=>select(o)}/>)}
      {!binding.calendar&&native&&!busy&&!result?.options&&<button class="text-action" onClick={()=>sync('list')}>选择已有日历</button>}
      {!!result?.options&&<button class="text-action" onClick={()=>show(null)}>返回默认方式</button>}
      {binding.calendar&&!busy&&<>
        <small>如果没看见课程，请在手机日历的「管理日历」中勾选「{binding.name}」，并查看上课日期。</small>
        <button class="text-action" onClick={()=>native.openCalendar(result?.first||new Date(t.start+'T08:00:00').getTime())}><ExternalLink size={15}/>打开手机日历</button>
      </>}
    </div>}
    <Field label="日历提醒"><Selector label="日历提醒" value={lead} change={v=>set(+v)} items={[0,5,10,15,20,30,60].map(n=>[n,n?'提前 '+n+' 分钟':'不额外设置'])}/></Field>
    {lead>0&&state.prefs.reminder>0&&<Note warn>你已开启 App 通知。两个提醒同时启用可能会重复响铃。</Note>}
    {!course&&<><p class="helper">第一周从 {t.start} 开始。写入前请核对开学日和作息。同一张课表重复写入会更新已有日程。手机日历的通知开关决定提醒能否送达。</p>
      {binding.calendar&&<button class="text-action danger" disabled={busy} onClick={remove}>移除本课表的日程</button>}
      <div class="section-title"><h3>备用方式</h3></div>
      <button class="secondary" disabled={!count||busy} onClick={run}><FileDown size={18}/>保存 .ics 文件</button></>}
    {file&&<Note warn={file.state==='error'}>
      {file.state==='saved'?<><strong>已保存到{file.folder}</strong><br/>{file.name}<br/>
        <button class="text-action" onClick={()=>native.viewCalendarFile()}>用日历打开</button></>:file.message}
    </Note>}
    <p class="helper">{course?'只保存这一天的这节课。':''}.ics 是日历文件。可保存到「下载」，再从文件管理中用支持它的日历打开。已经一键写入时，请勿再导入同一份文件。</p>
    </>}
    <button class="text-action center" onClick={()=>push('guide',{topic:'calendar'})}>查看日历与提醒教程</button>
  </Sheet>
}
export function Backup(){
  const {t,push}=useApp()
  const download=()=>{
    const title=t.name.replace(/[\\/:*?"<>|]/g,'_')
    exportFile(title+'-课表.json',JSON.stringify({format:'kejiandao.table',version:1,table:t},null,2))
  }
  return <Sheet title="备份与恢复">
    <Row icon={FileDown} label="导出当前课表" sub={t.name+' · JSON'} click={download}/>
    <Row icon={FileUp} label="恢复课表" sub="在文件导入中选择备份，核对后保存" click={()=>push('imports')}/>
    <Row icon={Calendar} label="保存日历文件" sub="适用于手机日历和电脑日历" click={()=>push('calendar')}/>
    <Note>课表备份包括学校、课程、周次、教室和作息。请妥善保管。待办和皮肤不会写入，皮肤可在换肤页单独导出。</Note>
  </Sheet>
}
export function About(){
  const [license,setLicense]=useState('')
  const load=async()=>{
    if(license){setLicense('');return}
    try{const r=await fetch('licenses.txt');setLicense(await r.text())}catch{setLicense('许可文件随源代码提供。')}
  }
  return <Sheet title={'关于'+appName} sub="版本 1.1.2">
    <div class="about-intro"><Cat/><h2>{appName}</h2><span>无广告 · 本机保存</span></div>
    {campus&&<Note>本应用由个人制作，为南昌工学院预设入口，未经学校官方发布或授权。学校作息请以教务系统为准。</Note>}
    <div class="copy">
      <h3>你的数据</h3><p>课表、待办和自选壁纸存放在本机应用目录。没有广告、跟踪分析或自建账户。选图和读取文件使用安卓系统文件选择器。</p>
      <h3>教务导入</h3><p>打开学校入口后，学校及其登录服务会与手机直接通信。请核对域名。应用不会保存教务密码，关闭教务页面时会清除浏览器中的会话信息。提取结果需经你确认后保存。</p>
      <h3>手机日历</h3><p>点一键写入时才申请日历读写权限。应用用日历标记核对、更新和移除本课表的日程，默认创建本机日历。若你选择其他账号日历，相关服务可能同步课程名称、时间、教室和教师。卸载应用前，可在「导出到日历」中移除已写入的日程。</p>
      <h3>系统功能</h3><p>上课提醒需要通知权限。安卓 12 及以上可以另行允许「闹钟和提醒」，用于更准时地发送通知。选择添加日程或设置闹钟时，课程名称、时间等必要信息会交给你使用的系统应用。桌面组件内容可能被旁人看到。</p>
      <h3>操作提示</h3><p>左右滑动课表切周，点日期看当天，长按空格加课，点节次调作息。点页头插画，可以查看下一节课。</p>
    </div>
    <button class="text-action" onClick={load}>{license?'收起许可':'开源组件与字体许可'}</button>
    {license&&<pre class="licenses">{license}</pre>}
  </Sheet>
}
