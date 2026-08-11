/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BrowserRouter,
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams
} from "react-router-dom";
import {
  BookOpen,
  Bot,
  Braces,
  CheckCircle2,
  ChevronDown,
  Copy,
  Database,
  FileSpreadsheet,
  Grid2X2,
  History,
  KeyRound,
  Layers3,
  List,
  MessageSquareText,
  PanelRightOpen,
  Plus,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload
} from "lucide-react";
import type {
  ApiKeyDto,
  ChatStreamEvent,
  ChunkDto,
  DocumentDto,
  KnowledgeBaseDto,
  RetrievalResponse,
  RetrievalResult,
  ServiceCallDto
} from "@miaoma/contracts";
import { Badge } from "@miaoma/ui/badge";
import { Button } from "@miaoma/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@miaoma/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@miaoma/ui/dialog";
import { Input } from "@miaoma/ui/input";
import { Label } from "@miaoma/ui/label";
import { ScrollArea } from "@miaoma/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@miaoma/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from "@miaoma/ui/sheet";
import { Slider } from "@miaoma/ui/slider";
import { Switch } from "@miaoma/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@miaoma/ui/table";
import { Textarea } from "@miaoma/ui/textarea";
import { cn } from "@miaoma/ui/utils";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

type DraftApiKey = {
  id: string;
  name: string;
};

const getApiErrorMessage = async (response: Response) => {
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null && "message" in body) {
      const message = (body as { message?: unknown }).message;
      if (typeof message === "string" && message.trim()) {
        return message;
      }
      if (Array.isArray(message)) {
        const messages = message.filter((item): item is string => typeof item === "string");
        if (messages.length > 0) {
          return messages.join("；");
        }
      }
    }
  } catch {
    // Fall back to the HTTP status when the response does not have a JSON error body.
  }

  return `请求失败（${response.status}）`;
};

const apiJson = async <T,>(url: string, init?: RequestInit): Promise<T> => {
  const requestInit: RequestInit = { ...init };
  if (!(init?.body instanceof FormData)) {
    requestInit.headers = { "Content-Type": "application/json", ...init?.headers };
  }

  const response = await fetch(url, requestInit);
  if (!response.ok) {
    throw new Error(await getApiErrorMessage(response));
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
};

const formatTime = (value: string) =>
  new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));

const documentStatusText: Record<DocumentDto["status"], string> = {
  pending: "等待处理",
  processing: "处理中",
  completed: "处理完成",
  failed: "处理失败"
};

const DOCUMENT_STATUS_POLL_INTERVAL_MS = 2000;

const isDocumentInProgress = (document: DocumentDto) =>
  document.status === "pending" || document.status === "processing";

export function App() {
  return (
    <BrowserRouter>
      <RagConsole />
    </BrowserRouter>
  );
}

