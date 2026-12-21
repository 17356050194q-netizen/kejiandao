import {parseText} from './importer.js'
import {collectDocument} from './extract.js'

function read(file,as='ArrayBuffer'){
  return new Promise((resolve,reject)=>{
    const r=new FileReader()
    r.onload=()=>resolve(r.result)
    r.onerror=()=>reject(Error('文件无法读取，请保存在手机本地后重试'))
    r.onabort=()=>reject(Error('文件读取已中断，请重新选择'))
    r['readAs'+as](file)
  })
}
export async function readJson(file,max=4000000){
  if(file.size>max)throw Error('文件太大，请选择 4 MB 以内的皮肤包')
  const s=await read(file,'Text')
  try{return JSON.parse(s.replace(/^\ufeff/,''))}catch{throw Error('文件格式不正确，请导入 .kjskin 或皮肤 JSON')}
}
function sheetRead(buf,limit) {
  return new Promise((resolve,reject)=>{
    const worker=new Worker('sheet.js')
    function done(result,err){
      clearTimeout(timer);worker.terminate()
      if(err)reject(Error(err));else resolve(result)
    }
    const timer=setTimeout(()=>done(null,'表格解析超时，请精简后导入'),15000)
    worker.onmessage=e=>done(e.data,e.data.error)
    worker.onerror=()=>done(null,'无法读取此表格，可以在教务系统另存为 CSV')
    worker.postMessage({buf,limit},[buf])
  })
}
function checkZip(bytes) {
  // Inspect the central directory before expanding an XLSX. Reject encrypted
  // workbooks, archives with very large XML payloads and unsupported ZIP64.
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  let offset=bytes.length-22
  while(offset>=0&&offset>=bytes.length-65557&&view.getUint32(offset,true)!==0x06054b50)offset--
  if(offset<0||offset<bytes.length-65557)throw Error('Excel 文件似乎不完整')
  const entries=view.getUint16(offset+10,true)
  let pos=view.getUint32(offset+16,true),size=0
  if(entries>1100)throw Error('工作簿项目过多')
  for(let i=0;i<entries;i++){
    if(pos+46>bytes.length||view.getUint32(pos,true)!==0x02014b50)throw Error('文件目录无效')
    if(view.getUint16(pos+8,true)&1)throw Error('请先在本机取消表格加密')
    size+=view.getUint32(pos+24,true)
    if(size>32000000)throw Error('解压后的表格过大，请只保留课表')
    pos+=46+view.getUint16(pos+28,true)+view.getUint16(pos+30,true)+view.getUint16(pos+32,true)
  }
}
export async function parseFile(file,limit=20){
  if(file.size>10*1024*1024) throw Error('请选择 10 MB 以内的课表')
  const buffer=await read(file)
  const a=new Uint8Array(buffer)
  if(!a.length)throw Error('这个文件是空的，请重新下载完整课表')
  if(new TextDecoder().decode(a.subarray(0,1024)).includes('%PDF-')){
    let reader
    try{reader=await import('./pdf-reader.js')}
    catch{throw Error('无法加载本机 PDF 读取组件。请更新 Android 系统 WebView 后重试，或直接提取学校网页。')}
    return reader.readPdf(buffer,limit,file.name||'')
  }
  if(/\.pdf$/i.test(file.name||'')||file.type==='application/pdf')
    throw Error('选中的文件没有 PDF 文件头。请重新登录教务系统，选择完整课表后点「输出PDF」。')
  if((a[0]===0x50&&a[1]===0x4b)||(a[0]===0xd0&&a[1]===0xcf)){
    if(a[0]===0x50)checkZip(a)
    const result=await sheetRead(buffer,limit)
    return result.sheets.length===1?result.sheets[0]:result
  }
  const encoding=a[0]===0xff&&a[1]===0xfe?'utf-16le':a[0]===0xfe&&a[1]===0xff?'utf-16be':'utf-8'
  let text=new TextDecoder(encoding).decode(a)
  if(encoding==='utf-8' && text.includes('\ufffd'))text=new TextDecoder('gb18030').decode(a)
  if(/<table\b/i.test(text)){
    if(text.length>3000000)throw Error('网页太大，请只导出课表')
    const safe=text.replace(/<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi,'')
      .replace(/<(?:img|iframe|frame|video|audio|object|embed|link|base|meta|source|input)\b[^>]*>/gi,'')
    return collectDocument(new DOMParser().parseFromString(safe,'text/html'),limit)
  }
  return parseText(text,limit)
}
