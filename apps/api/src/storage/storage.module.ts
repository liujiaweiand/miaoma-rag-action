/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { Global, Module } from "@nestjs/common";
import { Pool } from "pg";

import { RagEngineService } from "../ai-engine/rag-engine.service.js";
import { createPostgresPoolConfig } from "./postgres-config.js";
import {
  PostgresRagRepository
} from "./rag.repository.js";
import { POSTGRES_POOL, RAG_REPOSITORY } from "./storage.tokens.js";

@Global()
@Module({
  providers: [
    {
      provide: POSTGRES_POOL,
      useFactory: () => new Pool(createPostgresPoolConfig())
    },
    PostgresRagRepository,
    {
      provide: RAG_REPOSITORY,
      useExisting: PostgresRagRepository
    },
    RagEngineService
  ],
  exports: [RAG_REPOSITORY, RagEngineService]
})
export class StorageModule {}
