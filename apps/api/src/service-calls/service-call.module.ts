/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { Module } from "@nestjs/common";

import { ChatModule } from "../chat/chat.module.js";
import { RetrievalModule } from "../retrieval/retrieval.module.js";
import {
  ServiceCallApiController,
  ServiceCallController
} from "./service-call.controller.js";
import { ServiceCallService } from "./service-call.service.js";

@Module({
  imports: [ChatModule, RetrievalModule],
  controllers: [ServiceCallController, ServiceCallApiController],
  providers: [ServiceCallService],
  exports: [ServiceCallService]
})
export class ServiceCallModule {}
