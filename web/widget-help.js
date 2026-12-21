// Launcher support comes from AppWidgetManager. These strings only help
// people locate the system picker. They never enable or disable the widget.
export function widgetInstructions(brand='') {
  const value=String(brand).toLowerCase()
  if(/vivo|iqoo/.test(value))return '进入「原子组件」，向下找「安卓组件」。部分版本在「更多组件」或「桌面挂件」里。'
  if(/xiaomi|redmi|poco/.test(value))return '点「添加小部件」，在「全部」里找「安卓小部件」。如果只有推荐卡片，试试点右上角搜索，再看页面底部。'
  if(/oppo|oneplus|realme/.test(value))return '进入「插件」或「桌面卡片」，查看「安卓组件」或「全部小组件」。'
  if(/honor|huawei/.test(value))return '双指捏合桌面，找「窗口小工具」。部分桌面在「桌面卡片」底部列出小工具。'
  if(/samsung/.test(value))return '点「小组件」，用顶部搜索框查找，也可以按应用名称展开列表。'
  return '进入「小组件」「窗口小工具」或「桌面挂件」，查看全部应用。'
}

export function widgetStatus(bridge) {
  let info={}
  try{info=JSON.parse(bridge.widgetStatus())||{}}catch{}
  return {ids:Array.isArray(info.ids)?info.ids:[],supported:!!info.supported,instructions:widgetInstructions(info.brand)}
}

