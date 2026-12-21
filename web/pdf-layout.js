import {collector,addCell,headerMap,collectRows,parseDay,parsePeriod,parseText,weekExpression,academicTerm} from './importer.js'
import {dedupe} from './domain.js'

// All coordinates are in the *rotated viewport*, with (0,0) at the top left.
// Do not use the PDF sequence as a reading order. iText often emits one entire
// column (including row-spanning cells) before the column next to it.
const compact=s=>String(s||'').normalize('NFKC').replace(/[\u200b-\u200d\ufeff]/g,'').replace(/[‐‑‒–—−~～至]/g,'-').trim()
const tight=s=>compact(s).replace(/\s+/g,'')
const center=t=>t.x+t.w/2
const median=values=>values.slice().sort((a,b)=>a-b)[Math.floor(values.length/2)]||0
const nearest=(xs,x,f)=>xs.reduce((a,b)=>!a||Math.abs(f(b)-x)<Math.abs(f(a)-x)?b:a,null)
const weekdayLabel=/^(?:(?:星期|周|礼拜)[一二三四五六日天1-7]|[一二三四五六日天])(?:[（(]?\d{1,2}[./-]\d{1,2}\)?)?$/
const footer=/^(?:第\d+页|注[:意]|备注[:：]|说明[:：]|制表|打印|导出|学号[:：]|姓名[:：]|班级[:：]|未排课|无时间|未安排|周次说明|★[:：]|课程说明|符号说明|起始周|教材|上课时间说明|实践环节|总计|合计)/
const meta=/[\/:：]|^(?:教学班|课程学时|周学时|学分|教师|老师|校区|场地|教室|考核|班级|选课备注|总学时|任课|地点|课程性质|上课地点|课程类别|上课人数|学时)[:：]?/
const moment=/(?:第?\d{1,2}(?:[-,、]\d{1,2})*节)/
const separator=/^(?:[-=一─_]{3,}|[◆★☆○●△]\s*:)/
const cleanTitle=s=>compact(s).replace(/^(?:课程名称|课程名|课名|课程)[:\s]+/,'').replace(/[◆◇★☆▲△◎○●※✳＊*]+/g,'').replace(/^[【[(\s]+|[\s/【[({]+$/g,'').trim()

function rowsOf(tokens) {
  const rows=[]
  for(const t of tokens.filter(t=>t.s&&[t.x,t.y,t.w,t.h].every(Number.isFinite)).sort((a,b)=>a.y-b.y||a.x-b.x)){
    let row=rows[rows.length-1]
    if(!row||Math.abs(row.y-t.y)>Math.max(1,Math.min(row.h,t.h)*.32)){
      row={y:t.y,h:t.h,cells:[]};rows.push(row)
    }
    row.cells.push(t)
  }
  for(const r of rows) {
    const spans=[]
    for(const t of r.cells.sort((a,b)=>a.x-b.x)){
      const last=spans[spans.length-1]
      const gap=last?t.x-(last.x+last.w):Infinity
      if(last&&Math.abs(last.x-t.x)<.5&&last.s===t.s)continue
      if(last&&gap<Math.max(1,Math.min(last.h,t.h)*.5)&&gap>-Math.min(last.w,t.w)*.6) {
        last.s+=(gap>t.h*.22&&/[a-zA-Z]$/.test(last.s)&&/^[a-zA-Z]/.test(t.s)?' ':'')+t.s
        last.w=Math.max(last.w,t.x+t.w-last.x)
      } else spans.push({...t})
    }
    r.cells=spans
  }
  return rows
}
function gridHeader(r){
  const cols=[]
  for(const t of r.cells){
    const label=tight(t.s)
    if(!weekdayLabel.test(label))continue
    const d=parseDay(label.replace(/^([一二三四五六日天])(?=\d)/,'周$1'))
    if(d&&!cols.some(c=>c.day===d))cols.push({day:d,x:center(t)})
  }
  return cols.length>=3?cols:null
}
function rowLabel(s){
  const text=tight(s).replace(/^(?:上午|下午|晚上|晚间)/,'').replace(/\(?\d{1,2}:\d{2}-\d{1,2}:\d{2}\)?$/,'')
  if(/^第?[一二三四五六七八九十]节?$/.test(text)){
    const n=' 一二三四五六七八九十'.indexOf(text.replace(/第|节/g,''))
    return {from:n,to:n}
  }
  return /^第?\d{1,2}(?:[-,、]\d{1,2})*节?$/.test(text)?parsePeriod(text):null
}
function readColumn(lines,day,axis,out) {
  // A single course may occupy more than ten short lines. Split at the NEXT
  // title/time marker, never at an intervening row number in a merged cell.
  const group=[]
  function flush(){
    if(!group.length)return
    const block=group.splice(0)
    const text=block.map(e=>e.s).join('\n')
    const joined=block.map(e=>e.s).join('')
    const when=tight(joined)
    const unit=parsePeriod(when,false)
    const wk=weekExpression(when)
    const pos=nearest(axis,block[0].y,t=>t.y)?.period
    if(!unit&&!pos){if(wk)out.skip();return}
    if(!unit&&!wk&&(!pos||/^[\d:.\-]+$/.test(when)||meta.test(when)))return
    if(/^(?:校区|场地|地点|教室|教学班|任课教师|老师|教师|上课人数)[:：]/.test(when))return
    const mark=when.match(/[(【[]?第?\d{1,2}(?:[-,、]\d{1,2})*节/)
    const weekPart=wk&&when.indexOf(wk)
    let start=mark?.index??Infinity
    if(wk && weekPart>=0)start=Math.min(start,weekPart)
    const before=Number.isFinite(start)?when.slice(0,start):tight(block[0].s)
    const hasLabels=/(?:场地|教师|教学班|地点|校区|学分|教室|老师):/.test(when)
    if(hasLabels||unit&&before&&/[★☆◆◇]/.test(before)){
      const name=cleanTitle(before.split(/(?:\/|任课教师:|教师:|老师:|上课地点:|场地:|周次:|教室:|上课时间:|节次:)/)[0])
      if(!name||name.length>64||!/[a-zA-Z\u3400-\u9fff]/.test(name)){out.skip();return}
      const value=regex=>compact(joined.match(regex)?.[1]).replace(/(?:教学班|场地|校区|教师|考核方式|课程性质|学分|教师姓名|任课教师|教学地点|教室):.*$/,'').trim()
      const teacher=value(/(?:任课教师|教师姓名|授课教师|主讲教师|教师|老师):\s*([^/;|]*)/)
      const room=value(/(?:场地名称|教学场地|上课地点|教学地点|场地|教室|地点):\s*([^/;|]*)/)
      out.add({name,day,periodObj:unit||pos,weeks:wk,room,teacher})
    }else{
      addCell({text,period:unit?when:'',weeks:wk},day,unit||pos,out)
    }
  }
  let marked=false,hasMetadata=false
  for(const line of lines){
    const s=tight(line.s)
    if(!s||separator.test(s)){flush();marked=hasMetadata=false;continue}
    const last=group[group.length-1]
    const nextMarker=moment.test(s)
    const isTitle=/[★☆◆◇○◎▲△●*]$/.test(s)&&!meta.test(s)
    const gap=last?line.y-last.y:0
    const isNew=last&&(gap>Math.max(line.h,last.h)*1.95&&(marked||!nextMarker) ||
      (marked&&(isTitle||nextMarker)) ||
      (hasMetadata&&!meta.test(s)&&/^[\u3400-\u9fffA-Za-z][^:,;()]*$/.test(s)&&!/[:/]$/.test(last.s)))
    if(isNew){
      // A short unmarked title directly above the next time marker belongs
      // with that next course, even if there was no blank line in the PDF.
      const carry=nextMarker&&marked&&group.length>1&&!meta.test(last.s)&&!weekExpression(last.s)&&!/\d{2,}/.test(last.s)?group.pop():null
      flush();if(carry)group.push(carry)
      marked=hasMetadata=false
    }
    group.push(line)
    marked ||= nextMarker||!!weekExpression(s)
    hasMetadata ||= /(?:场地|教师|教学班|地点|校区|学分|教室|老师):/.test(s)
  }
  flush()
}

function readGrid(rows,head,cols,out){
  const width=median(cols.slice(1).map((c,i)=>c.x-cols[i].x))
  if(width<=0)return
  const left=cols[0].x-width*.5,right=cols[cols.length-1].x+width*.5
  const axis=[],data=cols.map(()=>[])
  const body=[]
  for(const r of rows.slice(head+1)){
    if(r.cells.some(t=>footer.test(tight(t.s))&&(center(t)<left||t.w>width||/^(打印|制表|导出|第\d+页)/.test(tight(t.s)))))break
    if(gridHeader(r))break
    const prefix=r.cells.filter(t=>center(t)<left)
    for(const cell of prefix.reverse()){
      const period=rowLabel(cell.s)
      if(period){axis.push({y:r.y,period});break}
    }
    body.push(r)
  }
  for(const r of body){
    const parts=cols.map(()=>[])
    for(const t of r.cells){
      const x=center(t)
      if(x<left||x>right||t.w>width*1.18)continue
      const c=nearest(cols,x,z=>z.x)
      if(!c||Math.abs(x-c.x)>width*.55)continue
      parts[cols.indexOf(c)].push(t)
    }
    parts.forEach((cells,i)=>{
      if(!cells.length)return
      const s=cells.map(t=>t.s).join(' ').trim()
      if(!s||footer.test(tight(s))||weekdayLabel.test(tight(s)))return
      if(axis.length&&r.y>axis[axis.length-1].y+Math.max(r.h*2,16)&&!moment.test(s)&&!data[i].length)return
      data[i].push({s,y:r.y,h:r.h})
    })
  }
  cols.forEach((c,i)=>readColumn(data[i],c.day,axis,out))
}

function readList(rows,out){
  for(let j=0;j<Math.min(30,rows.length);j++){
    const row=rows[j],header=row.cells.map(t=>t.s),map=headerMap(header)
    if(map.name==null||map.day==null&&map.time==null)continue
    const matrix=[header]
    for(const r of rows.slice(j+1)){
      if(r.cells.some(t=>footer.test(tight(t.s))))break
      const values=Array(header.length).fill('')
      for(const t of r.cells){
        const k=row.cells.indexOf(nearest(row.cells,center(t),center))
        if(k>=0)values[k]+=t.s
      }
      matrix.push(values)
    }
    return collectRows(matrix,out)
  }
  return false
}
export function parsePdfPages(pages,limit=20,filename=''){
  const out=collector(limit),pending=[],terms=new Set()
  let textSize=0,foundTable=false,carry=null
  for(const page of pages){
    const rows=rowsOf(page.map(t=>({...t,s:compact(t.s)})).filter(t=>t.s))
    if(!rows.length)continue
    const text=rows.map(r=>r.cells.map(t=>t.s).join(' ')).join('\n')
    textSize+=text.length
    const headers=rows.map((r,i)=>({cols:gridHeader(r),i})).filter(r=>r.cols)
    const title=rows.slice(0,headers[0]?.i??5).map(r=>r.cells.map(t=>t.s).join('')).join(' ')
    const term=academicTerm(title)
    if(term)terms.add(term)
    if(headers.length){
      for(const {i,cols} of headers)readGrid(rows,i,cols,out)
      carry=headers[headers.length-1].cols
      foundTable=true
    }else if(readList(rows,out)){
      foundTable=true;carry=null
    }else if(carry&&rows.some(r=>r.cells.some(t=>moment.test(t.s)))){
      readGrid(rows,-1,carry,out)
    }else if(/(?:周|星期)[一二三四五六日天]/.test(text)&&moment.test(text)){
      try{const parsed=parseText(text,limit);pending.push(...parsed.courses)}catch{}
    }
  }
  const result=out.finish()
  result.courses=dedupe([...result.courses,...pending]).slice(0,600)
  result.source='PDF'
  const term=terms.size===1?[...terms][0]:academicTerm(filename)
  if(terms.size>1)throw Error('文件包含多个学期。请在学校只选择一个学期，再输出 PDF。')
  if(term)result.term=term
  if(!textSize)throw Error('这份 PDF 没有可读取的文字，可能是扫描件或图片。请从教务页点「输出PDF」获取文字版，或切到「列表」提取。')
  if(!result.courses.length)throw Error(foundTable?
    '找到了课表表头，但没有读到上课安排。请确认已选对学期，选择全部周次后重新输出 PDF，或切到「列表」提取。':
    '读到了 PDF 文字，但没找到课程对应的星期和节次。请导出完整个人课表，或在教务页切到「列表」再提取。')
  return result
}
