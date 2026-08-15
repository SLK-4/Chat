# AI API Hub

一个可以直接部署到 GitHub Pages 的纯静态 AI API 客户端。项目没有 React、Vue、TSX 等构建依赖，只使用 HTML + CSS + JavaScript。

## 已实现

1. 多服务商/多模型切换：内置 OpenAI、DeepSeek、硅基流动、讯飞星火、智谱 AI、Moonshot/Kimi、阿里通义千问、OpenRouter。
2. AI 聊天基础能力：多轮上下文、系统提示词、温度、Top P、最大输出、流式输出、停止生成、重新生成、复制、历史会话、新建/删除/重命名、搜索、JSON 导出/导入。
3. 图片与文件：支持多文件选择、图片预览；txt/md/json/csv/html/css/js/py/xml/yaml/yml/log 会读取文本并作为上下文发送；图片对支持 Vision 的 OpenAI-compatible 模型以 `image_url` 方式发送。
4. 自定义服务商：可新增、编辑、删除；可以调整名称、Base URL、模型列表、默认模型、是否支持图片以及说明。
5. PC/移动端响应式布局。

## GitHub Pages 部署

把这四个文件放到仓库根目录：

- `index.html`
- `styles.css`
- `app.js`
- `README.md`

进入 GitHub 仓库 `Settings -> Pages`，选择 `Deploy from a branch`，然后选 `main` / `root`。

## API Key 安全提醒

这是纯浏览器前端。API Key 会直接从浏览器发送到对应 API 服务商，因此：

- 不要把 API Key 写死到 `app.js`。
- 不要把生产级长期密钥提交到 Git 仓库。
- 公共电脑建议关闭“保存到本机浏览器”。
- 如果目标服务商不允许浏览器跨域请求（CORS），GitHub Pages 本身无法绕过，请增加自己的后端代理/Edge Function。

## 说明

项目当前统一实现了 **OpenAI-compatible Chat Completions** 驱动。对于自定义服务商，只要它提供类似：

`POST {Base URL}/chat/completions`

并接受：

`Authorization: Bearer <API_KEY>`

即可直接接入。讯飞星火目前提供 HTTP/OpenAI 兼容接口，因此可以使用本工具直接调用；硅基流动同样提供 OpenAI-compatible API。
