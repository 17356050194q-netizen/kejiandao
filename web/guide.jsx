import {useState} from 'preact/hooks'
import {Search,BookOpen,FileText,CalendarCheck2,PanelsTopLeft,Check,ArrowRight,ChevronRight} from 'lucide-preact'
import {Sheet,Row,Note,Blank,Cat,useApp} from './shared.jsx'
import {guides,fillApp} from './guide-content.js'
import {appName} from './platform.js'

const byId=Object.fromEntries(guides.map(g=>[g.id,g]))
const text=s=>fillApp(s,appName)
const groups=[...new Set(guides.map(g=>g.section))]
const quick=[['pdf',FileText,'读 PDF'],['widget',PanelsTopLeft,'放到桌面'],['calendar',CalendarCheck2,'写入日历']]
export function Guide({topic,fromIndex=false}){
  const {push,pop,replace}=useApp()
  const [search,setSearch]=useState('')
  const entry=byId[topic]
  const q=search.trim().toLowerCase().replace(/\s+/g,'')
  const click=id=>push('guide',{topic:id,fromIndex:true})
  if(!entry)return <Sheet title="使用教程" sub="常用操作和问题排查 · 离线可查" cls="tall help-index">
    <div class="sticky-search"><div class="search-box"><Search size={18}/>
      <input aria-label="搜索使用教程" type="search" placeholder="搜索 PDF、桌面、日历、调课…" value={search} onInput={e=>setSearch(e.currentTarget.value)}/>
    </div></div>
    {!q&&<div class="guide-quick">{quick.map(([id,Icon,label])=><button key={id} onClick={()=>click(id)}><Icon size={21}/><b>{label}</b></button>)}</div>}
    {groups.map(group=>{
      const items=guides.filter(g=>g.section===group&&text([g.title,g.brief,...g.steps,g.tip].join('')).toLowerCase().replace(/\s+/g,'').includes(q))
      if(!items.length)return null
      return <div key={group} class="guide-group"><div class="section-title"><h3>{group}</h3><small>{items.length} 篇</small></div>
        {items.map(g=><Row key={g.id} label={g.title} sub={g.brief} click={()=>click(g.id)}/>)}
      </div>
    })}
    {q&&!guides.some(g=>text([g.title,g.brief,...g.steps,g.tip].join('')).toLowerCase().replace(/\s+/g,'').includes(q))&&<Blank title="没有匹配的教程" sub="试试更短的关键词，比如「周次」或「下载」"><button class="text-action" onClick={()=>setSearch('')}>查看全部</button></Blank>}
  </Sheet>
  const action=fromIndex&&entry.action
  const related=id=>replace('guide',{topic:id,fromIndex})
  return <Sheet title={entry.title} sub={entry.section+' · '+entry.steps.length+' 个步骤'} cls="guide-detail" goBack={pop}
    footer={<button class="primary" onClick={()=>action?replace(action[0]):pop()}>{action?<>{action[1]}<ArrowRight size={18}/></>:<><Check size={18}/>返回继续操作</>}</button>}>
    <ol class="steps howto">{entry.steps.map((step,i)=><li key={i}>{text(step)}</li>)}</ol>
    <Note cls="guide-tip"><Cat/>{text(entry.tip)}</Note>
    <div class="section-title"><h3>相关教程</h3>{!fromIndex&&<button class="text-action" onClick={()=>replace('guide')}><BookOpen size={15}/>全部教程</button>}</div>
    {entry.related.map(id=><Row key={id} label={byId[id].title} click={()=>related(id)}/>)}
  </Sheet>
}
