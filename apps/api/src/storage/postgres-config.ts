/*
 *   Copyright (c) 2026 妙码学院 @Heyi
 *   All rights reserved.
 *   妙码学院官方出品，作者 @Heyi，项目实战体验学习课源码，供学员学习使用，可用作练习，可用作美化简历，不可开源。
 */

import type { PoolConfig } from "pg";

const requiredEnv = (name: string) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
};

export const createPostgresPoolConfig = (): PoolConfig => ({
  host: requiredEnv("POSTGRES_HOST"),
  port: Number(requiredEnv("POSTGRES_PORT")),
  user: requiredEnv("POSTGRES_USER"),
  password: requiredEnv("POSTGRES_PASSWORD"),
  database: requiredEnv("POSTGRES_DATABASE")
});
