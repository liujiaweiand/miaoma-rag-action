/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { Body, Controller, HttpCode, Inject, Param, Post, Res } from "@nestjs/common";
import type { Response } from "express";
import { chatRequestSchema } from "@miaoma/contracts";
import type { ChatStreamEvent } from "@miaoma/contracts";

import { createId } from "../common/ids.js";
import { RetrievalService } from "../retrieval/retrieval.service.js";
import { ChatAnswerService } from "./chat-answer.service.js";

@Controller("api/knowledge-bases/:kbId/chat")
export class ChatController {
  constructor(
    @Inject(RetrievalService)
    private readonly retrievalService: RetrievalService,
    @Inject(ChatAnswerService)
    private readonly answerService: ChatAnswerService
  ) {}

  @Post("stream")
  @HttpCode(200)
  async stream(
    @Param("kbId") knowledgeBaseId: string,
    @Body() body: unknown,
    @Res() response: Response
  ) {
    response.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    response.setHeader("Cache-Control", "no-cache, no-transform");
    response.setHeader("Connection", "keep-alive");

    try {
      const parsed = chatRequestSchema.parse(body);
      const conversationId = parsed.conversationId ?? createId("conv");
      this.writeEvent(response, {
        type: "metadata",
        requestId: createId("req"),
        conversationId
      });

      const retrieval = await this.retrievalService.search(knowledgeBaseId, {
        ...parsed,
        query: parsed.query || parsed.message
      });
      this.writeEvent(response, {
        type: "sources",
        sources: retrieval.results
      });

      for await (const content of this.answerService.streamAnswer(
        parsed.message,
        retrieval.results
      )) {
        this.writeEvent(response, { type: "delta", content });
      }

      this.writeEvent(response, { type: "done" });
    } catch (error) {
      this.writeEvent(response, {
        type: "error",
        message: error instanceof Error ? error.message : "问答失败"
      });
    } finally {
      response.end();
    }
  }

  private writeEvent(response: Response, event: ChatStreamEvent) {
    response.write(`event: ${event.type}\n`);
    response.write(`data: ${JSON.stringify(event)}\n\n`);
  }
}
