import {build} from 'esbuild'
import sharp from 'sharp'
import fs from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'))
const root='app/build/bundled-assets', ui=root+'/ui',images=ui+'/images',draw='app/src/main/res/drawable-nodpi'
await Promise.all([images,draw].map(p=>fs.mkdir(p,{recursive:true})))
const options={bundle:true,charset:'utf8',target:['chrome74'],minify:true,legalComments:'none',logLevel:'warning'}
await Promise.all([
  build({...options,entryPoints:['web/main.jsx'],outfile:ui+'/app.js',jsx:'automatic',jsxImportSource:'preact',external:['./ark.woff2','./images/*','./pdf-reader.js']}),
  build({...options,entryPoints:['web/pdf-reader.js'],format:'esm',outfile:ui+'/pdf-reader.js',plugins:[{
    name:'pdf-local',setup(b){b.onResolve({filter:/^pdfjs-dist\//},()=>({path:'./pdf-lib.js',external:true}))}
  }]}),
  fs.copyFile('node_modules/pdfjs-dist/legacy/build/pdf.min.mjs',ui+'/pdf-lib.js'),
  fs.copyFile('node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs',ui+'/pdf-worker.js'),
  fs.cp('node_modules/pdfjs-dist/cmaps',ui+'/cmaps',{recursive:true}),
  build({...options,entryPoints:['web/excel-worker.js'],outfile:ui+'/sheet.js'}),
  build({...options,entryPoints:['web/extract.js'],format:'iife',globalName:'KjdExtractor',outfile:root+'/extract.js',banner:{js:'(function(limit){'},footer:{js:'return KjdExtractor.extractCurrent(limit);})'}}),
  build({...options,entryPoints:['web/portal-pdf.js'],format:'iife',globalName:'KjdPdf',outfile:root+'/portal-pdf.js',banner:{js:'(function(){'},footer:{js:'return KjdPdf.install();})()'}}),
  fs.copyFile('web/index.html',ui+'/index.html'),fs.copyFile('art/ark.woff2',ui+'/ark.woff2'),
  ...['pixel','pink','night'].map(name=>sharp('art/'+name+'.png').resize({width:1440,withoutEnlargement:true}).webp({quality:91,effort:5}).toFile(images+'/'+name+'.webp')),
  sharp('art/icon.png').resize(224,224).webp({quality:94}).toFile(images+'/cat.webp'),
  sharp('art/icon.png').resize(162,162).png({palette:true}).toFile(draw+'/mascot.png'),
  sharp('art/icon.png').resize(256,256).extend({top:88,bottom:88,left:88,right:88,background:'#00000000'}).png({palette:true}).toFile(draw+'/icon_fg.png'),
  fs.writeFile(ui+'/licenses.txt',(await Promise.all(['LICENSE','art/ark-OFL.txt',...['preact','lucide-preact','xlsx','pdfjs-dist','pdfjs-dist/cmaps'].map(n=>'node_modules/'+n+'/LICENSE')].map(async p=>p+'\n'+(await fs.readFile(p,'utf8'))))).join('\n\n'))
])
console.log('Bundled UI, school table reader, art and licenses.')
