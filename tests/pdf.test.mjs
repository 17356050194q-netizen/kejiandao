import test from 'node:test'
import assert from 'node:assert/strict'
import {parsePdfPages} from '../web/pdf-layout.js'
import {tableFromResult,academicTerm} from '../web/importer.js'
import {allWeeks} from '../web/domain.js'
import {gridData,tokenData,denseGrid} from './pdf-fixture.mjs'

test('横向正方 PDF 的合并行、跨行字段、脚注、分段周和单双周',()=>{
  const page=tokenData(gridData()).reverse()
  const r=parsePdfPages([page,page])
  assert.equal(r.term,'2026-2027 学年第2学期')
  assert.deepEqual(r.warnings,[])
  assert.deepEqual(r.courses.map(c=>[c.name,c.day,c.from,c.to,c.weeks.length,c.teacher,c.room]),[
    ['程序设计',1,1,2,8,'曾老师','南楼301'],['网络基础',1,3,4,8,'吴老师','北楼302'],
    ['园艺设计',3,3,4,16,'林老师','未排地点'],['建筑模型',5,5,6,9,'陈老师','设计楼']])
  assert.deepEqual(r.courses[2].weeks,allWeeks(16))
  assert.deepEqual(r.courses[3].weeks,[1,2,3,4,8,9,10,11,12])
  assert.equal(tableFromResult(r,'南昌工学院').start,'2027-02-22')
  assert.equal(tableFromResult(r,'其他学校').start,'2027-03-01')
  assert.doesNotMatch(JSON.stringify(r),/示例班|TEST-01|考核方式|打印时间/)
})
test('第一学期 22 项连续排课，周末双周、教室跨行、课程名包含英文和数字',()=>{
  const r=parsePdfPages([tokenData(denseGrid())])
  assert.equal(r.term,'2026-2027 学年第1学期')
  assert.equal(tableFromResult(r,'南昌工学院').start,'2026-08-31')
  assert.deepEqual(r.warnings,[])
  assert.equal(r.courses.length,22)
  const names=['微积分','机械制图与计算机辅助设计','大学英语(上)','C++程序设计','高等数学A(1)','劳动实践','大学体育(一)']
  for(let day=1;day<=7;day++){
    const units=day>5?[5]:[1,3,5,7]
    const items=r.courses.filter(c=>c.day===day)
    assert.deepEqual(items.map(c=>c.from),units)
    for(const c of items){
      assert.equal(c.name,names[(day-1+(c.from-1)/2)%7])
      assert.equal(c.to,c.from+1)
      assert.equal(c.teacher,'何老师')
      assert.equal(c.room,'南区教学楼C302')
      assert.deepEqual(c.weeks,c.from===5?[2,4,6,8,10,12,14,16]:allWeeks(16))
    }
  }
  assert.doesNotMatch(JSON.stringify(r),/机械示例班|TEST-0|教学班|考核方式/)
})
test('PDF 学期仅保留年月，不保存文件名。空白、图片和多学期明确报错',()=>{
  assert.equal(academicTerm('示例 (2026-2027-1)课表.pdf'),'2026-2027 学年第1学期')
  assert.equal(academicTerm('2026—2027学年第二学期'),'2026-2027 学年第2学期')
  assert.equal(academicTerm('1999-2027-1'),null)
  assert.throws(()=>parsePdfPages([[]]),/扫描件/)
  assert.throws(()=>parsePdfPages([tokenData(gridData({empty:true}))]),/表头/)
  const page=tokenData(gridData())
  assert.throws(()=>parsePdfPages([page,page.map(t=>({...t,s:t.s.replace('第2学期','第1学期')}))]),/多个学期/)
})
test('PDF 明细表按表头定位，支持异序和分散字形',()=>{
  const data=[['教师','课程名称','周次','教室','节次','星期'],['何老师','流体力学','1-9周(单)','B501','3-4','星期五']]
  const page=tokenData(data.flatMap((row,j)=>row.map((s,i)=>[s,30+i*82,60+j*25,9])))
  const r=parsePdfPages([page])
  assert.deepEqual(r.courses.map(c=>[c.name,c.day,c.from,c.to,c.room,c.teacher,c.weeks]),[['流体力学',5,3,4,'B501','何老师',[1,3,5,7,9]]])
})
test('PDF 中未标注节次的周表按左侧节次定位',()=>{
  const page=tokenData([['节次',20,30,10],['星期一',86,30,10],['星期二',186,30,10],['星期三',286,30,10],['1-2节',20,60,10],['数学',170,60,10],['1-8周',170,74,10],['A101',170,87,10]])
  const r=parsePdfPages([page])
  assert.deepEqual(r.courses.map(c=>[c.name,c.day,c.from,c.to,c.room,c.weeks.length]),[['数学',2,1,2,'A101',8]])
})


test('课名和节次隔开一行，周日单元格中的备注不会截断后续表格',()=>{
  const data=gridData({empty:true})
  data.push(['星期日语★',736,88,8],['(1-2节)1-9周',736,110,8],['/场地:北区/教师:江老师',736,121,8],['备注:自带笔记本',736,133,8],
    ['软件工程★',312,233,8],['(5-6节)1-12周/教师:陈老师',312,246,7])
  const r=parsePdfPages([tokenData(data)])
  assert.deepEqual(r.courses.map(c=>[c.name,c.day,c.from,c.to,c.weeks.length]),[['软件工程',3,5,6,12],['星期日语',7,1,2,9]])
})
test('课表正文与文件名冲突时采用正文，学期号不截断两位数',()=>{
  const r=parsePdfPages([tokenData(gridData({single:true}))],20,'其他学期(2026-2027-1)课表.pdf')
  assert.equal(r.term,'2026-2027 学年第2学期')
  assert.equal(academicTerm('2026-2027-12'),null)
})
