/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { CSVLoader } from "@langchain/community/document_loaders/fs/csv";
import {
  type DistanceStrategy,
  PGVectorStore
} from "@langchain/community/vectorstores/pgvector";
import type { Document } from "@langchain/core/documents";
import type { EmbeddingsInterface } from "@langchain/core/embeddings";
import { OpenAIEmbeddings } from "@langchain/openai";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import type { RetrievalParams, RetrievalResult } from "@miaoma/contracts";
import type { PoolConfig } from "pg";

import { createPostgresPoolConfig } from "../storage/postgres-config.js";

export type ChunkRecord = {
  id: string;
  knowledgeBaseId: string;
  documentId: string;
  chunkNo: number;
  sourceName: string;
  content: string;
  charCount: number;
  createdAt: string;
  updatedAt: string;
};

export type RagEngineOptions = {
  embeddings?: EmbeddingsInterface;
  postgresConnectionOptions?: PoolConfig;
  tableName?: string;
  vectorStoreFactory?: VectorStoreFactory;
  chunkSize?: number;
  chunkOverlap?: number;
};

export type CsvIngestInput = {
  knowledgeBaseId: string;
  documentId: string;
  sourceName: string;
  filePath: string;
};

type PgVectorConfig = {
  postgresConnectionOptions: PoolConfig;
  tableName?: string;
};

export type VectorStoreLike = {
  addDocuments(
    documents: Document[],
    options?: { ids?: string[] }
  ): Promise<void>;
  similaritySearchVectorWithScore(
    query: number[],
    k: number,
    filter?: Record<string, string>
  ): Promise<[Document, number][]>;
};

export type VectorStoreFactory = (
  embeddings: EmbeddingsInterface
) => Promise<VectorStoreLike>;

const requiredEnv = (name: string) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

const embeddingRequestTimeoutMs = 30_000;
const keepEmbeddingFailuresCatchable = () => undefined;

export const createEmbeddingModel = () =>
  new OpenAIEmbeddings({
    model: requiredEnv("RAG_EMBEDDING_MODEL"),
    apiKey: requiredEnv("OPENAI_API_KEY"),
    maxRetries: 0,
    onFailedAttempt: keepEmbeddingFailuresCatchable,
    timeout: embeddingRequestTimeoutMs,
    configuration: {
      baseURL: requiredEnv("OPENAI_BASE_URL")
    }
  });

const hasEmbeddingEnv = () =>
  Boolean(
    process.env.RAG_EMBEDDING_MODEL &&
      process.env.OPENAI_API_KEY &&
      process.env.OPENAI_BASE_URL
  );

export const createPgVectorStore = async (
  embeddings: EmbeddingsInterface,
  config: PgVectorConfig
) =>
  PGVectorStore.initialize(embeddings, {
    postgresConnectionOptions: config.postgresConnectionOptions,
    tableName: config.tableName ?? "rag_chunks",
    columns: {
      idColumnName: "id",
      vectorColumnName: "vector",
      contentColumnName: "content",
      metadataColumnName: "metadata"
    },
    distanceStrategy: "cosine" as DistanceStrategy
  });

export class KeywordEmbeddings implements EmbeddingsInterface {
  async embedDocuments(documents: string[]): Promise<number[][]> {
    return documents.map((document) => this.embedText(document));
  }

  async embedQuery(document: string): Promise<number[]> {
    return this.embedText(document);
  }

  private embedText(text: string) {
    const lower = text.toLowerCase();
    return [
      lower.includes("heyi") ? 1 : 0,
      lower.includes("liuyi") ? 1 : 0,
      text.includes("成绩") || lower.includes("score") ? 1 : 0,
      text.includes("100") ? 1 : 0,
      text.includes("90") ? 1 : 0,
      Math.min(text.length / 200, 1)
    ];
  }
}

export class RagEngineService {
  private readonly embeddings: EmbeddingsInterface;
  private readonly chunkSize: number;
  private readonly chunkOverlap: number;
  private readonly vectorStoreFactory: VectorStoreFactory;
  private vectorStorePromise: Promise<VectorStoreLike> | undefined;

