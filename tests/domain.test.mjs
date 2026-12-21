import test from 'node:test'
import assert from 'node:assert/strict'
import * as d from '../web/domain.js'
import * as s from '../web/skins.js'
import * as p from '../web/importer.js'
import {normalizeAddress,directory,schoolMatches,sitesFor,ncpu,recentSite} from '../web/schools.js'

test('教学周从本地星期一开始，跨年和闰日不漂移',()=>{
  const table={start:'2026-08-31'}
  assert.equal(d.weekOf(table,'2026-12-21'),17)
  assert.equal(d.weekOf(table,'2026-08-30'),0)
  assert.equal(d.weekOf(table,'2026-09-06'),1)
  assert.equal(d.dateOf(table,19,1),'2027-01-04')
  assert.equal(d.monday('2024-03-03'),'2024-02-26')
  assert.equal(d.shift('2024-02-28',1),'2024-02-29')
  assert.equal(d.validDate('2026-02-29'),false)
  assert.equal(d.validDate('2024-02-29'),true)
  for(let i=0;i<400;i++){
    const day=d.shift('2026-01-01',i)
    assert.equal(d.dateOf(table,d.weekOf(table,day),d.weekday(day)),day)
  }
})
test('两个版本初始数据独立，共用示例和作息规则',()=>{
  const a=d.initialState(),b=d.initialState(true)
  assert.equal(d.validState(a),true)
  assert.notEqual(a.active,b.active)
  assert.equal(a.tables[0].school,'')
  assert.equal(b.tables[0].school,'南昌工学院')
  for(const date of ['2026-12-21','2026-02-01','2027-07-15','2027-08-31','2028-01-09']){
    const t=d.demoTable(true,date)
    assert.ok(d.weekOf(t,date)>0&&d.weekOf(t,date)<=18)
    const list=d.activeDay(t,d.monday(date))
    assert.equal(list.length,3)
    assert.equal(d.activeDay(t,d.shift(d.monday(date),6)).length,0)
  }
})
test('作息、非法时间段和重叠时间校验',()=>{
  assert.equal(d.validateSlots(d.DEFAULT_SLOTS),true)
  assert.equal(d.validateSlots([['08:00','09:00'],['08:59','09:40']]),false)
  assert.equal(d.validateSlots([['13:00','25:10']]),false)
  assert.equal(d.validateSlots(d.extendSlots(d.DEFAULT_SLOTS,13)),true)
  assert.equal(d.hhmm(d.minutes('09:45')),'09:45')
})
test('日期冲突与链式堆叠，可见所有重叠课程',()=>{
  const mk=(id,from,to,weeks=[1,3])=>({id,name:'测试'+id,day:2,weeks,from,to})
  const list=[mk('a',1,3),mk('b',2,4),mk('c',4,5),mk('d',1,4,[2]),mk('e',6,7)]
  const blocks=d.blocksFor(list,1,2)
  assert.equal(blocks.length,2)
  assert.deepEqual(blocks[0],{from:1,to:5,items:list.slice(0,3)})
  assert.ok(!d.intersects(list[0],list[3]))
  assert.equal(d.conflicts(list),2)
  assert.equal(d.blocksFor(list,2,2)[0].items.length,1)
})
test('去重合并周次，不吞掉异地、不同老师或不同节次',()=>{
  const base=d.demoTable().courses[0]
  const list=d.dedupe([{...base,weeks:[1,3]},{...base,weeks:[2,3]}, {...base,room:'B楼'},{...base,teacher:'A'},{...base,from:2}])
  assert.equal(list.length,4)
  assert.deepEqual(list[0].weeks,[1,2,3])
})
test('单、双、分段和连续周次',()=>{
  assert.deepEqual(p.parseWeeks('第1-7周（单）'),[1,3,5,7])
  assert.deepEqual(p.parseWeeks('第1，3，5-8周'),[1,3,5,6,7,8])
  assert.deepEqual(p.parseWeeks('1-4周,7-9周(双)'),[1,2,3,4,8])
  assert.deepEqual(p.parseWeeks('2-6周(双),7-9周(单)'),[2,4,6,7,9])
  assert.deepEqual(p.parseWeeks('每周',4),[1,2,3,4])
  assert.deepEqual(p.parseWeeks('1-16(周)[01-02节]'),d.allWeeks(16))
  assert.deepEqual(p.parseWeeks('(3-4节)第1-16周'),d.allWeeks(16))
  assert.deepEqual(p.parseWeeks('双周',7),[2,4,6])
  for(const x of ['0-5','40-45','-2','33-2','foo','-1-33','4,9-77','1e6','',null])assert.deepEqual(p.parseWeeks(x),[])
  assert.equal(d.weeksText([1,3,5]),'1–5周（单）')
  assert.equal(d.weeksText([1,2,3,7,10,11]),'1–3、7、10–11周')
})
test('常见节次与星期文本',()=>{
  for(const expr of ['第01-02节','1-2','01,02','(1-2节)1-16周','周三第1、2节'])assert.deepEqual(p.parsePeriod(expr),{from:1,to:2})
  assert.equal(p.parsePeriod('1,3节'),null)
  assert.equal(p.parsePeriod('00-03节'),null)
  assert.equal(p.parseDay('星期天'),7)
  assert.equal(p.parseDay('周三'),3)
  assert.equal(p.parseDay('7'),7)
})
test('常见正方 JSON 的中文字段、数字星期与多组校区信息',()=>{
  const result=p.parseStructured({kbList:[
    {kcmc:'大学英语',xm:'何老师',cdmc:'教一501',xqj:'1',jcs:'1-2',zcd:'1-12周(双)'},
    {kcmc:'大学英语',xm:'何老师',cdmc:'教一501',xqj:'1',jcs:'1-2',zcd:'1-12周(单)'},
    {kcmc:'物联网',cdmc:'工训403',xqj:'3',jcs:'3-4',zcd:'1-8周,11-16周'},
    {kcmc:'非法',xqj:8,jcs:'4-100',zcd:'8-9周'}]})
  assert.equal(result.courses.length,2)
  assert.equal(result.courses[0].teacher,'何老师')
  assert.equal(result.courses[0].weeks.length,12)
  assert.equal(result.courses[1].weeks.length,14)
  assert.ok(result.warnings.length)
})
test('粘贴中文、CSV、英文表头、TSV 与缺失提示',()=>{
  assert.equal(p.parseText(p.sampleText).courses.length,3)
  const row=p.parseText('高等数学 周一 1-2节 1-16周 教一302 王老师').courses[0]
  assert.equal(row.teacher,'王老师');assert.equal(row.room,'教一302')
  const csv=p.parseText('name,day,from,to,weeks,teacher,room\nData,2,2,3,"1,3,5",John,"Lab, 2"')
  assert.equal(csv.courses[0].room,'Lab, 2')
  assert.deepEqual(csv.courses[0].weeks,[1,3,5])
  const tsv=p.parseText('课程名\t星期\t节次\t地点\n数据结构\t周二\t5-6\t北501')
  assert.equal(tsv.courses.length,1)
  assert.ok(tsv.warnings[0].includes('未标明'))
  assert.throws(()=>p.parseText('{'),/完整/)
  assert.throws(()=>p.parseText(''),/粘贴/)
})
test('二维课表含合并单元格、上下节、教室和教师',()=>{
  const result=p.parseMatrix([['个人课表'],['时间','节次','周一','周二','周三','周四','周五'],['上午','第1节','数据结构\n周一第1,2节{第1-16周}\n张老师\n实训楼306','','物理\n1-8周\n南302\n刘老师'],['','第2节','','','']],20,{'2:4':2})
  assert.equal(result.courses.length,2)
  assert.equal(result.courses[0].name,'数据结构')
  assert.equal(result.courses[0].teacher,'张老师')
  assert.equal(result.courses[0].to,2)
  assert.equal(result.courses[1].to,2)
  assert.equal(result.courses[1].room,'南302')
})
test('可移植课表备份往返保留学期、作息、单课样式，重建 ID',()=>{
  const t=d.demoTable()
  t.courses[0].cardStyle='stripe'
  const result=p.parseStructured({format:'kejiandao.table',version:1,table:t})
  const table=p.tableFromResult(result,'')
  assert.notEqual(t.id,table.id)
  assert.deepEqual(t.slots,table.slots)
  assert.equal(table.courses.length,t.courses.length)
  assert.equal(table.courses[0].cardStyle,'stripe')
  assert.equal(table.courses[0].name,t.courses[0].name)
  assert.equal(table.school,t.school)
  assert.equal(table.demo,false)
})
test('备份原样保留同名安排和课程标签，无效记录不会被静默丢弃',()=>{
  const t=d.newTable()
  const c={name:'实验',day:4,from:1,to:2,weeks:[3,6]}
  t.courses=[d.canonicalCourse({...c,cardStyle:'soft'}),d.canonicalCourse({...c,cardStyle:'pixel'})]
  const packet={format:'kejiandao.table',version:1,table:t}
  const result=p.parseText(JSON.stringify(packet))
  assert.deepEqual(result.courses.map(c=>c.cardStyle),['soft','pixel'])
  t.courses[0].weeks=[21]
  assert.throws(()=>p.parseStructured(packet),/无效/)
  t.courses=[null]
  assert.throws(()=>p.parseStructured(packet),/无效/)
})
test('教务导入周数、节次自动拓展并提示',()=>{
  const r=p.parseStructured([{name:'弹性课',day:1,from:15,to:16,weeks:[21,24]}])
  const t=p.tableFromResult(r,'南昌工学院')
  assert.equal(t.slots.length,16);assert.equal(t.weeks,24)
  assert.ok(d.validateSlots(t.slots));assert.ok(r.warnings.length)
})
test('ICS 每次课独立事件，转义、折行和闹钟规则正确',()=>{
  const t=d.newTable('', '2026-09-02')
  t.start='2026-08-31'
  t.courses=[d.canonicalCourse({name:'课程，时间,课程;'+('试'.repeat(48)),weeks:[1,3],room:'A,2',day:1,from:1,to:2})]
  const s=d.calendarFile(t,15)
  assert.equal(s.match(/BEGIN:VEVENT/g).length,2)
  assert.match(s,/DTSTART:20260914T080000/)
  assert.match(s,/DTEND:20260831T094000/)
  assert.ok(s.includes('LOCATION:A\\,2'));assert.ok(s.includes('TRIGGER:-PT15M'))
  assert.ok(!d.calendarFile(t).includes('VALARM'))
  assert.ok(s.split('\r\n').every(row=>Buffer.byteLength(row)<=75))
})
test('内置、随机和极端配色下课程与正文对比度',()=>{
  for(const skin of [...s.builtins,...Array.from({length:48},(_,n)=>{let accent=s.hueColor(n*17,(n%6)/5,(n%10)/9);return {mode:n<24?'dark':'light',accent,palette:s.generatedPalette(accent)}})]){
    const t=s.skinTokens(skin)
    for(const card of t.cards){
      assert.ok(s.contrast(card.fill,card.label)>=4.5)
      assert.ok(s.contrast(card.fill,card.muted)>=4.5)
    }
    assert.ok(s.contrast(t.ink,t.surface)>=4.5)
    assert.ok(s.contrast(t.accent,t.onAccent)>=4.49)
  }
})
test('主题包是声明式配置，忽略未定义键，拒绝外链、HTML 和恶意字段',()=>{
  const pack=s.toPackage(s.builtins[0],65)
  Object.assign(pack,{script:'alert(1)',wall:'../../../../',courses:[42],id:'evil',color:'url(x)',x:-300,y:600})
  const a=s.fromPackage(pack)
  assert.deepEqual(a.palette,pack.palette)
  assert.ok(!a.script&&!a.courses&&!a.wall&&a.id!=='evil')
  assert.equal(a.y,100);assert.equal(a.x,0)
  assert.throws(()=>s.fromPackage({...pack,mode:'foo'}))
  assert.throws(()=>s.fromPackage({...pack,accent:'#ccc;width:0'}))
  assert.throws(()=>s.fromPackage({...pack,palette:['#ffffff']}))
  assert.throws(()=>s.fromPackage({...pack,cardStyle:'url(data:x)'}))
  assert.throws(()=>s.fromPackage({...pack,art:'photo',image:'https://not-valid.invalid/p.png'}))
  assert.throws(()=>s.fromPackage({...pack,art:'photo',image:'data:image/svg+xml;base64,abcd'}))
  assert.equal(s.styleFor(a,{cardStyle:'tape'},{cardStyle:'stripe'}),'stripe')
  assert.equal(s.styleFor(a,{cardStyle:'tape'}),'tape')
  assert.equal(s.styleFor(a),'pixel')
})
test('白天与夜晚自动识别色调',()=>{
  assert.equal(s.estimateColors([10,15,50,255]).mode,'dark')
  assert.equal(s.estimateColors([245,238,201,255]).mode,'light')
  assert.equal(s.estimateColors([255,255,255,255]).palette.length,8)
})
test('仅允许学校 HTTPS 链接，不记含个人信息的查询串',()=>{
  assert.equal(normalizeAddress('www.ncpu.edu.cn'),'https://www.ncpu.edu.cn/')
  assert.equal(normalizeAddress('https://jwxt.ncpu.edu.cn:8088/jwglxt/xtgl/login_slogin.html'),'https://jwxt.ncpu.edu.cn:8088/jwglxt/xtgl/login_slogin.html')
  for(const input of ['javascript:alert(1)','file:///proc/a','http://www.example.edu.cn','https://localhost:88/','https://username:password@a.edu.cn/','https://example.edu.cn/a?accessToken=secret','https://a.edu.cn/#ticket=abc','https://kjd.local/','https://192.168.0.1/'])assert.throws(()=>normalizeAddress(input))
  assert.equal(recentSite({...ncpu,url:ncpu.url+'dir?school=2'}).url,ncpu.url+'dir')
  assert.ok(directory.length>100)
  assert.equal(new Set(directory.map(s=>s.url)).size,directory.length)
  assert.equal(schoolMatches('ncpu')[0].name,ncpu.name)
  assert.equal(sitesFor(ncpu).length,3)
})
test('每所学校均可退回官网，附加入口可按域名查找，网址不含个人参数',()=>{
  const choices=directory.flatMap(s=>sitesFor(s))
  assert.equal(choices.length,new Set(choices.map(a=>a.url)).size)
  for(const school of directory){
    const links=sitesFor(school)
    assert.ok(links.some(s=>s.kind==='学校官网'))
    for(const entry of links){
      assert.equal(normalizeAddress(entry.url),entry.url)
      const url=new URL(entry.url)
      assert.ok(url.hostname.endsWith('.'+school.code.split(' ')[0]+'.edu.cn'))
      assert.equal(url.search+url.hash,'')
      assert.ok(schoolMatches(url.host).some(s=>s.name===school.name))
    }
  }
  assert.equal(schoolMatches('www.ecjtu.edu.cn')[0].kind,'教务系统')
  assert.equal(schoolMatches('jwgl.nwu')[0].name,'西北大学')
})

