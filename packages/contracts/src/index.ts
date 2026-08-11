/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { z } from "zod";

export const documentStatusSchema = z.enum(["pending", "processing", "completed", "failed"]);
export type DocumentStatus = z.infer<typeof documentStatusSchema>;

export const knowledgeBaseSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  description: z.string().trim().optional(),
  documentCount: z.number().int().nonnegative(),
  chunkCount: z.number().int().nonnegative(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});
export type KnowledgeBaseDto = z.infer<typeof knowledgeBaseSchema>;

export const createKnowledgeBaseSchema = z.object({
  name: z.string().trim().min(1, "知识库名称不能为空"),
  description: z.string().trim().optional()
});
export type CreateKnowledgeBaseInput = z.infer<typeof createKnowledgeBaseSchema>;

export const documentSchema = z.object({
  id: z.string().min(1),
  knowledgeBaseId: z.string().min(1),
  name: z.string().min(1),
  status: documentStatusSchema,
  strategyName: z.string().min(1),
  chunkCount: z.number().int().nonnegative(),
  importType: z.enum(["local-upload", "manual"]),
  errorMessage: z.string().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});
export type DocumentDto = z.infer<typeof documentSchema>;

export const chunkSchema = z.object({
  id: z.string().min(1),
  knowledgeBaseId: z.string().min(1),
  documentId: z.string().min(1),
  chunkNo: z.number().int().nonnegative(),
  sourceName: z.string().min(1),
  content: z.string().min(1),
  charCount: z.number().int().nonnegative(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});
export type ChunkDto = z.infer<typeof chunkSchema>;

export const createChunkSchema = z.object({
  documentId: z.string().min(1).optional(),
  sourceName: z.string().trim().min(1).default("manual"),
  content: z.string().trim().min(1)
});
export type CreateChunkInput = z.infer<typeof createChunkSchema>;

export const retrievalParamsSchema = z.object({
  query: z.string().trim().min(1),
  topK: z.number().int().min(1).max(50).default(10),
  minScore: z.number().min(0).max(1).default(0),
  denseWeight: z.number().min(0).max(1).default(0.5),
  rewriteQuery: z.boolean().default(false),
  rerank: z.boolean().default(false),
  documentAggregation: z.boolean().default(true)
});
export type RetrievalParams = z.infer<typeof retrievalParamsSchema>;

export const retrievalResultSchema = z.object({
  chunkId: z.string().min(1),
  documentId: z.string().min(1),
  sourceName: z.string().min(1),
  content: z.string().min(1),
  score: z.number().min(0).max(1),
  metadata: z.record(z.string(), z.unknown()).optional()
});
export type RetrievalResult = z.infer<typeof retrievalResultSchema>;

export const retrievalResponseSchema = z.object({
  query: z.string().min(1),
  params: retrievalParamsSchema,
  results: z.array(retrievalResultSchema)
});
export type RetrievalResponse = z.infer<typeof retrievalResponseSchema>;

export const chatRequestSchema = retrievalParamsSchema.extend({
  conversationId: z.string().min(1).optional(),
  message: z.string().trim().min(1)
});
export type ChatRequest = z.infer<typeof chatRequestSchema>;

export const serviceCallParamsSchema = retrievalParamsSchema.omit({
  query: true
});
export type ServiceCallParams = z.infer<typeof serviceCallParamsSchema>;

export const createApiKeySchema = z.object({
  name: z.string().trim().min(1, "API Key 名称不能为空").default("默认 API Key"),
  creator: z.string().trim().min(1).default("heyi")
});
export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;

export const apiKeySchema = z.object({
  id: z.string().min(1),
  serviceCallId: z.string().min(1),
  name: z.string().min(1),
  key: z.string().min(1),
  creator: z.string().min(1),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});
export type ApiKeyDto = z.infer<typeof apiKeySchema>;

export const createServiceCallSchema = z
  .object({
    name: z.string().trim().min(1, "服务调用名称不能为空"),
    description: z.string().trim().optional()
  })
  .merge(serviceCallParamsSchema);
export type CreateServiceCallInput = z.infer<typeof createServiceCallSchema>;

export const serviceCallSchema = createServiceCallSchema.extend({
  id: z.string().min(1),
  knowledgeBaseId: z.string().min(1),
  apiKeys: z.array(apiKeySchema),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime()
});
export type ServiceCallDto = z.infer<typeof serviceCallSchema>;

export const serviceChatRequestSchema = z.object({
  conversationId: z.string().min(1).optional(),
  query: z.string().trim().min(1).optional(),
  message: z.string().trim().min(1)
});
export type ServiceChatRequest = z.infer<typeof serviceChatRequestSchema>;

export const chatStreamEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("metadata"),
    requestId: z.string().min(1),
    conversationId: z.string().min(1)
  }),
  z.object({
    type: z.literal("delta"),
    content: z.string()
  }),
  z.object({
    type: z.literal("sources"),
    sources: z.array(retrievalResultSchema)
  }),
  z.object({
    type: z.literal("done")
  }),
  z.object({
    type: z.literal("error"),
    message: z.string().min(1)
  })
]);
export type ChatStreamEvent = z.infer<typeof chatStreamEventSchema>;
