import winston from 'winston'
import path from 'path'
import { fileURLToPath } from 'url'
import type { FastifyRequest, FastifyReply } from 'fastify'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// 确保日志目录存在
import fs from 'fs'
const logDir = process.env.LOG_DIR || 'logs'
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true })
}

// 自定义日志格式
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss'
  }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
    let log = `[${timestamp}] ${level.toUpperCase()}: ${message}`
    
    // 如果有额外的元数据，添加到日志中
    if (Object.keys(meta).length > 0) {
      log += ` | ${JSON.stringify(meta)}`
    }
    
    // 如果有错误堆栈，添加到日志中
    if (stack) {
      log += `\n${stack}`
    }
    
    return log
  })
)

// 创建logger实例
export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  defaultMeta: { service: 'invoice-recognition' },
  transports: [
    // 错误日志文件
    new winston.transports.File({
      filename: path.join(logDir, 'error.log'),
      level: 'error',
      maxsize: parseInt(process.env.LOG_MAX_SIZE?.replace('m', '') || '10') * 1024 * 1024, // 10MB
      maxFiles: parseInt(process.env.LOG_MAX_FILES || '10'),
      tailable: true
    }),
    
    // 所有日志文件
    new winston.transports.File({
      filename: path.join(logDir, 'combined.log'),
      maxsize: parseInt(process.env.LOG_MAX_SIZE?.replace('m', '') || '10') * 1024 * 1024, // 10MB
      maxFiles: parseInt(process.env.LOG_MAX_FILES || '10'),
      tailable: true
    }),
    
    // API请求日志
    new winston.transports.File({
      filename: path.join(logDir, 'api.log'),
      level: 'info',
      maxsize: 10 * 1024 * 1024, // 10MB
      maxFiles: 5,
      tailable: true
    })
  ]
})

// 开发环境下同时输出到控制台
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple(),
      winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
        let log = `[${timestamp}] ${level}: ${message}`
        
        if (Object.keys(meta).length > 0) {
          log += ` ${JSON.stringify(meta, null, 2)}`
        }
        
        if (stack) {
          log += `\n${stack}`
        }
        
        return log
      })
    )
  }))
}

// API请求日志中间件
export function createApiLogger() {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const start = Date.now()
    
    reply.raw.on('finish', () => {
      const duration = Date.now() - start
      
      logger.info('API请求', {
        method: request.method,
        url: request.url,
        statusCode: reply.statusCode,
        duration: `${duration}ms`,
        userAgent: request.headers['user-agent'],
        ip: request.ip,
        userId: (request.user as any)?.id || 'anonymous'
      })
    })
  }
}

// 错误日志助手函数
export function logError(error: Error, context: Record<string, any> = {}): void {
  logger.error('系统错误', {
    error: error.message,
    stack: error.stack,
    ...context
  })
}

// API响应日志助手函数
export function logApiResponse(request: FastifyRequest, response: FastifyReply, data: any): void {
  logger.info('API响应', {
    method: request.method,
    url: request.url,
    statusCode: response.statusCode,
    responseData: typeof data === 'object' ? JSON.stringify(data) : data,
    timestamp: new Date().toISOString()
  })
}

export default logger