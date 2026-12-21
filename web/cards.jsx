import {useState} from 'preact/hooks'
import {Check,Palette as PaletteIcon, ChevronRight} from 'lucide-preact'
import {cardVars,skinTokens,styleFor,cardStyles} from './skins.js'
import {useApp,Sheet,Note} from './shared.jsx'
import {tap} from './platform.js'

// Small original 9 x 9 motifs. Solid fills keep the sprites clear at low density.
const icons=[
  'M1 1H4V2H5V1H8V2H9V5H8V6H7V7H6V8H5V9H4V8H3V7H2V6H1V5H0V2H1Z',
  'M4 0H5V2H6V3H9V4H8V5H7V6H8V9H7V8H5V7H4V8H2V9H1V6H2V5H1V4H0V3H3V2H4Z',
  'M0 1H3V2H4V4H5V2H6V1H9V4H8V5H6V6H5V9H4V6H3V5H1V4H0Z',
  'M3 0H6V1H7V2H8V3H9V6H8V7H7V8H6V9H3V8H2V7H1V6H0V3H1V2H2V1H3ZM2 3V6H3V7H6V6H7V3H6V2H3V3Z',
  'M5 0H8V1H7V2H6V3H5V5H8V6H7V7H6V8H5V9H3V8H4V7H5V6H1V5H2V4H3V3H4V2H5Z',
  'M3 0H6V1H4V2H3V5H4V6H5V7H8V6H9V7H8V8H7V9H3V8H2V7H1V6H0V3H1V2H2V1H3Z',
  'M4 1H6V0H9V4H8V3H7V2H6V7H5V8H2V7H1V5H2V4H4Z',
  'M3 0H6V3H9V6H6V9H3V6H0V3H3Z'
]
export function Motif({color=0}){
  return <svg class="motif" aria-hidden="true" viewBox="0 0 9 9" width="10" height="10" shape-rendering="crispEdges"><path fill="currentColor" fill-rule="evenodd" d={icons[color%8]}/></svg>
}
const samples=[['高等数学','教一 302'],['大学英语','外语 205'],['程序设计','实训 305']]
export function CardChoices({s,value,change}){
  const {cards}=skinTokens(s)
  return <div class="label-choices">{cardStyles.map(([key,label,caption])=><button type="button" key={key}
    class={'label-option '+(key===value?'chosen':'')} onClick={()=>{tap();change(key)}} aria-pressed={key===value}>
    <span class="label-samples">
      {samples.map(([name,room],i)=><span key={name} class={'lesson card-'+key} style={cardVars(cards[i])}>
        <strong>{name}</strong><span class="location">{room}</span>
        {key==='pixel'&&<Motif color={i}/>}
      </span>)}
    </span>
    <span class="label-name"><b>{label}</b>{value===key&&<Check size={17} strokeWidth={2.8}/>}</span>
    <small>{caption}</small>
  </button>)}</div>
}
export function Labels(){
  const {state,pref,skin,pop,notice}=useApp()
  const [chosen,set]=useState(state.prefs.cardStyle||'auto')
  function apply(){
    if(pref({cardStyle:chosen})){pop();notice(chosen==='auto'?'课程标签将跟随皮肤':'已更新课程标签')}
  }
  return <Sheet title="课程标签" sub="可以只换标签，保留现在的壁纸" footer={<button class="primary" onClick={apply}>应用标签样式</button>}>
    <button class={'auto-card '+(chosen==='auto'?'chosen':'')} onClick={()=>set('auto')}>
      <span>跟随皮肤</span><small>当前为{cardStyles.find(a=>a[0]===styleFor(skin))?.[1]}</small>
      {chosen==='auto'&&<Check size={18}/>}
    </button>
    <CardChoices s={skin} value={chosen==='auto'?'auto':chosen} change={set}/>
    <Note>指定样式后，更换壁纸时也会保留。想让每套皮肤使用自己的标签，选择「跟随皮肤」。课程详情里还可以单独设置。</Note>
  </Sheet>
}
