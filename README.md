<p align="center">
  <img src="src/renderer/assets/app-icon.png" width="96" alt="HTMLNotes">
</p>

# HTMLNotes

本地优先的 HTML 笔记管理软件，使用 Electron 构建。每篇笔记都是独立的 HTML 文件，既可以直接可视化编辑，也可以编写源码并实时预览；导入的完整 HTML 文档会按原网页样式渲染。

## 功能

- **文件夹树笔记库**：递归展示笔记库，支持新建文件夹、新建 HTML 文件、搜索与切换笔记库。
- **双模式编辑**：所见即所得编辑 + 完整 HTML 源码编辑与实时预览。
- **外部 HTML 渲染**：导入的完整网页保留原有 CSS、图片与布局；检测到 canonical/og:url 时使用原站点资源渲染。
- **文件管理**：新建、导入文件/文件夹、删除到系统回收站、从列表移除与一键恢复。
- **图片支持**：工具栏插入、剪贴板粘贴、拖拽入正文，支持对齐与删除。
- **自动保存**：停止输入后自动保存，`Ctrl + S` 立即保存。
- **笔记索引**：自动生成 `notes-index.json`，方便其他工具或 Agent 按文件名、标题定位 HTML 文件。
- **本地优先**：所有笔记保存在本地，不上传云端。

## 特点

- **Notion 风格界面**：扁平、黑白、克制的视觉设计。
- **HTML 文件即笔记**：每篇笔记都是可独立用浏览器打开的 `.html` 文件，也便于纳入 Git/SVN 管理。
- **可编辑与保真兼顾**：应用内笔记使用轻量编辑器；外部网页在隔离 iframe 中渲染，同时仍可直接编辑。
- **安全隔离**：外部 HTML 中的脚本不会执行，避免不可信页面影响应用。
- **轻量实现**：Electron + 原生 JavaScript/CSS，无重型编辑器框架依赖。
- **便携与安装两种形态**：提供免安装便携版和 Windows 安装包。

## 下载

当前版本：**V1.0.0**（Windows x64）

| 版本 | 下载 |
| --- | --- |
| 免安装便携版 | [HTMLNotes-1.0.0-portable.exe](https://github.com/aliangdev/HTMLNotes/releases/download/v1.0.0/HTMLNotes-1.0.0-portable.exe) |
| Windows 安装包 | [HTMLNotes-Setup-1.0.0.exe](https://github.com/aliangdev/HTMLNotes/releases/download/v1.0.0/HTMLNotes-Setup-1.0.0.exe) |

- [查看全部 Release](https://github.com/aliangdev/HTMLNotes/releases)
- 应用未做代码签名，Windows SmartScreen 可能提示“未知发布者”，选择“仍要运行”即可。

## 使用

1. 下载便携版直接运行，或使用安装包安装。
2. 首次启动默认使用 `文档\HTMLNotes` 作为笔记库。
3. 左侧可新建/导入文件与文件夹；点击左下角文件夹按钮可切换笔记库。
4. 点击侧边栏底部版权信息，可查看版权、开源许可与联系方式。

打包版本的 `notes-index.json` 位于 `%APPDATA%\HTMLNotes\`；开发模式下生成在项目根目录。

## 开发与构建

```bash
npm install
npm start
npm run dist:win
```

构建产物输出到 `dist/`。Windows 打包使用 electron-builder，生成便携版与 NSIS 安装包。

## 许可证

本项目以 [MIT License](LICENSE) 开源。

Copyright (c) 2026 aliangdev（微信公众号「启源领视」） <aliangdev@163.com>

- 微信公众号：启源领视
- 联系邮箱：aliangdev@163.com
