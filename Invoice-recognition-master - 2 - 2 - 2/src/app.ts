import Fastify from 'fastify'
import fastifyStatic from '@fastify/static'
import fastifyView from '@fastify/view'
import fastifyMultipart from '@fastify/multipart'
import fastifyCors from '@fastify/cors'
import fastifyJwt from '@fastify/jwt'
import fastifyCookie from '@fastify/cookie'
import fastifySession from '@fastify/session'
import handlebars from 'handlebars'
import path from 'path'
import { fileURLToPath } from 'url'
import type { FastifyInstance } from 'fastify'

import { config, validateConfig, createDirectories } from './config/index.js'
import { logger, createApiLogger } from './config/logger.js'
import { prisma, testDatabaseConnection } from './config/database.js'

// 路由导入
import authMiddleware from './middleware/auth.js'
import uploadRoutes from './routes/upload.js'
import invoiceRoutes from './routes/invoice.js'
import exportRoutes from './routes/export.js'
import pageRoutes from './routes/pages.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// 创建Fastify实例
const fastify: FastifyInstance = Fastify({
  logger: false, // 使用自定义logger
  trustProxy: true,
  bodyLimit: config.files.maxSize
})

// 注册插件
async function registerPlugins(): Promise<void> {
  // CORS支持
  await fastify.register(fastifyCors, {
    origin: true,
    credentials: true
  })
  
  // Cookie支持
  await fastify.register(fastifyCookie)
  
  // Session支持
  await fastify.register(fastifySession, {
    secret: config.session.secret,
    cookie: {
      maxAge: config.session.maxAge,
      secure: config.isProduction,
      httpOnly: true
    }
  })
  
  // JWT支持
  await fastify.register(fastifyJwt, {
    secret: config.jwt.secret
  })
  
  // 文件上传支持
  await fastify.register(fastifyMultipart, {
    limits: {
      fileSize: config.files.maxSize
    }
  })
  
  // 静态文件服务
  await fastify.register(fastifyStatic, {
    root: config.paths.public,
    prefix: '/public/'
  })
  
  // 额外的静态文件服务 - 用于测试页面
  await fastify.register(fastifyStatic, {
    root: path.join(process.cwd(), 'public'),
    prefix: '/',
    decorateReply: false
  })
  
  // 模板引擎
  await fastify.register(fastifyView, {
    engine: {
      handlebars: handlebars
    },
    root: './templates'
  })
  
  // 注册Handlebars辅助函数
  handlebars.registerHelper('eq', function(a: any, b: any): boolean {
    return a === b
  })
  
  handlebars.registerHelper('add', function(a: number, b: number): number {
    return a + b
  })
  
  handlebars.registerHelper('gt', function(a: number, b: number): boolean {
    return a > b
  })
  
  handlebars.registerHelper('tojson', function(obj: any): string {
    return JSON.stringify(obj)
  })
  
  // API日志中间件
  fastify.addHook('preHandler', createApiLogger())
}

// 注册中间件
async function registerMiddleware(): Promise<void> {
  // 认证中间件
  await fastify.register(authMiddleware)
}

// 注册路由
async function registerRoutes(): Promise<void> {
  // 健康检查
  fastify.get('/health', async (request, reply) => {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'invoice-processor',
      version: '2.0.0'
    }
  })
  
  // 页面路由
  await fastify.register(pageRoutes)
  
  // API路由
  await fastify.register(uploadRoutes, { prefix: '/api' })
  await fastify.register(invoiceRoutes, { prefix: '/api' })
  await fastify.register(exportRoutes, { prefix: '/api' })
}

// 错误处理
function setupErrorHandling(): void {
  fastify.setErrorHandler((error, request, reply) => {
    logger.error('主应用错误:', {
      error: error.message,
      stack: error.stack,
      url: request.url,
      method: request.method,
      headers: request.headers
    })
    
    // 根据错误类型返回不同的状态码
    let statusCode = 500
    let message = '服务器内部错误'
    
    if ('validation' in error && error.validation) {
      statusCode = 400
      message = '请求参数验证失败'
    } else if ('statusCode' in error && error.statusCode) {
      statusCode = error.statusCode
      message = error.message
    }
    
    // 如果是页面请求，返回错误页面
    if (request.headers.accept?.includes('text/html')) {
      reply.status(statusCode).view('error.html', {
        statusCode,
        message,
        error: config.isDevelopment ? error.stack : null
      })
    } else {
      // API请求返回JSON
      reply.status(statusCode).send({
        error: true,
        message,
        statusCode,
        ...(config.isDevelopment && { stack: error.stack })
      })
    }
  })
  
  // 404处理
  fastify.setNotFoundHandler((request, reply) => {
    if (request.headers.accept?.includes('text/html')) {
      reply.status(404).view('404.html', {
        path: request.url
      })
    } else {
      reply.status(404).send({
        error: true,
        message: '接口不存在',
        statusCode: 404,
        path: request.url
      })
    }
  })
}

// 启动服务器
async function start(): Promise<void> {
  try {
    // 验证配置
    validateConfig()
    logger.info('✅ 配置验证通过')
    
    // 创建必要目录
    createDirectories()
    logger.info('✅ 目录创建完成')
    
    // 测试数据库连接
    const dbConnected = await testDatabaseConnection()
    if (!dbConnected) {
      throw new Error('数据库连接失败')
    }
    
    // 注册插件
    await registerPlugins()
    logger.info('✅ 插件注册完成')
    
    // 注册中间件
    await registerMiddleware()
    logger.info('✅ 中间件注册完成')
    
    // 设置错误处理
    setupErrorHandling()
    logger.info('✅ 错误处理设置完成')
    
    // 注册路由
    await registerRoutes()
    logger.info('✅ 路由注册完成')
    
    // 启动服务器
    const address = await fastify.listen({
      port: config.server.mainPort,
      host: config.server.host
    })
    
    logger.info(`🚀 发票处理服务启动成功`)
    logger.info(`📡 服务地址: ${address}`)
    logger.info(`🏥 健康检查: ${address}/health`)
    logger.info(`🌐 登录页面: ${address}/login`)
    
  } catch (error) {
    logger.error('❌ 发票处理服务启动失败:', error)
    process.exit(1)
  }
}

// 优雅关闭
async function gracefulShutdown(signal: string): Promise<void> {
  logger.info(`收到 ${signal} 信号，开始优雅关闭...`)
  
  try {
    await fastify.close()
    logger.info('✅ 发票处理服务已关闭')
    process.exit(0)
  } catch (error) {
    logger.error('❌ 关闭服务时出错:', error)
    process.exit(1)
  }
}

// 监听进程信号
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
process.on('SIGINT', () => gracefulShutdown('SIGINT'))

// 未捕获的异常处理
process.on('uncaughtException', (error: Error) => {
  logger.error('未捕获的异常:', error)
  process.exit(1)
})

process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
  logger.error('未处理的Promise拒绝:', { reason, promise })
  process.exit(1)
})

// 启动服务
start()

export default fastify