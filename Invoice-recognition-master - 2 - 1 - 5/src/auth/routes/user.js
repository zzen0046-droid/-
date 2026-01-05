import { prisma } from '../../config/database.js'
import { logger } from '../../config/logger.js'

export default async function userRoutes(fastify, options) {
  
  // JWT验证中间件
  const authenticate = async (request, reply) => {
    try {
      await request.jwtVerify()
    } catch (err) {
      reply.status(401).send({
        error: true,
        message: '需要登录'
      })
    }
  }
  
  // 获取用户信息
  fastify.get('/profile', {
    preHandler: authenticate
  }, async (request, reply) => {
    try {
      const { sub: userId } = request.user
      
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          settings: true,
          _count: {
            select: {
              sessions: true
            }
          }
        }
      })
      
      if (!user) {
        return reply.status(404).send({
          error: true,
          message: '用户不存在'
        })
      }
      
      // 不返回敏感信息
      const { settings, ...userInfo } = user
      const safeSettings = settings ? {
        smtpHost: settings.smtpHost,
        smtpPort: settings.smtpPort,
        smtpUser: settings.smtpUser,
        fromName: settings.fromName,
        aiProvider: settings.aiProvider,
        // 不返回密码和API密钥
      } : null
      
      return {
        ...userInfo,
        settings: safeSettings,
        sessionCount: user._count.sessions
      }
      
    } catch (error) {
      logger.error('获取用户信息失败:', { error: error.message })
      
      reply.status(500).send({
        error: true,
        message: '获取用户信息失败'
      })
    }
  })
  
  // 更新用户设置
  fastify.post('/settings', {
    preHandler: authenticate,
    schema: {
      body: {
        type: 'object',
        properties: {
          smtp: {
            type: 'object',
            properties: {
              host: { type: 'string' },
              port: { type: 'integer' },
              user: { type: 'string' },
              password: { type: 'string' },
              fromName: { type: 'string' }
            }
          },
          ai: {
            type: 'object',
            properties: {
              provider: { type: 'string', enum: ['deepseek', 'doubao', 'qwen'] },
              apiKey: { type: 'string' }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { sub: userId } = request.user
      const { smtp, ai } = request.body
      
      // 准备更新数据
      const updateData = {}
      
      if (smtp) {
        updateData.smtpHost = smtp.host
        updateData.smtpPort = smtp.port
        updateData.smtpUser = smtp.user
        updateData.smtpPassword = smtp.password
        updateData.fromName = smtp.fromName
      }
      
      if (ai) {
        updateData.aiProvider = ai.provider
        updateData.aiApiKey = ai.apiKey
      }
      
      // 更新或创建用户设置
      const settings = await prisma.userSettings.upsert({
        where: { userId },
        update: updateData,
        create: {
          userId,
          ...updateData
        }
      })
      
      logger.info('用户设置更新成功', { userId })
      
      return {
        message: '设置更新成功',
        settings: {
          smtpHost: settings.smtpHost,
          smtpPort: settings.smtpPort,
          smtpUser: settings.smtpUser,
          fromName: settings.fromName,
          aiProvider: settings.aiProvider
          // 不返回敏感信息
        }
      }
      
    } catch (error) {
      logger.error('更新用户设置失败:', { error: error.message })
      
      reply.status(500).send({
        error: true,
        message: '更新设置失败'
      })
    }
  })
  
  // 获取用户统计信息
  fastify.get('/stats', {
    preHandler: authenticate
  }, async (request, reply) => {
    try {
      const { sub: userId } = request.user
      
      // 获取用户统计数据
      const stats = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          _count: {
            select: {
              sessions: true,
              emailCodes: true
            }
          },
          sessions: {
            select: {
              id: true,
              status: true,
              totalFiles: true,
              processedFiles: true,
              createdAt: true,
              _count: {
                select: {
                  invoices: true
                }
              }
            },
            orderBy: {
              createdAt: 'desc'
            },
            take: 10 // 最近10个会话
          }
        }
      })
      
      if (!stats) {
        return reply.status(404).send({
          error: true,
          message: '用户不存在'
        })
      }
      
      // 计算总发票数量
      const totalInvoices = await prisma.invoice.count({
        where: {
          session: {
            userId
          }
        }
      })
      
      // 计算总金额
      const totalAmount = await prisma.invoice.aggregate({
        where: {
          session: {
            userId
          },
          amount: {
            not: null
          }
        },
        _sum: {
          amount: true
        }
      })
      
      return {
        totalSessions: stats._count.sessions,
        totalInvoices,
        totalAmount: totalAmount._sum.amount || 0,
        recentSessions: stats.sessions.map(session => ({
          ...session,
          invoiceCount: session._count.invoices
        }))
      }
      
    } catch (error) {
      logger.error('获取用户统计失败:', { error: error.message })
      
      reply.status(500).send({
        error: true,
        message: '获取统计信息失败'
      })
    }
  })
  
  // 删除用户账户
  fastify.delete('/account', {
    preHandler: authenticate
  }, async (request, reply) => {
    try {
      const { sub: userId } = request.user
      
      // 删除用户及其所有相关数据（级联删除）
      await prisma.user.delete({
        where: { id: userId }
      })
      
      logger.info('用户账户删除成功', { userId })
      
      return {
        message: '账户删除成功'
      }
      
    } catch (error) {
      logger.error('删除用户账户失败:', { error: error.message })
      
      reply.status(500).send({
        error: true,
        message: '删除账户失败'
      })
    }
  })
}