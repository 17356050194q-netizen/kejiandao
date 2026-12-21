import path from 'node:path'
import fs from 'node:fs/promises'
import http from 'node:http'
import {chromium} from 'playwright-core'

export async function harness() {
  const root=path.resolve('app/build/bundled-assets/ui')
  const server=http.createServer(async (req,res)=>{
    try{
      const url=new URL(req.url,'http://localhost')
      const p=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname))
      if(!p.startsWith(root+path.sep))throw new Error()
      const mime={'.woff2':'font/woff2','.html':'text/html;charset=utf-8','.js':'application/javascript;charset=utf-8','.css':'text/css','.webp':'image/webp','.txt':'text/plain;charset=utf-8'}
      const data=await fs.readFile(p)
      res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'});res.end(data)
    }catch{res.writeHead(404);res.end()}
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const url='http://127.0.0.1:'+server.address().port
  const browser=await chromium.launch({channel:process.env.TEST_BROWSER||'msedge',headless:true})
  async function page(width=393,height=852,campus=false,scale=1){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:scale,hasTouch:true,isMobile:true,locale:'zh-CN',timezoneId:'Asia/Shanghai',acceptDownloads:true})
    page.setDefaultTimeout(6500)
    page.on('pageerror',err=>console.error('PAGE ERROR',err))
    await page.goto(url+(campus?'/?campus':''))
    await page.waitForSelector('.schedule')
    await page.evaluate(()=>document.fonts.ready)
    return page
  }
  return {page,browser,server,close:async()=>{await browser.close();server.close()}}
}
