import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'
import type { EnvConfig } from '../types/index.js'

// 加载环境变量
dotenv.config()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// 配置接口定义
interface ServerConfig {
  authPort: number;
  mainPort: number;
  host: string;
}

interface DatabaseConfig {
  url: string;
}

interface JwtConfig {
  secret: string;
  expiresIn: string;
}

interface SessionConfig {
  secret: string;
  maxAge: number;
}

interface AiConfig {
  apiKey?: string;
  apiUrl: string;
  model: string;
  timeout: number;
}

interface SmtpConfig {
  host: string;
  port: number;
  user?: string;
  pass?: string;
  fromName: string;
}

interface FilesConfig {
  uploadDir: string;
  outputDir: string;
  tempDir: string;
  maxSize: number;
  allowedExtensions: string[];
}

interface OcrConfig {
  enabled: boolean;
  language: string;
}

interface LoggingConfig {
  level: string;
  dir: string;
  maxFiles: number;
  maxSize: string;
}

interface OAuthConfig {
  google: {
    clientId?: string;
    clientSecret?: string;
  };
  apple: {
    clientId?: string;
    teamId?: string;
    keyId?: string;
    privateKeyPath: string;
  };
}

interface PathsConfig {
  root: string;
  src: string;
  templates: string;
  public: string;
  uploads: string;
  output: string;
  temp: string;
  logs: string;
}

interface AppConfig {
  env: string;
  isDevelopment: boolean;
  isProduction: boolean;
  server: ServerConfig;
  database: DatabaseConfig;
  jwt: JwtConfig;
  session: SessionConfig;
  ai: AiConfig;
  smtp: SmtpConfig;
  files: FilesConfig;
  ocr: OcrConfig;
  logging: LoggingConfig;
  oauth: OAuthConfig;
  paths: PathsConfig;
}

// 应用配置
export const config: AppConfig = {
  // 环境配置
  env: process.env.NODE_ENV || 'development',
  isDevelopment: process.env.NODE_ENV === 'development',
  isProduction: process.env.NODE_ENV === 'production',
  
  // 服务器配置
  server: {
    authPort: parseInt(process.env.AUTH_PORT || '5003') || 5003,
    mainPort: parseInt(process.env.MAIN_PORT || '5002') || 5002,
    host: process.env.HOST || '0.0.0.0'
  },
  
  // 数据库配置
  database: {
    url: process.env.DATABASE_URL || ''
  },
  
  // JWT配置
  jwt: {
    secret: process.env.JWT_SECRET || 'your-super-secret-jwt-key',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h'
  },
  
  // 会话配置
  session: {
    secret: process.env.SESSION_SECRET || 'your-session-secret-key',
    maxAge: 24 * 60 * 60 * 1000 // 24小时
  },
  
  // AI API配置
  ai: {
    apiKey: process.env.AI_API_KEY,
    apiUrl: process.env.AI_API_URL || 'https://newapi.tu-zi.com/v1/chat/completions',
    model: process.env.AI_MODEL || 'gpt-4o',
    timeout: 30000 // 30秒超时
  },
  
  // 邮件配置
  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587') || 587,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    fromName: process.env.SMTP_FROM_NAME || '发票识别系统'
  },
  
  // 文件配置
  files: {
    uploadDir: process.env.UPLOAD_DIR || 'uploads',
    outputDir: process.env.OUTPUT_DIR || 'output',
    tempDir: process.env.TEMP_DIR || 'temp',
    maxSize: parseInt(process.env.MAX_FILE_SIZE || '16777216') || 16 * 1024 * 1024, // 16MB
    allowedExtensions: (process.env.ALLOWED_EXTENSIONS || 'pdf,png,jpg,jpeg,webp').split(',')
  },
  
  // OCR配置
  ocr: {
    enabled: process.env.ENABLE_OCR === 'true',
    language: process.env.OCR_LANGUAGE || 'ch'
  },
  
  // 日志配置
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    dir: process.env.LOG_DIR || 'logs',
    maxFiles: parseInt(process.env.LOG_MAX_FILES || '10') || 10,
    maxSize: process.env.LOG_MAX_SIZE || '10m'
  },
  
  // OAuth配置
  oauth: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET
    },
    apple: {
      clientId: process.env.APPLE_CLIENT_ID,
      teamId: process.env.APPLE_TEAM_ID,
      keyId: process.env.APPLE_KEY_ID,
      privateKeyPath: process.env.APPLE_PRIVATE_KEY_PATH || './keys/apple-private-key.p8'
    }
  },
  
  // 路径配置
  paths: {
    root: path.resolve(__dirname, '../..'),
    src: path.resolve(__dirname, '..'),
    templates: path.resolve(__dirname, '../../templates'),
    public: path.resolve(__dirname, '../../public'),
    uploads: path.resolve(__dirname, '../../uploads'),
    output: path.resolve(__dirname, '../../output'),
    temp: path.resolve(__dirname, '../../temp'),
    logs: path.resolve(__dirname, '../../logs')
  }
}

// 验证必需的环境变量
export function validateConfig(): boolean {
  const required: (keyof EnvConfig)[] = [
    'DATABASE_URL',
    'JWT_SECRET'
  ]
  
  const missing = required.filter(key => !process.env[key])
  
  if (missing.length > 0) {
    throw new Error(`缺少必需的环境变量: ${missing.join(', ')}`)
  }
  
  return true
}

// 创建必要的目录
export function createDirectories(): void {
  const dirs = [
    config.files.uploadDir,
    config.files.outputDir,
    config.files.tempDir,
    config.logging.dir
  ]
  
  import('fs').then(fs => {
    dirs.forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true })
      }
    })
  })
}

export default config