// Synthetic, localhost-only university pages. Exercise delegated click → export,
// form POST, browser blobs, failure reasons and chunked data, never real logins.
import {chromium} from 'playwright-core'
import http from 'node:http'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import {pdfBuffer} from './pdf-fixture.mjs'
import {phone,installIndexFirstArrays,unchangedArrays} from './fixtures.mjs'
const script=(await fs.readFile('app/build/bundled-assets/portal-pdf.js','utf8')).trim()
const extract=(await fs.readFile('app/build/bundled-assets/extract.js','utf8')).trim()+'(19)'
const pdf=Buffer.concat([pdfBuffer(),Buffer.alloc(130000,32)])
const hits=[]
const server=http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://localhost')
  const html=s=>{res.writeHead(200,{'content-type':'text/html;charset=UTF-8'});res.end('<!doctype html><html><body>'+s+'</body></html>')}
  if(u.pathname==='/form'){
    html(phone+`<button id="export" onclick="document.forms[0].submit()">输出PDF</button>
      <form method="POST" action="/xskbcx_cxXsgrkb.html?type=pdf" target="_blank">
        <input type="hidden" name="xnm" value="2026"><input type="hidden" name="xqm" value="3">
      </form>`);return
  }
  if(u.pathname==='/get'){html('<a href="/timetable.pdf">下载 PDF</a>');return}
  if(u.pathname==='/popup'){html('<button id="export" onclick="window.open(\'/timetable.pdf\',\'_blank\')">导出 PDF</button>');return}
  if(u.pathname==='/detached'){
    html(`<button onclick="const a=document.createElement('a');a.href=window.URL.createObjectURL(new Blob([Uint8Array.from(atob('${pdf.toString('base64')}'),c=>c.charCodeAt(0))],{type:'application/pdf'}));a.download='kb.pdf';a.click();window.URL.revokeObjectURL(a.href)">导出课表PDF</button>`);return
  }
  if(u.pathname==='/frame'){html('<iframe src="/form"></iframe>');return}
  if(u.pathname==='/blob'){
    html(`<button id="blob" onclick="const a=document.createElement('a');a.href=window.URL.createObjectURL(new Blob([Uint8Array.from(atob('${pdf.toString('base64')}'),c=>c.charCodeAt(0))],{type:'application/pdf'}));a.download='kb.pdf';document.body.append(a);a.click()">输出PDF</button>`);return
  }
  if(u.pathname==='/link'){html('<a href="/bad.pdf">输出PDF</a>');return}
  if(u.pathname==='/bad.pdf'){html('<form><input type="password"></form>');return}
  if(u.pathname==='/login'){html('<form action="/login" method="POST"><input type="password" value="fixture"><button>登录</button></form>');return}
  if(u.pathname==='/xtgl/login_slogin.html'){
    html('<form><input hidden type="password"><button>登 录</button></form><a href="/timetable.pdf">输出PDF</a>');return
  }
  if(u.pathname==='/empty'){html('请选择学期');return}
  if(u.pathname==='/oversize.pdf'){res.writeHead(200,{'Content-Type':'application/pdf','Content-Length':14000000});res.end('too big');return}
  const body=[]
  for await(const chunk of req)body.push(chunk)
  hits.push([req.method,u.pathname,Buffer.concat(body).toString()])
  res.writeHead(200,{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="timetable.pdf"'});res.end(pdf)
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:process.env.TEST_BROWSER||'msedge',headless:true})
const page=await browser.newPage({viewport:{width:375,height:780}})
page.setDefaultTimeout(4800)
const errors=[]
page.on('pageerror',error=>errors.push(error.message))
const command=(k,val)=>page.evaluate(([k,v])=>window.__kjdCoursePdf2(k,v),[k,val])
const init=async path=>{
  await page.goto(origin+path)
  await page.evaluate(()=>{window.originalSubmit=HTMLFormElement.prototype.submit;window.originalOpen=window.open})
  assert.equal(await page.evaluate(script),'installed')
  assert.equal(await page.evaluate(script),'installed')
  assert.equal(await page.evaluate(()=>window.originalSubmit===HTMLFormElement.prototype.submit&&window.originalOpen===window.open),true)
}
try{
  for(const [path,mode] of [['/get','click'],['/form','click'],['/form','auto'],['/blob','auto'],['/frame','auto'],['/popup','auto'],['/detached','auto']]){
    await init(path)
    if(mode==='click')await page.locator('#export,a').first().click()
    else await command('start')
    await page.waitForFunction(()=>/^(?:ready|error)/.test(window.__kjdCoursePdf2('status')))
    const s=await command('status')
    assert.match(s,/^ready:\d+$/,path+' '+s)
    let b64=''
    while(b64.length<+s.slice(6)){
      const part=await command('chunk',b64.length)
      assert.ok(part.length&&part.length<=49152)
      b64+=part
    }
    assert.ok(Buffer.from(b64,'base64').equals(pdf))
    assert.equal(await command('reset'),'idle')
    assert.equal(await page.evaluate(()=>window.originalSubmit===HTMLFormElement.prototype.submit&&window.originalOpen===window.open),true)
    assert.equal(await command('chunk',0),'')
    console.log('PASS',path,mode,'chunked PDF')
  }
  assert.equal(hits.filter(h=>h[0]==='POST'&&h[2]==='xnm=2026&xqm=3').length,3)
  for(const [path,manual] of [['/form',false],['/get',true],['/blob',false]]){
    await init(path)
    await page.evaluate(installIndexFirstArrays)
    if(manual)await page.locator('a').first().click()
    else await command('start')
    await page.waitForFunction(()=>/^(?:ready|error)/.test(window.__kjdCoursePdf2('status')))
    assert.equal(await command('status'),'ready:'+pdf.toString('base64').length)
    assert.ok(await page.evaluate(unchangedArrays))
    await command('reset')
  }
  assert.equal(hits.filter(h=>h[0]==='POST'&&h[2]==='xnm=2026&xqm=3').length,4)
  await init('/xtgl/login_slogin.html')
  await page.evaluate(installIndexFirstArrays)
  const beforeLogin=hits.length
  assert.match(JSON.parse(await page.evaluate(extract)).error,/先在学校页面登录/)
  assert.equal(await command('start'),'error:login')
  assert.equal(hits.length,beforeLogin)
  assert.ok(await page.evaluate(unchangedArrays))
  console.log('PASS 旧式数组函数下的表单、链接、Blob、隐藏密码控件登录页保护')
  await init('/login')
  assert.equal(await command('start'),'error:login')
  assert.equal(await command('download',origin+'/timetable.pdf'),'error:login')
  await init('/empty')
  assert.equal(await command('start'),'error:missing')
  assert.equal(await command('download','https://other.invalid/timetable.pdf'),'error:origin')
  await command('download',origin+'/oversize.pdf')
  await page.waitForFunction(()=>window.__kjdCoursePdf2('status')==='error:large')
  await init('/link')
  await command('start')
  await page.waitForFunction(()=>window.__kjdCoursePdf2('status')==='error:format')
  assert.deepEqual(errors,[])
  console.log('PASS 登录页、跨域、非 PDF、过大文件和无输出按钮')
}finally{await browser.close();server.close()}
