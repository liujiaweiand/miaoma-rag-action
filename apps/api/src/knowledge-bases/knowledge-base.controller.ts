/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post
} from "@nestjs/common";
import type { CreateKnowledgeBaseInput } from "@miaoma/contracts";

import { KnowledgeBaseService } from "./knowledge-base.service.js";

@Controller("api/knowledge-bases")
export class KnowledgeBaseController {
  constructor(@Inject(KnowledgeBaseService) private readonly service: KnowledgeBaseService) {}

  @Get()
  list() {
    return this.service.list();
  }

  @Post()
  create(@Body() body: CreateKnowledgeBaseInput) {
    return this.service.create(body);
  }

  @Delete(":kbId")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param("kbId") knowledgeBaseId: string) {
    return this.service.remove(knowledgeBaseId);
  }
}
