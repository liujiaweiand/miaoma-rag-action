/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { describe, expect, it, vi } from "vitest";

import { PostgresRagRepository } from "../src/storage/rag.repository";

const timestamp = "2026-06-29T07:59:10.000Z";

const row = {
  id: "kb-1",
  name: "miaoma",
  description: "学生成绩知识库",
  document_count: 1,
  chunk_count: 2,
  created_at: timestamp,
  updated_at: timestamp
};

const createPool = (rows: unknown[] = []) => ({
  query: vi.fn().mockResolvedValue({ rows })
});

describe("PostgresRagRepository", () => {
  it("creates knowledge bases through PostgreSQL and maps snake_case rows", async () => {
    const pool = createPool([row]);
    const repository = new PostgresRagRepository(pool);

    const created = await repository.createKnowledgeBase({
      name: " miaoma ",
      description: " 学生成绩知识库 "
    });

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO knowledge_bases"),
      expect.arrayContaining(["miaoma", "学生成绩知识库"])
    );
    expect(created).toEqual({
      id: "kb-1",
      name: "miaoma",
      description: "学生成绩知识库",
      documentCount: 1,
      chunkCount: 2,
      createdAt: timestamp,
      updatedAt: timestamp
    });
  });

  it("deletes vector chunks before deleting a knowledge base", async () => {
    const pool = createPool([{ id: "kb-1" }]);
    const repository = new PostgresRagRepository(pool);

    await repository.deleteKnowledgeBase("kb-1");

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("DELETE FROM rag_chunks"),
      ["kb-1"]
    );
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("DELETE FROM knowledge_bases"),
      ["kb-1"]
    );
  });

  it("rejects deleting a knowledge base that does not exist", async () => {
    const repository = new PostgresRagRepository(createPool());

    await expect(repository.deleteKnowledgeBase("missing")).rejects.toThrow(
      "知识库不存在"
    );
  });

  it("lists chunks from rag_chunks metadata filtered by knowledge base and document", async () => {
    const pool = createPool([
      {
        id: "doc-1-0",
        content: "学生姓名: heyi\n成绩: 100",
        metadata: {
          kbId: "kb-1",
          documentId: "doc-1",
          chunkNo: 0,
          sourceName: "student.csv"
        },
        created_at: timestamp,
        updated_at: timestamp
      }
    ]);
    const repository = new PostgresRagRepository(pool);

    const chunks = await repository.listChunks("kb-1", "doc-1");

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("metadata ->> 'kbId' = $1"),
      ["kb-1", "doc-1"]
    );
    expect(chunks).toEqual([
      {
        id: "doc-1-0",
        knowledgeBaseId: "kb-1",
        documentId: "doc-1",
        chunkNo: 0,
        sourceName: "student.csv",
        content: "学生姓名: heyi\n成绩: 100",
        charCount: 18,
        createdAt: timestamp,
        updatedAt: timestamp
      }
    ]);
  });
});
