# 前端功能说明

## 1. 项目定位

前端位于 `apps/web`，是一个基于 React 19、TypeScript、Vite、React Router 和 Tailwind/shadcn 风格组件的 RAG 管理控制台。它以知识库为工作空间，提供数据导入、切片查看、检索调试、知识问答以及对外服务调用配置。

前端通过同源 `/api` 请求后端。Vite 开发服务器将 `/api` 代理到 `http://localhost:3001`。

## 2. 页面与路由

| 路由 | 功能 |
| --- | --- |
| `/knowledge-bases` | 知识库列表、名称搜索、创建知识库 |
| `/knowledge-bases/:kbId/documents` | 当前知识库的文档列表、文档名称搜索、CSV/XLSX/XLS 上传、处理状态轮询 |
| `/knowledge-bases/:kbId/documents/:documentId/chunks` | 查看指定文档切片，支持卡片/表格视图、切片 ID 搜索、手动新增切片和文档切换 |
| `/knowledge-bases/:kbId/retrieval` | 检索参数调试，执行查询并查看命中切片与相似度 |
| `/knowledge-bases/:kbId/chat` | 基于知识库的流式问答、回答引用来源展示、问答参数调整和服务调用配置 |

根路径 `/` 会跳转到 `/knowledge-bases`。侧边栏根据当前知识库和当前路由显示工作区状态，展示文档数、切片数等统计信息。

## 3. 核心功能

### 3.1 知识库管理

- 启动时加载知识库列表并按名称过滤。
- 通过弹窗创建知识库，填写名称和描述。
- 点击知识库卡片进入该知识库的文档管理。
- 卡片展示知识库 ID、描述、更新时间、文档数和切片数。

### 3.2 文档管理

- 使用文件选择器上传 `.csv`、`.xlsx` 或 `.xls` 文件。
- 展示文档名称、ID、状态、处理策略、切片数量、导入方式和更新时间。
- 文档处于 `pending` 或 `processing` 时，前端每 2 秒重新加载列表，直到完成或失败。
- 点击文档名称或“切片详情”进入该文档的切片页面。

### 3.3 切片管理

- 从文档下拉框切换当前查看的文档。
- 按切片 ID进行前端过滤。
- 卡片视图展示切片序号、内容、来源、字符数和更新时间。
- 表格视图展示切片 ID、来源、字符数和更新时间。
- 通过弹窗手动新增切片；可指定已有文档，或由后端按来源名称创建手动文档。

### 3.4 检索调试

- 输入查询文本并调用知识库检索接口。
- 可调节 `topK`（1-50）、最低相似度（0-1）和 rerank 开关。
- 展示命中结果的来源文件、相似度和切片正文。
- 当前页面将 `denseWeight` 固定为 `0.5`，`rewriteQuery` 固定为 `false`，`documentAggregation` 固定为 `true`。

### 3.5 知识问答

- 输入问题后调用 SSE 流式问答接口。
- 用户消息和助手消息以对话列表形式展示。
- 接收 `delta` 事件后逐段追加回答，减少等待感。
- 接收 `sources` 事件后，在右侧面板展示引用切片、来源文件和相似度。
- 支持停止当前流式请求；请求通过 `AbortController` 取消。
- 问题输入最多 8000 个字符，并显示当前字数。
- 问答复用 `topK`、最低相似度和 rerank 等参数。

### 3.6 服务调用与 API Key

- 在问答页面创建可复用的服务调用配置。
- 配置服务名称、描述以及检索参数。
- 创建服务调用时可生成 API Key。
- 展示服务调用列表、`topK` 和 API Key 状态。
- 通过侧边面板展示对外 SSE 地址、`Authorization: Bearer <API_KEY>` Header、API Key 和 cURL 请求示例。

## 4. 前端与后端交互

`apps/web/src/App.tsx` 内的 `apiJson` 封装 JSON 请求，并自动设置 `Content-Type`；文件上传使用 `FormData`。主要请求包括：

- `GET/POST /api/knowledge-bases`
- `GET/POST /api/knowledge-bases/:kbId/documents`
- `GET /api/knowledge-bases/:kbId/documents/:documentId/chunks`
- `POST /api/knowledge-bases/:kbId/chunks`
- `POST /api/knowledge-bases/:kbId/retrieval/search`
- `POST /api/knowledge-bases/:kbId/chat/stream`
- `GET/POST /api/knowledge-bases/:kbId/service-calls`
- `POST /api/knowledge-bases/:kbId/service-calls/:serviceCallId/api-keys`

问答页面使用 `ReadableStream` 读取 SSE，并按空行拆分事件，处理 `delta`、`sources` 和 `error` 类型。

## 5. 技术结构

- 入口：`apps/web/src/main.tsx`
- 应用与路由：`apps/web/src/App.tsx`
- 样式与主题：`apps/web/src/styles.css`
- 共享组件：`packages/ui/src/components/ui`
- 前后端 DTO/Zod 类型：`packages/contracts/src/index.ts`
- 图标：`lucide-react`

## 6. 启动与验证

```bash
pnpm install
pnpm --filter @miaoma/web dev
```

前端默认地址为 `http://localhost:5173`。完整开发启动命令是 `pnpm dev`，会并行启动 Web 和 API。

验证命令：

```bash
pnpm --filter @miaoma/web test
pnpm --filter @miaoma/web typecheck
pnpm --filter @miaoma/web build
```

## 7. 当前边界

- 当前没有登录、用户权限、知识库编辑和文档删除功能；知识库支持从知识库列表删除。
- 文件上传页面只允许选择 CSV/XLSX/XLS，具体解析和入库由后端完成。
- 前端展示了 rerank 等参数，但是否生效由后端 RAG 引擎决定；当前后端实际检索主要使用 `topK`、知识库过滤和 `minScore`。
- API Key 会在服务调用面板中直接展示，生产环境应结合更严格的密钥保护策略。
