/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import "reflect-metadata";

import { Module } from "@nestjs/common";

import { ChatModule } from "./chat/chat.module.js";
import { DocumentModule } from "./documents/document.module.js";
import { KnowledgeBaseModule } from "./knowledge-bases/knowledge-base.module.js";
import { RetrievalModule } from "./retrieval/retrieval.module.js";
import { ServiceCallModule } from "./service-calls/service-call.module.js";
import { StorageModule } from "./storage/storage.module.js";

@Module({
  imports: [
    StorageModule,
    KnowledgeBaseModule,
    DocumentModule,
    RetrievalModule,
    ChatModule,
    ServiceCallModule
  ]
})
export class AppModule {}