function RagConsole() {
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBaseDto[]>([]);
  const [documents, setDocuments] = useState<DocumentDto[]>([]);
  const [chunks, setChunks] = useState<ChunkDto[]>([]);
  const location = useLocation();
  const navigate = useNavigate();

  const routeKbId = location.pathname.match(/^\/knowledge-bases\/([^/]+)/)?.[1];
  const activeKbId = routeKbId ?? knowledgeBases[0]?.id ?? "";
  const activeKnowledgeBase = useMemo(
    () => knowledgeBases.find((item) => item.id === activeKbId) ?? knowledgeBases[0],
    [activeKbId, knowledgeBases]
  );

  const loadKnowledgeBases = async () => {
    const data = await apiJson<KnowledgeBaseDto[]>("/api/knowledge-bases");
    setKnowledgeBases(data);
    return data;
  };

  const loadDocuments = async (knowledgeBaseId = activeKnowledgeBase?.id) => {
    if (!knowledgeBaseId) {
      setDocuments([]);
      return [];
    }

    const data = await apiJson<DocumentDto[]>(
      `/api/knowledge-bases/${knowledgeBaseId}/documents`
    );
    setDocuments(data);
    return data;
  };

  const loadChunks = async (knowledgeBaseId: string, documentId: string) => {
    const data = await apiJson<ChunkDto[]>(
      `/api/knowledge-bases/${knowledgeBaseId}/documents/${documentId}/chunks`
    );
    setChunks(data);
    return data;
  };

  useEffect(() => {
    void loadKnowledgeBases();
  }, []);

  useEffect(() => {
    if (!activeKbId) {
      return;
    }
    void loadDocuments(activeKbId);
  }, [activeKbId]);

  const firstDocumentId = documents[0]?.id;
  const isDocumentsRoute = /\/documents$/.test(location.pathname);
  const isChunksRoute = location.pathname.endsWith("/chunks");
  const isRetrievalRoute = location.pathname.endsWith("/retrieval");
  const isChatRoute = location.pathname.endsWith("/chat");
  const isKnowledgeRoute = !isRetrievalRoute && !isChatRoute;
  const pageMeta = isChunksRoute
    ? { title: "切片管理", description: "查看与维护文档解析后的知识切片" }
    : isDocumentsRoute
      ? { title: "文档管理", description: "上传文档并跟踪解析与入库状态" }
      : isRetrievalRoute
        ? { title: "知识检索", description: "调试检索参数并验证知识命中效果" }
        : isChatRoute
          ? { title: "知识问答", description: "基于知识库进行可追溯的智能问答" }
          : { title: "知识库", description: "集中管理业务知识、文档与切片" };

  const documentsPath = activeKbId
    ? `/knowledge-bases/${activeKbId}/documents`
    : "/knowledge-bases";
  const chunksPath =
    activeKbId && firstDocumentId
      ? `/knowledge-bases/${activeKbId}/documents/${firstDocumentId}/chunks`
      : documentsPath;

  return (
    <main
      data-testid="rag-console"
      className="grid h-screen grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-background text-foreground"
    >
      <header className="grid h-[72px] grid-cols-[244px_minmax(0,1fr)] border-b bg-card max-lg:grid-cols-1">
        <div className="flex items-center gap-3 border-r px-6 max-lg:hidden">
          <div className="brand-mark">
            <Database className="size-5" />
          </div>
          <div>
            <div className="text-[15px] font-semibold tracking-tight">Miaoma RAG</div>
            <div className="mt-0.5 text-xs text-muted-foreground">智能知识工作台</div>
          </div>
        </div>
        <div className="flex min-w-0 items-center justify-between gap-5 px-7 max-sm:px-4">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold tracking-tight">{pageMeta.title}</h1>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {pageMeta.description}
            </p>
          </div>
          {activeKnowledgeBase && (
            <div className="flex shrink-0 items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              当前知识库
              <span className="max-w-32 truncate font-medium text-foreground">
                {activeKnowledgeBase.name}
              </span>
            </div>
          )}
        </div>
      </header>

      <section className="grid min-h-0 grid-cols-[244px_minmax(0,1fr)] overflow-hidden bg-background max-lg:grid-cols-1 max-lg:grid-rows-[auto_minmax(0,1fr)]">
        <aside className="flex min-h-0 flex-col overflow-hidden border-r bg-card px-4 py-6 max-lg:block max-lg:overflow-x-auto max-lg:border-r-0 max-lg:border-b max-lg:px-4 max-lg:py-2">
          <nav className="grid min-h-0 flex-1 content-start gap-6 overflow-y-auto max-lg:flex max-lg:w-max max-lg:items-center max-lg:gap-1 max-lg:overflow-visible">
            <div className="grid gap-1.5 max-lg:contents">
              <div className="nav-section-label max-lg:hidden">知识管理</div>
              <Link
                to="/knowledge-bases"
                aria-current={location.pathname === "/knowledge-bases" ? "page" : undefined}
                className={cn("sidebar-nav-item", isKnowledgeRoute && "sidebar-nav-item-active")}
              >
                <Database className="size-[18px]" />
                <span>知识库</span>
                <ChevronDown className="ml-auto size-4 opacity-45" />
              </Link>
              <div className="ml-[18px] grid gap-1 border-l pl-3 max-lg:contents">
                <Link
                  to={documentsPath}
                  aria-disabled={!activeKbId}
                  aria-current={isDocumentsRoute ? "page" : undefined}
                  className={cn(
                    "sidebar-subnav-item",
                    isDocumentsRoute && "sidebar-subnav-item-active",
                    !activeKbId && "pointer-events-none opacity-45"
                  )}
                >
                  <FileSpreadsheet className="size-4" />
                  文档管理
                </Link>
                <Link
                  to={chunksPath}
                  aria-disabled={!activeKbId}
                  aria-current={isChunksRoute ? "page" : undefined}
                  className={cn(
                    "sidebar-subnav-item",
                    isChunksRoute && "sidebar-subnav-item-active",
                    !activeKbId && "pointer-events-none opacity-45"
                  )}
                >
                  <Layers3 className="size-4" />
                  切片管理
                </Link>
              </div>
            </div>

            <div className="grid gap-1.5 max-lg:contents">
              <div className="nav-section-label max-lg:hidden">智能应用</div>
              <NavLink
                to={activeKbId ? `/knowledge-bases/${activeKbId}/retrieval` : "/knowledge-bases"}
                aria-disabled={!activeKbId}
                className={cn(
                  "sidebar-nav-item",
                  isRetrievalRoute && "sidebar-nav-item-active",
                  !activeKbId && "pointer-events-none opacity-45"
                )}
              >
                <Search className="size-[18px]" />
                知识检索
              </NavLink>
              <NavLink
                to={activeKbId ? `/knowledge-bases/${activeKbId}/chat` : "/knowledge-bases"}
                aria-disabled={!activeKbId}
                className={cn(
                  "sidebar-nav-item",
                  isChatRoute && "sidebar-nav-item-active",
                  !activeKbId && "pointer-events-none opacity-45"
                )}
              >
                <MessageSquareText className="size-[18px]" />
                知识问答
              </NavLink>
            </div>
          </nav>

          <div className="knowledge-summary mt-auto shrink-0 max-lg:hidden">
            <div className="mb-3 flex items-center gap-2">
              <div className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
                <Database className="size-4" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-foreground">
                  {activeKnowledgeBase?.name ?? "未选择知识库"}
                </div>
                <div className="text-[11px] text-muted-foreground">当前工作空间</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-background/80 p-2.5">
                <div className="text-sm font-semibold text-foreground">
                  {activeKnowledgeBase?.documentCount ?? 0}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">文档</div>
              </div>
              <div className="rounded-lg bg-background/80 p-2.5">
                <div className="text-sm font-semibold text-foreground">
                  {activeKnowledgeBase?.chunkCount ?? 0}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">切片</div>
              </div>
            </div>
            <div className="sr-only">
              {activeKnowledgeBase?.documentCount ?? 0} 个文档，
              {activeKnowledgeBase?.chunkCount ?? 0} 个切片
            </div>
          </div>
        </aside>

        <section
          data-testid="workspace-scroll"
          className="workspace-surface min-h-0 min-w-0 overflow-y-auto p-7 max-sm:p-4 xl:p-8"
        >
          <Routes>
            <Route path="/" element={<Navigate to="/knowledge-bases" replace />} />
            <Route
              path="/knowledge-bases"
              element={
                <KnowledgeRoute
                  knowledgeBases={knowledgeBases}
                  onReload={loadKnowledgeBases}
                  onCreated={(kbId) => navigate(`/knowledge-bases/${kbId}/documents`)}
                />
              }
            />
            <Route
              path="/knowledge-bases/:kbId/documents"
              element={
                <DocumentsRoute
                  documents={documents}
                  onReloadKnowledgeBases={loadKnowledgeBases}
                  onReloadDocuments={loadDocuments}
                />
              }
            />
            <Route
              path="/knowledge-bases/:kbId/documents/:documentId/chunks"
              element={
                <ChunksRoute
                  documents={documents}
                  chunks={chunks}
                  onReloadDocuments={loadDocuments}
                  onReloadChunks={loadChunks}
                />
              }
            />
            <Route path="/knowledge-bases/:kbId/retrieval" element={<RetrievalRoute />} />
            <Route path="/knowledge-bases/:kbId/chat" element={<ChatRoute />} />
          </Routes>
        </section>
      </section>
    </main>
  );
}

