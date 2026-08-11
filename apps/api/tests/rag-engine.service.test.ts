/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  createEmbeddingModel,
  KeywordEmbeddings,
  RagEngineService
} from "../src/ai-engine/rag-engine.service";
import type { Document } from "@langchain/core/documents";

class FakePgVectorStore {
  readonly documents: Document[] = [];
  addOptions: { ids?: string[] } | undefined;
  filter: Record<string, string> | undefined;

  async addDocuments(documents: Document[], options?: { ids?: string[] }) {
    this.documents.push(...documents);
    this.addOptions = options;
  }

  async similaritySearchVectorWithScore(
    _vector: number[],
    topK: number,
    filter?: Record<string, string>
  ) {
    this.filter = filter;
    return this.documents
      .filter((document) => document.metadata.kbId === filter?.kbId)
      .slice(0, topK)
      .map((document, index) => [document, 1 - index * 0.1] as [Document, number]);
  }
}

describe("RagEngineService", () => {
  it("requires real embedding environment when embeddings are not injected", () => {
    const currentModel = process.env.RAG_EMBEDDING_MODEL;
    const currentKey = process.env.OPENAI_API_KEY;
    const currentBaseUrl = process.env.OPENAI_BASE_URL;
    delete process.env.RAG_EMBEDDING_MODEL;
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_BASE_URL;

    try {
      expect(() => new RagEngineService()).toThrow(
        "Missing required environment variable: RAG_EMBEDDING_MODEL"
      );
    } finally {
      if (currentModel === undefined) {
        delete process.env.RAG_EMBEDDING_MODEL;
      } else {
        process.env.RAG_EMBEDDING_MODEL = currentModel;
      }
      if (currentKey === undefined) {
        delete process.env.OPENAI_API_KEY;
      } else {
        process.env.OPENAI_API_KEY = currentKey;
      }
      if (currentBaseUrl === undefined) {
        delete process.env.OPENAI_BASE_URL;
      } else {
        process.env.OPENAI_BASE_URL = currentBaseUrl;
      }
    }
  });

  it("configures OpenAI embeddings so authentication failures stay catchable", () => {
    const currentModel = process.env.RAG_EMBEDDING_MODEL;
    const currentKey = process.env.OPENAI_API_KEY;
    const currentBaseUrl = process.env.OPENAI_BASE_URL;
    process.env.RAG_EMBEDDING_MODEL = "test-embedding-model";
    process.env.OPENAI_API_KEY = "test-key";
    process.env.OPENAI_BASE_URL = "https://example.com/v1";

    try {
      const embeddings = createEmbeddingModel() as unknown as {
        caller: {
          maxRetries: number;
          onFailedAttempt: (error: Error & { status?: number }) => void;
        };
      };
      const authenticationError = Object.assign(new Error("Unauthorized"), {
        status: 401
      });

      expect(embeddings.caller.maxRetries).toBe(0);
      expect(() =>
        embeddings.caller.onFailedAttempt(authenticationError)
      ).not.toThrow();
    } finally {
      if (currentModel === undefined) {
        delete process.env.RAG_EMBEDDING_MODEL;
      } else {
        process.env.RAG_EMBEDDING_MODEL = currentModel;
      }
      if (currentKey === undefined) {
        delete process.env.OPENAI_API_KEY;
      } else {
        process.env.OPENAI_API_KEY = currentKey;
      }
      if (currentBaseUrl === undefined) {
        delete process.env.OPENAI_BASE_URL;
      } else {
        process.env.OPENAI_BASE_URL = currentBaseUrl;
      }
    }
  });

  it("loads CSV rows, splits them, persists them into PGVectorStore, and searches with kb metadata filter", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "miaoma-rag-"));
    const filePath = path.join(dir, "student.csv");
    const store = new FakePgVectorStore();

    await writeFile(filePath, "学生姓名,学号,成绩\nheyi,123456,100\nliuyi,123457,90\n");

    try {
      const engine = new RagEngineService({
        embeddings: new KeywordEmbeddings(),
        vectorStoreFactory: async () => store,
        chunkSize: 128,
        chunkOverlap: 0
      });

      const chunks = await engine.ingestCsvFile({
        knowledgeBaseId: "kb-1",
        documentId: "doc-1",
        sourceName: "student.csv",
        filePath
      });

      expect(chunks).toHaveLength(2);
      expect(store.addOptions?.ids).toEqual(["doc-1-0", "doc-1-1"]);
      expect(store.documents[0]?.metadata).toMatchObject({
        kbId: "kb-1",
        documentId: "doc-1",
        chunkId: "doc-1-0",
        sourceName: "student.csv"
      });
      expect(chunks[0]).toMatchObject({
        knowledgeBaseId: "kb-1",
        documentId: "doc-1",
        sourceName: "student.csv",
        chunkNo: 0
      });

      const results = await engine.search("kb-1", {
        query: "heyi 成绩是多少？",
        topK: 1,
        minScore: 0,
        denseWeight: 0.5,
        rewriteQuery: false,
        rerank: false,
        documentAggregation: true
      });

      expect(results).toHaveLength(1);
      expect(store.filter).toEqual({ kbId: "kb-1" });
      expect(results[0]?.content).toContain("heyi");
      expect(results[0]?.content).toContain("100");
      expect(results[0]?.score).toBeGreaterThan(0);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
