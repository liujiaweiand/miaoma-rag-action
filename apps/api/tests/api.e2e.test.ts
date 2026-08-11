/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Document } from "@langchain/core/documents";

import { AppModule } from "../src/app.module";
import {
  KeywordEmbeddings,
  RagEngineService
} from "../src/ai-engine/rag-engine.service";
import { ChatAnswerService } from "../src/chat/chat-answer.service";
import { InMemoryRagRepository } from "../src/storage/rag.repository";
import { POSTGRES_POOL, RAG_REPOSITORY } from "../src/storage/storage.tokens";

class TestVectorStore {
  private readonly documents: Document[] = [];

  async addDocuments(documents: Document[]) {
    this.documents.push(...documents);
  }

  async similaritySearchVectorWithScore(
    _vector: number[],
    topK: number,
    filter?: Record<string, string>
  ) {
    return this.documents
      .filter((document) => document.metadata.kbId === filter?.kbId)
      .slice(0, topK)
      .map((document) => [document, 0.99] as [Document, number]);
  }
}

describe("RAG API", () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule]
    })
      .overrideProvider(POSTGRES_POOL)
      .useValue({ query: vi.fn() })
      .overrideProvider(RAG_REPOSITORY)
      .useValue(new InMemoryRagRepository())
      .overrideProvider(RagEngineService)
      .useValue(
        new RagEngineService({
          embeddings: new KeywordEmbeddings(),
          vectorStoreFactory: async () => new TestVectorStore(),
          chunkSize: 128,
          chunkOverlap: 0
        })
      )
      .overrideProvider(ChatAnswerService)
      .useValue({
        streamAnswer: async function* () {
          yield "heyi 的成绩是 100。";
        }
      })
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
  });

  it("creates a knowledge base, uploads CSV, lists chunks, searches, and streams an answer", async () => {
    const createKb = await request(app.getHttpServer())
      .post("/api/knowledge-bases")
      .send({ name: "miaoma", description: "学生成绩知识库" })
      .expect(201);

    expect(createKb.body).toMatchObject({
      name: "miaoma",
      documentCount: 0,
      chunkCount: 0
    });

    const kbId = createKb.body.id as string;

    const upload = await request(app.getHttpServer())
      .post(`/api/knowledge-bases/${kbId}/documents`)
      .attach(
        "file",
        Buffer.from("学生姓名,学号,成绩\nheyi,123456,100\nliuyi,123457,90\n"),
        "student.csv"
      )
      .expect(201);

    expect(upload.body).toMatchObject({
      knowledgeBaseId: kbId,
      name: "student.csv",
      status: "completed",
      chunkCount: 2
    });

    const chunks = await request(app.getHttpServer())
      .get(`/api/knowledge-bases/${kbId}/documents/${upload.body.id}/chunks`)
      .expect(200);

    expect(chunks.body).toHaveLength(2);
    expect(chunks.body[0].content).toContain("heyi");

    const search = await request(app.getHttpServer())
      .post(`/api/knowledge-bases/${kbId}/retrieval/search`)
      .send({ query: "heyi 成绩是多少？", topK: 1 })
      .expect(201);

    expect(search.body.results).toHaveLength(1);
    expect(search.body.results[0]).toMatchObject({
      documentId: upload.body.id,
      sourceName: "student.csv"
    });
    expect(search.body.results[0].content).toContain("100");

    const sse = await request(app.getHttpServer())
      .post(`/api/knowledge-bases/${kbId}/chat/stream`)
      .send({ message: "heyi 成绩是多少？", query: "heyi 成绩是多少？", topK: 1 })
      .buffer(true)
      .parse((response, callback) => {
        let body = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          body += chunk;
        });
        response.on("end", () => callback(null, body));
      })
      .expect(200);

    expect(String(sse.body)).toContain("event: delta");
    expect(String(sse.body)).toContain("heyi 的成绩是 100。");
    expect(String(sse.body)).toContain("event: sources");
    expect(String(sse.body)).toContain("event: done");
  });

  it("deletes a knowledge base and makes its related resources unavailable", async () => {
    const createKb = await request(app.getHttpServer())
      .post("/api/knowledge-bases")
      .send({ name: "temporary" })
      .expect(201);
    const kbId = createKb.body.id as string;

    const chunk = await request(app.getHttpServer())
      .post(`/api/knowledge-bases/${kbId}/chunks`)
      .send({ sourceName: "manual", content: "待删除的知识" })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/knowledge-bases/${kbId}/service-calls`)
      .send({ name: "待删除服务" })
      .expect(201);

    await request(app.getHttpServer())
      .delete(`/api/knowledge-bases/${kbId}`)
      .expect(204);

    const list = await request(app.getHttpServer())
      .get("/api/knowledge-bases")
      .expect(200);
    expect(list.body).toEqual([]);

    await request(app.getHttpServer())
      .get(`/api/knowledge-bases/${kbId}/documents`)
      .expect(404);
    await request(app.getHttpServer())
      .get(`/api/knowledge-bases/${kbId}/documents/${chunk.body.documentId}/chunks`)
      .expect(404);
    await request(app.getHttpServer())
      .get(`/api/knowledge-bases/${kbId}/service-calls`)
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/knowledge-bases/${kbId}/retrieval/search`)
      .send({ query: "待删除的知识" })
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/api/knowledge-bases/${kbId}`)
      .expect(404);
  });

  it("normalizes GBK CSV uploads before chunking", async () => {
    const createKb = await request(app.getHttpServer())
      .post("/api/knowledge-bases")
      .send({ name: "gbk", description: "GBK 编码知识库" })
      .expect(201);
    const kbId = createKb.body.id as string;
    const gbkCsv = Buffer.from(
      "d1a7c9fad0d5c3fb2cb3c9bca80ad5c5c8fd2c3130300a",
      "hex"
    );

    const upload = await request(app.getHttpServer())
      .post(`/api/knowledge-bases/${kbId}/documents`)
      .attach("file", gbkCsv, "student-gbk.csv")
      .expect(201);

    expect(upload.body).toMatchObject({
      status: "completed",
      chunkCount: 1
    });

    const chunks = await request(app.getHttpServer())
      .get(`/api/knowledge-bases/${kbId}/documents/${upload.body.id}/chunks`)
      .expect(200);

    expect(chunks.body[0].content).toContain("学生姓名");
    expect(chunks.body[0].content).toContain("张三");
    expect(chunks.body[0].content).not.toContain("�");
  });

  it("creates a service call, generates an API key, and streams through the service API", async () => {
    const createKb = await request(app.getHttpServer())
      .post("/api/knowledge-bases")
      .send({ name: "service-api", description: "服务调用知识库" })
      .expect(201);
    const kbId = createKb.body.id as string;

    const upload = await request(app.getHttpServer())
      .post(`/api/knowledge-bases/${kbId}/documents`)
      .attach(
        "file",
        Buffer.from("学生姓名,学号,成绩\nheyi,123456,100\n"),
        "student.csv"
      )
      .expect(201);

    const serviceCall = await request(app.getHttpServer())
      .post(`/api/knowledge-bases/${kbId}/service-calls`)
      .send({
        name: "学生成绩问答 API",
        description: "给业务系统调用",
        topK: 1
      })
      .expect(201);

    expect(serviceCall.body).toMatchObject({
      knowledgeBaseId: kbId,
      name: "学生成绩问答 API",
      description: "给业务系统调用",
      topK: 1,
      apiKeys: []
    });

    const apiKey = await request(app.getHttpServer())
      .post(
        `/api/knowledge-bases/${kbId}/service-calls/${serviceCall.body.id}/api-keys`
      )
      .send({ name: "默认 Key" })
      .expect(201);

    expect(apiKey.body).toMatchObject({
      serviceCallId: serviceCall.body.id,
      name: "默认 Key",
      creator: "heyi"
    });
    expect(apiKey.body.key).toMatch(/^mk_/);

    const list = await request(app.getHttpServer())
      .get(`/api/knowledge-bases/${kbId}/service-calls`)
      .expect(200);

    expect(list.body[0].apiKeys[0]).toMatchObject({
      id: apiKey.body.id,
      key: apiKey.body.key
    });

    const sse = await request(app.getHttpServer())
      .post(`/api/service-calls/${serviceCall.body.id}/chat/stream`)
      .set("Authorization", `Bearer ${apiKey.body.key}`)
      .send({ message: "heyi 成绩是多少？" })
      .buffer(true)
      .parse((response, callback) => {
        let body = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          body += chunk;
        });
        response.on("end", () => callback(null, body));
      })
      .expect(200);

    expect(String(sse.body)).toContain("event: delta");
    expect(String(sse.body)).toContain("heyi 的成绩是 100。");
    expect(String(sse.body)).toContain(upload.body.id);
  });
});