function KnowledgeRoute({
  knowledgeBases,
  onReload,
  onCreated
}: {
  knowledgeBases: KnowledgeBaseDto[];
  onReload: () => Promise<KnowledgeBaseDto[]>;
  onCreated: (kbId: string) => void;
}) {
  const [keyword, setKeyword] = useState("");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("miaoma");
  const [description, setDescription] = useState("学生成绩知识库");
  const [deleteTarget, setDeleteTarget] = useState<KnowledgeBaseDto>();
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const filtered = knowledgeBases.filter((item) =>
    item.name.toLowerCase().includes(keyword.toLowerCase())
  );

  const createKnowledgeBase = async () => {
    const created = await apiJson<KnowledgeBaseDto>("/api/knowledge-bases", {
      method: "POST",
      body: JSON.stringify({ name, description })
    });
    await onReload();
    setOpen(false);
    onCreated(created.id);
  };

  const deleteKnowledgeBase = async () => {
    if (!deleteTarget || isDeleting) {
      return;
    }

    setIsDeleting(true);
    setDeleteError("");
    try {
      await apiJson<void>(`/api/knowledge-bases/${deleteTarget.id}`, {
        method: "DELETE"
      });
      await onReload();
      setDeleteTarget(undefined);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "删除知识库失败");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="grid gap-6">
      <div className="toolbar-panel flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          <div className="inline-flex h-10 items-center rounded-lg bg-muted/70 p-1 text-sm">
            <span className="flex h-8 items-center rounded-md bg-card px-3 font-medium text-foreground shadow-xs">
              全部
            </span>
            <span className="px-3 text-muted-foreground">表格知识</span>
          </div>
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="搜索知识库名称"
              aria-label="搜索知识库名称"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
            />
          </div>
          <span className="text-xs text-muted-foreground">
            共 {knowledgeBases.length} 个知识库
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button type="button">
                <Plus className="size-4" />
                创建知识库
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>创建知识库</DialogTitle>
                <DialogDescription>首版用于 CSV/XLSX 表格知识检索与问答。</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="kb-name">知识库名称</Label>
                  <Input id="kb-name" value={name} onChange={(event) => setName(event.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="kb-description">描述</Label>
                  <Textarea
                    id="kb-description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  取消
                </Button>
                <Button type="button" onClick={() => void createKnowledgeBase()}>
                  创建
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-3">
        {filtered.map((item) => (
          <div key={item.id} className="group relative rounded-xl">
            <Link
              to={`/knowledge-bases/${item.id}/documents`}
              className="block rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/35"
            >
              <Card className="knowledge-card h-full gap-0 overflow-hidden py-0">
                <CardHeader className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-3 px-5 pt-5 pr-16">
                  <div className="knowledge-icon">
                    <Database className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <CardTitle className="truncate text-base transition-colors group-hover:text-primary">
                      {item.name}
                    </CardTitle>
                    <CardDescription className="mt-1 truncate text-xs">知识库 ID：{item.id}</CardDescription>
                  </div>
                </CardHeader>
                <CardContent className="px-5 pt-4 pb-5">
                  <div className="grid grid-cols-[52px_minmax(0,1fr)] gap-y-2 text-sm leading-5">
                    <span className="text-muted-foreground">描述</span>
                    <span className="truncate text-foreground/80">
                      {item.description ?? "未填写描述"}
                    </span>
                    <span className="text-muted-foreground">更新</span>
                    <span className="truncate text-foreground/80">{formatTime(item.updatedAt)}</span>
                  </div>
                  <div className="mt-5 flex items-center gap-3 border-t pt-4 text-xs">
                    <Badge tone="neutral">标准版</Badge>
                    <span className="font-medium text-primary">基础问答</span>
                    <span className="ml-auto text-muted-foreground">
                      {item.documentCount} 个文档
                    </span>
                    <span className="text-muted-foreground">·</span>
                    <span className="text-muted-foreground">{item.chunkCount} 个切片</span>
                  </div>
                </CardContent>
              </Card>
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-4 right-4 z-10 size-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              aria-label={`删除知识库 ${item.name}`}
              title="删除知识库"
              onClick={() => {
                setDeleteError("");
                setDeleteTarget(item);
              }}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full grid min-h-60 place-items-center rounded-xl border border-dashed bg-card text-sm text-muted-foreground">
            没有找到匹配的知识库
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !isDeleting) {
            setDeleteTarget(undefined);
            setDeleteError("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>删除知识库</DialogTitle>
            <DialogDescription>
              确认删除“{deleteTarget?.name}”？其中的 {deleteTarget?.documentCount ?? 0} 个文档、
              {deleteTarget?.chunkCount ?? 0} 个切片及服务调用将一并删除，此操作不可撤销。
            </DialogDescription>
          </DialogHeader>
          {deleteError && (
            <p role="alert" className="text-sm text-destructive">
              {deleteError}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isDeleting}
              onClick={() => setDeleteTarget(undefined)}
            >
              取消
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={() => void deleteKnowledgeBase()}
            >
              <Trash2 className="size-4" />
              {isDeleting ? "删除中..." : "确认删除"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DocumentsRoute({
  documents,
  onReloadKnowledgeBases,
  onReloadDocuments
}: {
  documents: DocumentDto[];
  onReloadKnowledgeBases: () => Promise<KnowledgeBaseDto[]>;
  onReloadDocuments: (knowledgeBaseId?: string) => Promise<DocumentDto[]>;
}) {
  const { kbId = "" } = useParams();
  const [keyword, setKeyword] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (kbId) {
      void onReloadDocuments(kbId);
    }
  }, [kbId]);

  useEffect(() => {
    if (!kbId || !documents.some(isDocumentInProgress)) {
      return;
    }

    const timer = window.setTimeout(() => {
      void onReloadDocuments(kbId);
    }, DOCUMENT_STATUS_POLL_INTERVAL_MS);

    return () => window.clearTimeout(timer);
  }, [documents, kbId, onReloadDocuments]);

  const uploadFile = async (file: File | undefined) => {
    if (!kbId || !file || isUploading) {
      return;
    }

    setUploadError(null);
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const document = await apiJson<DocumentDto>(`/api/knowledge-bases/${kbId}/documents`, {
        method: "POST",
        body: formData
      });

      await onReloadDocuments(kbId);
      await onReloadKnowledgeBases();

      if (document.status === "failed") {
        setUploadError(
          document.errorMessage ?? `文档“${file.name}”处理失败，请检查文件内容后重试。`
        );
      }
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "文档上传失败，请稍后重试。");
    } finally {
      setIsUploading(false);
    }
  };

  const filtered = documents.filter((document) =>
    document.name.toLowerCase().includes(keyword.toLowerCase())
  );

  return (
    <div className="grid gap-6">
      <div className="toolbar-panel flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="搜索文档名称"
              aria-label="搜索文档名称"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
            />
          </div>
          <span className="text-xs text-muted-foreground">共 {documents.length} 个文档</span>
        </div>
        <Button asChild type="button">
          <label className={isUploading ? "pointer-events-none opacity-50" : undefined}>
            <Upload className="size-4" />
            {isUploading ? "上传中..." : "上传文档"}
            <input
              className="hidden"
              type="file"
              accept=".csv,.xlsx,.xls"
              disabled={isUploading}
              onChange={(event) => {
                void uploadFile(event.target.files?.[0]);
                event.currentTarget.value = "";
              }}
            />
          </label>
        </Button>
      </div>

      {uploadError && (
        <div
          role="alert"
          className="border border-destructive/25 bg-red-50 px-4 py-3 text-sm text-destructive"
        >
          文档上传失败：{uploadError}
        </div>
      )}

      <Card className="overflow-hidden rounded-xl py-0 shadow-none">
        <Table>
          <TableHeader className="bg-muted/45">
            <TableRow>
              <TableHead>文档名称 / ID</TableHead>
              <TableHead>文档状态</TableHead>
              <TableHead>处理策略</TableHead>
              <TableHead>切片数</TableHead>
              <TableHead>导入方式</TableHead>
              <TableHead>更新时间</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((document) => (
              <TableRow key={document.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="grid size-10 place-items-center rounded-md bg-emerald-50 text-emerald-600">
                      <FileSpreadsheet className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <Link
                        className="font-medium text-foreground hover:text-primary"
                        to={`/knowledge-bases/${kbId}/documents/${document.id}/chunks`}
                      >
                        {document.name}
                      </Link>
                      <div className="mt-1 truncate text-xs text-muted-foreground">
                        {document.id}
                      </div>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge
                    variant={document.status === "failed" ? "destructive" : undefined}
                    tone={document.status === "completed" ? "success" : "warning"}
                  >
                    {document.status === "completed" && <CheckCircle2 className="size-3" />}
                    {documentStatusText[document.status]}
                  </Badge>
                  {document.status === "failed" && document.errorMessage && (
                    <p className="mt-1 max-w-xs break-words text-xs text-destructive">
                      {document.errorMessage}
                    </p>
                  )}
                </TableCell>
                <TableCell className="max-w-48 truncate">{document.strategyName}</TableCell>
                <TableCell>{document.chunkCount}</TableCell>
                <TableCell>{document.importType === "local-upload" ? "本地上传" : "手动新增"}</TableCell>
                <TableCell>{formatTime(document.updatedAt)}</TableCell>
                <TableCell className="text-right">
                  <Button variant="link" asChild>
                    <Link to={`/knowledge-bases/${kbId}/documents/${document.id}/chunks`}>
                      切片详情
                    </Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

function ChunksRoute({
  documents,
  chunks,
  onReloadDocuments,
  onReloadChunks
}: {
  documents: DocumentDto[];
  chunks: ChunkDto[];
  onReloadDocuments: (knowledgeBaseId?: string) => Promise<DocumentDto[]>;
  onReloadChunks: (knowledgeBaseId: string, documentId: string) => Promise<ChunkDto[]>;
}) {
  const { kbId = "", documentId = "" } = useParams();
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState("");
  const [cardView, setCardView] = useState(true);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualContent, setManualContent] = useState("学生姓名: heyi\n成绩: 100");

  useEffect(() => {
    if (!kbId) {
      return;
    }
    void onReloadDocuments(kbId);
  }, [kbId]);

  useEffect(() => {
    if (kbId && documentId) {
      void onReloadChunks(kbId, documentId);
    }
  }, [kbId, documentId]);

  const filtered = chunks.filter((chunk) =>
    chunk.id.toLowerCase().includes(keyword.toLowerCase())
  );

  const createManualChunk = async () => {
    if (!kbId || !manualContent.trim()) {
      return;
    }

    await apiJson<ChunkDto>(`/api/knowledge-bases/${kbId}/chunks`, {
      method: "POST",
      body: JSON.stringify({
        documentId,
        sourceName: "manual",
        content: manualContent
      })
    });
    await onReloadChunks(kbId, documentId);
    setManualOpen(false);
  };

  return (
    <div className="grid gap-6">
      <div className="toolbar-panel flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Dialog open={manualOpen} onOpenChange={setManualOpen}>
            <DialogTrigger asChild>
              <Button type="button" variant="outline">
                <Plus className="size-4" />
                新增切片
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>新增切片</DialogTitle>
                <DialogDescription>手动补充结构化文本，同样写入 pgvector。</DialogDescription>
              </DialogHeader>
              <Textarea
                minLength={1}
                value={manualContent}
                onChange={(event) => setManualContent(event.target.value)}
                className="min-h-40"
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setManualOpen(false)}>
                  取消
                </Button>
                <Button type="button" onClick={() => void createManualChunk()}>
                  保存
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <span className="text-xs text-muted-foreground">共 {chunks.length} 个切片</span>
        </div>
        <div className="flex w-full flex-wrap items-center justify-end gap-3 lg:w-auto">
          <Select
            value={documentId}
            onValueChange={(nextDocumentId) =>
              navigate(`/knowledge-bases/${kbId}/documents/${nextDocumentId}/chunks`)
            }
          >
            <SelectTrigger className="w-56">
              <SelectValue placeholder="全部文档" />
            </SelectTrigger>
            <SelectContent>
              {documents.map((document) => (
                <SelectItem key={document.id} value={document.id}>
                  {document.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="relative w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="搜索切片 ID"
              aria-label="搜索切片 ID"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
            />
          </div>
          <div className="flex rounded-lg border bg-card p-1">
            <Button
              type="button"
              variant={cardView ? "secondary" : "ghost"}
              size="icon"
              onClick={() => setCardView(true)}
              aria-label="卡片视图"
            >
              <Grid2X2 className="size-4" />
            </Button>
            <Button
              type="button"
              variant={cardView ? "ghost" : "secondary"}
              size="icon"
              onClick={() => setCardView(false)}
              aria-label="表格视图"
            >
              <List className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      {cardView ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {filtered.map((chunk) => (
            <Card key={chunk.id} className="rounded-xl py-5 shadow-none">
              <CardHeader className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-5">
                <Badge>#{chunk.chunkNo + 1}</Badge>
                <CardTitle className="truncate text-base">{chunk.id}</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-5 px-5">
                <pre className="min-h-24 rounded-md bg-muted/60 p-3 text-sm leading-6">
                  {chunk.content}
                </pre>
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                  <span>{chunk.sourceName}</span>
                  <span>字符 {chunk.charCount}</span>
                  <span>更新于 {formatTime(chunk.updatedAt)}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden rounded-xl py-0 shadow-none">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>切片 ID</TableHead>
                <TableHead>来源</TableHead>
                <TableHead>字符</TableHead>
                <TableHead>更新时间</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((chunk) => (
                <TableRow key={chunk.id}>
                  <TableCell>{chunk.id}</TableCell>
                  <TableCell>{chunk.sourceName}</TableCell>
                  <TableCell>{chunk.charCount}</TableCell>
                  <TableCell>{formatTime(chunk.updatedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}

function RetrievalRoute() {
  const { kbId = "" } = useParams();
  const [query, setQuery] = useState("heyi 成绩是多少？");
  const [topK, setTopK] = useState(10);
  const [minScore, setMinScore] = useState(0);
  const [rerank, setRerank] = useState(false);
  const [retrieval, setRetrieval] = useState<RetrievalResponse | null>(null);

  const runRetrieval = async () => {
    if (!kbId) {
      return;
    }
    const data = await apiJson<RetrievalResponse>(
      `/api/knowledge-bases/${kbId}/retrieval/search`,
      {
        method: "POST",
        body: JSON.stringify({
          query,
          topK,
          minScore,
          rerank,
          denseWeight: 0.5,
          rewriteQuery: false,
          documentAggregation: true
        })
      }
    );
    setRetrieval(data);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      <RetrievalParamsCard
        title="检索参数"
        topK={topK}
        minScore={minScore}
        rerank={rerank}
        onTopKChange={setTopK}
        onMinScoreChange={setMinScore}
        onRerankChange={setRerank}
      />
      <section className="grid content-start gap-5">
        <div className="search-composer mx-auto grid w-full max-w-3xl grid-cols-[1fr_auto] gap-2 p-3">
          <Label className="sr-only" htmlFor="retrieval-query">
            检索内容
          </Label>
          <Input
            id="retrieval-query"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="输入想要检索的内容"
          />
          <Button type="button" size="icon" onClick={() => void runRetrieval()} aria-label="开始检索">
            <Search className="size-4" />
          </Button>
        </div>
        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <History className="size-4" />
          检索历史
        </div>
        <ResultList results={retrieval?.results ?? []} />
      </section>
    </div>
  );
}

function RetrievalParamsCard({
  title,
  topK,
  minScore,
  rerank,
  onTopKChange,
  onMinScoreChange,
  onRerankChange
}: {
  title: string;
  topK: number;
  minScore: number;
  rerank: boolean;
  onTopKChange: (value: number) => void;
  onMinScoreChange: (value: number) => void;
  onRerankChange: (value: boolean) => void;
}) {
  return (
    <Card className="h-fit py-5">
      <CardHeader className="px-5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="size-5 text-primary" />
          <CardTitle>{title}</CardTitle>
        </div>
        <CardDescription>调整检索参数，预览知识库命中效果</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-5 px-5">
        <div className="grid gap-3">
          <div className="flex items-center justify-between">
            <Label>结果返回数量</Label>
            <Input
              className="w-20 text-center"
              type="number"
              min={1}
              max={50}
              value={topK}
              onChange={(event) => onTopKChange(Number(event.target.value))}
            />
          </div>
          <Slider min={1} max={50} step={1} value={[topK]} onValueChange={([value]) => onTopKChange(value ?? topK)} />
        </div>
        <div className="grid gap-3">
          <div className="flex items-center justify-between">
            <Label>最低相似度</Label>
            <Input className="w-20 text-center" value={minScore.toFixed(2)} readOnly />
          </div>
          <Slider
            min={0}
            max={1}
            step={0.01}
            value={[minScore]}
            onValueChange={([value]) => onMinScoreChange(value ?? minScore)}
          />
        </div>
        <div className="flex items-center justify-between rounded-md border p-3">
          <Label htmlFor={`${title}-rerank`}>重排模型</Label>
          <Switch id={`${title}-rerank`} checked={rerank} onCheckedChange={onRerankChange} />
        </div>
        <div className="grid gap-2">
          <Label>Dense Weight</Label>
          <Input value="0.50" readOnly />
        </div>
      </CardContent>
    </Card>
  );
}

function ResultList({ results }: { results: RetrievalResult[] }) {
  if (results.length === 0) {
    return (
      <Card className="mx-auto w-full max-w-3xl py-10 text-center text-sm text-muted-foreground">
        暂无检索结果
      </Card>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-3">
      {results.map((result) => (
        <Card key={result.chunkId} className="py-5">
          <CardHeader className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-5">
            <Badge tone="info">相似度 {result.score}</Badge>
            <CardTitle className="truncate text-base">{result.sourceName}</CardTitle>
          </CardHeader>
          <CardContent className="px-5">
            <pre className="rounded-md bg-muted/60 p-3 text-sm leading-6">{result.content}</pre>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function ChatRoute() {
  const { kbId = "" } = useParams();
  const [message, setMessage] = useState("heyi 成绩是多少？");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sources, setSources] = useState<RetrievalResult[]>([]);
  const [serviceCalls, setServiceCalls] = useState<ServiceCallDto[]>([]);
  const [topK, setTopK] = useState(10);
  const [minScore, setMinScore] = useState(0);
  const [rerank, setRerank] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [createServiceOpen, setCreateServiceOpen] = useState(false);
  const [apiSheetOpen, setApiSheetOpen] = useState(false);
  const [serviceName, setServiceName] = useState("学生成绩问答 API");
  const [serviceDescription, setServiceDescription] = useState("给业务系统调用");
  const [draftApiKeys, setDraftApiKeys] = useState<DraftApiKey[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const primaryServiceCall = serviceCalls[0];

  const loadServiceCalls = async () => {
    if (!kbId) {
      setServiceCalls([]);
      return [];
    }
    const data = await apiJson<ServiceCallDto[]>(
      `/api/knowledge-bases/${kbId}/service-calls`
    );
    setServiceCalls(data);
    return data;
  };

  useEffect(() => {
    void loadServiceCalls();
  }, [kbId]);

  const stopStreaming = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const addDraftApiKey = () => {
    setDraftApiKeys((current) =>
      current.length > 0
        ? current
        : [{ id: `draft-${Date.now()}`, name: "默认 API Key" }]
    );
  };

  const createServiceCall = async () => {
    if (!kbId || !serviceName.trim()) {
      return;
    }

    const serviceCall = await apiJson<ServiceCallDto>(
      `/api/knowledge-bases/${kbId}/service-calls`,
      {
        method: "POST",
        body: JSON.stringify({
          name: serviceName,
          description: serviceDescription,
          topK,
          minScore,
          rerank,
          denseWeight: 0.5,
          rewriteQuery: false,
          documentAggregation: true
        })
      }
    );

    const apiKeys: ApiKeyDto[] = [];
    for (const draftApiKey of draftApiKeys) {
      const apiKey = await apiJson<ApiKeyDto>(
        `/api/knowledge-bases/${kbId}/service-calls/${serviceCall.id}/api-keys`,
        {
          method: "POST",
          body: JSON.stringify({ name: draftApiKey.name })
        }
      );
      apiKeys.push(apiKey);
    }

    const nextServiceCalls = await loadServiceCalls();
    if (!nextServiceCalls.some((item) => item.id === serviceCall.id)) {
      setServiceCalls([{ ...serviceCall, apiKeys }, ...nextServiceCalls]);
    }
    setCreateServiceOpen(false);
    setDraftApiKeys([]);
  };

  const streamChat = async () => {
    const question = message.trim();
    if (!kbId || streaming || !question) {
      return;
    }

    const startedAt = Date.now();
    const assistantMessageId = `assistant-${startedAt}`;
    setMessages((current) => [
      ...current,
      { id: `user-${startedAt}`, role: "user", content: question },
      { id: assistantMessageId, role: "assistant", content: "" }
    ]);
    setSources([]);
    setMessage("");
    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(`/api/knowledge-bases/${kbId}/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: question,
          query: question,
          topK,
          minScore,
          rerank,
          denseWeight: 0.5,
          rewriteQuery: false,
          documentAggregation: true
        }),
        signal: controller.signal
      });
      const reader = response.body?.getReader();
      if (!reader) {
        return;
      }

      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";
        for (const event of events) {
          const dataLine = event.split("\n").find((item) => item.startsWith("data: "));
          if (!dataLine) {
            continue;
          }
          const payload = JSON.parse(dataLine.slice(6)) as ChatStreamEvent;
          if (payload.type === "delta") {
            setMessages((current) =>
              current.map((item) =>
                item.id === assistantMessageId
                  ? { ...item, content: `${item.content}${payload.content}` }
                  : item
              )
            );
          }
          if (payload.type === "sources") {
            setSources(payload.sources);
          }
          if (payload.type === "error") {
            setMessages((current) =>
              current.map((item) =>
                item.id === assistantMessageId
                  ? { ...item, content: payload.message }
                  : item
              )
            );
          }
        }
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
    }
  };

  return (
    <div className="grid h-full min-h-[560px] items-start gap-5 xl:grid-cols-[320px_minmax(0,1fr)_360px]">
      <div className="grid min-h-0 content-start gap-5 overflow-y-auto pr-1">
        <RetrievalParamsCard
          title="模型回答参数"
          topK={topK}
          minScore={minScore}
          rerank={rerank}
          onTopKChange={setTopK}
          onMinScoreChange={setMinScore}
          onRerankChange={setRerank}
        />
        <Card className="py-5">
          <CardHeader className="px-5">
            <CardTitle className="flex items-center gap-2 text-base">
              <Braces className="size-4 text-primary" />
              服务调用
            </CardTitle>
            <CardDescription>发布当前问答参数，使用 API Key 接入业务系统</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 px-5">
            <div className="grid grid-cols-2 gap-3">
              <Button
                type="button"
                className="justify-center"
                onClick={() => setCreateServiceOpen(true)}
              >
                <Braces className="size-4" />
                创建服务调用
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={!primaryServiceCall}
                onClick={() => setApiSheetOpen(true)}
              >
                <PanelRightOpen className="size-4" />
                API 调用
              </Button>
            </div>
            <ServiceCallList serviceCalls={serviceCalls} />
          </CardContent>
        </Card>
      </div>

      <section className="grid h-full min-h-0 grid-rows-[minmax(0,1fr)_auto] overflow-hidden rounded-xl border bg-[#fbfbfe] shadow-[0_1px_2px_rgba(35,38,65,0.03)]">
        <ScrollArea className="min-h-0 px-5 py-6">
          <div className="mx-auto grid w-full max-w-3xl content-start gap-4">
            <ChatBubble
              message={{
                id: "welcome",
                role: "assistant",
                content: "Hi，我是知识问答助手"
              }}
            />
            {messages.map((item) => (
              <ChatBubble key={item.id} message={item} />
            ))}
          </div>
        </ScrollArea>

        <div className="px-6 pt-3 pb-5">
          <div className="search-composer mx-auto flex w-full items-end gap-2 px-3 py-2">
            <Textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              aria-label="问答内容"
              maxLength={8000}
              rows={1}
              placeholder="我可以阅读知识库的资料并使用自然语言回答你的问题"
              className="max-h-24 min-h-10 flex-1 resize-none border-0 bg-transparent px-2 py-2 shadow-none focus-visible:ring-0"
            />
            <span className="shrink-0 pb-2 text-[11px] text-muted-foreground">
              {message.length}/8000
            </span>
            {streaming && (
              <Button type="button" variant="secondary" size="sm" onClick={stopStreaming}>
                停止
              </Button>
            )}
            <Button
              type="button"
              size="icon"
              className="size-8 rounded-full"
              onClick={() => void streamChat()}
              disabled={streaming}
              aria-label="发送问题"
            >
              <Send className="size-3.5" />
            </Button>
          </div>
        </div>
      </section>

      <SourcesPanel sources={sources} />
      <CreateServiceCallDialog
        open={createServiceOpen}
        serviceName={serviceName}
        serviceDescription={serviceDescription}
        draftApiKeys={draftApiKeys}
        onOpenChange={setCreateServiceOpen}
        onServiceNameChange={setServiceName}
        onServiceDescriptionChange={setServiceDescription}
        onCreateApiKey={addDraftApiKey}
        onConfirm={() => void createServiceCall()}
      />
      <ApiCallSheet
        open={apiSheetOpen}
        serviceCall={primaryServiceCall}
        onOpenChange={setApiSheetOpen}
      />
    </div>
  );
}

function ServiceCallList({ serviceCalls }: { serviceCalls: ServiceCallDto[] }) {
  if (serviceCalls.length === 0) {
    return (
      <div className="rounded-md border border-dashed p-4 text-sm leading-6 text-muted-foreground">
        暂无服务调用，创建后可生成 API Key 并对外提供问答接口。
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      {serviceCalls.map((serviceCall) => (
        <div key={serviceCall.id} className="grid gap-3 rounded-md border bg-background p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{serviceCall.name}</div>
              <div className="mt-1 truncate text-xs text-muted-foreground">
                {serviceCall.description ?? serviceCall.id}
              </div>
            </div>
            <Badge tone="info">{serviceCall.topK} topK</Badge>
          </div>
          {serviceCall.apiKeys.length === 0 ? (
            <div className="text-xs text-muted-foreground">暂未创建 API Key</div>
          ) : (
            <div className="grid gap-2">
              {serviceCall.apiKeys.map((apiKey) => (
                <code
                  key={apiKey.id}
                  className="truncate rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground"
                >
                  {apiKey.key}
                </code>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function CreateServiceCallDialog({
  open,
  serviceName,
  serviceDescription,
  draftApiKeys,
  onOpenChange,
  onServiceNameChange,
  onServiceDescriptionChange,
  onCreateApiKey,
  onConfirm
}: {
  open: boolean;
  serviceName: string;
  serviceDescription: string;
  draftApiKeys: DraftApiKey[];
  onOpenChange: (value: boolean) => void;
  onServiceNameChange: (value: string) => void;
  onServiceDescriptionChange: (value: string) => void;
  onCreateApiKey: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100vh-2rem)] max-w-5xl gap-0 overflow-hidden p-0">
        <div className="border-b px-6 py-5">
          <DialogHeader>
            <DialogTitle>创建服务调用</DialogTitle>
            <DialogDescription>将调试好的检索和问答参数发布为知识服务。</DialogDescription>
          </DialogHeader>
        </div>
        <ScrollArea className="max-h-[calc(100vh-11rem)]">
          <div className="grid gap-6 p-6">
            <div className="grid grid-cols-[120px_minmax(0,1fr)] items-center gap-5 rounded-md bg-accent/45 p-5 max-sm:grid-cols-1">
              <div className="grid size-24 place-items-center rounded-full bg-background text-primary shadow-sm">
                <Braces className="size-10" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="text-lg font-semibold">服务调用</h3>
                  <Button type="button" variant="link" className="h-auto p-0">
                    <BookOpen className="size-4" />
                    使用手册
                  </Button>
                </div>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                  将检索、问答参数组合配置发布成知识服务，并通过 API Key 调用。
                </p>
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="service-call-name">
                服务调用名称 <span className="text-destructive">*</span>
              </Label>
              <Input
                id="service-call-name"
                aria-label="服务调用名称"
                placeholder="如：smart客服在线参数配置"
                value={serviceName}
                onChange={(event) => onServiceNameChange(event.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="service-call-description">描述</Label>
                <span className="text-xs text-muted-foreground">
                  {serviceDescription.length}/500
                </span>
              </div>
              <Textarea
                id="service-call-description"
                aria-label="服务调用描述"
                maxLength={500}
                placeholder="为服务添加详细描述，以便他人了解其内容和用途"
                value={serviceDescription}
                onChange={(event) => onServiceDescriptionChange(event.target.value)}
              />
            </div>

            <div className="grid gap-3">
              <div>
                <Label>
                  可用 API Key <span className="text-destructive">*</span>
                </Label>
                <p className="mt-1 text-sm text-muted-foreground">
                  请选择可用该服务的 API Key，服务创建后 API Key 支持修改。
                </p>
              </div>
              <div className="overflow-hidden rounded-md border">
                <Table>
                  <TableHeader className="bg-muted/60">
                    <TableRow>
                      <TableHead>名称</TableHead>
                      <TableHead>创建人</TableHead>
                      <TableHead>创建时间</TableHead>
                      <TableHead className="text-right">操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {draftApiKeys.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="h-40 text-center text-muted-foreground"
                        >
                          暂无数据
                        </TableCell>
                      </TableRow>
                    ) : (
                      draftApiKeys.map((apiKey) => (
                        <TableRow key={apiKey.id}>
                          <TableCell className="font-medium">{apiKey.name}</TableCell>
                          <TableCell>heyi</TableCell>
                          <TableCell>创建后生成</TableCell>
                          <TableCell className="text-right">
                            <Badge tone="success">已选择</Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <Button
                  type="button"
                  variant="link"
                  className="h-auto p-0"
                  onClick={onCreateApiKey}
                >
                  <Plus className="size-4" />
                  创建 API Key
                </Button>
                <span className="text-muted-foreground">
                  已选择 {draftApiKeys.length} 个
                </span>
              </div>
            </div>
          </div>
        </ScrollArea>
        <DialogFooter className="border-t bg-background px-6 py-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button type="button" onClick={onConfirm}>
            确认创建
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ApiCallSheet({
  open,
  serviceCall,
  onOpenChange
}: {
  open: boolean;
  serviceCall: ServiceCallDto | undefined;
  onOpenChange: (value: boolean) => void;
}) {
  const apiKey = serviceCall?.apiKeys[0];
  const endpoint = serviceCall
    ? `/api/service-calls/${serviceCall.id}/chat/stream`
    : "";
  const authorization = apiKey ? `Authorization: Bearer ${apiKey.key}` : "";
  const curl = serviceCall
    ? [
        `curl -N -X POST "${endpoint}"`,
        '  -H "Content-Type: application/json"',
        apiKey ? `  -H "${authorization}"` : "  -H \"Authorization: Bearer <API_KEY>\"",
        '  -d \'{"message":"heyi 成绩是多少？"}\''
      ].join(" \\\n")
    : "";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-xl">
        <SheetHeader>
          <SheetTitle>API 调用</SheetTitle>
          <SheetDescription>使用服务 ID 与 API Key，将知识问答接入业务系统。</SheetDescription>
        </SheetHeader>
        <ScrollArea className="min-h-0 pr-3">
          {!serviceCall ? (
            <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
              请先创建服务调用。
            </div>
          ) : (
            <div className="grid gap-5">
              <div className="rounded-md border bg-muted/30 p-4">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <ShieldCheck className="size-4 text-primary" />
                  {serviceCall.name}
                </div>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {serviceCall.description ?? "当前服务使用知识问答页面的检索参数。"}
                </p>
              </div>

              <div className="grid gap-2">
                <Label>请求地址</Label>
                <code className="rounded-md bg-muted p-3 text-sm">{endpoint}</code>
              </div>

              <div className="grid gap-2">
                <Label>鉴权 Header</Label>
                <code className="rounded-md bg-muted p-3 text-sm">
                  {authorization || "Authorization: Bearer <API_KEY>"}
                </code>
              </div>

              <div className="grid gap-2">
                <Label>API Key</Label>
                {apiKey ? (
                  <div className="flex items-center gap-2 rounded-md border bg-background p-3">
                    <KeyRound className="size-4 text-primary" />
                    <code className="min-w-0 flex-1 truncate text-sm">{apiKey.key}</code>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="复制 API Key"
                      onClick={() => void navigator.clipboard?.writeText(apiKey.key)}
                    >
                      <Copy className="size-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                    当前服务暂无 API Key。
                  </div>
                )}
              </div>

              <div className="grid gap-2">
                <Label>请求示例</Label>
                <pre className="overflow-x-auto rounded-md bg-muted p-3 text-sm leading-6">
                  {curl}
                </pre>
              </div>

              <div className="rounded-md border bg-background p-4 text-sm leading-6 text-muted-foreground">
                返回类型为 <code>text/event-stream</code>，事件类型与页面问答一致：
                <code>metadata</code>、<code>sources</code>、<code>delta</code>、
                <code>done</code>、<code>error</code>。
              </div>
            </div>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

function ChatBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "grid max-w-[82%] gap-2 rounded-lg border px-4 py-3 text-sm leading-6 shadow-sm",
          isUser ? "bg-primary text-primary-foreground" : "bg-card"
        )}
      >
        {!isUser && (
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Bot className="size-3.5" />
            知识问答助手
          </div>
        )}
        <div className="whitespace-pre-wrap break-words">
          {message.content || "正在生成回答..."}
        </div>
      </div>
    </div>
  );
}

function SourcesPanel({ sources }: { sources: RetrievalResult[] }) {
  return (
    <aside className="xl:sticky xl:top-0 xl:self-start">
      <Card className="max-h-[680px] overflow-hidden py-5">
        <CardHeader className="px-5">
          <CardTitle className="flex items-center gap-2 text-base">
            <Layers3 className="size-4 text-primary" />
            引用来源
          </CardTitle>
          <CardDescription>回答使用的命中切片固定展示在右侧</CardDescription>
        </CardHeader>
        <CardContent className="px-5">
          {sources.length === 0 ? (
            <div className="rounded-md border border-dashed p-4 text-sm leading-6 text-muted-foreground">
              发送问题后，这里会展示引用切片。
            </div>
          ) : (
            <ScrollArea className="h-[520px] pr-3">
              <div className="grid gap-3">
                {sources.map((source) => (
                  <div key={source.chunkId} className="rounded-md border bg-background p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">
                        {source.sourceName}
                      </span>
                      <Badge tone="info">score {source.score}</Badge>
                    </div>
                    <pre className="whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">
                      {source.content}
                    </pre>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </aside>
  );
}
