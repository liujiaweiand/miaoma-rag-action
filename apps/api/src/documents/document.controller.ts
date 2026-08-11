/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  UploadedFile,
  UseInterceptors
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { CreateChunkInput } from "@miaoma/contracts";

import { DocumentService } from "./document.service.js";

@Controller("api/knowledge-bases/:kbId")
export class DocumentController {
  constructor(@Inject(DocumentService) private readonly service: DocumentService) {}

  @Get("documents")
  listDocuments(@Param("kbId") knowledgeBaseId: string) {
    return this.service.listDocuments(knowledgeBaseId);
  }

  @Post("documents")
  @UseInterceptors(FileInterceptor("file"))
  uploadDocument(
    @Param("kbId") knowledgeBaseId: string,
    @UploadedFile() file: Express.Multer.File
  ) {
    return this.service.uploadDocument(knowledgeBaseId, file);
  }

  @Get("documents/:documentId/chunks")
  listChunks(
    @Param("kbId") knowledgeBaseId: string,
    @Param("documentId") documentId: string
  ) {
    return this.service.listChunks(knowledgeBaseId, documentId);
  }

  @Post("chunks")
  createChunk(
    @Param("kbId") knowledgeBaseId: string,
    @Body() body: CreateChunkInput
  ) {
    return this.service.createManualChunk(knowledgeBaseId, body);
  }
}
