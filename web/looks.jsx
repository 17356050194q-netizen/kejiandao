import {useState,useRef,useLayoutEffect} from 'preact/hooks'
import {ImagePlus, Check, ArrowDownToLine, ArrowUpFromLine, Trash2, Settings2, Plus, ChevronRight, ChevronLeft, LayoutPanelTop, SlidersHorizontal, GalleryHorizontalEnd, Paintbrush, Brush, FileUp, Image, CircleCheck, PencilLine, Download, Upload, Palette as PaletteIcon, Layers, AppWindow, PictureInPicture2, Sun, Moon} from 'lucide-preact'
import {AppContext,useApp,Sheet,Head,Row,IconButton,Note,Field,Section,TextEntry,Palette,FilePick,Tabs,Range,Cat,Switch,Selector} from './shared.jsx'
import {Schedule} from './schedule.jsx'
import {cardStyles,styleFor} from './skins.js'
import {builtins,alpha,artStyle,skinTokens,skinVars,cardVars,fromPackage,toPackage,fitPhoto,generatedPalette,mix,estimateColors} from './skins.js'
import {appName,campus,copy,exportFile,native,readPhoto,writePhoto,deletePhoto,skinPreview,tap} from './platform.js'
import {uid,clean,activeDay,days,weekday,shortDay,allWeeks,shift,monday,weekOf} from './domain.js'
import {readJson} from './files.js'
import {widgetStatus} from './widget-help.js'

