import {getDocument,GlobalWorkerOptions,Util} from 'pdfjs-dist/legacy/build/pdf.mjs'
import {parsePdfPages} from './pdf-layout.js'

// Loaded on demand, with no PDF viewer, scripting, URL resolution or rendering.
// CMaps are included in the APK for Chinese PDFs without a ToUnicode map.
export async function readPdf(buffer,limit,name){
  GlobalWorkerOptions.workerSrc=new URL('pdf-worker.js',location.href).href
  const task=getDocument({data:new Uint8Array(buffer),cMapUrl:new URL('cmaps/',location.href).href,
    cMapPacked:true,useWorkerFetch:false,disableFontFace:true,useSystemFonts:false,useWasm:false,
    enableXfa:false,isEvalSupported:false,maxImageSize:1000000,verbosity:0})
  let timer,stopped=false
  async function extract(){
    const doc=await task.promise
    if(doc.numPages>24)throw new RangeError('文件超过 24 页，请只保留一个学期的个人课表。')
    const pages=[]
    let total=0,chars=0
    for(let i=1;i<=doc.numPages&&!stopped;i++){
      const page=await doc.getPage(i),vp=page.getViewport({scale:1})
      const reader=page.streamTextContent().getReader()
      const data=[]
      try{
        while(!stopped){
          const {done,value}=await reader.read()
          if(done)break
          for(const item of value.items){
            if(!item.str?.trim())continue
            const [, , , ,x,y]=Util.transform(vp.transform,item.transform)
            if(++total>36000||(chars+=item.str.length)>400000)throw new RangeError('PDF 内容过多，请只导出个人课表。')
            data.push({s:item.str,x,y,w:Math.abs(item.width),h:Math.max(1,Math.abs(item.height))})
          }
        }
      }finally{
        reader.releaseLock()
        page.cleanup()
      }
      pages.push(data)
    }
    return pages
  }
  let pages
  try {
    const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new RangeError('读取 PDF 超时。请只导出一个学期，或在教务页面点「提取当前课表」。')),24000)})
    pages=await Promise.race([extract(),timeout])
  }catch(e){
    if(e instanceof RangeError&&/^(文件|PDF|读取)/.test(e.message))throw e
    if(e.name==='PasswordException')throw Error('这份 PDF 需要密码。请先在手机上另存一份未加密的课表，再导入。')
    if(/worker|module|import|unsupported/i.test(e.message))throw Error('手机的 PDF 读取组件未能启动。请更新 Android 系统 WebView，或在学校页面直接提取。')
    throw Error('PDF 无法打开，可能没有下载完整。请在学校重新输出一次，确认手机可以打开文件。')
  }finally{
    stopped=true;clearTimeout(timer)
    try{await task.destroy()}catch{}
  }
  return parsePdfPages(pages,limit,name)
}
