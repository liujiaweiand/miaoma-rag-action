/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { describe, expect, it } from "vitest";

import { ChatAnswerService } from "../src/chat/chat-answer.service";

describe("ChatAnswerService", () => {
  it("requires real chat model environment and does not use a local fallback", async () => {
    const currentProvider = process.env.CHAT_MODEL_PROVIDER;
    const currentModel = process.env.DEEPAGENTS_MODEL;
    const currentKey = process.env.OPENAI_API_KEY;
    const currentBaseUrl = process.env.OPENAI_BASE_URL;
    delete process.env.CHAT_MODEL_PROVIDER;
    delete process.env.DEEPAGENTS_MODEL;
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_BASE_URL;

    try {
      const service = new ChatAnswerService();
      await expect(
        async () => {
          for await (const _chunk of service.streamAnswer("heyi 成绩是多少？", [])) {
            // consume stream
          }
        }
      ).rejects.toThrow("Missing required environment variable: DEEPAGENTS_MODEL");
    } finally {
      if (currentProvider === undefined) {
        delete process.env.CHAT_MODEL_PROVIDER;
      } else {
        process.env.CHAT_MODEL_PROVIDER = currentProvider;
      }
      if (currentModel === undefined) {
        delete process.env.DEEPAGENTS_MODEL;
      } else {
        process.env.DEEPAGENTS_MODEL = currentModel;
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
});
