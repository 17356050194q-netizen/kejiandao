// Text-only synthetic university timetable. Deliberately uses a non-embedded
// Chinese CID font without ToUnicode, and a 90°-rotated page.
import {deflateSync} from 'node:zlib'
const at=(s,x,y,size=9)=>[s,x,y,size]
export function gridData({single=false,empty=false}={}){
  const meta=[
    at('2026-2027学年第2学期',20,42,8),at('个人课表',380,50,20),
    at('时间段',21,74,12),at('节次',69,74,12),
    ...[...'一二三四五六日'].map((d,i)=>at('星期'+d,133+i*104,74,12)),
    at('上午',27,153,12),at('下午',27,254,12),at('晚上',27,299,12),
    ...[89,104,119,175,231,246,261,276,291,306].map((y,i)=>at(String(i+1),76,y,12)),
    at('备注：本表为虚构样例',18,319,8),at('打印时间：2027-01-01',750,319,8)]
  const fixture=[
    '园艺设计★','(3-4节)1-16周/校区:星河校','区/场地:未排地点/教师',':林老师/教学班:(2026-2027-',
    '2)-TEST-01/教学班组成:', '示例班/考核方式:考查/选','课备注:/课程学时组成:讲','授:2/周学时:2/总学时:32','/学分:1.0'
  ].map((s,i)=>at(s,312,120+i*12,8))
  const more=[
    at('程序设计★',106,88),at('(1-2节)1-16周(单)',106,100),at('/场地:南楼301/教师:曾老师',106,112,7),
    at('网络基础★',106,148),at('(3-4节)1-16周(双)',106,160),at('/场地:北楼302/教师:吴老师',106,172,7),
    at('建筑模型★',525,234),at('(5-6节)1-4周,8-12周',525,246,8),at('/场地:设计楼/教师:陈老师',525,258,7)]
  return [...meta,...(empty?[]:fixture),...(single||empty?[]:more)]
}
// Occupy all seven columns. Adjacent lessons have wrapped metadata, and
// different subjects can share one numbered room on different weekdays.
export function denseGrid(){
  const data=[['2026-2027学年第1学期',20,42,8],['个人课表',380,50,20],
    ['节次',57,74,10],...[...'一二三四五六日'].map((d,i)=>['星期'+d,133+i*104,74,12])]
  const names=['微积分','机械制图与计算机辅助设计','大学英语（上）','C++程序设计','高等数学A（1）','劳动实践','大学体育（一）']
  for(let d=0;d<7;d++){
    for(let t=0;t<4;t++){
      const p=1+t*2,y=86+t*109
      if(!d)data.push([p+'-'+(p+1)+'节',49,y+44,8])
      if(d>=5&&t!==2)continue
      const rows=[names[(d+t)%7]+'★','('+p+'-'+(p+1)+'节)1-16周'+(t===2?'(双)':'')+'/校区:东部','校区/场地:南区教学楼',
        'C302/教师:何老师/教学班:','(2026-2027-1)-TEST-0','1/教学班组成:机械示例班',
        '/考核方式:考试/课程学时','组成:讲授:40/周学时:3','/学分:2.0']
      data.push(...rows.map((s,i)=>[s,104+d*104,y+i*11,7]))
    }
  }
  data.push(['备注：虚构课程，仅用于测试',30,530,9])
  return data
}
export function tokenData(arr){
  return arr.map(([s,x,y,h])=>({s,x,y,h,w:[...s].reduce((a,c)=>a+(c.charCodeAt(0)>255?1:.5)*h,0)}))
}
export function pdfBuffer(data=gridData()){
  const stream=data.map(([s,x,y,h])=>'BT /F1 '+h+' Tf 0 1 -1 0 '+y+' '+x+' Tm <'+Buffer.from(s,'utf16le').swap16().toString('hex')+'> Tj ET').join('\n')
  const compressed=deflateSync(Buffer.from(stream))
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /Rotate 90 /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    '<< /Length '+compressed.length+' /Filter /FlateDecode >>\nstream\n'+compressed.toString('latin1')+'\nendstream',
    '<< /Type /Font /Subtype /Type0 /BaseFont /STSong-Light /Encoding /UniGB-UCS2-H /DescendantFonts [6 0 R] >>',
    '<< /Type /Font /Subtype /CIDFontType0 /BaseFont /STSong-Light /CIDSystemInfo << /Registry (Adobe) /Ordering (GB1) /Supplement 4 >> /DW 1000 /W [1 95 500] /FontDescriptor 7 0 R >>',
    '<< /Type /FontDescriptor /FontName /STSong-Light /Flags 6 /Ascent 880 /Descent -120 /FontBBox [-25 -254 1000 880] /CapHeight 880 /ItalicAngle 0 /StemV 80 >>'
  ]
  let pdf='%PDF-1.4\n%\xf3\xf4\xf5\xf6\n',refs='0000000000 65535 f \n'
  objects.forEach((obj,i)=>{
    refs+=String(pdf.length).padStart(10,'0')+' 00000 n \n'
    pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n'
  })
  const offset=pdf.length
  pdf+='xref\n0 '+(objects.length+1)+'\n'+refs+'trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+offset+'\n%%EOF\n'
  return Buffer.from(pdf,'latin1')
}
