/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { describe, expect, it } from "vitest";

import {
  chatStreamEventSchema,
  createApiKeySchema,
  createKnowledgeBaseSchema,
  createServiceCallSchema,
  retrievalParamsSchema
} from "../src/index";

describe("contracts", () => {
  it("normalizes retrieval parameters with teaching MVP defaults", () => {
    const params = retrievalParamsSchema.parse({
      query: "heyi 成绩是多少？"
    });

    expect(params).toEqual({
      query: "heyi 成绩是多少？",
      topK: 10,
      minScore: 0,
      denseWeight: 0.5,
      rewriteQuery: false,
      rerank: false,
      documentAggregation: true
    });
  });

  it("rejects empty knowledge base names", () => {
    expect(() =>
      createKnowledgeBaseSchema.parse({
        name: " ",
        description: "学生成绩知识库"
      })
    ).toThrow();
  });

  it("validates typed chat stream events", () => {
    expect(
      chatStreamEventSchema.parse({
        type: "sources",
        sources: [
          {
            chunkId: "chunk-1",
            documentId: "doc-1",
            sourceName: "student.csv",
            content: "heyi, 123456, 100",
            score: 0.91
          }
        ]
      })
    ).toEqual({
      type: "sources",
      sources: [
        {
          chunkId: "chunk-1",
          documentId: "doc-1",
          sourceName: "student.csv",
          content: "heyi, 123456, 100",
          score: 0.91
        }
      ]
    });
  });

  it("normalizes service call parameters and API key names", () => {
    expect(
      createServiceCallSchema.parse({
        name: " 学生成绩问答服务 ",
        description: " 给外部系统调用 ",
        topK: 3
      })
    ).toEqual({
      name: "学生成绩问答服务",
      description: "给外部系统调用",
      topK: 3,
      minScore: 0,
      denseWeight: 0.5,
      rewriteQuery: false,
      rerank: false,
      documentAggregation: true
    });

    expect(createApiKeySchema.parse({ name: " 默认 Key " })).toEqual({
      name: "默认 Key",
      creator: "heyi"
    });
  });
});
