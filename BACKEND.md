# 后端功能说明

## 1. 项目定位

后端位于 `apps/api`，是基于 NestJS 11 的 RAG API 服务。它负责知识库和文档元数据管理、CSV/XLSX 内容入库、文本切分、向量存储与相似度检索、基于检索结果的 LLM 流式回答，以及面向业务系统的 API Key 服务调用接口。

后端默认监听 `3001` 端口（`apps/api/src/main.ts`）；前端 Vite 也将 `/api` 代理到 `3001`。README 中的旧端口说明应以代码和 Vite 配置为准。

## 2. 模块划分

- `knowledge-bases`：知识库创建与列表查询。
- `documents`：文档上传、文档状态、切片查询和手动切片新增。
- `retrieval`：校验检索参数并调用 RAG 引擎执行向量检索。
- `chat`：将检索结果组织为上下文，调用 ChatOpenAI 并通过 SSE 输出答案。
- `service-calls`：创建可复用的问答服务、生成 API Key，并提供鉴权后的对外问答接口。
- `ai-engine`：CSV 加载、递归字符切分、Embedding、PGVectorStore 写入和相似度搜索。
- `storage`：PostgreSQL 连接、建表 SQL、Repository 和知识库统计维护。

## 3. HTTP API

### 3.1 知识库

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| `GET` | `/api/knowledge-bases` | 查询知识库列表 |
| `POST` | `/api/knowledge-bases` | 创建知识库；Body：`{ name, description? }` |

### 3.2 文档和切片

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| `GET` | `/api/knowledge-bases/:kbId/documents` | 查询知识库文档 |
| `POST` | `/api/knowledge-bases/:kbId/documents` | multipart 上传 `file`；支持 CSV/XLSX/XLS |
| `GET` | `/api/knowledge-bases/:kbId/documents/:documentId/chunks` | 查询指定文档切片 |
| `POST` | `/api/knowledge-bases/:kbId/chunks` | 新增手动切片；Body：`documentId?`、`sourceName`、`content` |

上传处理流程：

1. 创建文档记录并标记为 `processing`。
2. CSV 按 UTF-8 或 GB18030 解码；XLSX/XLS 读取第一个工作表并转换为 CSV。
3. 使用 LangChain `CSVLoader` 加载内容。
4. 使用 `RecursiveCharacterTextSplitter` 切分文本，默认 `chunkSize=600`、`chunkOverlap=80`。
5. 为每个切片写入知识库、文档、来源和切片序号等 metadata，并写入 PGVectorStore。
6. 保存切片元数据，文档标记为 `completed`；异常时标记为 `failed` 并记录错误信息。

### 3.3 检索

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| `POST` | `/api/knowledge-bases/:kbId/retrieval/search` | 在指定知识库内执行向量检索 |

请求参数由 `packages/contracts` 中的 `retrievalParamsSchema` 校验：

```json
{
  "query": "查询内容",
  "topK": 10,
  "minScore": 0,
  "denseWeight": 0.5,
  "rewriteQuery": false,
  "rerank": false,
  "documentAggregation": true
}
```

返回 `query`、规范化后的 `params` 和 `results`。RAG 引擎使用 Embedding 生成查询向量，在 PGVectorStore 中按 `kbId` metadata 过滤并执行 cosine 相似度搜索，再按 `minScore` 过滤结果。

### 3.4 内置知识库问答

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| `POST` | `/api/knowledge-bases/:kbId/chat/stream` | 在知识库内检索并流式生成回答 |

服务端先检索相关切片，再将切片内容拼成上下文交给 ChatOpenAI。响应类型为 `text/event-stream`，事件包括：

- `metadata`：`requestId`、`conversationId`。
- `sources`：本次回答使用的检索结果。
- `delta`：回答增量文本。
- `done`：回答完成。
- `error`：处理失败及错误信息。

系统提示要求模型仅依据给定资料回答，资料不足时明确说明不知道并给出已检索依据。

### 3.5 服务调用与 API Key

