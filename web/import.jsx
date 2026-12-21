import {useState,useMemo,useEffect} from 'preact/hooks'
import {FileText,BookOpenCheck,LoaderCircle} from 'lucide-preact'
import {School,Globe2,ArrowRight,FileSpreadsheet,ClipboardPaste,PenLine,Download,Search,Plus,Trash2,ShieldCheck,ChevronRight,CalendarPlus,SquareArrowOutUpRight,FolderOpen,LockKeyhole,Check,BookOpen,RotateCcw,ArrowDownToLine,Sheet as SheetIcon} from 'lucide-preact'
import {useApp,Sheet,Row,Field,Section,TextEntry,Selector,FilePick,Blank,Note,CourseRow,IconButton,Tabs} from './shared.jsx'
import {native,campus,appName,copy,exportFile} from './platform.js'
import {allWeeks,newTable,validDate,monday,weekOf,days,canonicalCourse,clean,uid,periodText,weeksText,dedupe,conflicts,intersects,campusTerms} from './domain.js'
import {sampleText,parseText,tableFromResult,termTable,academicTerm} from './importer.js'
import {parseFile} from './files.js'
import {directory,ncpu,sitesFor,schoolMatches,normalizeAddress,recentSite} from './schools.js'

// An explicit week range in the source always wins over this fallback.
function defaultWeeks(table,school=table.school){
  return school===table.school ? table.weeks : newTable(school).weeks
}

