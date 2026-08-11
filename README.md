# Miaoma RAG Action

AI 前端 LangChain.js 进阶课程配套的教学 MVP：React + shadcn 风格 UI + Vite + TypeScript + NestJS + pnpm Monorepo，复刻类火山方舟知识库的核心链路。

## 启动

```bash
pnpm install
bash scripts/pgvector-start.sh
pnpm dev
```

- Web: http://localhost:5173
- API: http://localhost:3000

## 工作区

- `apps/web`：知识库、文档、切片、知识检索、知识问答和 API 调用示例页面。
- `apps/api`：NestJS API、SSE 问答、CSV/XLSX 入库、LangChain.js RAG 引擎。
- `packages/contracts`：前后端共享 DTO、Zod schema、流式事件类型。
- `packages/ui`：shadcn/ui 风格的共享基础组件。

## AI 引擎与存储

AI 引擎层遵循 `sample/src/7.rag` 的处理顺序：

```text
CSVLoader -> RecursiveCharacterTextSplitter -> Embeddings -> VectorStore -> Similarity Search -> RAG Prompt -> Streaming Answer
```

运行态默认使用真实 PostgreSQL 业务仓储与 pgvector 向量表：

- `knowledge_bases`、`documents` 存业务元数据。
- `rag_chunks` 作为 PGVectorStore 表，存 `id`、`content`、`metadata`、`vector`。
- `metadata` 包含 `kbId`、`documentId`、`chunkNo`、`sourceName`，检索按 `kbId` 过滤。

模型与 embedding 使用 OpenAI 兼容环境变量：

```bash
OPENAI_BASE_URL=...
OPENAI_API_KEY=...
DEEPAGENTS_MODEL=...
RAG_EMBEDDING_MODEL=...
POSTGRES_HOST=...
POSTGRES_PORT=...
POSTGRES_USER=...
POSTGRES_PASSWORD=...
POSTGRES_DATABASE=...
```

## PostgreSQL / pgvector

- `apps/api/src/storage/postgres-schema.ts` 提供 `knowledge_bases`、`documents`、`rag_chunks` 和 pgvector 扩展的 schema。
- `scripts/pgvector-start.sh` 参照 `sample/scripts/pb-start.sh` 使用 Docker 启动 `pgvector/pgvector:pg16`。
- `infra/docker-compose.yml` 保留为 compose 参考，主启动路径使用脚本。

## 验证

```bash
pnpm test
pnpm typecheck
pnpm build
```
