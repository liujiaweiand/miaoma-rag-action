/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { isUtf8 } from "node:buffer";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createChunkSchema } from "@miaoma/contracts";
import type { ChunkDto, CreateChunkInput } from "@miaoma/contracts";
import xlsx from "xlsx";

import { RagEngineService } from "../ai-engine/rag-engine.service.js";
import { createId } from "../common/ids.js";
import type { RagRepository } from "../storage/rag.repository.js";
import { RAG_REPOSITORY } from "../storage/storage.tokens.js";

const uploadDir = path.resolve(process.cwd(), ".data/uploads");
const utf8Decoder = new TextDecoder("utf-8");
const gb18030Decoder = new TextDecoder("gb18030");

const decodeCsvBuffer = (buffer: Buffer) => {
  const text = isUtf8(buffer)
    ? utf8Decoder.decode(buffer)
    : gb18030Decoder.decode(buffer);
  return text.replace(/^\uFEFF/, "");
};

@Injectable()
export class DocumentService {
  constructor(
    @Inject(RAG_REPOSITORY)
    private readonly repository: RagRepository,
    @Inject(RagEngineService)
    private readonly ragEngine: RagEngineService
  ) {}

  listDocuments(knowledgeBaseId: string) {
    return this.repository.listDocuments(knowledgeBaseId);
  }

  listChunks(knowledgeBaseId: string, documentId: string) {
    return this.repository.listChunks(knowledgeBaseId, documentId);
  }

  async uploadDocument(knowledgeBaseId: string, file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException("请上传 CSV 或 XLSX 文件");
    }

    const extension = path.extname(file.originalname).toLowerCase();
    if (![".csv", ".xlsx", ".xls"].includes(extension)) {
      throw new BadRequestException("首版仅支持 CSV/XLSX 表格知识");
    }

    await mkdir(uploadDir, { recursive: true });
    const document = await this.repository.createDocument({
      knowledgeBaseId,
      name: file.originalname,
      strategyName: "miaoma_init_version",
      importType: "local-upload"
    });

    await this.repository.updateDocumentStatus(document.id, "processing");

    try {
      const csvPath = await this.persistAsCsv(file, extension, document.id);
      const chunks = await this.ragEngine.ingestCsvFile({
        knowledgeBaseId,
        documentId: document.id,
        sourceName: file.originalname,
        filePath: csvPath
      });

      await this.repository.addChunks(chunks.map((chunk) => this.toChunkDto(chunk)));
      return this.repository.updateDocumentStatus(document.id, "completed", {
        chunkCount: chunks.length
      });
    } catch (error) {
      return this.repository.updateDocumentStatus(document.id, "failed", {
        errorMessage: error instanceof Error ? error.message : "文档入库失败"
      });
    }
  }

  async createManualChunk(knowledgeBaseId: string, input: CreateChunkInput) {
    const parsed = createChunkSchema.safeParse(input);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const document =
      parsed.data.documentId === undefined
        ? await this.repository.createDocument({
            knowledgeBaseId,
            name: parsed.data.sourceName,
            strategyName: "manual_chunk",
            importType: "manual"
          })
        : await this.repository.getDocument(parsed.data.documentId);
    const chunkNo = (await this.repository.listChunks(knowledgeBaseId, document.id)).length;
    const chunk = await this.ragEngine.addManualChunk({
      knowledgeBaseId,
      documentId: document.id,
      sourceName: parsed.data.sourceName,
      content: parsed.data.content,
      chunkNo
    });

    await this.repository.addChunks([this.toChunkDto(chunk)]);
    await this.repository.updateDocumentStatus(document.id, "completed", {
      chunkCount: chunkNo + 1
    });

    return chunk;
  }

  private async persistAsCsv(
    file: Express.Multer.File,
    extension: string,
    documentId: string
  ) {
    const csvPath = path.join(uploadDir, `${documentId}.csv`);

    if (extension === ".csv") {
      await writeFile(csvPath, decodeCsvBuffer(file.buffer), "utf8");
      return csvPath;
    }

    const workbook = xlsx.read(file.buffer, { type: "buffer" });
    const firstSheet = workbook.SheetNames[0];
    if (!firstSheet) {
      throw new BadRequestException("XLSX 文件没有工作表");
    }

    const sheet = workbook.Sheets[firstSheet];
    if (!sheet) {
      throw new BadRequestException("XLSX 工作表读取失败");
    }

    const csv = xlsx.utils.sheet_to_csv(sheet);
    await writeFile(csvPath, csv);
    return csvPath;
  }

  private toChunkDto(chunk: Omit<ChunkDto, "id"> & { id?: string }): ChunkDto {
    return {
      id: chunk.id ?? createId("chunk"),
      knowledgeBaseId: chunk.knowledgeBaseId,
      documentId: chunk.documentId,
      chunkNo: chunk.chunkNo,
      sourceName: chunk.sourceName,
      content: chunk.content,
      charCount: chunk.charCount,
      createdAt: chunk.createdAt,
      updatedAt: chunk.updatedAt
    };
  }
}
