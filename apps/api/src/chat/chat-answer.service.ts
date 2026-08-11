/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { Injectable } from "@nestjs/common";
import { ChatOpenAI } from "@langchain/openai";
import type { RetrievalResult } from "@miaoma/contracts";

const requiredEnv = (name: string) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

@Injectable()
export class ChatAnswerService {
  async *streamAnswer(message: string, sources: RetrievalResult[]) {
    const model = new ChatOpenAI({
      modelName: requiredEnv("DEEPAGENTS_MODEL"),
      apiKey: requiredEnv("OPENAI_API_KEY"),
      configuration: {
        baseURL: requiredEnv("OPENAI_BASE_URL")
      },
      modelKwargs: {
        thinking: { type: "disabled" }
      },
      temperature: 0
    });
    const context = sources
      .map((source, index) => `[${index + 1}] ${source.content}`)
      .join("\n\n");
    const stream = await model.stream([
      [
        "system",
        "你是企业知识库问答助手。只能基于给定资料回答；资料不足时明确说明不知道，并给出已检索到的依据。"
      ],
      ["human", `问题：${message}\n\n资料：\n${context}`]
    ]);

    for await (const chunk of stream) {
      const content = Array.isArray(chunk.content)
        ? chunk.content.map((item) => ("text" in item ? item.text : "")).join("")
        : chunk.content;
      if (content) {
        yield content;
      }
    }
  }
}
