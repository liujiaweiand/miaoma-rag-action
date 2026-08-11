/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { describe, expect, it } from "vitest";

import { postgresSchemaSql } from "../src/storage/postgres-schema";

describe("postgres schema", () => {
  it("defines PostgreSQL metadata tables and a PGVectorStore-compatible chunks table", () => {
    expect(postgresSchemaSql).toContain("CREATE EXTENSION IF NOT EXISTS vector");
    expect(postgresSchemaSql).toContain("CREATE TABLE IF NOT EXISTS knowledge_bases");
    expect(postgresSchemaSql).toContain("CREATE TABLE IF NOT EXISTS documents");
    expect(postgresSchemaSql).toContain("CREATE TABLE IF NOT EXISTS rag_chunks");
    expect(postgresSchemaSql).toContain("CREATE TABLE IF NOT EXISTS service_calls");
    expect(postgresSchemaSql).toContain("CREATE TABLE IF NOT EXISTS api_keys");
    expect(postgresSchemaSql).toContain("id text PRIMARY KEY");
    expect(postgresSchemaSql).toContain("content text NOT NULL");
    expect(postgresSchemaSql).toContain("vector vector");
    expect(postgresSchemaSql).toContain("metadata jsonb");
    expect(postgresSchemaSql).toContain("rag_chunks_kb_idx");
    expect(postgresSchemaSql).toContain("service_calls_kb_idx");
    expect(postgresSchemaSql).toContain("api_keys_key_idx");
    const ragChunksBlock = postgresSchemaSql.slice(
      postgresSchemaSql.indexOf("CREATE TABLE IF NOT EXISTS rag_chunks"),
      postgresSchemaSql.indexOf("CREATE TABLE IF NOT EXISTS service_calls")
    );
    expect(ragChunksBlock).not.toContain("knowledge_base_id text NOT NULL");
  });
});
