import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { prisma } from '../../config/database.js'
import { logger } from '../../config/logger.js'
import { verifyGoogleToken, verifyAppleToken, handleOAuthLogin } from '../services/oauth.js'

// 请求体类型定义
interface GoogleLoginBody {
  idToken: string;
}

interface AppleLoginBody {
  idToken: string;
  user?: {
    name?: {
      firstName?: string;
      lastName?: string;
    };
  };
}

export default async function oauthRoutes(fastify: FastifyInstance): Promise<void> {
  
  // Google登录
  fastify.post<{
    Body: GoogleLoginBody;
  }>('/oauth/google', {
    schema: {
      body: {
        type: 'object',
        required: ['idToken'],
        properties: {
          idToken: { type: 'string' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Body: GoogleLoginBody }>, reply: FastifyReply): Promise<void> => {
    const { idToken } = request.body
    
    try {
      // 验证Google ID Token
      const googleUser = await verifyGoogleToken(idToken)
      
      // 处理登录
      const result = await handleOAuthLogin(
        googleUser, 
        prisma, 
        fastify.jwt.sign.bind(fastify.jwt)
      )
      
      // 保存到session
      request.session.authToken = result.token
      ;(request.session as any).userId = result.user.id
      ;(request.session as any).provider = 'google'
      
      logger.info('Google登录成功:', { 
        email: result.user.email,
        userId: result.user.id 
      })
      
      reply.send({
        success: true,
        message: 'Google登录成功',
        data: {
          token: result.token,
          user: {
            id: result.user.id,
            email: result.user.email,
            name: result.user.name,
            avatar: result.user.avatar,
            provider: result.user.provider
          }
        }
      })
      
    } catch (error: any) {
      logger.error('Google登录失败:', { 
        error: error.message,
        idToken: idToken?.substring(0, 20) + '...' 
      })
      
      reply.status(400).send({
        error: true,
        message: error.message || 'Google登录失败'
      })
    }
  })
  
  // Apple登录
  fastify.post<{
    Body: AppleLoginBody;
  }>('/oauth/apple', {
    schema: {
      body: {
        type: 'object',
        required: ['idToken'],
        properties: {
          idToken: { type: 'string' },
          user: { 
            type: 'object',
            properties: {
              name: {
                type: 'object',
                properties: {
                  firstName: { type: 'string' },
                  lastName: { type: 'string' }
                }
              }
            }
          }
        }
      }
    }
  }, async (request: FastifyRequest<{ Body: AppleLoginBody }>, reply: FastifyReply): Promise<void> => {
    const { idToken, user } = request.body
    
    try {
      // 验证Apple ID Token
      const appleUser = await verifyAppleToken(idToken, user)
      
      // 处理登录
      const result = await handleOAuthLogin(
        appleUser, 
        prisma, 
        fastify.jwt.sign.bind(fastify.jwt)
      )
      
      // 保存到session
      request.session.authToken = result.token
      ;(request.session as any).userId = result.user.id
      ;(request.session as any).provider = 'apple'
      
      logger.info('Apple登录成功:', { 
        email: result.user.email,
        userId: result.user.id 
      })
      
      reply.send({
        success: true,
        message: 'Apple登录成功',
        data: {
          ...result,
          redirectUrl: `http://localhost:${process.env.MAIN_PORT || 5002}`
        }
      })
      
    } catch (error: any) {
      logger.error('Apple登录失败:', { 
        error: error.message,
        idToken: idToken?.substring(0, 20) + '...' 
      })
      
      reply.status(400).send({
        error: true,
        message: error.message || 'Apple登录失败'
      })
    }
  })
  
  // OAuth登录状态检查
  fastify.get('/oauth/status', async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    // 手动检查认证
    const token = request.session?.authToken
    if (!token) {
      reply.status(401).send({
        error: true,
        message: '需要登录'
      })
      return
    }
    
    try {
      const decoded = fastify.jwt.verify(token) as any
      const userId = decoded.userId || decoded.sub
      
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          isActive: true,
          createdAt: true
        }
      })
      
      if (!user) {
        reply.status(404).send({
          error: true,
          message: '用户不存在'
        })
        return
      }
      
      reply.send({
        success: true,
        data: {
          user,
          loginMethod: 'oauth'
        }
      })
      
    } catch (error: any) {
      logger.error('获取OAuth状态失败:', error)
      
      reply.status(500).send({
        error: true,
        message: '获取用户状态失败'
      })
    }
  })
  
  // OAuth配置检查（用于测试）
  fastify.get('/oauth/config-check', async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    try {
      const config = await import('../../config/index.js')
      
      reply.send({
        success: true,
        google: {
          clientId: !!config.config.oauth.google.clientId,
          clientSecret: !!config.config.oauth.google.clientSecret
        },
        apple: {
          clientId: !!config.config.oauth.apple.clientId,
          teamId: !!config.config.oauth.apple.teamId,
          keyId: !!config.config.oauth.apple.keyId,
          privateKey: !!config.config.oauth.apple.privateKeyPath
        }
      })
    } catch (error: any) {
      logger.error('配置检查失败:', error)
      reply.status(500).send({
        error: true,
        message: '配置检查失败'
      })
    }
  })
}