import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {widgetInstructions,widgetStatus} from '../web/widget-help.js'
import {guides,fillApp} from '../web/guide-content.js'

test('两种桌面组件都保留原接收器，名称可按应用名或今日课表查找', async()=>{
  const resource=name=>readFile(new URL('../app/src/'+name,import.meta.url),'utf8')
  assert.match(await resource('main/res/values/base.xml'),/<string name="widget_name">课间岛 · 今日课表<\/string>/)
  assert.match(await resource('ncpu/res/values/campus.xml'),/<string name="widget_name">南工课表 · 今日课表<\/string>/)
  const manifest=await resource('main/AndroidManifest.xml')
  assert.match(manifest,/<receiver android:name="\.TodayWidget"[^>]*android:label="@string\/widget_name"[^>]*android:exported="false">[\s\S]*?android\.appwidget\.action\.APPWIDGET_UPDATE[\s\S]*?@xml\/today_widget/)
  const xml=await resource('main/res/xml/today_widget.xml')
  assert.match(xml,/android:widgetCategory="home_screen"/)
  assert.match(xml,/android:initialLayout="@layout\/today_widget"/)
  assert.match(xml,/android:previewLayout="@layout\/today_widget_preview"/)
  assert.match(await resource('main/res/layout/today_widget_preview.xml'),/@string\/widget_example/)
})
test('品牌只控制操作提示，直接添加能力始终由系统返回',()=>{
  for(const [brand,term] of [['vivo','原子组件'],['iQOO','安卓组件'],['XIAOMI','安卓小部件'],['Redmi','安卓小部件'],['POCO','安卓小部件'],['OPPO','插件'],['OnePlus','插件'],['realme','插件'],['Honor','窗口小工具'],['HUAWEI','窗口小工具'],['samsung','小组件'],['Android','全部应用']]){
    assert.ok(widgetInstructions(brand).includes(term))
    for(const supported of [false,true]){
      const state=widgetStatus({widgetStatus:()=>JSON.stringify({brand,ids:[4],supported})})
      assert.equal(state.supported,supported)
      assert.deepEqual(state.ids,[4])
      assert.ok(state.instructions.includes(term))
    }
  }
})
test('系统查询不可用时保留手动入口，教程可用误搜词查找',()=>{
  for(const value of ['broken','null','{}','{"ids":2}']){
    assert.deepEqual(widgetStatus({widgetStatus:()=>value}),widgetStatus())
    assert.equal(widgetStatus().supported,false)
  }
  const steps=guides.find(g=>g.id==='widget').steps.join('')
  for(const app of ['课间岛','南工课表']){
    const guide=fillApp(steps,app)
    for(const keyword of [app+' · 今日课表','课间表','添加到桌面','vivo','小米'])assert.ok(guide.includes(keyword))
  }
})

