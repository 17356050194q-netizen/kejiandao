// Fictional schedules only. No session or personal data from school systems.
// Simulate a registrar's legacy index-first callbacks. Deliberately use a
// separate page for this scenario. The importer must not patch the site.
export function installIndexFirstArrays(){
  const {some,filter,every}=Array.prototype
  Array.prototype.some=function(cb){return some.call(this,(v,i,a)=>cb(i,v,a))}
  Array.prototype.filter=function(cb){return filter.call(this,(v,i,a)=>cb(i,v,a))}
  Array.prototype.every=function(cb){return every.call(this,(v,i,a)=>cb(i,v,a))}
  window.fixtureArrayMethods=[Array.prototype.some,Array.prototype.filter,Array.prototype.every]
}
export function unchangedArrays(){
  const [s,f,e]=window.fixtureArrayMethods
  return s===Array.prototype.some&&f===Array.prototype.filter&&e===Array.prototype.every
}
export const zf=`<!DOCTYPE html><html lang="zh"><body>
<div id="toolbar"><input value="dummy value ignored"><span>学生个人课表</span></div>
<table id="kbtable"><thead><tr><th>时间</th><th>节次</th><th>星期一</th><th>星期二</th><th>星期三</th><th>星期四</th><th>星期五</th><th>星期六</th><th>星期日</th></tr></thead>
<tbody><tr><th rowspan="4">上午</th><th>第1节</th><td id="1-1" rowspan="2">
  <div class="timetable_con text-left"><span class="title">离散数学</span><br>
    <span class="glyphicon" title="节/周"></span><span title="节/周">(1-2节)1-16周(单)</span><br>
    <span title="上课地点">实验楼 502</span><br><span title="教师">许老师</span>
  </div>
  <div class="timetable_con"><span class="title">基础物理</span><br>
    <span title="节/周">(1-2节)2-16周(双)</span><span title="上课地点">教一 203</span><span title="教师">李老师</span>
  </div></td>
<td></td><td></td><td></td><td></td><td></td><td></td></tr>
<tr><th>第2节</th><td></td><td></td><td></td><td></td><td></td><td></td></tr>
<tr><th>第3节</th><td></td><td></td><td id="3-3" rowspan="2">
  <div class="timetable_con"><span class="title">程序设计</span><br><span title="节/周">(3-4节)1-5周,7-16周</span>
    <br><span title="上课地点">实训楼 305</span><br><span title="教师">王老师</span>
  </div></td><td></td><td></td><td></td><td></td></tr>
<tr><th>第4节</th><td></td><td></td><td></td><td></td><td></td><td></td></tr>
</tbody></table></body></html>`
export const qz=`<table class="kb">
<tr><th>节次</th><th>星期一</th><th>星期二</th><th>星期三</th><th>星期四</th><th>星期五</th></tr>
<tr><td>1-2节</td><td></td>
<td><div class="kbcontent">大学物理<br/><font title="老师">王老师</font><br/><font title="周次(节次)">1-6(周)[01-02节]</font><br/><font title="教室">A310</font>------------------<br/>物理实验<br/><font title="老师">李老师</font><br/><font title="周次(节次)">7-12(周)[01-02节]</font><br/><font title="教室">A407</font></div></td>
<td></td><td></td><td></td></tr>
<tr><td>3-4节</td><td></td><td></td><td></td><td><div class="kbcontent">数学分析<br/><font title="老师">张老师</font><br/><font title="周次(节次)">1-16(周)[03-04节]</font><br/><font title="教室">南楼 305</font></div></td><td></td></tr></table>`
export const splitHeader=`<table><tr><td id="5-3" rowspan="2"><div class="timetable_con"><span class="title">综合实验</span><br/><span title="节/周">(3-4节)4-12周(双)</span><span title="教师">钟老师</span><span title="上课地点">D301</span></div></td></tr></table>`
export const list=`<table><tr><td>课程名称</td><td>任课教师</td><td>上课地点</td><td>上课时间</td></tr><tr><td>数学建模</td><td>何老师</td><td>东楼104</td><td>周五 第7-8节 1-8周</td></tr></table>`
export const merged=[['个人课表'],['时间','节次','周一','周二','周三','周四','周五','周六','周日'],['上午','第1节','数据结构\n周一第1,2节{第1-16周}\n张老师\n实训楼306','','物理\n1-8周\n南302\n刘老师'],['','第2节','','',''],['','第3节','','大学英语\n1-15周(单)\n外语楼207\n梁老师','','','摄影基础\n1-16周\n艺术楼310\n李老师'],['','第4节','','','']]



export const phone=`<select id="xnm"><option>2026-2027</option></select><select id="xqm"><option>1</option></select>
<table id="kbtable" style="width:210px;table-layout:fixed"><tr><th>时间段</th><th>节次</th>${[...'一二三四五六日'].map(d=>'<th>星<br>期<br>'+d+'</th>').join('')}</tr>
<tr><td rowspan="2">上午</td><td>1</td><td></td><td><table><tr><td><div class="timetable_con">
<span class="title">物<br>理<br>实<br>验★</span><br>
<i title="节/周"></i>(1-2节)1-8周(双)<br>
<i title="场地"></i>物理楼201<br><i title="教师"></i>林老师<br>
</div></td></tr></table></td><td></td><td></td><td></td><td></td><td></td></tr>
<tr><td>2</td><td id="5-2"><div class="timetable_con"><span class="title">工程制图★</span>
<br><span title="节/周">(2-3节)1-16周</span><br><span title="场地">工训楼</span><br><span title="教师">王老师</span></div></td></tr></table>`
export const narrow=`<table id="kbtable" style="display:none"><tr><td id="3-3"><div class="timetable_con">园艺设计★<br>(3-4节)1-16周/场地:未排地点/教师:林老师/教学班:虚构班</div></td></tr></table>`
export const cards=`<div data-xqj="4" data-jcs="7-8"><span class="kcmc">音乐欣赏</span><br><span class="zcd">1-12周</span><span title="上课地点">艺术楼</span><span title="任课教师">李老师</span></div>`

export const listSpan=`<table><tr><th>星期</th><th>课程名称</th><th>节次/周次</th><th>场地</th><th>教师</th></tr>
<tr><th rowspan="2">星期二</th><td>设计原理</td><td>(3-4节)1-16周</td><td>A401</td><td>马老师</td></tr>
<tr><td>视觉设计</td><td>(7-8节)1-16周(单)</td><td>A402</td><td>汪老师</td></tr></table>`
export const unitFirst=`<table><tr><th>节次</th><th>星期一</th><th>星期二</th><th>星期三</th></tr>
<tr><td>第1节</td><td></td><td></td><td id="1-3"><div class="timetable_con"><span class="title">制图</span><br/>第1-2节 1-16周</div></td></tr></table>`
