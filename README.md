# ClassGrid 课表（WakeUp 课程表复刻版）

轻量、高颜值、高度自定义的现代大学课程表应用，支持 Web / PWA 与 Android `.apk`。基于 React 19 + TypeScript + Vite + Tailwind CSS v4 + Capacitor 打造，数据完全保存在本地浏览器 / 设备中。

## 核心功能

- **经典 WakeUp 主界面与今日日程**：顶部日期/周次快速跳周与 `非本周 · 返回本周` 胶囊；支持滑动/方向键翻周、当前时间红线指示、点击空白格添加课程、正在上课进度条与明日预告。
- **多课表与灵活排课**：支持多学期/辅修多课表独立管理、冬令时/夏令时多套作息表、一门课多时段、单双周与任意自定义周次网格选择器、自定义起止时间、冲突自动叠放与全学期冲突检测。
- **高度自定义外观**：浅色 / 深色 / 跟随系统、6 套强调色、纯色 / 渐变 / 本地壁纸上传（IndexedDB 压缩存储）、背景模糊与亮暗蒙层、卡片圆角/高度/透明度/字号/边框/文字颜色、周末独立开关与周日为一周第一天。
- **导入导出与分享生态**：
  - 高校教务系统 HTML 表格（兼容正方/强智/URP/树维 `rowspan`）与纯文本智能解析；
  - 兼容 WakeUp 官方 5 行 NDJSON `.wakeup_schedule` 导入导出；
  - 离线压缩分享口令（`#WakeUp课表#...$WKP1:...$`）与二维码；
  - 标准 RFC 5545 `.ics` 日历导出（含 `VALARM` 课前提醒与调休/补课同步）；
  - 纯 Canvas 2x 高清 PNG 课表图、Excel/CSV（UTF-8 BOM）模板导入导出、全量 JSON 备份恢复。
- **进阶日程工具**：调休停课 / 按周几补课联动、考试（考场/座位号）与 DDL 倒数日、多尺寸毛玻璃桌面小组件预览及 `?widget=today` 独立小窗模式、课前浏览器通知与提示音。

## Android APK 下载与安装

前往 GitHub [Releases](https://github.com/ShibainuQAQ/ClassGrid/releases) 下载最新版本的 `ClassGrid-*.apk` 直接安装到 Android 手机即可（或由仓库 Actions 自动构建获取 Artifact）。

## 本地开发与测试

```bash
npm install
npm run dev      # 启动本地开发服务器
npm test         # 运行 Vitest 单元测试
npm run build    # TypeScript 检查 + Vite 生产构建
```

## Android 打包说明

项目已集成 Capacitor Android（工程位于 `android/`，包名 `com.shibainuqaq.classgrid`）：

- 每次推送到 `main` 或打 `v*` 标签时，[GitHub Actions](.github/workflows/build-android-apk.yml) 会自动运行单元测试、构建 Web 资源、`npx cap sync android` 并通过 Gradle 输出 `.apk`（标签构建会自动发布到 GitHub Release）。
- 若本地已安装 JDK 21 与 Android SDK，可执行：

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```
