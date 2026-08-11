/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { Inject, Injectable, NotFoundException, OnModuleInit } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import type {
  ApiKeyDto,
  ChunkDto,
  CreateApiKeyInput,
  CreateKnowledgeBaseInput,
  CreateServiceCallInput,
  DocumentDto,
  DocumentStatus,
  KnowledgeBaseDto,
  ServiceCallDto
} from "@miaoma/contracts";
import type { Pool, QueryResult, QueryResultRow } from "pg";

import { createId } from "../common/ids.js";
import { postgresSchemaSql } from "./postgres-schema.js";
import { POSTGRES_POOL } from "./storage.tokens.js";

type CreateDocumentInput = {
  knowledgeBaseId: string;
  name: string;
  strategyName: string;
  importType: DocumentDto["importType"];
};

type DocumentPatch = Pick<Partial<DocumentDto>, "chunkCount" | "errorMessage">;

type Queryable = Pick<Pool, "query">;

export interface RagRepository {
  listKnowledgeBases(): Promise<KnowledgeBaseDto[]>;
  createKnowledgeBase(input: CreateKnowledgeBaseInput): Promise<KnowledgeBaseDto>;
  getKnowledgeBase(id: string): Promise<KnowledgeBaseDto>;
  deleteKnowledgeBase(id: string): Promise<void>;
  createDocument(input: CreateDocumentInput): Promise<DocumentDto>;
  updateDocumentStatus(
    documentId: string,
    status: DocumentStatus,
    patch?: DocumentPatch
  ): Promise<DocumentDto>;
  listDocuments(knowledgeBaseId: string): Promise<DocumentDto[]>;
  getDocument(documentId: string): Promise<DocumentDto>;
  addChunks(chunks: ChunkDto[]): Promise<ChunkDto[]>;
  listChunks(knowledgeBaseId: string, documentId?: string): Promise<ChunkDto[]>;
  listServiceCalls(knowledgeBaseId: string): Promise<ServiceCallDto[]>;
  createServiceCall(
    knowledgeBaseId: string,
    input: CreateServiceCallInput
  ): Promise<ServiceCallDto>;
  createApiKey(
    knowledgeBaseId: string,
    serviceCallId: string,
    input: CreateApiKeyInput
  ): Promise<ApiKeyDto>;
  getServiceCallByApiKey(serviceCallId: string, apiKey: string): Promise<ServiceCallDto>;
}

@Injectable()
export class PostgresRagRepository implements RagRepository, OnModuleInit {
  constructor(@Inject(POSTGRES_POOL) private readonly pool: Queryable) {}

  async onModuleInit() {
    await this.pool.query(postgresSchemaSql);
  }

  async listKnowledgeBases() {
    const result = await this.pool.query(`
      SELECT id, name, description, document_count, chunk_count, created_at, updated_at
      FROM knowledge_bases
      ORDER BY updated_at DESC
    `);
    return result.rows.map(mapKnowledgeBaseRow);
  }

  async createKnowledgeBase(input: CreateKnowledgeBaseInput) {
    const result = await this.pool.query(
      `
        INSERT INTO knowledge_bases (id, name, description)
        VALUES ($1, $2, $3)
        RETURNING id, name, description, document_count, chunk_count, created_at, updated_at
      `,
      [createId("kb"), input.name.trim(), input.description?.trim() ?? null]
    );
    return mapOne(result, mapKnowledgeBaseRow, "知识库创建失败");
  }

  async getKnowledgeBase(id: string) {
    const result = await this.pool.query(
      `
        SELECT id, name, description, document_count, chunk_count, created_at, updated_at
        FROM knowledge_bases
        WHERE id = $1
      `,
      [id]
    );
    return mapOne(result, mapKnowledgeBaseRow, "知识库不存在");
  }

  async deleteKnowledgeBase(id: string) {
    const result = await this.pool.query(
      `
        WITH deleted_chunks AS (
          DELETE FROM rag_chunks
          WHERE metadata ->> 'kbId' = $1
        )
        DELETE FROM knowledge_bases
        WHERE id = $1
        RETURNING id
      `,
      [id]
    );
    mapOne(result, (row) => row, "知识库不存在");
  }

