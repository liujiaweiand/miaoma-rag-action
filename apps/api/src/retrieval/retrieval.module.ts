/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { Module } from "@nestjs/common";

import { RetrievalController } from "./retrieval.controller.js";
import { RetrievalService } from "./retrieval.service.js";

@Module({
  controllers: [RetrievalController],
  providers: [RetrievalService],
  exports: [RetrievalService]
})
export class RetrievalModule {}