const accents=['#2c7bd8','#10a989','#82ae46','#dc8d28','#df596e','#a268da','#555fb4','#3b4b62']
const themeCaption={pixel:'晴天 · 绿草地和书包猫',pink:'傍晚 · 海边的放学路',night:'深夜 · 陪猫咪看星星',paper:'留白 · 安静的纸张',photo:'用喜欢的图片装扮课表'}
export function MiniSchedule({s,week}){
  const {today}=useApp()
  const t=skinTokens(s)
  const photo=s.art==='photo',full=photo&&s.placement==='full'
  const fill=full?alpha(t.surface,(s.opacity??90)/100):t.surface
  const names=['高等数学','大学英语','体育','程序设计','数据结构','大学物理','艺术鉴赏','线性代数']
  const pattern=[0,-1,3,1,-1,-1,4,1,2,-1,6,7,5,-1]
  const start=monday(today)
  return <div class={'mini-schedule art-'+s.art+(t.dark?' dark':'')} style={skinVars(s)}>
    {full&&<div class="mini-art" style={artStyle(s)}/>}
    <div class="mini-top" style={{background:full?'transparent':t.sky}}>
      {!full&&<div class="mini-art" style={artStyle(s)}/>}
      {photo&&<div class="mini-art" style={{background:`linear-gradient(100deg,${alpha(t.surface,.94)},${alpha(t.surface,.68)} 37%,transparent 85%)`}}/>}
      {s.art==='paper'&&<><div class="paper-lines"/><Cat/></>}
      <div class="minititle"><b>第 {week} 周</b><ChevronRight size={12}/></div>
      <span>{shortDay(start)} — {shortDay(shift(start,6))}</span>
    </div>
    <div class="mini-board" style={{background:fill}}>
      <div class="mini-week">{days.map((d,i)=><span key={d} class={i+1===weekday(today)?'chosen':''}>{d}</span>)}</div>
      <div class="mini-cards">{pattern.map((p,i)=><span key={i} class={p<0?'':'card-'+styleFor(s)} style={p<0?{}:cardVars(t.cards[p])}>{names[p]}</span>)}</div>
    </div>
  </div>
}
function WidgetPreview({s,prefs}){
  const {t,today}=useApp()
  const [offset,set]=useState(0),date=shift(today,offset)
  const currentMins=new Date().getHours()*60+new Date().getMinutes()
  const list=activeDay(t,date)
  const selectedWeek=weekOf(t,date)
  const records=list.filter(c=>!prefs.hideFinished||offset!==0||Number(t.slots[c.to-1][1].split(':')[0])*60+Number(t.slots[c.to-1][1].split(':')[1])>currentMins)
  const theme=skinTokens(s),bg=prefs.widgetTone==='dark'?'#f5f9ff':prefs.widgetTone==='light'?'#182532':mix(theme.surface,theme.accent,theme.dark?.08:.09)
  let name=prefs.widgetSchool?(t.school||t.name):appName
  if(t.demo&&t.school)name+=' · 示例'
  return <div class="widget-wall">
    <div class="widget-sample" style={{...skinVars(s),color:prefs.widgetTone==='dark'?'#132637':prefs.widgetTone==='light'?'#ffffff':theme.ink,backgroundColor:alpha(bg,prefs.widgetOpacity/100)}}>
      {prefs.widgetArt&&s.art!=='paper'&&(!records.length||s.art==='photo')&&<div class="mini-art" style={{...artStyle(s),opacity:.19*prefs.widgetOpacity/100}}/>}
      <div class="widget-top"><b>{name}</b><button aria-label="前一天" onClick={()=>set(offset-1)}><ChevronLeft size={17}/></button>
        <button aria-label="回到今天" onClick={()=>set(0)}>{shortDay(date)} 周{days[weekday(date)-1]}</button>
        <button aria-label="后一天" onClick={()=>set(offset+1)}><ChevronRight size={17}/></button></div>
      <div class="widget-days">
        {records.length?records.slice(0,3).map(c=><div key={c.id} class="widget-row" style={{borderColor:s.palette[c.color||0]}}><span>{t.slots[c.from-1][0]}</span><b>{c.name}</b><span>{c.room}</span></div>):
          <div class="widget-blank"><Cat/><span>{list.length?'今天的课都上完啦':!t.courses.length?'点这里添加第一门课':selectedWeek<1?'学期还没开始':selectedWeek>t.weeks?'本学期已结束':(offset===0?'今天':'这天')+'没有课啦'}</span></div>}
      </div>
    </div>
  </div>
}
function SkinTile({item}){
  const {state,update,push,notice}=useApp()
  const active=state.theme===item.id
  const s=skinPreview(item)
  const select=()=>{
    if(active){push('skin',{item:s});return}
    if(update({theme:s.id,prefs:{...state.prefs,widgetOpacity:s.widgetOpacity??92}})){
      tap();notice('已换上「'+s.name+'」')
    }
  }
  return <button class={'skin-tile '+(active?'selected-tile':'')} onClick={select} aria-pressed={active}>
    <div class={'tile-image art-'+item.art} style={{backgroundColor:s.sky||'#f3f4fc'}}>
      <div class="mini-art" style={artStyle(s)}/>
      {s.art==='paper'&&<><div class="paper-lines"/><Cat/></>}
      {active&&<span class="tile-check"><Check size={14} strokeWidth={3}/></span>}
      <div class="palette-strip">{s.palette.slice(0,5).map((c,i)=><i style={{backgroundColor:c}} key={i}/>)}</div>
    </div>
    <span class="tile-label"><b>{s.name}</b><small>{active?'使用中':s.tag}</small></span>
  </button>
}
export function Looks(){
  const {state,skin,week,push,notice}=useApp()
  async function newPhoto(f){
    const item=await fitPhoto(f)
    push('skin',{item,fresh:true})
  }
  async function importSkin(file){
    const item=fromPackage(await readJson(file))
    if(item.art==='photo')item.preview=(await fitPhoto(item.preview)).preview
    push('skin',{item,fresh:true})
  }
  return <div class="page looks-page">
    <Head title="换肤" sub="今天，换个心情"><button class="text-action guide-link" onClick={()=>push('guide',{topic:'skin'})}>换肤教程</button><IconButton icon={SlidersHorizontal} title="调整当前皮肤" cls="round" onClick={()=>push('skin',{item:skin})}/></Head>
    <div class="look-actions">
      <FilePick accept="image/*" onFile={newPhoto}>{open=><button class="primary" onClick={open}><ImagePlus size={19}/>相册选壁纸</button>}</FilePick>
      <FilePick onFile={importSkin}>{open=><button class="secondary" onClick={open}><FileUp size={18}/>导入皮肤包</button>}</FilePick>
    </div>
    <div class="tag-shortcut"><Row icon={Layers} label="课程标签" end={cardStyles.find(a=>a[0]===styleFor(skin,state.prefs))[1]} click={()=>push('labels')}/></div>
    <div class="section-title"><h3>精选皮肤</h3><small>点击即换肤</small></div>
    <div class="skin-grid">{builtins.map(s=><SkinTile key={s.id} item={s}/>)}</div>
    {state.skins.length>0&&<><div class="section-title"><h3>我的皮肤</h3><small>{state.skins.length} / 20</small></div>
      <div class="skin-grid">{state.skins.map(s=><SkinTile key={s.id} item={s}/>)}</div></>}
    <Section name="个性化">
      <Row icon={PaletteIcon} label="调整与分享当前皮肤" sub={skin.name} click={()=>push('skin',{item:skin})}/>
      <Row icon={PictureInPicture2} label="桌面小组件" sub="预览今日课表，调整背景透明度" click={()=>push('widget')}/>
    </Section>
    <p class="page-hint">壁纸保存在本机。分享皮肤包会包含图片和主题颜色，不含课表。</p>
  </div>
}