  async createDocument(input: CreateDocumentInput) {
    await this.getKnowledgeBase(input.knowledgeBaseId);
    const result = await this.pool.query(
      `
        INSERT INTO documents (
          id, knowledge_base_id, name, status, strategy_name, import_type
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, knowledge_base_id, name, status, strategy_name, chunk_count,
          import_type, error_message, created_at, updated_at
      `,
      [
        createId("doc"),
        input.knowledgeBaseId,
        input.name,
        "pending",
        input.strategyName,
        input.importType
      ]
    );
    await this.refreshKnowledgeBaseStats(input.knowledgeBaseId);
    return mapOne(result, mapDocumentRow, "文档创建失败");
  }

  async updateDocumentStatus(
    documentId: string,
    status: DocumentStatus,
    patch: DocumentPatch = {}
  ) {
    const result = await this.pool.query(
      `
        UPDATE documents
        SET status = $2,
          chunk_count = COALESCE($3, chunk_count),
          error_message = COALESCE($4, error_message),
          updated_at = now()
        WHERE id = $1
        RETURNING id, knowledge_base_id, name, status, strategy_name, chunk_count,
          import_type, error_message, created_at, updated_at
      `,
      [documentId, status, patch.chunkCount ?? null, patch.errorMessage ?? null]
    );
    const document = mapOne(result, mapDocumentRow, "文档不存在");
    await this.refreshKnowledgeBaseStats(document.knowledgeBaseId);
    return document;
  }

  async listDocuments(knowledgeBaseId: string) {
    await this.getKnowledgeBase(knowledgeBaseId);
    const result = await this.pool.query(
      `
        SELECT id, knowledge_base_id, name, status, strategy_name, chunk_count,
          import_type, error_message, created_at, updated_at
        FROM documents
        WHERE knowledge_base_id = $1
        ORDER BY updated_at DESC
      `,
      [knowledgeBaseId]
    );
    return result.rows.map(mapDocumentRow);
  }

  async getDocument(documentId: string) {
    const result = await this.pool.query(
      `
        SELECT id, knowledge_base_id, name, status, strategy_name, chunk_count,
          import_type, error_message, created_at, updated_at
        FROM documents
        WHERE id = $1
      `,
      [documentId]
    );
    return mapOne(result, mapDocumentRow, "文档不存在");
  }

  async addChunks(chunks: ChunkDto[]) {
    const knowledgeBaseId = chunks[0]?.knowledgeBaseId;
    if (knowledgeBaseId) {
      await this.refreshKnowledgeBaseStats(knowledgeBaseId);
    }
    return chunks;
  }

  async listChunks(knowledgeBaseId: string, documentId?: string) {
    await this.getKnowledgeBase(knowledgeBaseId);
    const params = documentId ? [knowledgeBaseId, documentId] : [knowledgeBaseId];
    const documentPredicate = documentId
      ? "AND metadata ->> 'documentId' = $2"
      : "";
    const result = await this.pool.query(
      `
        SELECT id, content, metadata, created_at, updated_at
        FROM rag_chunks
        WHERE metadata ->> 'kbId' = $1
          ${documentPredicate}
        ORDER BY (metadata ->> 'chunkNo')::integer ASC
      `,
      params
    );
    return result.rows.map(mapChunkRow);
  }

  async listServiceCalls(knowledgeBaseId: string) {
    await this.getKnowledgeBase(knowledgeBaseId);
    const result = await this.pool.query(
      `
        ${serviceCallSelectSql}
        WHERE service_calls.knowledge_base_id = $1
        GROUP BY service_calls.id
        ORDER BY service_calls.updated_at DESC
      `,
      [knowledgeBaseId]
    );
    return result.rows.map(mapServiceCallRow);
  }

  async createServiceCall(knowledgeBaseId: string, input: CreateServiceCallInput) {
    await this.getKnowledgeBase(knowledgeBaseId);
    const id = createId("svc");
    await this.pool.query(
      `
        INSERT INTO service_calls (
          id, knowledge_base_id, name, description, top_k, min_score,
          dense_weight, rewrite_query, rerank, document_aggregation
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      `,
      [
        id,
        knowledgeBaseId,
        input.name.trim(),
        input.description?.trim() ?? null,
        input.topK,
        input.minScore,
        input.denseWeight,
        input.rewriteQuery,
        input.rerank,
        input.documentAggregation
      ]
    );
    return this.getServiceCall(id, knowledgeBaseId);
  }

