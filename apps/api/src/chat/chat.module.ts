/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { Module } from "@nestjs/common";

import { RetrievalModule } from "../retrieval/retrieval.module.js";
import { ChatAnswerService } from "./chat-answer.service.js";
import { ChatController } from "./chat.controller.js";

@Module({
  imports: [RetrievalModule],
  controllers: [ChatController],
  providers: [ChatAnswerService],
  exports: [ChatAnswerService]
})
export class ChatModule {}
