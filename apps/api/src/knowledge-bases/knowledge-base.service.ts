/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { createKnowledgeBaseSchema } from "@miaoma/contracts";
import type { CreateKnowledgeBaseInput } from "@miaoma/contracts";

import type { RagRepository } from "../storage/rag.repository.js";
import { RAG_REPOSITORY } from "../storage/storage.tokens.js";

@Injectable()
export class KnowledgeBaseService {
  constructor(
    @Inject(RAG_REPOSITORY)
    private readonly repository: RagRepository
  ) {}

  async list() {
    return this.repository.listKnowledgeBases();
  }

  async create(input: CreateKnowledgeBaseInput) {
    const parsed = createKnowledgeBaseSchema.safeParse(input);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    return this.repository.createKnowledgeBase(parsed.data);
  }

  async remove(id: string) {
    await this.repository.deleteKnowledgeBase(id);
  }
}
