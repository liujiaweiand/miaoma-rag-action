/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../src/App";

const json = (body: unknown) =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve(body)
  } as Response);

const noContent = () =>
  Promise.resolve({
    ok: true,
    status: 204
  } as Response);

const errorJson = (status: number, body: unknown) =>
  Promise.resolve({
    ok: false,
    status,
    json: () => Promise.resolve(body)
  } as Response);

describe("App", () => {
  let serviceCalls: Array<Record<string, unknown>>;

  beforeEach(() => {
    window.history.pushState({}, "", "/knowledge-bases");
    serviceCalls = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);

        if (url.endsWith("/api/knowledge-bases")) {
          return json([
            {
              id: "kb-1",
              name: "miaoma",
              description: "学生成绩知识库",
              documentCount: 1,
              chunkCount: 2,
              createdAt: "2026-06-29T07:59:06.000Z",
              updatedAt: "2026-06-29T07:59:10.000Z"
            }
          ]);
        }

        if (url.endsWith("/documents")) {
          return json([
            {
              id: "doc-1",
              knowledgeBaseId: "kb-1",
              name: "student.csv",
              status: "completed",
              strategyName: "miaoma_init_version",
              chunkCount: 2,
              importType: "local-upload",
              createdAt: "2026-06-29T07:59:06.000Z",
              updatedAt: "2026-06-29T07:59:10.000Z"
            }
          ]);
        }

        if (url.endsWith("/documents/doc-1/chunks")) {
          return json([
            {
              id: "doc-1-0",
              knowledgeBaseId: "kb-1",
              documentId: "doc-1",
              chunkNo: 0,
              sourceName: "student.csv",
              content: "学生姓名: heyi\n成绩: 100",
              charCount: 24,
              createdAt: "2026-06-29T07:59:06.000Z",
              updatedAt: "2026-06-29T07:59:10.000Z"
            }
          ]);
        }

        if (url.endsWith("/retrieval/search")) {
          return json({
            query: "heyi 成绩是多少？",
            params: {
              query: "heyi 成绩是多少？",
              topK: 1,
              minScore: 0,
              denseWeight: 0.5,
              rewriteQuery: false,
              rerank: false,
              documentAggregation: true
            },
            results: [
              {
                chunkId: "doc-1-0",
                documentId: "doc-1",
                sourceName: "student.csv",
                content: "学生姓名: heyi\n成绩: 100",
                score: 0.99
              }
            ]
          });
        }

        if (url.endsWith("/chat/stream")) {
          const encoder = new TextEncoder();
          const stream = new ReadableStream({
            start(controller) {
              controller.enqueue(
                encoder.encode(
                  [
                    'event: delta\ndata: {"type":"delta","content":"heyi 的成绩是 "}',
                    'event: delta\ndata: {"type":"delta","content":"100。"}',
                    'event: sources\ndata: {"type":"sources","sources":[{"chunkId":"doc-1-0","documentId":"doc-1","sourceName":"student.csv","content":"学生姓名: heyi\\n成绩: 100","score":0.99}]}',
                    'event: done\ndata: {"type":"done"}'
                  ].join("\n\n") + "\n\n"
                )
              );
              controller.close();
            }
          });

          return Promise.resolve({
            ok: true,
            body: stream
          } as Response);
        }

        if (url.endsWith("/service-calls") && init?.method === "POST") {
          const serviceCall = {
            id: "svc-1",
            knowledgeBaseId: "kb-1",
            name: "学生成绩问答 API",
            description: "给业务系统调用",
            topK: 1,
            minScore: 0,
            denseWeight: 0.5,
            rewriteQuery: false,
            rerank: false,
            documentAggregation: true,
            apiKeys: [],
            createdAt: "2026-06-29T07:59:06.000Z",
            updatedAt: "2026-06-29T07:59:10.000Z"
          };
          serviceCalls = [serviceCall];
          return json(serviceCall);
        }

        if (url.endsWith("/service-calls")) {
          return json(serviceCalls);
        }

        if (url.endsWith("/service-calls/svc-1/api-keys")) {
          const apiKey = {
            id: "key-1",
            serviceCallId: "svc-1",
            name: "默认 API Key",
            key: "mk_test_key",
            creator: "heyi",
            createdAt: "2026-06-29T07:59:06.000Z",
            updatedAt: "2026-06-29T07:59:10.000Z"
          };
          serviceCalls = serviceCalls.map((serviceCall) => ({
            ...serviceCall,
            apiKeys: [apiKey]
          }));
          return json(apiKey);
        }

        return json([]);
      })
    );
  });

  it("keeps vertical scrolling inside the workspace viewport", async () => {
    render(<App />);

    expect(await screen.findByTestId("rag-console")).toHaveClass(
      "h-screen",
      "overflow-hidden"
    );
    expect(screen.getByTestId("workspace-scroll")).toHaveClass("overflow-y-auto");
  });

  it("deletes a knowledge base after confirmation and refreshes the list", async () => {
    const user = userEvent.setup();
    let knowledgeBases = [
      {
        id: "kb-1",
        name: "miaoma",
        description: "学生成绩知识库",
        documentCount: 1,
        chunkCount: 2,
        createdAt: "2026-06-29T07:59:06.000Z",
        updatedAt: "2026-06-29T07:59:10.000Z"
      }
    ];
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);

      if (url.endsWith("/api/knowledge-bases/kb-1") && init?.method === "DELETE") {
        knowledgeBases = [];
        return noContent();
      }
      if (url.endsWith("/api/knowledge-bases")) {
        return json(knowledgeBases);
      }
      return json([]);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<App />);
    await user.click(
      await screen.findByRole("button", { name: "删除知识库 miaoma" })
    );

    expect(screen.getByRole("heading", { name: "删除知识库" })).toBeInTheDocument();
    expect(screen.getByText(/1 个文档、2 个切片/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "确认删除" }));

    expect(await screen.findByText("没有找到匹配的知识库")).toBeInTheDocument();
    expect(screen.getByText("共 0 个知识库")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/knowledge-bases/kb-1",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("renders the five RAG workspaces and runs retrieval", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect((await screen.findAllByText("miaoma")).length).toBeGreaterThan(0);
    expect(screen.getByText("1 个文档")).toBeInTheDocument();
    expect(screen.getByText("2 个切片")).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: /文档管理/ }));
    expect(await screen.findByText("student.csv")).toBeInTheDocument();
    expect(screen.getByText("处理完成")).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: /切片管理/ }));
    expect(await screen.findByText(/学生姓名: heyi/)).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: /知识检索/ }));
    await user.clear(screen.getByLabelText("检索内容"));
    await user.type(screen.getByLabelText("检索内容"), "heyi 成绩是多少？");
    await user.click(screen.getByRole("button", { name: "开始检索" }));

    await waitFor(() => {
      expect(screen.getByText("相似度 0.99")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("link", { name: /知识问答/ }));
    expect(screen.getByText("Hi，我是知识问答助手")).toBeInTheDocument();
  });

  it("renders chat answers as a message list with sources on the side", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("link", { name: /知识问答/ }));
    await user.clear(screen.getByLabelText("问答内容"));
    await user.type(screen.getByLabelText("问答内容"), "heyi 成绩是多少？");
    await user.click(screen.getByRole("button", { name: "发送问题" }));

    expect(screen.queryByText("你")).not.toBeInTheDocument();
    expect(screen.getByText("heyi 成绩是多少？")).toBeInTheDocument();
    expect((await screen.findAllByText("知识问答助手")).length).toBeGreaterThan(0);
    expect(screen.getByText("heyi 的成绩是 100。")).toBeInTheDocument();
    expect(screen.getByText("引用来源")).toBeInTheDocument();
    expect(screen.getByText("student.csv")).toBeInTheDocument();
  });

  it("shows the ingestion failure reason after uploading a document", async () => {
    const user = userEvent.setup();
    window.history.pushState({}, "", "/knowledge-bases/kb-1/documents");

    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);

        if (url.endsWith("/api/knowledge-bases")) {
          return json([
            {
              id: "kb-1",
              name: "miaoma",
              description: "学生成绩知识库",
              documentCount: 0,
              chunkCount: 0,
              createdAt: "2026-06-29T07:59:06.000Z",
              updatedAt: "2026-06-29T07:59:10.000Z"
            }
          ]);
        }

        if (url.endsWith("/documents") && init?.method === "POST") {
          return json({
            id: "doc-1",
            knowledgeBaseId: "kb-1",
            name: "student.csv",
            status: "failed",
            strategyName: "miaoma_init_version",
            chunkCount: 0,
            importType: "local-upload",
            errorMessage: "嵌入模型服务不可用",
            createdAt: "2026-06-29T07:59:06.000Z",
            updatedAt: "2026-06-29T07:59:10.000Z"
          });
        }

        if (url.endsWith("/documents")) {
          return json([]);
        }

        return json([]);
      })
    );

    render(<App />);
    const fileInput = await screen.findByLabelText("上传文档");
    await user.upload(fileInput, new File(["姓名,成绩\nheyi,100"], "student.csv"));

    expect(await screen.findByRole("alert")).toHaveTextContent("嵌入模型服务不可用");
  });

  it("shows an HTTP upload error returned before document creation", async () => {
    const user = userEvent.setup();
    window.history.pushState({}, "", "/knowledge-bases/kb-1/documents");

    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);

        if (url.endsWith("/api/knowledge-bases")) {
          return json([
            {
              id: "kb-1",
              name: "miaoma",
              description: "学生成绩知识库",
              documentCount: 0,
              chunkCount: 0,
              createdAt: "2026-06-29T07:59:06.000Z",
              updatedAt: "2026-06-29T07:59:10.000Z"
            }
          ]);
        }

        if (url.endsWith("/documents") && init?.method === "POST") {
          return errorJson(400, { message: "首版仅支持 CSV/XLSX 表格知识" });
        }

        if (url.endsWith("/documents")) {
          return json([]);
        }

        return json([]);
      })
    );

    render(<App />);
    const fileInput = await screen.findByLabelText("上传文档");
    await user.upload(fileInput, new File(["plain text"], "invalid.csv"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "首版仅支持 CSV/XLSX 表格知识"
    );
  });

  it("creates a service call with an API key and shows API integration in a side panel", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("link", { name: /知识问答/ }));
    await user.click(screen.getByRole("button", { name: "创建服务调用" }));

    expect(await screen.findByRole("heading", { name: "创建服务调用" })).toBeInTheDocument();
    await user.clear(screen.getByLabelText("服务调用名称"));
    await user.type(screen.getByLabelText("服务调用名称"), "学生成绩问答 API");
    await user.clear(screen.getByLabelText("服务调用描述"));
    await user.type(screen.getByLabelText("服务调用描述"), "给业务系统调用");
    await user.click(screen.getByRole("button", { name: "创建 API Key" }));
    expect(screen.getByText("默认 API Key")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "确认创建" }));
    expect(await screen.findByText("学生成绩问答 API")).toBeInTheDocument();
    expect(screen.getByText("mk_test_key")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "API 调用" }));
    expect(await screen.findByRole("heading", { name: "API 调用" })).toBeInTheDocument();
    expect(screen.getByText("/api/service-calls/svc-1/chat/stream")).toBeInTheDocument();
    expect(screen.getByText("Authorization: Bearer mk_test_key")).toBeInTheDocument();
  });

  it("uses independent routes for knowledge bases, documents, chunks, retrieval, and chat", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("link", { name: /miaoma/ }));
    expect(window.location.pathname).toBe("/knowledge-bases/kb-1/documents");

    await user.click(await screen.findByRole("link", { name: /student.csv/ }));
    expect(window.location.pathname).toBe(
      "/knowledge-bases/kb-1/documents/doc-1/chunks"
    );

    await user.click(screen.getByRole("link", { name: /知识检索/ }));
    expect(window.location.pathname).toBe("/knowledge-bases/kb-1/retrieval");

    await user.click(screen.getByRole("link", { name: /知识问答/ }));
    expect(window.location.pathname).toBe("/knowledge-bases/kb-1/chat");
  });

  it("only highlights one sidebar route at a time", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("link", { name: /miaoma/ }));
    await user.click(await screen.findByRole("link", { name: /student.csv/ }));

    const activeLinks = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page");

    expect(activeLinks).toHaveLength(1);
    expect(activeLinks[0]).toHaveTextContent("切片管理");
  });

  it("polls document status while a document is still processing", async () => {
    const user = userEvent.setup();
    window.history.pushState({}, "", "/knowledge-bases");
    let documentFetchCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);

        if (url.endsWith("/api/knowledge-bases")) {
          return json([
            {
              id: "kb-1",
              name: "miaoma",
              description: "学生成绩知识库",
              documentCount: 1,
              chunkCount: 0,
              createdAt: "2026-06-29T07:59:06.000Z",
              updatedAt: "2026-06-29T07:59:10.000Z"
            }
          ]);
        }

        if (url.endsWith("/documents")) {
          documentFetchCount += 1;
          return json([
            {
              id: "doc-1",
              knowledgeBaseId: "kb-1",
              name: "student.csv",
              status: documentFetchCount <= 2 ? "processing" : "completed",
              strategyName: "miaoma_init_version",
              chunkCount: documentFetchCount <= 2 ? 0 : 2,
              importType: "local-upload",
              createdAt: "2026-06-29T07:59:06.000Z",
              updatedAt: "2026-06-29T07:59:10.000Z"
            }
          ]);
        }

        return json([]);
      })
    );

    render(<App />);
    await user.click(await screen.findByRole("link", { name: /miaoma/ }));

    expect(await screen.findByText("处理中")).toBeInTheDocument();

    await waitFor(
      () => {
      expect(screen.getByText("处理完成")).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
    expect(documentFetchCount).toBeGreaterThanOrEqual(2);
  });
});
