# 课间岛 · Android 课表

无广告、无需注册的大学课表。可从教务网页、文字 PDF、Excel 等导入课程，换上喜欢的皮肤，再把今天的上课时间、课程名和教室放在手机桌面。支持 Android 8.0 及以上，建议使用已更新的 Android System WebView。

![通用版、导入鲸海自习室皮肤后、双版本桌面小组件](output/实测预览.png)

## 安装 1.1.2

| 版本 | 应用 ID | 安装包 |
| --- | --- | --- |
| 课间岛 | `io.kejiandao.timetable` | [下载通用版 APK](https://github.com/17356050194q-netizen/kejiandao/releases/download/v1.1.2/Kejiandao-general-1.1.2.apk) |
| 南工课表 | `io.kejiandao.timetable.ncpu` | [下载南昌工学院版 APK](https://github.com/17356050194q-netizen/kejiandao/releases/download/v1.1.2/Kejiandao-ncpu-1.1.2.apk) |

[下载完整使用包](https://github.com/17356050194q-netizen/kejiandao/releases/download/v1.1.2/Kejiandao-Android-1.1.2.zip) · [校验 APK 的 SHA-256](https://github.com/17356050194q-netizen/kejiandao/releases/download/v1.1.2/SHA256SUMS.txt) · [全部发行版本](https://github.com/17356050194q-netizen/kejiandao/releases)

两个版本共享代码和导入器，签名相同、应用 ID 不同，可共存且数据独立。校园版优先显示南昌工学院，提供智慧校园、教务直达和学校官网，使用绿色底图标。校名仅用于说明适用范围，应用为个人制作，未经学校官方发布或授权。

从 1.0.0、1.1.0 或 1.1.1 更新时选择相同应用名的 APK 直接覆盖安装，保留原来的课表、皮肤和已放置的组件。1.1.2 的 `versionCode` 为 4。

## 一键添加到桌面

在首页点 **添加到桌面**，按手机提示确认。Android 15 的 Launcher3 实测会自动回到桌面，显示当前课表。点左右箭头切日期，点日期回今天，点课程看详情。[观看 13 秒实测录屏](https://github.com/17356050194q-netizen/kejiandao/releases/download/v1.1.2/Kejiandao-widget-1.1.2.mp4)

| [课表首页](output/安卓截图/32-首页添加到桌面.png) | [系统确认](output/安卓截图/33-系统确认课表.png) | [手机桌面](output/安卓截图/34-自动回到桌面.png) |
| --- | --- | --- |
| ![点添加到桌面](output/安卓截图/32-首页添加到桌面.png) | ![确认添加到主屏幕](output/安卓截图/33-系统确认课表.png) | ![桌面直接显示课程和教室](output/安卓截图/34-自动回到桌面.png) |

- 组件沿用当前课表和皮肤。已有组件时，首页按钮变成「桌面组件」，可调整透明度、文字和显示内容，也可选「再添加一个」。
- 支持第三方 Android 小组件的桌面都可尝试。能否直接弹出确认框、是否展示实时预览、放在哪一页由桌面决定。系统要求的确认不能跳过。
- [没有弹窗](output/安卓截图/35-手动入口与搜索.png)时，长按应用图标查看有无小组件入口。也可进入系统组件列表，搜「课表」「今日课表」或应用名。通用版为「课间岛 · 今日课表」，校园版为「南工课表 · 今日课表」，旧版为「今日课表」。
- vivo、iQOO 可找「原子组件 → 安卓组件」。小米、Redmi 可找「添加小部件 → 安卓小部件」。其他机型也可查看「插件」「窗口小工具」等入口。手机品牌只用于提示菜单路径。

## 导入和个性化

- 教务页面由用户自行登录。可选「提取当前课表」或学校网页的「输出PDF」，并支持本地 PDF、Excel、CSV 和手动录入。1.1.1 起已处理南昌工学院网站改写数组函数引起的提取冲突。登录后页面仍需按各校实际情况核对。
- [使用说明](output/使用说明.md) 和 [分步教程](output/分步教程.md) 包括安装、导入、校准作息、桌面组件、系统通知、时钟、日历和备份。应用内的「设置 → 使用教程」提供离线搜索。
- [学校入口清单](docs/学校入口.md) 收录 111 所学校的 199 个网址。可另填学校公开的 HTTPS 入口。
- [皮肤接口](docs/皮肤接口.md) 和 [JSON Schema](docs/skin.schema.json) 说明如何制作第三方皮肤。另附 [海盐手账](output/海盐手账.kjskin)、[鲸海自习室](output/鲸海自习室.kjskin) 和 [配套竖屏壁纸](output/鲸海自习室-手机壁纸.png)。
- [CSV 模板](output/课表模板.csv)、[实际界面截图](output/安卓截图/)、[验证记录](docs/验证记录.md)、[插画与提示词](docs/illustrations.md)。

打开应用后显示清楚标注的示例课程。导入时先核对，再保存。课程、作息、调停课和当前选中的课表会影响桌面组件与后续课前通知。请按自己的学校和年级校准第一周、节次和作息。

## 开发环境与构建

需要 JDK 17、Android SDK Platform 35、Build-Tools 35.0.0、Platform-Tools、Node.js 22.12 或更新的 LTS 版本。工程使用 Android Gradle Plugin 8.7.3 和 Gradle 8.9。设置 `JAVA_HOME`、`ANDROID_HOME` 并将 Node、JDK 的 `bin` 加入 PATH。首次构建需能访问 Gradle、Google Maven、Maven Central、npm 和 SheetJS 的公开发行源。若环境已备好 Gradle 8.9，可使用 `gradle` 代替包装器。

在工程根目录的 PowerShell 运行以下命令。

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run examples
npm.cmd test
npm.cmd run verify:ui
.\gradlew.bat :app:assembleGeneralDebug :app:assembleNcpuDebug :app:lintGeneralDebug
```

- Gradle 的 `preBuild` 会自动执行 `node tools/build.mjs`。只构建安卓应用时可略过单独的界面打包命令。
- `npm run verify:ui` 需要先打包界面。Playwright 默认使用系统 Edge，已有 Chrome 时可先执行 `$env:TEST_BROWSER='chrome'`。浏览器测试只在本地运行，不打开真实登录页。
- 调试包位于 `app/build/outputs/apk/{general,ncpu}/debug/`，应用 ID 末尾额外带有 `.debug`。正式安装包由发布脚本放入 `output/`。单独的源码压缩包中不附签名资料和 APK。
- 若首次构建遇到仓库连接问题，请检查代理与 SDK 配置。已有全部依赖缓存时可给 Gradle 增加 `--offline`。

### 正式发布和更新

```powershell
.\tools\release.ps1
```

本机可直接使用已安装的 Gradle 和离线缓存。

```powershell
.\tools\release.ps1 -InstalledGradle -Offline
```

脚本构建并验证两个版本，生成 `output/SHA256SUMS.txt`。本次正式签名证书 SHA-256 为 `75186c21a577bf897a704c4746ee60a612c52ad38ab03fb0aa01e4433f1b802a`。这是证书指纹，APK 文件的 SHA-256 另见校验文件。

**请保管原工程中的 `.signing/`。** Windows 首次发布会使用本地生成的 `kejiandao.p12` 和当前 Windows 用户的 DPAPI 保护信息 `windows-user.dpapi`。二者均已忽略，未写入源码、安装包或分享压缩包。DPAPI 与系统用户环境绑定，仅复制这两个文件到另一台电脑不能保证恢复。迁移或重装前，请在原 Windows 用户环境中安全备份密钥和解锁资料，分开保管。

已有签名时也可由受控构建环境注入 `KJD_KEYSTORE` 与 `KJD_STOREPASS`，别名为 `kejiandao`。切勿在源码、构建日志或聊天中粘贴口令。在全新目录直接运行发布脚本会创建另一把密钥，无法覆盖现有签名安装。后续发布请保留原应用 ID、复用原密钥、递增 `app/build.gradle` 的 `versionCode`，同步更新版本号和界面「关于」。

## 工程结构

| 位置 | 职责 |
| --- | --- |
| `app/src/main/java/io/kejiandao/timetable/` | 安卓主界面宿主、学校浏览器、原子文件存储、桌面小组件、闹钟和通知 |
| `app/src/main/res/`、`app/src/ncpu/res/` | 组件布局、双版本图标、系统资源 |
| `web/main.jsx`、`web/schedule.jsx`、`web/more.jsx` | 应用状态、周课表、课程安排、作息、待办和设置 |
| `web/domain.js` | 日期与周次、课程规范化、冲突判断、ICS 日历 |
| `web/schools.js`、`web/services.js` | 校园目录、入口筛选和网址检查 |
| `web/extract.js`、`web/importer.js`、`web/files.js`、`web/excel-worker.js` | 网页表格、文本和文件解析，含合并单元格和多工作表 |
| `web/pdf-reader.js`、`web/pdf-layout.js` | 按需加载本机 PDF.js，校正页面方向，按列、表头和课程时间分组 |
| `web/portal-pdf.js`、`PortalPdf.java`、`PdfInbox.java` | 用户触发同站导出、分块接收和一次性临时文件 |
| `web/school-compat.js` | 处理学校自行改写的数组方法、识别登录页，避免读取登录输入内容 |
| `CalendarSync.java` | 安卓 Calendar Provider 本机日历、批量写入、去重、更新与移除 |
| `web/guide-content.js`、`web/guide.jsx` | 18 篇离线教程，构建示例时同步生成 Markdown |
| `TodayWidget.java`、`web/widget-help.js` | 桌面课表、按日交互、系统组件添加状态和品牌菜单提示 |
| `web/skins.js`、`web/looks.jsx`、`web/cards.jsx` | 调色、取景、皮肤包、课程标签与组件预览 |
| `art/`、`tools/build.mjs` | 原创插画、像素字体、资源处理及离线界面构建 |
| `tests/` | 合成课表样本、Node 单元测试、浏览器交互回归 |

## 数据与系统边界

- 主界面由安卓 Activity 和离线打包的 Preact 界面组成，仅从 `https://kjd.local/` 的应用内白名单读取资源。主界面 WebView 禁止网络、文件路径和普通内容 URI 访问。课程数据写入应用私有目录，照片单独保存。应用不设自建账号、跟踪服务或广告服务。
- 学校浏览器在 `:school` 进程运行，不绑定主界面的原生接口。由用户自行导航和登录，点击提取才读取课表行、课程卡片及可见的同源框架。关闭时清理浏览会话。登录密码、验证码和网站 Cookie 不写入课表。
- 支持常见正方、强智和普通网页结构。用户选择「输出PDF」或「导入 PDF」后，课表页可在当前同源会话中接收普通链接、表单、弹窗和 Blob 下载。限制 10 MB，检查 PDF 文件头，私有缓存传给离线界面后立即删除，意外中断的残留会在后续启动或接收时按 10 分钟有效期清理。学校采用跨站下载、特殊客户端或受限单次地址时可在浏览器另存后选择文件。未使用真实学生账号验证登录后页面。
- 系统文件选择器支持 PDF、Excel、CSV、HTML、JSON 等。可从安卓文件管理器或分享菜单接收 `application/pdf`。PDF 识别限 24 页以内的常见文字版，未实现扫描件 OCR。中文字符映射表和解析库随 APK 打包。
- 整学期写入由用户触发并单独申请日历读写权限。通过 `CalendarContract` 优先创建本机专属日历，也可选择已有日历。只核对和修改当前课表、本应用标记的日程，调课后需要再次点「更新系统日历」。单节传递使用 `ACTION_INSERT`，另支持 ICS 备用导出、保存位置回执及打开。时钟使用 `ACTION_SET_ALARM`。
- 桌面组件使用 `RemoteViews`，默认 4×2，可调整大小。应用会对比固定请求前后的组件 ID，未确认时保留手动指引。组件背景能透出手机壁纸。安卓系统控制组件刷新，不包含动态壁纸引擎。
- 通知默认关闭。启用后使用本机 `AlarmManager` 安排下一次提醒。安卓 12 及以上可选「精确提醒」，权限不足时使用非精确调度。演示课表、已删除及已调走的课程不会按旧安排继续触发。闹钟和导出的日程由对应系统应用管理。
- 主要依赖为 Preact、Lucide、SheetJS Community Edition、PDF.js 和 Ark Pixel Font。许可随 APK 打包，可在「设置 → 关于 → 开源组件与字体许可」读取。

## 开源许可

本项目源代码采用 [MIT 许可证](LICENSE)，允许使用、修改、再分发和商用。复制或分发全部或实质部分时，请保留版权和许可声明。依赖、字体等使用各自的许可，详见 [第三方许可](THIRD_PARTY_NOTICES.md)。请勿在公开问题、提交或截图中包含真实学号、登录信息、个人课表或签名密钥。
