/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { BadRequestException, Inject, Injectable, Optional } from "@nestjs/common";
import { retrievalParamsSchema } from "@miaoma/contracts";
import type { RetrievalParams } from "@miaoma/contracts";

import { RagEngineService } from "../ai-engine/rag-engine.service.js";
import type { RagRepository } from "../storage/rag.repository.js";
import { RAG_REPOSITORY } from "../storage/storage.tokens.js";

@Injectable()
export class RetrievalService {
  constructor(
    @Inject(RagEngineService) private readonly ragEngine: RagEngineService,
    @Optional() @Inject(RAG_REPOSITORY) private readonly repository?: RagRepository
  ) {}

  async search(knowledgeBaseId: string, input: Partial<RetrievalParams>) {
    await this.repository?.getKnowledgeBase(knowledgeBaseId);
    const parsed = retrievalParamsSchema.safeParse(input);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const results = await this.ragEngine.search(knowledgeBaseId, parsed.data);
    return {
      query: parsed.data.query,
      params: parsed.data,
      results
    };
  }
}