export function Imports(){
  const {t,push,state,notice}=useApp()
  const [error,setError]=useState('')
  const recent=state.recent.find(s=>s.name===t.school)||state.recent[0]||(campus?ncpu:null)
  const handle=async f=>{
    setError('')
    try{
      const result=await parseFile(f,defaultWeeks(t))
      if(result.sheets)push('chooseSheet',result)
      else if(result.courses.length||result.settings)push('review',{result,school:t.school})
      else setError('没有识别到课程。请检查文件中的星期、节次和周次，或选择学校输出的 PDF。')
    }catch(e){setError(e.message||'文件读取失败，请重新下载课表。')}
  }
  return <Sheet title="导入课表" sub="先核对课程，再保存到这台手机">
    <button class="portal-card" onClick={()=>push('schools')}>
      <div class="portal-sign"><School size={28}/></div>
      <span><strong>从学校教务系统导入</strong><small>登录后点「输出PDF」或提取当前课表</small></span><ChevronRight size={20}/>
    </button>
    {recent&&<Row icon={Globe2} label={recent.name} sub={recent.kind||'最近使用'} click={()=>push('portal',{school:recent})}/>}
    <FilePick accept="application/pdf" onFile={handle}>{open=><button class="portal-card pdf-pick" onClick={open}>
      <div class="portal-sign"><FileText size={27}/></div>
      <span><strong>导入本地 PDF 课表</strong><small>选择下载或微信里保存的文字版 PDF</small></span><ChevronRight size={20}/>
    </button>}</FilePick>
    {error&&<Note warn cls="import-error"><span role="alert">{error}</span><br/><button class="text-action" onClick={()=>push('guide',{topic:'pdf'})}>查看导入教程</button></Note>}
    <div class="section-title"><h3>其他方式</h3><button class="text-action" onClick={()=>push('guide',{topic:'portal'})}><BookOpenCheck size={15}/>导入教程</button></div>
    <div class="menu-list">
      <FilePick onFile={handle}>{open=><Row icon={FileSpreadsheet} label="从文件导入" sub="PDF、Excel、CSV、HTML、JSON 或备份" click={open}/>}</FilePick>
      <Row icon={ClipboardPaste} label="粘贴课表" sub="课程明细、复制的表格或教务 JSON" click={()=>push('text')}/>
      <Row icon={PenLine} label="手动添加课程" click={()=>push('course')}/>
    </div>
    <button class="text-action center" onClick={()=>exportFile('课表模板.csv','\ufeff'+sampleText)}><ArrowDownToLine size={15}/>保存 CSV 模板</button>
    <p class="privacy-foot"><ShieldCheck size={15}/>课表在本机解析，不上传到第三方服务器。</p>
  </Sheet>
}
// The school WebView never receives a native bridge. The only data transferred
// here is a short-lived, app-private PDF, fetched via the offline asset origin.
export function IncomingPdf({token,school,site,error:initialError}){
  const {t,replace,push}=useApp()
  const [error,setError]=useState(initialError||'')
  useEffect(()=>{
    let cancelled=false
    if(initialError)return
    async function read(){
      try{
        if(!/^[a-f0-9]{32}$/.test(token))throw Error('这份文件已失效，请重新选择。')
        const r=await fetch('incoming/'+token+'.pdf',{cache:'no-store'})
        if(!r.ok)throw Error('临时文件无法读取，请重新输出一次 PDF。')
        const result=await parseFile(await r.blob(),defaultWeeks(t,school||t.school))
        if(!cancelled)replace('review',{result,school:school||t.school,site})
      }catch(e){if(!cancelled)setError(e.message||'未能读取文件，请重新输出 PDF。')}
    }
    read()
    return ()=>{cancelled=true}
  },[])
  return <Sheet title={error?'PDF 未能导入':'正在读取课表 PDF'} sub={school||'仅在本机读取'}>
    {error?<><Note warn>{error}</Note>
      <button class="primary" onClick={()=>replace('imports')}>选择文件或重试</button>
      <button class="text-action center" onClick={()=>push('guide',{topic:'pdf'})}>查看 PDF 导入教程</button></>:
      <div class="loading"><LoaderCircle size={20}/> 正在识别星期、节次和周次…</div>}
  </Sheet>
}
export function Schools(){
  const {state,push,notice,t,update}=useApp()
  const [q,setQ]=useState(''),[custom,setCustom]=useState(false)
  const [name,setName]=useState(''),[url,setUrl]=useState('')
  const list=schoolMatches(q,state.recent,campus)
  function next(){
    if(!clean(name,38)){notice('请先填写学校名称');return}
    try{push('portal',{school:{name:clean(name,38),url:normalizeAddress(url),kind:'自定义入口'}})}
    catch(e){notice(e.message)}
  }
  if(custom)return <Sheet title="填写教务入口" goBack={()=>setCustom(false)} footer={<button class="primary" onClick={next}>核对网址</button>}>
    <TextEntry label="学校名称" value={name} max={38} set={setName} placeholder="例如 南昌工学院"/>
    <TextEntry label="官网或教务系统网址" value={url} set={setUrl} type="url" max={1200} placeholder="https://"/>
    <Note>请从学校公开网站复制 HTTPS 链接。不要粘贴带有学号、密码或登录凭证的个人页面地址。</Note>
  </Sheet>
  return <Sheet title="选择学校" sub={directory.length+' 所学校 · 支持自定义网址'} cls="tall" footer={<button class="secondary" onClick={()=>{setName(q);setCustom(true)}}><Plus size={17}/>填写其他学校的教务网址</button>}>
    <div class="sticky-search"><div class="search-box"><Search size={18}/><input aria-label="查找学校" placeholder="输入学校名或域名" type="search" value={q} onInput={e=>setQ(e.currentTarget.value)}/></div></div>
    {list.length===0&&<Blank title="没找到这所学校" sub="可以手动填写学校官网或教务入口"/>}
    {list.map((s,i)=><Row key={s.name} label={s.name} icon={i<3?School:null} sub={new URL(s.url).host} end={state.recent.some(r=>r.name===s.name)?'最近':s.kind} click={()=>push('portal',{school:s})}/>)}
    {state.recent.length>0&&<button class="text-action center" onClick={()=>{update({recent:[]});notice('已清除最近入口')}}>清除最近入口</button>}
  </Sheet>
}
export function PortalInfo({school}){
  const {t,notice}=useApp()
  const links=sitesFor(school)
  const [selected,setSelected]=useState(links.find(s=>s.url===school.url)||school)
  const [custom,setCustom]=useState(''),[editing,setEditing]=useState(false)
  const host=new URL(selected.url).host
  function open(){
    try {
      const url=normalizeAddress(selected.url)
      if(!native){notice('请在安卓 App 内打开学校网站');return}
      native.portal(school.name,url,defaultWeeks(t,school.name))
    } catch(e){notice(e.message)}
  }
  return <Sheet title={school.name} help="extract" sub="核对网站域名后，在学校页面自行登录" footer={<button class="primary" onClick={open}><Globe2 size={19}/>打开{selected.kind||'教务入口'}</button>}>
    <div class="portal-links">
      {links.map(s=><button key={s.url} class={s.url===selected.url?'selected-link':''} onClick={()=>setSelected(s)}>
        <span><b>{s.kind||'教务入口'}</b><small>{new URL(s.url).host}</small></span>{s.url===selected.url&&<Check size={20}/>}
      </button>)}
    </div>
    {editing?<div class="inline-input"><input value={custom} placeholder="https://学校教务网址" aria-label="自定义教务地址" onInput={e=>setCustom(e.currentTarget.value)}/>
      <button class="text-action" onClick={()=>{try{setSelected({name:school.name,url:normalizeAddress(custom),kind:'教务入口'});setEditing(false)}catch(e){notice(e.message)}}}>使用</button></div>:
      <div class="portal-more"><button onClick={()=>setEditing(true)}>更换网址</button><button onClick={()=>{copy(selected.url);notice('网址已复制')}}>复制入口</button></div>}
    {!links.some(s=>s.url===selected.url)&&<p class="helper wrap">{selected.url}</p>}
    <ol class="steps">
      <li>{selected.kind==='学校官网'?'打开':'登录 '}<strong>{host}</strong>，{selected.kind==='学校官网'?'从官网找到教务系统或学生门户。':'进入教务系统。'}</li>
      <li>打开「个人课表查询」或「我的课表」，选对学年、学期和全部周次，点「查询」。</li>
      <li>点学校的「输出PDF」，下载后自动核对。也可以在表格或列表页面点底部「提取当前课表」。</li>
    </ol>
    <Note>{school.name===ncpu.name?'内嵌页面提取不了时，直接选「教务系统」。连接慢时可切换到「智慧校园」。':'部分学校入口仅限校园网。'}学校限制内嵌访问时，请在浏览器下载 PDF，再选择「导入本地 PDF 课表」。</Note>
    <p class="privacy-foot"><LockKeyhole size={15}/>只接收你选择的课表，关闭学校页面后清理登录会话。</p>
  </Sheet>
}
export function TextImport(){
  const {push,notice,t}=useApp()
  const [input,setInput]=useState(''),[error,setError]=useState('')
  const parse=()=>{
    try{
      const result=parseText(input,defaultWeeks(t))
      if(!result.courses.length&&!result.settings)throw Error('没有识别到课程。请参考示例，每行写清课名、星期和节次。')
      push('review',{result,school:t.school})
    }catch(e){setError(e.message)}
  }
  return <Sheet title="粘贴课表" sub="只粘贴课程内容，请勿粘贴账号或登录信息" footer={<button class="primary" disabled={!input.trim()} onClick={parse}>识别课表</button>}>
    <textarea class="paste" aria-label="课表文本" rows="8" placeholder="高等数学 周一 1-2节 1-16周 教一302 陈老师" value={input} onInput={e=>{setInput(e.currentTarget.value);setError('')}}/>
    {error&&<p class="error">{error}</p>}
    <div class="section-title"><h3>示例格式</h3><button class="text-action" onClick={()=>{setInput(sampleText);setError('')}}>填入示例</button></div>
    <div class="sample-text">{sampleText}</div>
    <p class="helper">支持单双周、分段周次、从 Excel 复制的表格、常见正方教务 JSON。每条课程请单独写一行。</p>
  </Sheet>
}
export function ChooseSheet({sheets}){
  const {push,t}=useApp()
  return <Sheet title="选择工作表" sub="发现多张课表，请选择本学期对应的表">
    {sheets.map(s=><Row key={s.sheet} icon={SheetIcon} label={s.sheet} end={s.courses.length+' 项'} click={()=>push('review',{result:s,school:t.school})}/>)}
  </Sheet>
}
export function StartDate({value,set}){
  return <Field label="第一周的周一" note="选其他日期会自动对齐周一">
    <input type="date" min="1990-01-01" max="2100-12-31" value={value} onChange={e=>{const d=e.currentTarget.value;if(validDate(d))set(monday(d))}}/>
  </Field>
}
export function SchoolTerms({form,change,min=1}){
  if(form.school?.trim()!==ncpu.name)return null
  const found=campusTerms.find(t=>form.start===t.start)
  function choose(t){
    const same=campusTerms.some(c=>c.name===form.name)||/^\d{4} 年[春秋]季学期$/.test(form.name)
    change({...t,weeks:Math.max(t.weeks,min),name:same?t.name:form.name})
  }
  return <div class="school-terms">
    <h3>南昌工学院教学周历</h3>
    <div class="presets">{campusTerms.map(term=><button key={term.start} type="button" class={found===term?'on':''} onClick={()=>choose(term)}>
      {term.start.slice(0,4)} {term.start===campusTerms[0].start?'秋':'春'} · {term.start.slice(5).replace('-','/')}
    </button>)}</div>
    <small>2026–2027 学年，每学期 19 周。节次时间请另行核对。</small>
  </div>
}
export function Review({result,school,site}){
  const {t,state,push,notice,setData}=useApp()
  const draft=useMemo(()=>{
    try{return tableFromResult(result,school)}
    catch(e){return {error:e.message}}
  },[result])
  const [form,setForm]=useState(draft),[mode,setMode]=useState('new')
  if(draft.error)return <Sheet title="请检查课表"><Note warn>{draft.error}</Note></Sheet>
  const {courses}=form
  const detected=academicTerm(result.term)
  const first=courses[0]
  const counts=conflicts(courses),n=weekOf(form),allowMerge=!t.demo && !result.settings
  const minWeeks=Math.max(1,...courses.map(c=>Math.max(...c.weeks)))
  const change=values=>setForm(f=>({...f,...values}))
  function submit() {
    if(!courses.length&&!result.settings){notice('请至少保留一项课程');return}
    if(!clean(form.name,36)||!validDate(form.start)){notice('请检查课表名称和开学日期');return}
    let selected={...form,school:clean(form.school,38),name:clean(form.name,36),courses:result.settings?courses:dedupe(courses)}
    let tables
    if(mode==='merge'){
      if(courses.some(c=>c.to>t.slots.length||c.weeks.some(w=>w>t.weeks))){notice('当前课表节次或周数不足，请先调整学期设置或选择新课表');return}
      selected={...t,courses:dedupe([...t.courses,...courses])}
      tables=state.tables.map(a=>a.id===t.id?selected:a)
    }else{
      if(state.tables.length>=24){notice('课表已达 24 张，请先移除不用的课表');return}
      tables=[selected,...state.tables]
    }
    let recent=state.recent
    if(site)try{recent=[recentSite(site),...recent.filter(r=>r.name!==site.name)].slice(0,8)}catch{}
    const current=Math.max(1,Math.min(weekOf(selected),selected.weeks))
    const available=[...new Set(selected.courses.flatMap(c=>c.weeks))].sort((a,b)=>a-b)
    const preview=available.includes(current)||!available.length?current:(available.find(w=>w>current)||available[0])
    const done=()=>setData({...state,tables,active:selected.id,recent},selected,
      '已保存 '+selected.courses.length+' 项上课安排'+(preview!==current?'，已打开有课的第 '+preview+' 周':''),preview)
    if(mode==='merge')push('confirm',{title:'合并到当前课表？',text:`沿用「${t.name}」的学期和作息时间。相同课程会合并周次，时间冲突的安排都会保留。`,ok:'合并',action:done})
    else done()
  }
  return <Sheet title="核对课表" sub={`${new Set(courses.map(c=>c.name)).size} 门课程 · ${courses.length} 项上课安排`} cls="tall" footer={<button class="primary" onClick={submit}>{mode==='new'?'保存为新课表':'合并到当前课表'}</button>}>
    {(result.source==='PDF'||detected)&&<div class="recognition">
      <b><FileText size={17}/>{result.source==='PDF'?'PDF · ':''}{detected||'请核对学期'}</b>
      {first&&<p>{first.name} · 周{days[first.day-1]} {periodText(first)} · {weeksText(first.weeks)}{courses.length>1?' 等 '+courses.length+' 项':''}</p>}
      {courses.length===1&&<small>文件或页面中识别到 1 项安排。如有缺课，请检查学期和查询范围。</small>}
      {mode==='new'&&<small>{form.school===ncpu.name&&campusTerms.some(a=>a.start===form.start)?'已匹配南昌工学院周历，请核对节次时间。':'开学日期是估算值，请按校历核对第一周的周一。'}</small>}
      {mode==='new'&&!form.school&&detected?.startsWith('2026-2027')&&<button type="button" class="text-action" onClick={()=>{
        const preset=termTable(ncpu.name,detected)
        change({school:ncpu.name,name:preset.name,start:preset.start,weeks:Math.max(minWeeks,preset.weeks)})
      }}>使用南昌工学院校历</button>}
    </div>}
    {allowMerge&&<Tabs items={[['new','新建课表'],['merge','合并到当前']]} value={mode} set={setMode}/>}
    {mode==='new'?<>
      <TextEntry label="课表名称" max={36} value={form.name} set={name=>change({name})}/>
      <TextEntry label="学校" max={38} value={form.school} set={school=>change({school})} placeholder="选填，可在桌面组件显示"/>
      <SchoolTerms form={form} change={change} min={minWeeks}/>
      <StartDate value={form.start} set={start=>change({start})}/>
      <div class="pair align"><Selector label="学期周数" items={allWeeks(40).filter(w=>w>=minWeeks).map(w=>[w,'共 '+w+' 周'])} value={form.weeks} change={v=>change({weeks:+v})}/>
        <span class="helper">{n<=0?'学期还未开始':n>form.weeks?'所选学期已结束':'当前第 '+n+' 周'}</span></div>
      <p class="helper">{result.settings?'将恢复备份中的作息。':'当前使用通用作息，保存后请在「设置 → 作息时间」核对上课时刻。'}原来的课表会保留。</p>
    </>:<Note warn={!!detected&&draft.name!==t.name}>合并到「{t.name}」，相同安排自动合并周次。{detected&&draft.name!==t.name?'课表名称与识别的学期不同，请确认是否属于同一学期。':''}</Note>}
    {(result.warnings||[]).map((s,i)=><Note key={i} warn>{s}</Note>)}
    {counts>0&&<Note warn>发现时间重叠的课程，可点课程核对或修改。</Note>}
    <div class="section-title"><h3>点击课程可修改</h3><button class="text-action" onClick={()=>change({courses:draft.courses})}><RotateCcw size={14}/>还原</button></div>
    {courses.map(c=><CourseRow key={c.id} course={c} sub={['周'+days[c.day-1]+' '+periodText(c),weeksText(c.weeks),c.room,c.teacher].filter(Boolean).join(' · ')}
      click={()=>push('course',{course:c,table:form,onSave:updated=>change({courses:courses.map(x=>x.id===c.id?updated:x)})})}
      action={<IconButton title={'移除'+c.name} icon={Trash2} size={17} onClick={()=>change({courses:courses.filter(x=>x.id!==c.id)})}/>}/>)}
    <button class="secondary" onClick={()=>push('course',{table:form,onSave:c=>change({courses:[...courses,c]})})}><Plus size={17}/>补充一门课</button>
  </Sheet>
}
