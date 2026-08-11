/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  Post,
  Res,
  UnauthorizedException
} from "@nestjs/common";
import type { Response } from "express";
import type { ChatStreamEvent } from "@miaoma/contracts";

import { createId } from "../common/ids.js";
import { RetrievalService } from "../retrieval/retrieval.service.js";
import { ChatAnswerService } from "../chat/chat-answer.service.js";
import { ServiceCallService } from "./service-call.service.js";

@Controller("api/knowledge-bases/:kbId/service-calls")
export class ServiceCallController {
  constructor(
    @Inject(ServiceCallService)
    private readonly service: ServiceCallService
  ) {}

  @Get()
  list(@Param("kbId") knowledgeBaseId: string) {
    return this.service.list(knowledgeBaseId);
  }

  @Post()
  create(@Param("kbId") knowledgeBaseId: string, @Body() body: unknown) {
    return this.service.create(knowledgeBaseId, body);
  }

  @Post(":serviceCallId/api-keys")
  createApiKey(
    @Param("kbId") knowledgeBaseId: string,
    @Param("serviceCallId") serviceCallId: string,
    @Body() body: unknown
  ) {
    return this.service.createApiKey(knowledgeBaseId, serviceCallId, body);
  }
}

@Controller("api/service-calls/:serviceCallId/chat")
export class ServiceCallApiController {
  constructor(
    @Inject(ServiceCallService)
    private readonly service: ServiceCallService,
    @Inject(RetrievalService)
    private readonly retrievalService: RetrievalService,
    @Inject(ChatAnswerService)
    private readonly answerService: ChatAnswerService
  ) {}

  @Post("stream")
  @HttpCode(200)
  async stream(
    @Param("serviceCallId") serviceCallId: string,
    @Headers("authorization") authorization: string | undefined,
    @Body() body: unknown,
    @Res() response: Response
  ) {
    const apiKey = extractBearerToken(authorization);
    const serviceCall = await this.service.authenticate(serviceCallId, apiKey);
    const parsed = this.service.parseChatRequest(body);
    const conversationId = parsed.conversationId ?? createId("conv");

    response.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    response.setHeader("Cache-Control", "no-cache, no-transform");
    response.setHeader("Connection", "keep-alive");

    try {
      writeEvent(response, {
        type: "metadata",
        requestId: createId("req"),
        conversationId
      });

      const retrieval = await this.retrievalService.search(serviceCall.knowledgeBaseId, {
        query: parsed.query ?? parsed.message,
        topK: serviceCall.topK,
        minScore: serviceCall.minScore,
        denseWeight: serviceCall.denseWeight,
        rewriteQuery: serviceCall.rewriteQuery,
        rerank: serviceCall.rerank,
        documentAggregation: serviceCall.documentAggregation
      });
      writeEvent(response, {
        type: "sources",
        sources: retrieval.results
      });

      for await (const content of this.answerService.streamAnswer(
        parsed.message,
        retrieval.results
      )) {
        writeEvent(response, { type: "delta", content });
      }

      writeEvent(response, { type: "done" });
    } catch (error) {
      writeEvent(response, {
        type: "error",
        message: error instanceof Error ? error.message : "服务调用失败"
      });
    } finally {
      response.end();
    }
  }
}

const extractBearerToken = (authorization: string | undefined) => {
  const [scheme, token] = authorization?.split(" ") ?? [];
  if (scheme !== "Bearer" || !token) {
    throw new UnauthorizedException("缺少 API Key");
  }
  return token;
};

const writeEvent = (response: Response, event: ChatStreamEvent) => {
  response.write(`event: ${event.type}\n`);
  response.write(`data: ${JSON.stringify(event)}\n\n`);
};
