/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { Body, Controller, Inject, Param, Post } from "@nestjs/common";
import type { RetrievalParams } from "@miaoma/contracts";

import { RetrievalService } from "./retrieval.service.js";

@Controller("api/knowledge-bases/:kbId/retrieval")
export class RetrievalController {
  constructor(@Inject(RetrievalService) private readonly service: RetrievalService) {}

  @Post("search")
  search(
    @Param("kbId") knowledgeBaseId: string,
    @Body() body: Partial<RetrievalParams>
  ) {
    return this.service.search(knowledgeBaseId, body);
  }
}
