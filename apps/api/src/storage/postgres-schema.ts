/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

export const postgresSchemaSql = `
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS knowledge_bases (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text,
  document_count integer NOT NULL DEFAULT 0,
  chunk_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS documents (
  id text PRIMARY KEY,
  knowledge_base_id text NOT NULL REFERENCES knowledge_bases(id) ON DELETE CASCADE,
  name text NOT NULL,
  status text NOT NULL,
  strategy_name text NOT NULL,
  chunk_count integer NOT NULL DEFAULT 0,
  import_type text NOT NULL,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rag_chunks (
  id text PRIMARY KEY,
  content text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  vector vector,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS service_calls (
  id text PRIMARY KEY,
  knowledge_base_id text NOT NULL REFERENCES knowledge_bases(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  top_k integer NOT NULL DEFAULT 10,
  min_score double precision NOT NULL DEFAULT 0,
  dense_weight double precision NOT NULL DEFAULT 0.5,
  rewrite_query boolean NOT NULL DEFAULT false,
  rerank boolean NOT NULL DEFAULT false,
  document_aggregation boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS api_keys (
  id text PRIMARY KEY,
  service_call_id text NOT NULL REFERENCES service_calls(id) ON DELETE CASCADE,
  name text NOT NULL,
  key text NOT NULL UNIQUE,
  creator text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS rag_chunks_kb_idx
  ON rag_chunks ((metadata ->> 'kbId'));

CREATE INDEX IF NOT EXISTS rag_chunks_document_idx
  ON rag_chunks ((metadata ->> 'documentId'));

CREATE INDEX IF NOT EXISTS rag_chunks_metadata_idx
  ON rag_chunks USING gin (metadata);

CREATE INDEX IF NOT EXISTS service_calls_kb_idx
  ON service_calls (knowledge_base_id);

CREATE INDEX IF NOT EXISTS api_keys_service_call_idx
  ON api_keys (service_call_id);

CREATE INDEX IF NOT EXISTS api_keys_key_idx
  ON api_keys (key);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rag_chunks' AND column_name = 'knowledge_base_id'
  ) THEN
    ALTER TABLE rag_chunks ALTER COLUMN knowledge_base_id DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rag_chunks' AND column_name = 'document_id'
  ) THEN
    ALTER TABLE rag_chunks ALTER COLUMN document_id DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rag_chunks' AND column_name = 'chunk_no'
  ) THEN
    ALTER TABLE rag_chunks ALTER COLUMN chunk_no DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rag_chunks' AND column_name = 'source_name'
  ) THEN
    ALTER TABLE rag_chunks ALTER COLUMN source_name DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'rag_chunks' AND column_name = 'char_count'
  ) THEN
    ALTER TABLE rag_chunks ALTER COLUMN char_count DROP NOT NULL;
  END IF;
END $$;
`;
