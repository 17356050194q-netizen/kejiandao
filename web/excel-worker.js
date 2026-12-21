import * as XLSX from 'xlsx'
import * as cptable from 'xlsx/dist/cpexcel.full.mjs'
import {collectRows,collector} from './importer.js'
XLSX.set_cptable(cptable)
self.onmessage=e=>{
  try {
    const {buf,limit}=e.data
    const workbook=XLSX.read(buf,{type:'array',cellHTML:false,cellFormula:false,sheetRows:900,cellStyles:false,bookVBA:false,bookDeps:false})
    const result=[]
    for(const name of workbook.SheetNames.slice(0,20)){
      const sheet=workbook.Sheets[name]
      if(!sheet || !sheet['!ref'])continue
      const range=XLSX.utils.decode_range(sheet['!ref'])
      range.e.c=Math.min(range.e.c,range.s.c+89)
      range.e.r=Math.min(range.e.r,range.s.r+899)
      const rows=XLSX.utils.sheet_to_json(sheet,{header:1,defval:'',blankrows:true,raw:false,range})
      const spans={}
      for(const merge of sheet['!merges']||[])spans[(merge.s.r-range.s.r)+':'+(merge.s.c-range.s.c)]=merge.e.r-merge.s.r+1
      const out=collector(limit)
      collectRows(rows,out,spans)
      const r=out.finish()
      if(r.courses.length)result.push({sheet:name,...r})
    }
    if(!result.length)throw Error('empty')
    self.postMessage({sheets:result})
  }catch{self.postMessage({error:'没有读到课程，请确认文件未加密，并包含星期和节次或课程明细表头'})}
}
