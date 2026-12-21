import {createContext} from 'preact'
import {useContext,useRef,useEffect,useState} from 'preact/hooks'
import {X,ChevronRight,ChevronLeft,Check,TriangleAlert,LoaderCircle,BookOpen} from 'lucide-preact'
import {cardVars} from './skins.js'
import {tap} from './platform.js'

export const AppContext=createContext(null)
export const useApp=()=>useContext(AppContext)
export function IconButton({title,icon:Icon,cls='',size=20,...other}){
  return <button type="button" aria-label={title} title={title} class={'icon-btn '+cls} {...other}><Icon size={size}/></button>
}
export function Head({title,sub,children}){
  return <div class="page-head"><div><h1>{title}</h1>{sub&&<p>{sub}</p>}</div><div class="page-actions">{children}</div></div>
}
const helpTopics={'核对课表':'review','选择学校':'portal','填写教务入口':'portal','粘贴课表':'files','选择工作表':'files',
  '我的课表':'backup','选择教学周':'home','学期与学校':'time','新建空白课表':'time','作息时间':'time',
  '课程详情':'change','添加课程':'edit','编辑课程':'edit','临时调课':'change','同时段课程':'edit',
  '添加待办':'tasks','编辑待办':'tasks','预览新皮肤':'skin','调整皮肤':'skin','课程标签':'labels',
  '上课提醒':'reminder','备份与恢复':'backup'}
export function Sheet({title,sub,children,footer,cls='',close,goBack,style,help=helpTopics[title]}){
  const {pop,push}=useApp()
  const scroll=useRef(null),anchor=useRef(0)
  const dismiss=close||pop
  useEffect(()=>{if(scroll.current)scroll.current.scrollTop=0},[])
  return <div class={'veil '+cls} style={style} onClick={e=>{if(e.target===e.currentTarget)dismiss()}}>
    <section class="sheet" role="dialog" aria-modal="true" aria-label={title}>
      <div class="sheet-top" onTouchStart={e=>anchor.current=e.touches[0].clientY} onTouchEnd={e=>{if(e.changedTouches[0].clientY-anchor.current>65)dismiss()}}>
        <div class="grip"/>
        <div class="sheet-head">{goBack&&<IconButton icon={ChevronLeft} title="返回" onClick={goBack}/>}
          <div><h2>{title}</h2>{sub&&<p>{sub}</p>}</div>
          {typeof help==='string'&&<IconButton icon={BookOpen} title="查看操作教程" size={18} cls="help-button" onClick={()=>push('guide',{topic:help})}/>}
          <IconButton icon={X} title="关闭" cls="close" onClick={dismiss}/>
        </div>
      </div>
      <div class="sheet-body" ref={scroll}>{children}</div>
      {footer&&<footer class="sheet-footer">{footer}</footer>}
    </section>
  </div>
}
export function Row({icon:Icon,label,sub,end,click,cls='',arrow=true,danger=false,disabled=false}){
  const Tag=click?'button':'div'
  return <Tag type={click?'button':undefined} disabled={disabled} class={'row '+cls+(danger?' danger':'')} onClick={click}>
    {Icon&&<span class="row-icon"><Icon size={20}/></span>}
    <span class="row-body"><b>{label}</b>{sub&&<small>{sub}</small>}</span>{end!==undefined&&<span class="row-end">{end}</span>}
    {click&&arrow&&<ChevronRight class="arrow" size={17}/>}
  </Tag>
}
export function Switch({active,onChange,label,sub,icon}){
  return <Row label={label} sub={sub} icon={icon} click={()=>{tap();onChange(!active)}} arrow={false}
    end={<span role="switch" aria-checked={active} aria-label={label} class={'toggle '+(active?'on':'')}><i/></span>}/>
}
export function Field({label,children,note,cls=''}){
  return <label class={'field '+cls}><span class="field-label">{label}{note&&<small>{note}</small>}</span>{children}</label>
}
export function TextEntry({value,set,label,max=40,placeholder='',autoFocus=false,cls='',...etc}){
  return <Field label={label} cls={cls}><input maxLength={max} value={value??''} onInput={e=>set(e.currentTarget.value)} placeholder={placeholder} autoFocus={autoFocus} {...etc}/></Field>
}
export function Selector({value,items,change,label,cls=''}){
  return <select value={String(value)} aria-label={label} class={cls} onChange={e=>change(e.currentTarget.value)}>
    {items.map(item=><option key={Array.isArray(item)?item[0]:item} value={Array.isArray(item)?item[0]:item}>{Array.isArray(item)?item[1]:item}</option>)}
  </select>
}
export function Tabs({items,value,set,label}){
  return <div class="segments" aria-label={label}>{items.map(([key,name])=>
    <button type="button" key={key} class={value===key?'chosen':''} aria-pressed={value===key} onClick={()=>set(key)}>{name}</button>)}</div>
}
export function Range({label,min=0,max=100,value,change,suffix='%'}){
  return <label class="range"><div>{label}<span>{value}{suffix}</span></div><input type="range" min={min} max={max} value={value} onInput={e=>change(+e.currentTarget.value)}/></label>
}
export function FilePick({accept='',onFile,children,cls=''}) {
  const ref=useRef(null),{notice}=useApp()
  const [busy,setBusy]=useState(false)
  return <div class={'filepick '+cls}>
    <input hidden ref={ref} type="file" accept={accept} onChange={async e=>{
      const f=e.currentTarget.files?.[0]
      e.currentTarget.value=''
      if(!f)return
      setBusy(true)
      try{await onFile(f)}catch(error){notice(error.message||'没有读到文件，请重试')}finally{setBusy(false)}
    }}/>
    {busy?<div class="loading"><LoaderCircle size={19}/> 正在读取文件…</div>:children(()=>ref.current?.click())}
  </div>
}
export function Section({name,children,after}){
  return <section class="section">{name&&<div class="section-title"><h3>{name}</h3>{after}</div>}<div class="group">{children}</div></section>
}
export function Note({children,warn=false,cls=''}){
  return <div class={'note '+cls+(warn?' warn':'')}>{warn&&<TriangleAlert size={16}/>}<div>{children}</div></div>
}
export function Blank({title,sub,children}){
  return <div class="blank"><img src="images/cat.webp" alt=""/><b>{title}</b>{sub&&<p>{sub}</p>}{children}</div>
}
export function Confirm({title,text,ok='确定',action,danger=false}){
  const {pop}=useApp()
  return <Sheet title={title} footer={<div class="actions"><button class="secondary" onClick={pop}>取消</button><button class={'primary '+(danger?'delete':'')} onClick={action}>{ok}</button></div>}>
    <p class="confirm-text">{text}</p>
  </Sheet>
}
export function CourseRow({course:c,sub,click,action}){
  const {tokens}=useApp()
  return <div class="course-row" style={cardVars(tokens.cards[c.color||0])}>
    <button onClick={click} disabled={!click} type="button" class="course-line">
      <span class="bar"/><span><b>{c.name}</b><small>{sub}</small></span>
      {click&&!action&&<ChevronRight class="arrow" size={17}/>}
    </button>{action}
  </div>
}
export function Palette({palette,value,select}){
  return <div class="dots">{palette.map((c,i)=><button key={i} class={'swatch '+(i===value?'selected':'')} aria-label={'颜色 '+(i+1)} style={{'--swatch':c}} type="button" onClick={()=>select(i)}>{i===value&&<Check size={17}/>}</button>)}</div>
}
export const Cat=({cls=''})=><img class={'cat '+cls} src="images/cat.webp" alt=""/>