export function SkinEditor({item,fresh=false}){
  const {t,skin,state,week,notice,push,clear,update}=useApp()
  const builtin=builtins.some(s=>s.id===item.id)
  const isCustom=!builtin&&!fresh
  const [draft,set]=useState({...item,widgetOpacity:!fresh&&item.id===state.theme?state.prefs.widgetOpacity:item.widgetOpacity??92})
  const [preview,setPreview]=useState('schedule')
  const change=obj=>set(prev=>({...prev,...obj}))
  const [savedPhoto,setSavedPhoto]=useState(null)
  const photo=draft.art==='photo'
  function save(){
    if(!clean(draft.name,24)){notice('给这套皮肤取个名字吧');return}
    if(!isCustom&&state.skins.length>=20){notice('最多保存 20 套自制皮肤，请先删除一套');return}
    // A new file avoids stale renders, and keeps the previous wallpaper
    // intact until the matching schedule snapshot is safely written.
    const replacing=photo&&isCustom&&!!draft.preview
    const {preview:photoData,...next}={...draft,id:builtin||replacing?uid():draft.id,tag:'我的',name:clean(draft.name,24)}
    if(builtin&&draft.name===item.name)next.name+=' · 自定'
    if(photo&&photoData && !writePhoto(next.id,photoData)){notice('壁纸保存失败，请检查存储空间');return}
    const skins=[next,...state.skins.filter(s=>s.id!==item.id)]
    const styleChanged=styleFor(draft)!==styleFor(item)
    const prefStyle=styleChanged?'auto':(state.prefs.cardStyle||'auto')
    if(update({skins,theme:next.id,prefs:{...state.prefs,widgetOpacity:next.widgetOpacity,cardStyle:prefStyle}})){
      if(replacing&&item.art==='photo')deletePhoto(item.id)
      tap();clear();notice('已保存并应用皮肤')
    }else if(photo&&photoData)deletePhoto(next.id)
  }
  function exportSkin(){
    try{
      const data=toPackage(draft,draft.widgetOpacity,photo?draft.preview||readPhoto(draft.id):'')
      if(!data.name.trim())throw Error('请先给皮肤取名')
      exportFile(data.name.replace(/[\\/:*?"<>|]/g,'_')+'.kjskin',JSON.stringify(data))
    }catch(e){notice(e.message)}
  }
  async function swap(file){
    const next=await fitPhoto(file)
    const patch={...next,id:draft.id,name:draft.name,placement:'full'}
    set(patch);setSavedPhoto(patch);setPreview('schedule')
  }
  function del(){
    push('confirm',{title:'删除这套皮肤？',text:'将切回像素晴空。课程和手机相册中的原图都会保留。',danger:true,ok:'删除',action:()=>{
      if(update({theme:'pixel',skins:state.skins.filter(s=>s.id!==draft.id),prefs:{...state.prefs,widgetOpacity:92}})){
        if(item.art==='photo')deletePhoto(draft.id)
        clear();notice('已删除皮肤')
      }
    }})
  }
  const restore=()=>{set(savedPhoto||item);setPreview('schedule')}
  return <Sheet title={fresh?'预览新皮肤':'调整皮肤'} cls="skin-edit tall" footer={<div class="actions"><button class="secondary" onClick={exportSkin}><Upload size={16}/>导出皮肤包</button><button class="primary" onClick={save}>{builtin?'另存并应用':'保存并应用'}</button></div>}>
    <div class="preview-sticky">
      <Tabs items={[['schedule','课表预览'],['widget','桌面小组件']]} value={preview} set={setPreview}/>
      {preview==='schedule'?<button class="try-button" onClick={()=>push('tryOn',{draft,done:set})}><MiniSchedule s={draft} week={week}/><span class="try-hint">{photo?'全屏取景':'全屏试用'}</span></button>:<WidgetPreview s={draft} prefs={{...state.prefs,widgetOpacity:draft.widgetOpacity}}/>}
    </div>
    <div class="editor-fields">
      {preview==='widget'?<>
        <Range label="组件背景不透明度" value={draft.widgetOpacity} change={widgetOpacity=>change({widgetOpacity})}/>
        <p class="helper">调低后可透出桌面的动态壁纸。预览中的日期箭头也可以点。</p>
      </>:<>
        <div class="look-actions inner">
          <FilePick accept="image/*" onFile={swap}>{open=><button class="secondary" onClick={open}><ImagePlus size={16}/>{photo?'换一张图':'使用相册壁纸'}</button>}</FilePick>
          <button class="secondary" onClick={restore}>还原调整</button>
        </div>
        {photo&&<>
          <Tabs items={[['full','铺满课表'],['header','仅页头']]} value={draft.placement} set={placement=>change({placement})}/>
          <Range label="缩放" min={100} max={220} value={draft.zoom} change={zoom=>change({zoom})}/>
          <Range label="左右取景" value={draft.x} change={x=>change({x})}/>
          <Range label="上下取景" value={draft.y} change={y=>change({y})}/>
          {draft.placement==='full'&&<Range label="课表底色不透明度" min={62} value={draft.opacity} change={opacity=>change({opacity})}/>}
        </>}
        <div class="section-title"><h3>界面模式</h3></div>
        <Tabs items={[['light','浅色'],['dark','深色']]} value={draft.mode} set={mode=>change({mode})}/>
        <Field label="皮肤自带的课程标签"><Selector label="标签样式" items={cardStyles} value={styleFor(draft)} change={cardStyle=>change({cardStyle})}/></Field>
        {state.prefs.cardStyle&&state.prefs.cardStyle!=='auto'&&<p class="helper">已单独指定课表标签。这里改用新样式并保存后，将切回「跟随皮肤」。</p>}
        <div class="section-title"><h3>主题色</h3><label class="accent-pick"><span style={{background:draft.accent}}/>{draft.accent.toUpperCase()}<input aria-label="自定义主题色" type="color" value={draft.accent} onInput={e=>change({accent:e.currentTarget.value,palette:generatedPalette(e.currentTarget.value)})}/></label></div>
        <Palette palette={accents} value={accents.indexOf(draft.accent)} select={i=>change({accent:accents[i],palette:generatedPalette(accents[i])})}/>
        <div class="section-title"><h3>课程配色</h3><small>点击单独调色</small></div>
        <div class="dots">{draft.palette.map((c,i)=><label key={i} class="swatch palette-edit" style={{'--swatch':c}}><PencilLine size={13}/><input aria-label={'编辑课程色 '+(i+1)} type="color" value={c} onInput={e=>change({palette:draft.palette.map((v,j)=>i===j?e.currentTarget.value:v)})}/></label>)}</div>
        <p class="helper">改主题色会重新生成课程色，文字对比度自动调整。</p>
      </>}
      <TextEntry label="皮肤名称" value={draft.name} max={24} set={name=>change({name})}/>
      {isCustom&&<button class="text-action danger center" onClick={del}><Trash2 size={16}/>删除这套皮肤</button>}
      <p class="helper">皮肤包为 .kjskin 文件，可通过「换肤 → 导入皮肤包」使用。分享前请确认壁纸适合公开。</p>
    </div>
  </Sheet>
}
export function WidgetEditor({quick=false}){
  const {skin,state,pref,notice,pop,push}=useApp()
  const [draft,set]=useState(state.prefs)
  const [info,setInfo]=useState(()=>widgetStatus(native))
  // A direct tap uses the already saved timetable and style. Recheck the
  // actual IDs here because a launcher may have bound a widget meanwhile.
  const [stage,status]=useState(()=>quick&&!info.ids.length?(info.supported?'waiting':'manual'):'edit')
  const before=useRef(info.ids)
  function check(manual=false){
    const next=widgetStatus(native)
    setInfo(next)
    if(stage==='edit')return
    if(next.ids.some(id=>!before.current.includes(id))){
      if(stage!=='added'){
        native?.refreshWidgets()
        window.dispatchEvent(new Event('island:widgetAdded'))
        if(quick)native?.showPinnedWidget()
      }
      status('added')
    }else if(manual||stage==='added')status('manual')
  }
  useLayoutEffect(()=>{
    const result=e=>{if(e.detail==='manual'&&stage==='waiting')check(true)}
    const resume=()=>check()
    window.addEventListener('island:pin',result)
    window.addEventListener('island:resume',resume)
    const interval=stage==='waiting'?setInterval(resume,800):0
    const timeout=stage==='waiting'?setTimeout(()=>check(true),4200):0
    return ()=>{
      window.removeEventListener('island:pin',result)
      window.removeEventListener('island:resume',resume)
      clearInterval(interval);clearTimeout(timeout)
    }
  },[stage])
  // Only an explicit tap can enter 'waiting'. Resuming the app, returning
  // from the help page or refreshing the status must never trigger a pin.
  useLayoutEffect(()=>{
    if(stage==='waiting'){
      try{native.pinWidget()}catch{status('manual')}
    }
  },[stage])
  function request(){
    const next=widgetStatus(native)
    if(stage==='manual'&&next.ids.some(id=>!before.current.includes(id))){check();return}
    before.current=next.ids;setInfo(next)
    status(next.supported?'waiting':'manual')
  }
  const change=o=>set(prev=>({...prev,...o}))
  function save(pin){
    if(!pref(draft))return
    if(pin){request();return}
    notice(info.ids.length?'设置已保存，正在刷新桌面组件':'样式已保存。首次使用请点「添加到桌面」',3600)
    if(info.ids.length||!native)pop()
  }
  async function copyKeyword(word){
    try{
      if(!native&&!navigator.clipboard)throw Error()
      await copy(word)
      notice('已复制「'+word+'」，可在系统组件列表粘贴搜索')
    }catch{notice('请在组件列表输入「'+word+'」')}
  }
  const added=stage==='added'
  if(stage!=='edit')return <Sheet title={added?'已检测到新组件':'把课表放上桌面'} sub={appName+' · 今日课表 · 4 × 2'} goBack={()=>status('edit')}
    footer={<div class="actions">
      <button class="secondary" onClick={()=>added?pop():check(true)}>{added?'完成':'重新检查'}</button>
      <button class="primary" onClick={()=>native?native.home():notice('请在安卓手机上操作')}>{added?'去桌面查看':'前往桌面'}</button>
    </div>}>
    <div class="recognition" role="status">
      <b>{added?<><CircleCheck size={18}/>桌面已连接 {info.ids.length} 个组件</>:stage==='waiting'?'请在系统弹窗中确认添加':!info.supported?'此桌面需手动添加':'尚未检测到新组件'}</b>
      <p>{added?'左右箭头切换日期，点日期回到今天，点课程查看详情。':
        stage==='waiting'?'已沿用当前课表和皮肤。请在手机桌面确认添加。':
        (info.ids.length?'已有 '+info.ids.length+' 个组件。':'')+'长按桌面的「'+appName+'」图标，若有「小组件」或「挂件」，点进去就能添加。'}</p>
    </div>
    {stage==='waiting'&&<button class="text-action center" onClick={()=>check(true)}>没有弹窗？查看手动添加步骤</button>}
    {stage==='manual'&&<>
      <h3>从系统组件列表添加</h3>
      <ol class="steps">
        <li>点「前往桌面」。留出 4 列、2 行空位，长按空白处或双指捏合。</li>
        <li>{info.instructions}</li>
        <li>搜<strong>「课表」</strong>，或按应用名「{appName}」展开。找到「{appName} · 今日课表」，长按拖到空位。旧版名称为「今日课表」。</li>
      </ol>
      <div class="actions">
        <button class="secondary" onClick={()=>copyKeyword('课表')}>复制「课表」</button>
        <button class="secondary" onClick={()=>copyKeyword(appName)}>复制「{appName}」</button>
      </div>
      {info.supported&&<button class="text-action center" onClick={request}>再次请求系统添加</button>}
    </>}
    {stage!=='waiting'&&<button class="text-action center" onClick={()=>push('guide',{topic:'widget'})}>组件不显示或没有刷新？</button>}
  </Sheet>
  return <Sheet title={appName+' · 今日课表'} sub="在桌面的小组件列表里搜「课表」或「今日课表」" footer={<div class="actions"><button class={info.ids.length?'primary':'secondary'} onClick={()=>save(false)}>保存设置</button><button class={info.ids.length?'secondary':'primary'} onClick={()=>save(true)}><Plus size={18}/>{info.ids.length?'再添加一个':'添加到桌面'}</button></div>}>
    <div class="widget-status"><span>{info.ids.length?'桌面已连接 '+info.ids.length+' 个':'首次使用请点「添加到桌面」'}</span>
      <button class="text-action" onClick={()=>push('guide',{topic:'widget'})}>使用教程</button></div>
    <WidgetPreview s={skin} prefs={draft}/>
    <Range label="组件背景不透明度" value={draft.widgetOpacity} change={widgetOpacity=>change({widgetOpacity})}/>
    <p class="helper">调低后可透出手机壁纸。选用透明背景时，请搭配文字清晰的桌面。</p>
    <Tabs label="组件文字" items={[['auto','跟随皮肤'],['dark','深色字'],['light','浅色字']]} value={draft.widgetTone||'auto'} set={widgetTone=>change({widgetTone})}/>
    <Switch label="显示学校名称" active={draft.widgetSchool} onChange={widgetSchool=>change({widgetSchool})}/>
    <Switch label="显示皮肤插画" sub="空闲日显示插画，自选壁纸可铺底" active={draft.widgetArt} onChange={widgetArt=>change({widgetArt})}/>
    <Switch label="隐藏已结束的课" active={draft.hideFinished} onChange={hideFinished=>change({hideFinished})}/>
    <Note>「保存设置」只修改样式。没有添加弹窗时，长按桌面空白处或双指捏合。{info.instructions}搜「课表」即可查找。</Note>
    {info.ids.length>0&&<button class="text-action center" onClick={()=>{native?.refreshWidgets();check();notice('已请求刷新今日课表')}}>立即刷新桌面组件</button>}
  </Sheet>
}


export function TryOn({draft,done}){
  const ctx=useApp(),[data,set]=useState(draft)
  const base=useRef(null),area=useRef(null),aspect=useRef(1)
  const custom=data.art==='photo'
  const src=custom?(data.preview||'walls/'+data.id+'.jpg'):''
  const tokens=skinTokens(data)
  function dist(touches){return touches.length<2?0:Math.hypot(touches[0].clientX-touches[1].clientX,touches[0].clientY-touches[1].clientY)}
  const start=e=>{
    if(!custom)return
    const target=area.current.querySelector(data.placement==='header'?'.hero':'.schedule')
    const {width,height}=target.getBoundingClientRect()
    base.current={...data,width,height,px:e.touches[0].clientX,py:e.touches[0].clientY,dist:dist(e.touches)}
  }
  function move(e){
    const b=base.current
    if(!b||!custom)return
    const pinch=dist(e.touches)
    if(pinch&&b.dist){
      set({...bData(b),zoom:Math.min(220,Math.max(100,Math.round(b.zoom*pinch/b.dist)))})
    }else if(!pinch&&!b.dist){
      const ratio=aspect.current,extraW=Math.max(b.width,b.height*ratio)*b.zoom/100-b.width
      const extraH=Math.max(b.height,b.width/ratio)*b.zoom/100-b.height
      const adjust=(v,d,extra)=>extra>1?Math.round(Math.max(0,Math.min(100,v-d*100/extra))):v
      set({...data,x:adjust(b.x,e.touches[0].clientX-b.px,extraW),y:adjust(b.y,e.touches[0].clientY-b.py,extraH)})
    }
  }
  function bData({width,height,px,py,dist,...stored}){return stored}
  return <div ref={area} class={'try-on art-'+data.art+(tokens.dark?' dark':'')} style={skinVars(data)}>
    {src&&<img hidden alt="" src={src} onLoad={e=>aspect.current=e.currentTarget.naturalWidth/e.currentTarget.naturalHeight}/>}
    <div class="try-surface" onTouchStart={start} onTouchMove={move} onTouchEnd={()=>base.current=null}>
      <AppContext.Provider value={{...ctx,skin:data,tokens,state:{...ctx.state,prefs:{...ctx.state.prefs,cardStyle:'auto'}}}}>
        <Schedule/>
      </AppContext.Provider>
    </div>
    <div class="try-footer"><button class="text-action" onClick={ctx.pop}>返回</button>
      <span>{custom?'拖动图片 · 双指缩放':'正在试用'}</span>
      <button class="text-action" onClick={()=>{done(data);ctx.pop()}}>{custom?'完成取景':'继续调整'}</button></div>
  </div>
}
