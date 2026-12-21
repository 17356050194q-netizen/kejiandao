import {anyItem,isLoginPage as password,where} from './school-compat.js'

// Installed only in the school's WebView. No JS interface, URL token, login
// fields, response headers, or HTML are transferred to the offline app.
// Android polls a short status and, after magic-byte validation, reads chunks.
export function install(){
  const key='__kjdCoursePdf2'
  if(typeof window[key]==='function')return 'installed'
  const max=10*1024*1024,registered=new WeakSet()
  let state='idle',data='',timer,attempt=0,activeController=null,manual=false,restore=null
  const selector='a,button,[role=button],input[type=button],input[type=submit],.btn,[title],[data-action]'
  const exportLabel=/(?:输出|导出|打印|下载|生成|保存)(?:个人|学生|学期|课程|课表|为|成|格式|文件|的)*pdf|pdf(?:格式|导出|下载|文件|打印|课表)|^pdf$/i
  const pdfPath=/(?:\.pdf(?:[?#]|$)|(?:^|[?&/_.=-])(?:pdf|topdf|exportpdf|printpdf)(?:[?&/_.=-]|$)|^blob:)/i
  const coursePath=/kb(?:cx|xx|dy|table|pdf)|kb\.|xskbcx|export|print|pdf|download|schedule|timetable|course|课表/i
  const busy=()=>state==='reading'||state.startsWith('ready:')
  function label(el){
    if(!el||el.tagName==='INPUT'&&!/^(button|submit)$/i.test(el.type))return ''
    const value=el.tagName==='INPUT'?el.value:el.textContent
    return where([value?.length<56?value:'',el.title,el.getAttribute('aria-label'),el.getAttribute('download')],Boolean)
      .join(' ').normalize('NFKC').replace(/[\s()【】[\]]/g,'')
  }
  function findExport(target){
    let el=target
    for(let n=0;el&&n<6;n++,el=el.parentElement){
      if(!el.matches?.(selector))continue
      if(exportLabel.test(label(el))||el.tagName==='A'&&/\.pdf(?:[?#]|$)/i.test(el.href||el.download))return el
    }
    return null
  }
  function fail(reason){
    restore?.();restore=null
    clearTimeout(timer);data='';state='error:'+reason
  }
  function clear(){
    restore?.();restore=null
    ++attempt;activeController?.abort();activeController=null
    clearTimeout(timer);state='idle';data=''
  }
  function begin(){
    if(busy())return
    clear()
    state='waiting'
    timer=setTimeout(()=>{if(state==='waiting')fail('timeout')},18000)
  }
  function address(w,raw){
    let u
    try{u=new URL(raw,w.document.baseURI)}catch{return null}
    return u.origin===location.origin&&u.origin===w.location.origin&&
      ['https:','http:','blob:'].includes(u.protocol)&&!u.username&&!u.password?u:null
  }
  async function receive(w,url,options={}){
    if(busy())return
    if(password(w.document)){fail('login');return}
    const u=address(w,url)
    if(!u){fail('origin');return}
    clearTimeout(timer)
    const id=++attempt,controller=activeController=new AbortController()
    data='';state='reading'
    timer=setTimeout(()=>controller.abort(),26000)
    try{
      const res=await w.fetch(u.href,{...options,mode:'same-origin',credentials:'same-origin',cache:'no-store',signal:controller.signal})
      if(id!==attempt)return
      if(!res.ok||!res.body){fail('network');return}
      if(Number(res.headers.get('content-length'))>max){controller.abort();fail('large');return}
      const reader=res.body.getReader(),chunks=[]
      let size=0
      for(;;){
        const {done,value}=await reader.read()
        if(id!==attempt){reader.cancel();return}
        if(done)break
        if((size+=value.length)>max){reader.cancel();fail('large');return}
        chunks.push(value)
      }
      const file=new Blob(chunks,{type:'application/pdf'})
      if(!size||!(await file.slice(0,1024).text()).includes('%PDF-')){
        if(id===attempt)fail('format')
        return
      }
      const encoded=await new Promise((resolve,reject)=>{
        const r=new FileReader()
        r.onload=()=>resolve(r.result.split(',')[1])
        r.onerror=()=>reject(Error('read'))
        r.readAsDataURL(file)
      })
      if(id!==attempt)return
      restore?.();restore=null
      data=encoded;state='ready:'+data.length
    }catch(e){if(id===attempt)fail(controller.signal.aborted?'timeout':'network')}
    finally{if(id===attempt){clearTimeout(timer);activeController=null}}
  }
  function attach(w){
    let doc
    try{
      doc=w.document
      if(!doc||w.location.origin!==location.origin||registered.has(doc))return
      registered.add(doc)
    }catch{return}
    let armedUntil=0
    const armed=()=>armedUntil>Date.now()&&!password(doc)
    function arm(){
      if(busy())return
      begin()
      armedUntil=Date.now()+18000
      // Scope programmatic form or popup handling to the short export
      // gesture. No function replacements on login or ordinary navigation.
      const prototype=w.HTMLFormElement.prototype,originalSubmit=prototype.submit
      const anchor=w.HTMLAnchorElement.prototype,originalClick=anchor.click
      const ownClick=Object.prototype.hasOwnProperty.call(anchor,'click')
      const open=w.open
      function exportForm(){
        if(!submit(this,null))return originalSubmit.apply(this,arguments)
      }
      function exportAnchor(){
        if(armed()&&!this.isConnected&&this.href&&address(w,this.href)&&(pdfPath.test(this.href)||/\.pdf$/i.test(this.download))){
          receive(w,this.href);return
        }
        return originalClick.apply(this,arguments)
      }
      function exportWindow(url){
        if(armed()&&typeof url==='string'&&url&&url!=='about:blank'&&(coursePath.test(url)||pdfPath.test(url))&&address(w,url)){
          receive(w,url);return null
        }
        return open.apply(w,arguments)
      }
      restore=()=>{
        armedUntil=0
        if(prototype.submit===exportForm)prototype.submit=originalSubmit
        if(anchor.click===exportAnchor){
          if(ownClick)anchor.click=originalClick
          else delete anchor.click
        }
        if(w.open===exportWindow)w.open=open
      }
      try{prototype.submit=exportForm;anchor.click=exportAnchor;w.open=exportWindow}catch{}
    }
    function submit(form,button){
      if(!armed()||form.ownerDocument!==doc)return false
      const target=button?.hasAttribute('formaction')?button.formAction:form.action||w.location.href
      const method=(button?.hasAttribute('formmethod')?button.formMethod:form.method||'GET').toUpperCase()
      if(!/^(?:GET|POST)$/.test(method)||/login|authenticat|password|captcha|logout|register|delete|remove|update|saveuser/i.test(target))return false
      if(!coursePath.test(target)&&!coursePath.test(form.id+' '+form.name)&&!exportLabel.test(label(button)))return false
      // No login controls, files, or user-entered credentials are included.
      if(form.querySelector('input[type="password"],input[type="file"],input[type="email"],[autocomplete="username"],[autocomplete="one-time-code"]')||
        anyItem(form.elements,el=>/password|user(pass|name)|captcha|verification(code)?|loginname|passwd|^pwd$|^mm$|^yhm$|^yzm$/i.test(el.name)))return false
      const u=address(w,target)
      if(!u){fail('origin');return false}
      if(busy())return true
      const fields=new w.FormData(form)
      if(button?.name)fields.append(button.name,button.value||'')
      const params=new w.URLSearchParams(fields)
      if(method==='GET'){
        for(const [k,v] of params)u.searchParams.append(k,v)
        receive(w,u.href)
      }else{
        receive(w,u.href,{method,body:form.enctype==='multipart/form-data'?fields:params})
      }
      return true
    }
    doc.addEventListener('click',e=>{
      if(password(doc))return
      const button=findExport(e.target)
      if(button&&(e.isTrusted||manual))arm()
      const a=e.target.closest?.('a[href]')
      if(!a||!armed()||!a.getAttribute('href')||/^\s*(?:javascript:|#)/i.test(a.getAttribute('href')))return
      if(!pdfPath.test(a.href)&&!(/\.pdf$/i.test(a.download))&&!(button&&coursePath.test(a.href)))return
      if(!address(w,a.href)){fail('origin');return}
      if(a.href.startsWith('blob:')||!a.hasAttribute('onclick')){
        e.preventDefault()
        receive(w,a.href)
      }
    },true)
    doc.addEventListener('submit',e=>{
      if(!e.defaultPrevented&&submit(e.target,e.submitter))e.preventDefault()
    },false)
    doc.addEventListener('load',e=>{
      if(/^(IFRAME|FRAME)$/.test(e.target.tagName))attach(e.target.contentWindow)
    },true)
    for(const frame of Array.from(doc.querySelectorAll('iframe,frame')).slice(0,18))attach(frame.contentWindow)
  }
  function clickExport(w,depth=0){
    let doc
    try{doc=w.document;if(!doc||depth>5||password(doc))return false}catch{return false}
    attach(w)
    for(const el of Array.from(doc.querySelectorAll(selector)).slice(0,1800)){
      const action=findExport(el)
      if(!action||!action.getClientRects().length||action.disabled||action.closest('form')?.querySelector('input[type=password]'))continue
      if(!exportLabel.test(label(action))&&!(coursePath.test(label(action))&&/\.pdf(?:[?#]|$)/i.test(action.href||action.download||'')))continue
      manual=true
      try{action.click()}finally{manual=false}
      return true
    }
    for(const f of Array.from(doc.querySelectorAll('iframe,frame')).slice(0,18)){
      if(f.getClientRects().length&&clickExport(f.contentWindow,depth+1))return true
    }
    return false
  }
  attach(window)
  Object.defineProperty(window,key,{value:(action,value)=>{
    if(action==='status')return state
    if(action==='reset'){clear();return 'idle'}
    if(action==='chunk')return Number.isInteger(value)&&value>=0?data.slice(value,value+49152):''
    if(action==='start'&&!busy()){
      if(password(document)){fail('login');return state}
      begin()
      if(!clickExport(window))fail('missing')
    }
    if(action==='download'&&!busy()){
      if(typeof value==='string'&&value.length<=6000)receive(window,value)
      else fail('network')
    }
    return state
  }})
  return 'installed'
}
