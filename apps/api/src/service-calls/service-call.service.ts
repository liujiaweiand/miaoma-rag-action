/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import {
  createApiKeySchema,
  createServiceCallSchema,
  serviceChatRequestSchema
} from "@miaoma/contracts";
import type { CreateApiKeyInput, ServiceChatRequest } from "@miaoma/contracts";

import { RAG_REPOSITORY } from "../storage/storage.tokens.js";
import type { RagRepository } from "../storage/rag.repository.js";

@Injectable()
export class ServiceCallService {
  constructor(
    @Inject(RAG_REPOSITORY)
    private readonly repository: RagRepository
  ) {}

  list(knowledgeBaseId: string) {
    return this.repository.listServiceCalls(knowledgeBaseId);
  }

  create(knowledgeBaseId: string, body: unknown) {
    const parsed = createServiceCallSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.repository.createServiceCall(knowledgeBaseId, parsed.data);
  }

  createApiKey(knowledgeBaseId: string, serviceCallId: string, body: unknown) {
    const parsed = createApiKeySchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.repository.createApiKey(
      knowledgeBaseId,
      serviceCallId,
      parsed.data as CreateApiKeyInput
    );
  }

  async authenticate(serviceCallId: string, apiKey: string) {
    return this.repository.getServiceCallByApiKey(serviceCallId, apiKey);
  }

  parseChatRequest(body: unknown): ServiceChatRequest {
    const parsed = serviceChatRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return parsed.data;
  }
}
