import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { config } from '../config/index.js'
import { logger } from '../config/logger.js'
import type { JwtPayload, AuthUser } from '../types/index.js'

// 扩展Fastify实例类型
declare module 'fastify' {
  interface FastifyInstance {
    requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    optionalAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    login: (request: FastifyRequest, token: string) => void;
    logout: (request: FastifyRequest) => void;
    getCurrentUser: (request: FastifyRequest) => Promise<AuthUser | null>;
  }
  
  interface FastifyRequest {
    checkAuth: () => Promise<boolean>;
    authUser?: AuthUser; // 使用不同的属性名避免冲突
  }
}

export default async function authMiddleware(fastify: FastifyInstance, options: any): Promise<void> {
  
  // 检查用户是否已登录
  async function checkAuth(request: FastifyRequest): Promise<boolean> {
    const token = request.session?.authToken
    if (!token) {
      return false
    }
    
    try {
      // 直接验证JWT token
      const decoded = fastify.jwt.verify(token) as JwtPayload
      
      // 检查token是否过期
      const now = Math.floor(Date.now() / 1000)
      if (decoded.exp && decoded.exp < now) {
        logger.warn('Token已过期:', { userId: decoded.userId })
        return false
      }
      
      // 设置用户信息
      request.authUser = {
        id: decoded.userId,
        email: decoded.email
      }
      
      logger.debug('Token验证成功:', { 
        userId: decoded.userId, 
        email: decoded.email 
      })
      
      return true
      
    } catch (error) {
      logger.warn('Token验证失败:', { 
        error: (error as Error).message,
        token: token.substring(0, 20) + '...'
      })
      return false
    }
  }
  
  // 需要认证的装饰器 - 紧急修复版本
  fastify.decorate('requireAuth', async function(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    // 先尝试从session获取token
    let token = request.session?.authToken
    
    // 如果session中没有token，尝试从Authorization头获取
    if (!token) {
      const authHeader = request.headers.authorization
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7)
        // 将token保存到session中
        if (request.session) {
          request.session.authToken = token
        }
      }
    }
    
    if (!token) {
      logger.warn('缺少认证token', { url: request.url })
      
      if (request.url.startsWith('/api/') || request.headers.accept?.includes('application/json')) {
        return reply.status(401).send({
          success: false,
          error: '用户认证失败',
          message: '缺少认证token',
          statusCode: 401
        })
      }
      
      return reply.redirect(`http://localhost:${config.server.authPort}`)
    }
    
    try {
      // 验证token
      const decoded = fastify.jwt.verify(token) as JwtPayload
      
      // 检查token是否过期
      const now = Math.floor(Date.now() / 1000)
      if (decoded.exp && decoded.exp < now) {
        logger.warn('Token已过期:', { userId: decoded.userId })
        
        if (request.session?.authToken) {
          delete request.session.authToken
        }
        
        if (request.url.startsWith('/api/') || request.headers.accept?.includes('application/json')) {
          return reply.status(401).send({
            success: false,
            error: '用户认证失败',
            message: 'Token已过期',
            statusCode: 401
          })
        }
        
        return reply.redirect(`http://localhost:${config.server.authPort}`)
      }
      
      // 设置用户信息
      request.authUser = {
        id: decoded.userId,
        email: decoded.email
      }
      
      logger.debug('认证成功:', { 
        userId: decoded.userId, 
        email: decoded.email,
        url: request.url
      })
      
    } catch (error) {
      logger.error('Token验证失败:', { 
        error: (error as Error).message,
        url: request.url
      })
      
      // 清除无效token
      if (request.session?.authToken) {
        delete request.session.authToken
      }
      
      if (request.url.startsWith('/api/') || request.headers.accept?.includes('application/json')) {
        return reply.status(401).send({
          success: false,
          error: '用户认证失败',
          message: 'Token验证失败',
          statusCode: 401
        })
      }
      
      return reply.redirect(`http://localhost:${config.server.authPort}`)
    }
  })
  
  // 可选认证的装饰器
  fastify.decorate('optionalAuth', async function(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    await checkAuth(request)
  })
  
  // 添加用户信息到请求上下文的钩子
  fastify.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    request.checkAuth = () => checkAuth(request)
    
    // 为所有请求尝试获取用户信息（除了静态资源和健康检查）
    if (!request.url.startsWith('/public/') && 
        !request.url.startsWith('/health')) {
      
      await checkAuth(request) // 尝试获取用户信息，但不强制要求认证
    }
    
    // 为页面请求强制检查认证状态（但不包括API请求，API请求由各自的路由处理）
    if (!request.url.startsWith('/api/') && 
        !request.url.startsWith('/public/') && 
        !request.url.startsWith('/health') &&
        request.url !== '/login' &&
        request.url !== '/auth/callback') {
      
      const isAuthenticated = request.authUser ? true : false
      
      if (!isAuthenticated) {
        if (request.session?.authToken) {
          delete request.session.authToken
        }
        return reply.redirect(`http://localhost:${config.server.authPort}`)
      }
    }
  })
  
  // 登录辅助方法
  fastify.decorate('login', function(request: FastifyRequest, token: string): void {
    request.session.authToken = token
    logger.info('用户登录成功', { 
      userId: request.authUser?.id,
      email: request.authUser?.email 
    })
  })
  
  // 登出辅助方法
  fastify.decorate('logout', function(request: FastifyRequest): void {
    const userId = request.authUser?.id
    const email = request.authUser?.email
    
    delete request.session.authToken
    delete request.authUser
    
    logger.info('用户登出成功', { userId, email })
  })
  
  // 获取当前用户信息
  fastify.decorate('getCurrentUser', async function(request: FastifyRequest): Promise<AuthUser | null> {
    if (request.authUser) {
      return request.authUser
    }
    
    const isAuthenticated = await checkAuth(request)
    return isAuthenticated ? request.authUser || null : null
  })
}