  async createApiKey(
    knowledgeBaseId: string,
    serviceCallId: string,
    input: CreateApiKeyInput
  ) {
    await this.getServiceCall(serviceCallId, knowledgeBaseId);
    const result = await this.pool.query(
      `
        INSERT INTO api_keys (id, service_call_id, name, key, creator)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, service_call_id, name, key, creator, created_at, updated_at
      `,
      [
        createId("key"),
        serviceCallId,
        input.name.trim(),
        createApiKeyValue(),
        input.creator.trim()
      ]
    );
    await this.pool.query(
      "UPDATE service_calls SET updated_at = now() WHERE id = $1",
      [serviceCallId]
    );
    return mapOne(result, mapApiKeyRow, "API Key 创建失败");
  }

  async getServiceCallByApiKey(serviceCallId: string, apiKey: string) {
    const auth = await this.pool.query(
      `
        SELECT service_call_id
        FROM api_keys
        WHERE service_call_id = $1 AND key = $2
      `,
      [serviceCallId, apiKey]
    );
    mapOne(auth, (row) => row, "API Key 无效");
    return this.getServiceCall(serviceCallId);
  }

  private async refreshKnowledgeBaseStats(knowledgeBaseId: string) {
    await this.pool.query(
      `
        UPDATE knowledge_bases
        SET document_count = (
            SELECT count(*)::integer FROM documents WHERE knowledge_base_id = $1
          ),
          chunk_count = (
            SELECT count(*)::integer FROM rag_chunks WHERE metadata ->> 'kbId' = $1
          ),
          updated_at = now()
        WHERE id = $1
      `,
      [knowledgeBaseId]
    );
  }

  private async getServiceCall(serviceCallId: string, knowledgeBaseId?: string) {
    const params = knowledgeBaseId ? [serviceCallId, knowledgeBaseId] : [serviceCallId];
    const kbPredicate = knowledgeBaseId
      ? "AND service_calls.knowledge_base_id = $2"
      : "";
    const result = await this.pool.query(
      `
        ${serviceCallSelectSql}
        WHERE service_calls.id = $1
          ${kbPredicate}
        GROUP BY service_calls.id
      `,
      params
    );
    return mapOne(result, mapServiceCallRow, "服务调用不存在");
  }
}

@Injectable()
export class InMemoryRagRepository implements RagRepository {
  private readonly knowledgeBases = new Map<string, KnowledgeBaseDto>();
  private readonly documents = new Map<string, DocumentDto>();
  private readonly chunks = new Map<string, ChunkDto>();
  private readonly serviceCalls = new Map<string, ServiceCallDto>();

  async listKnowledgeBases() {
    return [...this.knowledgeBases.values()].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
  }

  async createKnowledgeBase(input: CreateKnowledgeBaseInput) {
    const now = new Date().toISOString();
    const knowledgeBase: KnowledgeBaseDto = {
      id: createId("kb"),
      name: input.name.trim(),
      description: input.description?.trim(),
      documentCount: 0,
      chunkCount: 0,
      createdAt: now,
      updatedAt: now
    };

    this.knowledgeBases.set(knowledgeBase.id, knowledgeBase);
    return knowledgeBase;
  }

  async getKnowledgeBase(id: string) {
    const knowledgeBase = this.knowledgeBases.get(id);
    if (!knowledgeBase) {
      throw new NotFoundException("知识库不存在");
    }
    return knowledgeBase;
  }

  async deleteKnowledgeBase(id: string) {
    await this.getKnowledgeBase(id);
    this.knowledgeBases.delete(id);

    for (const [documentId, document] of this.documents) {
      if (document.knowledgeBaseId === id) {
        this.documents.delete(documentId);
      }
    }
    for (const [chunkId, chunk] of this.chunks) {
      if (chunk.knowledgeBaseId === id) {
        this.chunks.delete(chunkId);
      }
    }
    for (const [serviceCallId, serviceCall] of this.serviceCalls) {
      if (serviceCall.knowledgeBaseId === id) {
        this.serviceCalls.delete(serviceCallId);
      }
    }
  }

  async createDocument(input: CreateDocumentInput) {
    await this.getKnowledgeBase(input.knowledgeBaseId);

    const now = new Date().toISOString();
    const document: DocumentDto = {
      id: createId("doc"),
      knowledgeBaseId: input.knowledgeBaseId,
      name: input.name,
      status: "pending",
      strategyName: input.strategyName,
      chunkCount: 0,
      importType: input.importType,
      createdAt: now,
      updatedAt: now
    };

    this.documents.set(document.id, document);
    this.refreshKnowledgeBaseStats(input.knowledgeBaseId);
    return document;
  }

