import { clean, int, uid, clamp } from './domain.js'

const basePalette=['#5095ff','#f77f9f','#26bc9b','#f8a541','#70bf57','#a68af8','#f5865b','#38b5d0']
export const cardStyles=[['pixel','像素方块','阶梯角与像素小图案'],['tape','手账贴纸','彩纸与半透明胶带'],['stripe','简洁色条','低饱和底色与侧边条'],['soft','柔和彩卡','圆角和柔和的色块']]
export function styleFor(skin,prefs={},course={}) {
  for(const key of [course.cardStyle,prefs.cardStyle,skin.cardStyle]){
    if(cardStyles.some(([id])=>id===key))return key
  }
  return ({pixel:'pixel',night:'pixel',pink:'tape',paper:'stripe'})[skin.art]||'soft'
}
export const builtins=[
  {id:'pixel',name:'像素晴空',tag:'像素',art:'pixel',mode:'light',accent:'#2379dc',sky:'#8feaff',ink:'#153650',palette:basePalette,opacity:100,widgetOpacity:92},
  {id:'pink',name:'樱花列车',tag:'动漫',art:'pink',mode:'light',accent:'#ba4563',sky:'#ffced0',ink:'#54273d',palette:['#ec6b8f','#ad90ed','#41b69e','#f6a54e','#87bd66','#769ae5','#e88566','#b676aa'],opacity:100,widgetOpacity:94},
  {id:'night',name:'星野夜航',tag:'夜间',art:'night',mode:'dark',accent:'#a6b8ff',sky:'#0a1042',ink:'#f2f4ff',palette:['#759fff','#ef8ba6','#39ccc3','#ffbd66','#ade475','#b493ff','#ff8966','#7edaff'],opacity:100,widgetOpacity:90},
  {id:'paper',name:'抹茶手记',tag:'简约',art:'paper',mode:'light',accent:'#41744f',sky:'#e5efdd',ink:'#203e31',palette:['#73ae7a','#d5a157','#70adc9','#daa491','#8ba477','#b59bc9','#8caaa8','#caaa82'],opacity:100,widgetOpacity:95}
]
export const isColor=v=>typeof v==='string' && /^#[\da-f]{6}$/i.test(v)
export const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
export const hex=arr=>'#'+arr.map(v=>int(v,0,255).toString(16).padStart(2,'0')).join('')
export const mix=(a,b,weight)=>hex(rgb(a).map((v,i)=>v*(1-weight)+rgb(b)[i]*weight))
export const alpha=(color,a)=>'rgba('+rgb(color).join(',')+','+clamp(a,0,1)+')'
export const luminance=color=>rgb(color).map(x=>x/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((n,c,i)=>n+c*[.2126,.7152,.0722][i],0)
export function contrast(a,b) {
  const x=luminance(a),y=luminance(b)
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
}
export function readable(fg,bg,ratio=4.5) {
  if(contrast(fg,bg)>=ratio) return fg
  const dest=luminance(bg)>.179?'#000000':'#ffffff'
  for(let i=1;i<=20;i++) {
    const value=mix(fg,dest,i/20)
    if(contrast(value,bg)>=ratio) return value
  }
  return dest
}
export function hueColor(h,s,l) {
  h=((h%360)+360)%360
  const a=s*Math.min(l,1-l)
  return hex([0,8,4].map(n=>{
    const k=(n+h/30)%12
    return 255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))
  }))
}
export function hue(c){
  let [r,g,b]=rgb(c).map(x=>x/255),hi=Math.max(r,g,b),low=Math.min(r,g,b),d=hi-low
  if(!d) return 211
  return (360+60*(hi===r?(g-b)/d:hi===g?(b-r)/d+2:(r-g)/d+4))%360
}
export function generatedPalette(accent){
  return [0,128,-52,185,-93,54,159,-23].map((n,i)=>hueColor(hue(accent)+n,i%2?.62:.69,i%3?.61:.54))
}
export function skinTokens(skin){
  const dark=skin.mode==='dark',source=skin.accent
  const bg=dark?mix('#111524',source,.045):mix('#ffffff',source,.022)
  const surface=dark?mix('#232638',source,.04):'#ffffff'
  const ink=dark?'#f1f5ff':mix('#152337',source,.08)
  const muted=readable(mix(ink,bg,.41),bg)
  const tint=mix(bg,source,dark?.16:.105)
  const accent=readable(source,bg,4.5)
  const onAccent=readable(dark?'#172037':'#ffffff',accent)
  const palette=skin.palette || generatedPalette(source)
  const cards=palette.map(c=>{
    const fill=mix(surface,c,dark?.29:.285)
    const label=readable(mix(ink,c,dark?.22:.31),fill,5.1)
    return {fill,label,muted:readable(mix(label,fill,.14),fill),stripe:mix(fill,c,.71)}
  })
  const hero=skin.art==='photo'?(dark?'#ffffff':'#102333'):skin.ink||ink
  return {bg,surface,ink,muted,accent,onAccent,cards,tint,hero,dark,sky:skin.sky||tint,
    line:mix(ink,surface,.91),grid:mix(ink,surface,.935),quiet:mix(surface,source,dark?.08:.046),
    danger:dark?'#ff9fa0':'#c0374b',secondary:dark?'#c8d0e7':'#475766'}
}
export function skinVars(skin) {
  const t=skinTokens(skin)
  const entries=Object.keys(t).filter(k=>typeof t[k]==='string').map(k=>['--'+k,t[k]])
  return Object.fromEntries(entries)
}
export const cardVars=c=>({'--fill':c.fill,'--label':c.label,'--sub':c.muted,'--stripe':c.stripe})
export function skinOf(state){return [...builtins,...state.skins].find(s=>s.id===state.theme) || builtins[0]}
export const isPhoto=s=>s.art==='photo'
export function imageUrl(s) {
  if(s.art==='photo') return s.preview||('walls/'+s.id+'.jpg')
  return s.art==='paper'?'':'images/'+s.art+'.webp'
}
export function artStyle(s) {
  const url=imageUrl(s)
  return url?{backgroundImage:'url("'+url+'")',backgroundPosition:`${s.x??50}% ${s.y??50}%`,
    transform:'scale('+((s.zoom||100)/100)+')',transformOrigin:`${s.x??50}% ${s.y??50}%`}: {}
}
export function validateImageUri(uri){
  if(typeof uri!=='string' || uri.length>3900000 || !/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+={0,2}$/.test(uri)) throw Error('图片需要是 2.8 MB 以内的 JPG、PNG 或 WebP')
  return uri
}
export function fromPackage(data) {
  if(!data || data.format!=='kejiandao.skin' || data.version!==1) throw Error('请使用「课间岛」第 1 版皮肤包')
  if(!clean(data.name,24) || !isColor(data.accent) || !['light','dark'].includes(data.mode)) throw Error('皮肤缺少名称、主题色或明暗模式')
  const base=builtins.find(s=>s.art===data.art)
  if(!base && data.art!=='photo') throw Error('无法识别这个壁纸类型')
  if(data.palette!=null && (!Array.isArray(data.palette)||data.palette.length!==8||!data.palette.every(isColor))) throw Error('课程配色需包含 8 个六位色值')
  const skin={id:uid(),name:clean(data.name,24),tag:'我的',art:data.art,mode:data.mode,accent:data.accent,
    palette:data.palette||generatedPalette(data.accent),widgetOpacity:int(data.widgetOpacity??92,0,100),
    placement:data.placement==='full'?'full':'header',x:int(data.x??50,0,100),y:int(data.y??50,0,100),
    zoom:int(data.zoom??100,100,220),opacity:int(data.opacity??88,62,100)}
  if(base){skin.sky=base.sky;skin.ink=base.ink}
  if(data.cardStyle!=null&&!cardStyles.some(([id])=>id===data.cardStyle))throw Error('这个皮肤包的课程标签样式不支持')
  skin.cardStyle=styleFor({...skin,cardStyle:data.cardStyle})
  if(data.art==='photo')skin.preview=validateImageUri(data.image)
  return skin
}
export function toPackage(skin, opacity, dataUri) {
  const {name,art,mode,accent,palette,x,y,zoom,placement}=skin
  const pack={format:'kejiandao.skin',version:1,name,art,mode,accent,palette,x,y,zoom,placement,opacity:skin.opacity,widgetOpacity:opacity??skin.widgetOpacity}
  pack.cardStyle=styleFor(skin)
  if(art==='photo')pack.image=validateImageUri(dataUri||skin.preview)
  return pack
}
// Weight colorful midtones higher than broad areas of light sky or darkness.
export function estimateColors(data) {
  const bins=new Array(24).fill(0)
  let sum=0,count=0
  for(let i=0;i<data.length;i+=4){
    const [r,g,b]=[data[i],data[i+1],data[i+2]]
    const max=Math.max(r,g,b),min=Math.min(r,g,b),color=hex([r,g,b])
    sum+=(.2126*r+.7152*g+.0722*b);count++
    if(max-min<22 || max<43 || min>219)continue
    bins[Math.round(hue(color)/15)%24]+=(max-min)*Math.max(.18,1-Math.abs((max+min)/255-1))
  }
  const top=Math.max(...bins),tone=top===0?212:bins.indexOf(top)*15
  const mode=sum/(count||1)<106?'dark':'light'
  const accent=hueColor(tone,.65,mode==='dark'?.72:.42)
  return {accent,mode,palette:generatedPalette(accent)}
}
export async function fitPhoto(src) {
  if (src instanceof Blob && src.size>26*1024*1024) throw Error('图片超过 26 MB，请先压缩')
  const uri=typeof src==='string'?validateImageUri(src):URL.createObjectURL(src)
  const img=new Image()
  try{
    await new Promise((resolve,reject)=>{
      img.onload=resolve;img.onerror=()=>reject(Error('无法读取图片，请换用 JPG、PNG 或 WebP'));img.src=uri
    })
    if(img.naturalHeight*img.naturalWidth>80000000 || img.naturalHeight<2 || img.naturalWidth<2) throw Error('图片尺寸不合适，请换一张壁纸')
    const scale=Math.min(1,1920/Math.max(img.naturalWidth,img.naturalHeight))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale))
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#f5f6fb';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(img,0,0,canvas.width,canvas.height)
    const preview=validateImageUri(canvas.toDataURL('image/jpeg',.86))
    canvas.width=60;canvas.height=60
    ctx.drawImage(img,0,0,60,60)
    const extracted=estimateColors(ctx.getImageData(0,0,60,60).data)
    return {...extracted,preview,placement:'full',x:50,y:50,zoom:100,opacity:86,widgetOpacity:90,
      id:uid(),art:'photo',name:'我的壁纸',tag:'我的'}
  } finally {
    if(typeof src!=='string') URL.revokeObjectURL(uri)
    img.src=''
  }
}