  constructor(options: RagEngineOptions = {}) {
    if (!options.embeddings && !hasEmbeddingEnv()) {
      requiredEnv("RAG_EMBEDDING_MODEL");
    }

    this.embeddings = options.embeddings ?? createEmbeddingModel();
    this.vectorStoreFactory =
      options.vectorStoreFactory ??
      ((embeddings) => {
        const config: PgVectorConfig = {
          postgresConnectionOptions:
            options.postgresConnectionOptions ?? createPostgresPoolConfig()
        };
        if (options.tableName !== undefined) {
          config.tableName = options.tableName;
        }
        return createPgVectorStore(embeddings, config);
      });
    this.chunkSize = options.chunkSize ?? 600;
    this.chunkOverlap = options.chunkOverlap ?? 80;
  }

  async ingestCsvFile(input: CsvIngestInput): Promise<ChunkRecord[]> {
    const loader = new CSVLoader(input.filePath);
    const documents = await loader.load();
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: this.chunkSize,
      chunkOverlap: this.chunkOverlap
    });
    const splitDocuments = await splitter.splitDocuments(documents);
    const now = new Date().toISOString();
    const chunkDocuments = splitDocuments.map((document, index) => {
      const chunkId = `${input.documentId}-${index}`;
      document.id = chunkId;
      document.metadata = {
        ...document.metadata,
        kbId: input.knowledgeBaseId,
        documentId: input.documentId,
        chunkId,
        chunkNo: index,
        sourceName: input.sourceName
      };
      return document;
    });

    const store = await this.getVectorStore();
    await store.addDocuments(chunkDocuments, {
      ids: chunkDocuments.map((document) => String(document.id))
    });

    return chunkDocuments.map((document, index) =>
      this.toChunkRecord(document, input, index, now)
    );
  }

  async addManualChunk(input: {
    knowledgeBaseId: string;
    documentId: string;
    sourceName: string;
    content: string;
    chunkNo: number;
  }): Promise<ChunkRecord> {
    const now = new Date().toISOString();
    const chunkId = `${input.documentId}-${input.chunkNo}`;
    const document = {
      id: chunkId,
      pageContent: input.content,
      metadata: {
        kbId: input.knowledgeBaseId,
        documentId: input.documentId,
        chunkId,
        chunkNo: input.chunkNo,
        sourceName: input.sourceName
      }
    } as Document;

    await (
      await this.getVectorStore()
    ).addDocuments([document], {
      ids: [chunkId]
    });

    return {
      id: chunkId,
      knowledgeBaseId: input.knowledgeBaseId,
      documentId: input.documentId,
      chunkNo: input.chunkNo,
      sourceName: input.sourceName,
      content: input.content,
      charCount: input.content.length,
      createdAt: now,
      updatedAt: now
    };
  }

  async search(
    knowledgeBaseId: string,
    params: RetrievalParams
  ): Promise<RetrievalResult[]> {
    const store = await this.getVectorStore();
    const vector = await this.embeddings.embedQuery(params.query);
    const results = await store.similaritySearchVectorWithScore(
      vector,
      params.topK,
      { kbId: knowledgeBaseId }
    );

    return results
      .map(([document, score]) => this.toRetrievalResult(document, score))
      .filter((result) => result.score >= params.minScore);
  }

  private getVectorStore() {
    this.vectorStorePromise ??= this.vectorStoreFactory(this.embeddings);
    return this.vectorStorePromise;
  }

  private toChunkRecord(
    document: Document,
    input: CsvIngestInput,
    chunkNo: number,
    timestamp: string
  ): ChunkRecord {
    return {
      id: String(document.id ?? `${input.documentId}-${chunkNo}`),
      knowledgeBaseId: input.knowledgeBaseId,
      documentId: input.documentId,
      chunkNo,
      sourceName: input.sourceName,
      content: document.pageContent,
      charCount: document.pageContent.length,
      createdAt: timestamp,
      updatedAt: timestamp
    };
  }

  private toRetrievalResult(
    document: Document,
    score: number
  ): RetrievalResult {
    return {
      chunkId: String(document.metadata.chunkId ?? document.id),
      documentId: String(document.metadata.documentId),
      sourceName: String(document.metadata.sourceName),
      content: document.pageContent,
      score: Number(score.toFixed(6)),
      metadata: document.metadata
    };
  }
}