  async updateDocumentStatus(
    documentId: string,
    status: DocumentStatus,
    patch: DocumentPatch = {}
  ) {
    const document = await this.getDocument(documentId);
    const updated: DocumentDto = {
      ...document,
      ...patch,
      status,
      updatedAt: new Date().toISOString()
    };

    this.documents.set(documentId, updated);
    this.refreshKnowledgeBaseStats(updated.knowledgeBaseId);
    return updated;
  }

  async listDocuments(knowledgeBaseId: string) {
    await this.getKnowledgeBase(knowledgeBaseId);
    return [...this.documents.values()]
      .filter((document) => document.knowledgeBaseId === knowledgeBaseId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getDocument(documentId: string) {
    const document = this.documents.get(documentId);
    if (!document) {
      throw new NotFoundException("文档不存在");
    }
    return document;
  }

  async addChunks(chunks: ChunkDto[]) {
    for (const chunk of chunks) {
      this.chunks.set(chunk.id, chunk);
    }

    const knowledgeBaseId = chunks[0]?.knowledgeBaseId;
    if (knowledgeBaseId) {
      this.refreshKnowledgeBaseStats(knowledgeBaseId);
    }

    return chunks;
  }

  async listChunks(knowledgeBaseId: string, documentId?: string) {
    await this.getKnowledgeBase(knowledgeBaseId);
    return [...this.chunks.values()]
      .filter((chunk) => chunk.knowledgeBaseId === knowledgeBaseId)
      .filter((chunk) => (documentId ? chunk.documentId === documentId : true))
      .sort((a, b) => a.chunkNo - b.chunkNo);
  }

  async listServiceCalls(knowledgeBaseId: string) {
    await this.getKnowledgeBase(knowledgeBaseId);
    return [...this.serviceCalls.values()]
      .filter((serviceCall) => serviceCall.knowledgeBaseId === knowledgeBaseId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async createServiceCall(knowledgeBaseId: string, input: CreateServiceCallInput) {
    await this.getKnowledgeBase(knowledgeBaseId);
    const now = new Date().toISOString();
    const serviceCall: ServiceCallDto = {
      id: createId("svc"),
      knowledgeBaseId,
      name: input.name.trim(),
      description: input.description?.trim(),
      topK: input.topK,
      minScore: input.minScore,
      denseWeight: input.denseWeight,
      rewriteQuery: input.rewriteQuery,
      rerank: input.rerank,
      documentAggregation: input.documentAggregation,
      apiKeys: [],
      createdAt: now,
      updatedAt: now
    };

    this.serviceCalls.set(serviceCall.id, serviceCall);
    return serviceCall;
  }

  async createApiKey(
    knowledgeBaseId: string,
    serviceCallId: string,
    input: CreateApiKeyInput
  ) {
    const serviceCall = await this.getServiceCall(serviceCallId, knowledgeBaseId);
    const now = new Date().toISOString();
    const apiKey: ApiKeyDto = {
      id: createId("key"),
      serviceCallId,
      name: input.name.trim(),
      key: createApiKeyValue(),
      creator: input.creator.trim(),
      createdAt: now,
      updatedAt: now
    };
    this.serviceCalls.set(serviceCallId, {
      ...serviceCall,
      apiKeys: [...serviceCall.apiKeys, apiKey],
      updatedAt: now
    });
    return apiKey;
  }

  async getServiceCallByApiKey(serviceCallId: string, apiKey: string) {
    const serviceCall = await this.getServiceCall(serviceCallId);
    if (!serviceCall.apiKeys.some((item) => item.key === apiKey)) {
      throw new NotFoundException("API Key 无效");
    }
    return serviceCall;
  }

  private refreshKnowledgeBaseStats(knowledgeBaseId: string) {
    const knowledgeBase = this.knowledgeBases.get(knowledgeBaseId);
    if (!knowledgeBase) {
      return;
    }

    const documents = [...this.documents.values()].filter(
      (document) => document.knowledgeBaseId === knowledgeBaseId
    );
    const chunks = [...this.chunks.values()].filter(
      (chunk) => chunk.knowledgeBaseId === knowledgeBaseId
    );

    this.knowledgeBases.set(knowledgeBaseId, {
      ...knowledgeBase,
      documentCount: documents.length,
      chunkCount: chunks.length,
      updatedAt: new Date().toISOString()
    });
  }

  private async getServiceCall(serviceCallId: string, knowledgeBaseId?: string) {
    const serviceCall = this.serviceCalls.get(serviceCallId);
    if (!serviceCall || (knowledgeBaseId && serviceCall.knowledgeBaseId !== knowledgeBaseId)) {
      throw new NotFoundException("服务调用不存在");
    }
    return serviceCall;
  }
}

const createApiKeyValue = () => `mk_${randomBytes(24).toString("base64url")}`;

const mapOne = <T>(
  result: QueryResult<QueryResultRow>,
  mapper: (row: QueryResultRow) => T,
  message: string
) => {
  const first = result.rows[0];
  if (!first) {
    throw new NotFoundException(message);
  }
  return mapper(first);
};

const toIsoString = (value: unknown) =>
  value instanceof Date ? value.toISOString() : String(value);

const mapKnowledgeBaseRow = (row: QueryResultRow): KnowledgeBaseDto => ({
  id: String(row.id),
  name: String(row.name),
  description: row.description === null ? undefined : String(row.description),
  documentCount: Number(row.document_count),
  chunkCount: Number(row.chunk_count),
  createdAt: toIsoString(row.created_at),
  updatedAt: toIsoString(row.updated_at)
});

const mapDocumentRow = (row: QueryResultRow): DocumentDto => ({
  id: String(row.id),
  knowledgeBaseId: String(row.knowledge_base_id),
  name: String(row.name),
  status: row.status as DocumentStatus,
  strategyName: String(row.strategy_name),
  chunkCount: Number(row.chunk_count),
  importType: row.import_type as DocumentDto["importType"],
  errorMessage: row.error_message === null ? undefined : String(row.error_message),
  createdAt: toIsoString(row.created_at),
  updatedAt: toIsoString(row.updated_at)
});

const mapChunkRow = (row: QueryResultRow): ChunkDto => {
  const metadata = row.metadata as Partial<{
    kbId: string;
    documentId: string;
    chunkNo: number;
    sourceName: string;
  }>;
  const content = String(row.content);

  return {
    id: String(row.id),
    knowledgeBaseId: String(metadata.kbId),
    documentId: String(metadata.documentId),
    chunkNo: Number(metadata.chunkNo),
    sourceName: String(metadata.sourceName),
    content,
    charCount: content.length,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at)
  };
};

const serviceCallSelectSql = `
  SELECT service_calls.id,
    service_calls.knowledge_base_id,
    service_calls.name,
    service_calls.description,
    service_calls.top_k,
    service_calls.min_score,
    service_calls.dense_weight,
    service_calls.rewrite_query,
    service_calls.rerank,
    service_calls.document_aggregation,
    service_calls.created_at,
    service_calls.updated_at,
    COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', api_keys.id,
          'serviceCallId', api_keys.service_call_id,
          'name', api_keys.name,
          'key', api_keys.key,
          'creator', api_keys.creator,
          'createdAt', api_keys.created_at,
          'updatedAt', api_keys.updated_at
        )
        ORDER BY api_keys.created_at DESC
      ) FILTER (WHERE api_keys.id IS NOT NULL),
      '[]'::jsonb
    ) AS api_keys
  FROM service_calls
  LEFT JOIN api_keys ON api_keys.service_call_id = service_calls.id
`;

const mapServiceCallRow = (row: QueryResultRow): ServiceCallDto => ({
  id: String(row.id),
  knowledgeBaseId: String(row.knowledge_base_id),
  name: String(row.name),
  description: row.description === null ? undefined : String(row.description),
  topK: Number(row.top_k),
  minScore: Number(row.min_score),
  denseWeight: Number(row.dense_weight),
  rewriteQuery: Boolean(row.rewrite_query),
  rerank: Boolean(row.rerank),
  documentAggregation: Boolean(row.document_aggregation),
  apiKeys: parseApiKeys(row.api_keys),
  createdAt: toIsoString(row.created_at),
  updatedAt: toIsoString(row.updated_at)
});

const mapApiKeyRow = (row: QueryResultRow): ApiKeyDto => ({
  id: String(row.id),
  serviceCallId: String(row.service_call_id),
  name: String(row.name),
  key: String(row.key),
  creator: String(row.creator),
  createdAt: toIsoString(row.created_at),
  updatedAt: toIsoString(row.updated_at)
});

const parseApiKeys = (value: unknown): ApiKeyDto[] => {
  const raw = typeof value === "string" ? (JSON.parse(value) as unknown) : value;
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw.map((item) => {
    const row = item as Record<string, unknown>;
    return {
      id: String(row.id),
      serviceCallId: String(row.serviceCallId),
      name: String(row.name),
      key: String(row.key),
      creator: String(row.creator),
      createdAt: toIsoString(row.createdAt),
      updatedAt: toIsoString(row.updatedAt)
    };
  });
};
