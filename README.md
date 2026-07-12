# AI 划词翻译

基于 **DeepSeek API** 的浏览器划词翻译扩展（Chrome / Edge Manifest V3）。

在任意网页选中文本后，点击浮动按钮、使用快捷键或右键菜单即可获得 AI 译文。

## 功能

- **划词翻译**：选中文本后出现翻译按钮
- **多种触发方式**：浮动按钮 / 自动翻译 / 仅快捷键与右键
- **快捷键**：`Alt + T` 翻译当前选中
- **右键菜单**：AI 翻译「选中文本」
- **DeepSeek 对接**：`deepseek-v4-flash` / `deepseek-v4-pro`
- **可配置**：目标语言、Temperature、自定义 Prompt、API Base URL（兼容中转）

## 安装（开发者模式）

1. 打开 Chrome / Edge：`chrome://extensions` 或 `edge://extensions`
2. 开启 **开发者模式**
3. 点击 **加载已解压的扩展程序**
4. 选择本仓库根目录（包含 `manifest.json` 的目录）

## 配置 DeepSeek API

1. 前往 [DeepSeek 开放平台](https://platform.deepseek.com/api_keys) 创建 API Key  
2. 点击扩展图标 → **打开完整设置**，或进入扩展详情页的「扩展程序选项」  
3. 填入 API Key 并保存  
4. 可点击 **测试连接** 验证

默认接口：

```
POST https://api.deepseek.com/v1/chat/completions
```

与 OpenAI Chat Completions 格式兼容。若使用中转服务，可修改设置中的 **API Base URL**。

## 使用方式

| 操作 | 说明 |
|------|------|
| 划词 + 蓝钮 | 默认：选中后点浮动按钮 |
| `Alt + T` | 翻译当前选中（可在 `chrome://extensions/shortcuts` 修改） |
| 右键菜单 | 选中文本 → AI 翻译 |
| `Esc` | 关闭结果面板 |

## 项目结构

```
ai-translation/
├── manifest.json
├── icons/
├── src/
│   ├── background/service-worker.js   # 消息路由 + 调用 DeepSeek
│   ├── content/                       # 划词 UI（Shadow DOM）
│   ├── popup/                         # 工具栏弹窗
│   ├── options/                       # 设置页
│   └── shared/                        # 常量、存储、API 封装
└── README.md
```

## 本地开发

无需构建步骤。修改代码后，在扩展管理页点击 **重新加载**，再刷新目标网页即可。

## 隐私

- API Key 保存在浏览器 `chrome.storage.sync` 中  
- 翻译文本仅发送至你配置的 API 地址  
- 扩展本身不上传数据到其他服务器  

## 许可证

MIT
