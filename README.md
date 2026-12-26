# HTMLNotes

本地优先的 HTML 笔记管理软件，使用 Electron 构建。每篇笔记都是独立的 HTML 文件。外部网页默认在独立的浏览器视图中以本地文件地址加载，脚本正常执行，页面上下文与本机 Edge 打开同一个 HTML 文件一致；需要修改时可切换到可视化编辑或源码模式。

## 功能

- **文件夹树笔记库**：递归展示笔记库，支持新建文件夹、新建 HTML 文件、搜索与切换笔记库。
- **三种模式**：浏览、编辑、源码。外部网页默认进入「浏览」模式，以 `file://` 顶层文档加载并启用脚本；「编辑」模式提供所见即所得编辑并关闭脚本；「源码」模式提供完整 HTML 源码与实时预览。
- **脚本渲染开关**：外部 HTML 的「编辑」模式下可点顶栏「脚本渲染」开关，让页面脚本参与渲染，布局与浏览模式一致，同时可直接在页面上编辑；关闭后回退到禁用脚本的快捷编辑，开关状态会被记住。
- **外部 HTML 渲染**：浏览模式使用真实文件地址加载，页面以自身的相对路径解析 CSS、图片和脚本，不使用 canonical/og:url 改写页面基准地址。
- **文件管理**：新建、导入文件/文件夹、删除到系统回收站、从列表移除与一键恢复。导入单文件时会自动复制同名的 `_files`/`.files` 资源目录，保留“网页另存为”的样式、图片与脚本。
- **图片支持**：工具栏插入、剪贴板粘贴、拖拽入正文，支持对齐与删除。
- **自动保存**：停止输入后自动保存，`Ctrl + S` 立即保存。
- **笔记索引**：自动生成 `notes-index.json`，方便其他工具或 Agent 按文件名、标题定位 HTML 文件。
- **本地优先**：所有笔记保存在本地，不上传云端。

## 特点

- **Notion 风格界面**：扁平、黑白、克制的视觉设计。
- **HTML 文件即笔记**：每篇笔记都是可独立用浏览器打开的 `.html` 文件，也便于纳入 Git/SVN 管理。
- **可编辑与保真兼顾**：应用内笔记使用轻量编辑器；外部网页在独立浏览器视图（WebContentsView）中渲染，文档地址、脚本与资源解析方式与 Edge 打开本地文件一致。
- **安全隔离**：浏览视图运行在独立、无 Node 权限的沙箱会话中，页面请求系统权限会被拒绝，导航到外部网址会交给系统浏览器；编辑模式默认禁用脚本，可按需开启「脚本渲染」。
- **轻量实现**：Electron + 原生 JavaScript/CSS，无重型编辑器框架依赖。
- **便携与安装两种形态**：提供免安装便携版和 Windows 安装包。

## 下载

当前版本：**V1.0.1**（Windows x64）

| 版本 | 下载 |
| --- | --- |
| 免安装便携版 | [HTMLNotes-1.0.1-portable.exe](https://github.com/aliangdev/HTMLNotes/releases/download/v1.0.1/HTMLNotes-1.0.1-portable.exe) |
| Windows 安装包 | [HTMLNotes-Setup-1.0.1.exe](https://github.com/aliangdev/HTMLNotes/releases/download/v1.0.1/HTMLNotes-Setup-1.0.1.exe) |

- [查看全部 Release](https://github.com/aliangdev/HTMLNotes/releases)
- 应用未做代码签名，Windows SmartScreen 可能提示“未知发布者”，选择“仍要运行”即可。

## 使用

1. 下载便携版直接运行，或使用安装包安装。
2. 首次启动默认使用 `文档\HTMLNotes` 作为笔记库。
3. 左侧可新建/导入文件与文件夹；点击左下角文件夹按钮可切换笔记库。
4. 打开外部 HTML 时默认进入「浏览」模式，加载方式与 Edge 打开本地文件一致；点「编辑」可可视化修改，需要页面脚本参与渲染时打开「脚本渲染」开关，点「源码」可编辑完整 HTML。
5. 点击侧边栏底部版权信息，可查看版权、开源许可与联系方式。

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
