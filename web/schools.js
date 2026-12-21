import {clean} from './domain.js'
import {services} from './services.js'

// These are public university entrances, not a claim of campus-specific
// compatibility. Only a school the user selects is contacted.
export const ncpu={name:'南昌工学院',url:'https://ehall.ncpu.edu.cn/',code:'ncpu ncgxy ng',kind:'智慧校园'}
export const registrar={...ncpu,url:'https://jwxt.ncpu.edu.cn:8088/jwglxt/xtgl/login_slogin.html',kind:'教务系统'}
export const official={...ncpu,url:'https://www.ncpu.edu.cn/',kind:'学校官网'}
const homepages=`南昌大学 ncu
江西师范大学 jxnu
江西财经大学 jxufe
华东交通大学 ecjtu
南昌航空大学 nchu
江西农业大学 jxau
东华理工大学 ecut
江西理工大学 jxust
南昌理工学院 nut
江西科技师范大学 jxstnu
赣南师范大学 gnnu
九江学院 jju
井冈山大学 jgsu
景德镇陶瓷大学 jci
上饶师范学院 sru
宜春学院 jxycu
南昌师范学院 ncnu
江西科技学院 jxut
赣南医科大学 gmu
南昌医学院 ncmc
江西应用科技学院 jxuas
新余学院 xyc
南昌职业大学 nvu
北京大学 pku
清华大学 tsinghua
中国人民大学 ruc
北京航空航天大学 buaa
北京理工大学 bit
北京师范大学 bnu
中国传媒大学 cuc
中国农业大学 cau
复旦大学 fudan
上海交通大学 sjtu
同济大学 tongji
华东师范大学 ecnu
上海大学 shu
华东理工大学 ecust
上海财经大学 sufe
南京大学 nju
南京航空航天大学 nuaa
东南大学 seu
苏州大学 suda
浙江大学 zju
浙江工业大学 zjut
杭州电子科技大学 hdu
宁波大学 nbu
安徽大学 ahu
合肥工业大学 hfut
中国科学技术大学 ustc
厦门大学 xmu
福州大学 fzu
福建师范大学 fjnu
山东大学 sdu
中国海洋大学 ouc
郑州大学 zzu
河南大学 henu
武汉大学 whu
华中科技大学 hust
武汉理工大学 whut
华中师范大学 ccnu
中国地质大学（武汉） cug
中南大学 csu
湖南大学 hnu
湖南师范大学 hunnu
长沙理工大学 csust
中山大学 sysu
暨南大学 jnu
广东工业大学 gdut
深圳大学 szu
华南师范大学 scnu
广西大学 gxu
海南大学 hainanu
四川大学 scu
电子科技大学 uestc
西南财经大学 swufe
重庆大学 cqu
西南大学 swu
贵州大学 gzu
云南大学 ynu
昆明理工大学 kmust
西安交通大学 xjtu
西北工业大学 nwpu
西安电子科技大学 xidian
西北大学 nwu
长安大学 chd
天津大学 tju
南开大学 nankai
河北大学 hbu
燕山大学 ysu
山西大学 sxu
太原理工大学 tyut
大连理工大学 dlut
东北大学 neu
吉林大学 jlu
东北师范大学 nenu
哈尔滨工业大学 hit
内蒙古大学 imu
新疆大学 xju
宁夏大学 nxu
青海大学 qhu
深圳职业技术大学 szpu
广东财经大学 gdufe
中南财经政法大学 zuel
大连海事大学 dlmu
湘潭大学 xtu
山东师范大学 sdnu
华南农业大学 scau
北京科技大学 ustb
中国石油大学（华东） upc
北京工业大学 bjut`
const universities=homepages.split('\n').map(s=>{
  const [name,code]=s.split(' ')
  const extra=(services[code]||[]).map(([kind,url])=>({name,code,url,kind}))
  return [...extra,{name,code,url:'https://www.'+code+'.edu.cn/',kind:'学校官网'}]
})
const byUniversity=new Map([[ncpu.name,[ncpu,registrar,official]],...universities.map(items=>[items[0].name,items])])
export const directory=[...byUniversity.values()].map(items=>items[0])
export function sitesFor(school){
  const options=byUniversity.get(school.name)||[]
  return options.some(o=>o.url===school.url)?options:[school,...options]
}
export function schoolMatches(term,recents=[],campus=false){
  const key=term.toLowerCase().trim()
  const all=campus?[ncpu,...recents,...directory]:[...recents,...directory]
  return all.filter((it,i)=>all.findIndex(s=>s.name===it.name)===i
    && (!key||sitesFor(it).some(s=>[s.name,s.url,s.code].join(' ').toLowerCase().includes(key))))
}
export function normalizeAddress(s) {
  const str=String(s).trim()
  if(!str || str.length>1200 || /[\u0000-\u0020\\]/.test(str))throw Error('请填写学校官网或教务系统完整网址')
  let u
  try{u=new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(str)?str:'https://'+str)}
  catch{throw Error('无法识别网址，请从学校官网复制')}
  if(u.protocol!=='https:'||u.password||u.username||!u.hostname.includes('.')||!/[a-z]/i.test(u.hostname)||u.hostname.endsWith('.local'))throw Error('仅支持使用 HTTPS 的学校域名')
  for(const key of u.searchParams.keys()) {
    if(/token|ticket|pass(word)?|session|secret|authcode|access.key|studentid|cookie|openid|samlresponse/i.test(key))
      throw Error('网址可能含个人登录信息，请改用学校公开入口')
  }
  if(/token=|ticket=|password=|sessionid=|access[_-]?key=/i.test(u.href))throw Error('请使用不带个人登录信息的官网地址')
  return u.href
}
export function recentSite(school){
  const u=new URL(normalizeAddress(school.url))
  return {name:clean(school.name,38),kind:clean(school.kind||'教务入口',16),url:u.origin+u.pathname,code:clean(school.code,30)}
}
