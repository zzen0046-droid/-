// 全局类型定义

export interface InvoiceData {
  invoiceNumber?: string;
  date?: string;
  seller?: string;
  buyer?: string;
  totalAmount?: number;
  taxAmount?: number;
  items?: InvoiceItem[];
  [key: string]: any;
}

export interface InvoiceItem {
  name?: string;
  quantity?: number;
  unitPrice?: number;
  amount?: number;
  taxRate?: number;
}

export interface ProcessingResult {
  success: boolean;
  data?: InvoiceData;
  error?: string;
  confidence?: number;
  processingTime?: number;
}

export interface UploadedFile {
  filename: string;
  mimetype: string;
  encoding: string;
  file: NodeJS.ReadableStream;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  role?: string;
}

export interface JwtPayload {
  userId: string;
  email: string;
  iat?: number;
  exp?: number;
}

export interface SessionData {
  userId?: string;
  email?: string;
  isAuthenticated?: boolean;
  authToken?: string;
}

// 扩展Fastify类型
declare module '@fastify/session' {
  interface FastifySessionObject {
    authToken?: string;
  }
}

// 自定义认证请求接口
export interface AuthenticatedFastifyRequest extends Omit<import('fastify').FastifyRequest, 'user'> {
  authUser?: AuthUser; // 使用authUser避免与@fastify/jwt的user属性冲突
}

// 环境变量类型
export interface EnvConfig {
  NODE_ENV: string;
  PORT: string;
  AUTH_PORT: string;
  DATABASE_URL: string;
  JWT_SECRET: string;
  SESSION_SECRET: string;
  DEEPSEEK_API_KEY?: string;
  OPENAI_API_KEY?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  APPLE_CLIENT_ID?: string;
  APPLE_TEAM_ID?: string;
  APPLE_KEY_ID?: string;
  APPLE_PRIVATE_KEY?: string;
  EMAIL_HOST?: string;
  EMAIL_PORT?: string;
  EMAIL_USER?: string;
  EMAIL_PASS?: string;
}