| 方法 | 路径 | 作用 |
| --- | --- | --- |
| `GET` | `/api/knowledge-bases/:kbId/service-calls` | 查询知识库下的服务调用 |
| `POST` | `/api/knowledge-bases/:kbId/service-calls` | 创建服务调用及其检索参数 |
| `POST` | `/api/knowledge-bases/:kbId/service-calls/:serviceCallId/api-keys` | 为服务调用生成 API Key |
| `POST` | `/api/service-calls/:serviceCallId/chat/stream` | 使用 API Key 调用对外 SSE 问答 |

对外问答接口要求：

```http
Authorization: Bearer <API_KEY>
Content-Type: application/json
```

Body 至少包含 `message`，可选 `query` 和 `conversationId`。服务端根据服务调用保存的 `topK`、`minScore`、`denseWeight`、`rewriteQuery`、`rerank`、`documentAggregation` 参数执行检索，再复用同一套 SSE 事件协议。

## 4. 数据存储

默认使用 PostgreSQL + pgvector，应用启动时执行 `postgres-schema.ts` 中的建表 SQL：

- `knowledge_bases`：知识库及文档/切片统计。
- `documents`：文档名称、处理策略、状态、导入方式和错误信息。
- `rag_chunks`：切片正文、JSON metadata、向量和时间字段。
- `service_calls`：对外服务及检索配置。
- `api_keys`：服务调用的密钥、创建者和时间字段。

`rag_chunks` 的 metadata 至少包含 `kbId`、`documentId`、`chunkId`、`chunkNo`、`sourceName`。数据库为知识库、文档和 metadata 建立索引，并启用 `vector` 扩展。

代码中的生产 Repository 是 `PostgresRagRepository`；测试通过依赖注入替换为 `InMemoryRagRepository`，后者仅用于测试，不是生产降级存储。

## 5. 共享契约与校验

`packages/contracts/src/index.ts` 使用 Zod 定义并导出 DTO、输入 Schema 和 SSE 事件类型，包括：

- 知识库、文档、切片、服务调用、API Key DTO。
- 文档状态：`pending`、`processing`、`completed`、`failed`。
- 检索参数及默认值、范围校验。
- `metadata`、`sources`、`delta`、`done`、`error` 五类流式事件。

服务层在写入和请求入口进行 `safeParse`/`parse` 校验，非法输入返回 NestJS `400 Bad Request`；无效 API Key 返回未找到/未授权错误。

## 6. 运行依赖与配置

启动 PostgreSQL/pgvector：

```bash
bash scripts/pgvector-start.sh
```

或使用 `infra/docker-compose.yml` 启动 `pgvector/pgvector:pg16`，默认映射宿主机 `5435` 到容器 `5432`。

后端代码需要以下环境变量：

```bash
POSTGRES_HOST=localhost
POSTGRES_PORT=5435
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_DATABASE=miaoma_rag
OPENAI_BASE_URL=...
OPENAI_API_KEY=...
DEEPAGENTS_MODEL=...
RAG_EMBEDDING_MODEL=...
```

其中 `RAG_EMBEDDING_MODEL` 用于向量 Embedding，`DEEPAGENTS_MODEL` 用于回答生成，两个模型均通过 `OPENAI_BASE_URL` 和 `OPENAI_API_KEY` 访问 OpenAI 兼容服务。仓库根目录现有 `.env` 中的 `BASE_URL`、`API_KEY`、`LLM_MODEL` 与代码读取的变量名不完全一致，部署时应按上面的变量名配置。

启动与验证：

```bash
pnpm --filter @miaoma/api dev
pnpm --filter @miaoma/api test
pnpm --filter @miaoma/api typecheck
pnpm --filter @miaoma/api build
```

## 7. 当前实现边界

- 当前没有用户认证、权限模型、限流、审计日志和 API Key 删除/轮换接口。
- 支持通过 `DELETE /api/knowledge-bases/:kbId` 删除知识库及其文档、切片、服务调用和 API Key。
- 生产启动强依赖 PostgreSQL、pgvector、Embedding 模型和 Chat 模型；缺少环境变量会在运行时抛错。
- 检索契约保留了 `denseWeight`、`rewriteQuery`、`rerank`、`documentAggregation` 参数，但当前 `RagEngineService` 实际执行的是单路向量相似度搜索，并应用 `topK`、知识库 metadata 过滤和 `minScore`；其余参数尚未实现对应算法。
- 上传文件会暂存到 `.data/uploads`，当前没有清理策略和原始文件下载接口。
