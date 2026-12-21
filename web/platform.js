import {initialState,validState} from './domain.js'
import {skinOf,skinTokens,mix} from './skins.js'

export const native=window.Island
export const campus=native?native.campus():location.search.includes('campus')
export const appName=campus?'南工课表':'课间岛'
export const androidStore='kjd-android-v1'+(campus?'-school':'')
export function load(){
  let raw
  try {
    raw=native?native.state():localStorage.getItem(androidStore)
    if(raw) {
      const state=JSON.parse(raw)
      if(!validState(state))throw Error()
      return {state}
    }
    const state=initialState(campus)
    if(!save(state))return {state,readError:true}
    return {state}
  }catch{
    return {state:initialState(campus),readError:true,raw}
  }
}
export function save(state){
  try {
    const skin=skinOf(state),t=skinTokens(skin)
    const widgetColors={ink:t.ink,muted:t.muted,accent:t.accent,bg:mix(t.surface,t.accent,t.dark?.08:.09),
      palette:skin.palette,art:skin.art,wall:skin.id,zoom:skin.zoom,x:skin.x,y:skin.y}
    const value=JSON.stringify({...state,widgetColors})
    if(native)return native.persist(value)
    localStorage.setItem(androidStore,value)
    return true
  }catch{return false}
}
export function exportFile(name,content){
  if(native){native.exportFile(name,content);return}
  const a=document.createElement('a')
  a.download=name
  a.href=URL.createObjectURL(new Blob([content],{type:'application/octet-stream'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
export function writePhoto(id,data){
  if(native) return native.writePhoto(id,data.split(',')[1])
  try{localStorage.setItem('wall-'+id,data);return true}catch{return false}
}
export function readPhoto(id){
  const raw=native?native.readPhoto(id):localStorage.getItem('wall-'+id)
  return raw?(native?'data:image/jpeg;base64,'+raw:raw):''
}
export function deletePhoto(id){
  if(native)native.removePhoto(id);else localStorage.removeItem('wall-'+id)
}
export const copy=text=>native?native.copy(text):navigator.clipboard?.writeText(text)
export const tap=()=>native?.tap()
export const skinPreview=s=>!native&&s.art==='photo'&&!s.preview?{...s,preview:readPhoto(s.id)}:s
export const setTop=n=>document.documentElement.style.setProperty('--top',Math.max(0,Math.min(Number(n)||0,100))+'px')
setTop(native?native.inset():24)

