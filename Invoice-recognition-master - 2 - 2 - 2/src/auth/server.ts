import Fastify, { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import jwt from '@fastify/jwt'
import cors from '@fastify/cors'
import fastifyStatic from '@fastify/static'
import fastifyView from '@fastify/view'
import fastifyCookie from '@fastify/cookie'
import fastifySession from '@fastify/session'
import handlebars from 'handlebars'
import path from 'path'
import { config, validateConfig, createDirectories } from '../config/index.js'
import { logger, createApiLogger } from '../config/logger.js'
import { prisma, testDatabaseConnection } from '../config/database.js'
import authRoutes from './routes/auth.js'
import userRoutes from './routes/user.js'

// 查询参数类型定义
interface ResetPasswordQuery {
  token?: string;
}

// 创建Fastify实例
const fastify: FastifyInstance = Fastify({
  logger: false, // 使用自定义logger
  trustProxy: true
})

// 注册插件
async function registerPlugins(): Promise<void> {
  // CORS支持
  await fastify.register(cors, {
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
  await fastify.register(jwt, {
    secret: config.jwt.secret,
    sign: {
      expiresIn: config.jwt.expiresIn
    }
  })
  
  // 静态文件服务
  await fastify.register(fastifyStatic, {
    root: path.resolve(process.cwd(), 'public'),
    prefix: '/public/'
  })
  
  // 模板引擎
  await fastify.register(fastifyView, {
    engine: {
      handlebars: handlebars
    },
    root: './templates'
  })
  
  // API日志中间件
  fastify.addHook('preHandler', createApiLogger())
}

// 注册路由
async function registerRoutes(): Promise<void> {
  // 健康检查
  fastify.get('/health', async (request: FastifyRequest, reply: FastifyReply) => {
    return { 
      status: 'ok', 
      timestamp: new Date().toISOString(),
      service: 'auth-service',
      version: '2.0.0'
    }
  })
  
  // 登录页面 - 这是用户的入口
  fastify.get('/', async (request: FastifyRequest, reply: FastifyReply) => {
    // 如果已经登录，重定向到主应用
    const token = request.session?.authToken
    if (token) {
      return reply.redirect(`http://localhost:${config.server.mainPort}`)
    }
    
    return reply.view('complete-auth-ts.html', {
      title: '登录注册 - 发票自动识别系统',
      authServiceUrl: `http://localhost:${config.server.authPort}`,
      googleClientId: config.oauth.google.clientId || ''
    })
  })
  
  // 登录页面的别名
  fastify.get('/login', async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.redirect('/')
  })
  
  // 简单登录测试页面
  fastify.get('/simple', async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.view('simple-login.html', {
      title: '简单登录测试'
    })
  })
  
  // 调试登录页面
  fastify.get('/debug', async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.view('debug-login.html', {
      title: '登录调试页面'
    })
  })
  
  // 密码重置页面
  fastify.get<{
    Querystring: ResetPasswordQuery;
  }>('/reset-password', async (request: FastifyRequest<{ Querystring: ResetPasswordQuery }>, reply: FastifyReply) => {
    const { token } = request.query
    
    if (!token) {
      return reply.status(400).view('error.html', {
        statusCode: 400,
        message: '缺少重置令牌'
      })
    }
    
    // 验证令牌是否有效
    try {
      const resetRecord = await prisma.passwordReset.findUnique({
        where: { token },
        include: { user: true }
      })
      
      if (!resetRecord || resetRecord.used || resetRecord.expiresAt < new Date()) {
        return reply.view('error.html', {
          statusCode: 400,
          message: '重置链接无效或已过期'
        })
      }
      
      return reply.view('reset-password.html', {
        title: '重置密码 - 发票自动识别系统',
        token,
        email: resetRecord.user.email,
        authServiceUrl: `http://localhost:${config.server.authPort}`
      })
      
    } catch (error: any) {
      logger.error('验证重置令牌失败:', error)
      return reply.status(500).view('error.html', {
        statusCode: 500,
        message: '服务器错误'
      })
    }
  })
  
  // 注册认证路由
  await fastify.register(authRoutes, { prefix: '/auth' })
  
  // 注册用户路由
  await fastify.register(userRoutes, { prefix: '/user' })
  
  // 注册OAuth路由
  const oauthRoutes = await import('./routes/oauth.js')
  await fastify.register(oauthRoutes.default, { prefix: '/auth' })
}

// 错误处理
function setupErrorHandling(): void {
  fastify.setErrorHandler((error: any, request: FastifyRequest, reply: FastifyReply) => {
    logger.error('认证服务错误:', {
      error: error.message,
      stack: error.stack,
      url: request.url,
      method: request.method,
      headers: request.headers
    })
    
    // 根据错误类型返回不同的状态码
    let statusCode = 500
    let message = '服务器内部错误'
    
    if (error.validation) {
      statusCode = 400
      message = '请求参数验证失败'
    } else if (error.statusCode) {
      statusCode = error.statusCode
      message = error.message
    }
    
    reply.status(statusCode).send({
      error: true,
      message,
      statusCode,
      ...(config.isDevelopment && { stack: error.stack })
    })
  })
  
  // 404处理
  fastify.setNotFoundHandler((request: FastifyRequest, reply: FastifyReply) => {
    reply.status(404).send({
      error: true,
      message: '接口不存在',
      statusCode: 404,
      path: request.url
    })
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
    
    // 设置错误处理
    setupErrorHandling()
    logger.info('✅ 错误处理设置完成')
    
    // 注册路由
    await registerRoutes()
    logger.info('✅ 路由注册完成')
    
    // 启动服务器
    const address = await fastify.listen({
      port: config.server.authPort,
      host: config.server.host
    })
    
    logger.info(`🚀 认证服务启动成功`)
    logger.info(`📡 服务地址: ${address}`)
    logger.info(`🏥 健康检查: ${address}/health`)
    logger.info(`📚 API文档: ${address}/docs`)
    
  } catch (error: any) {
    logger.error('❌ 认证服务启动失败:', error)
    process.exit(1)
  }
}

// 优雅关闭
async function gracefulShutdown(signal: string): Promise<void> {
  logger.info(`收到 ${signal} 信号，开始优雅关闭...`)
  
  try {
    await fastify.close()
    logger.info('✅ 认证服务已关闭')
    process.exit(0)
  } catch (error: any) {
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