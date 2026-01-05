import { prisma } from '../../config/database.js'
import { logger } from '../../config/logger.js'
import { config } from '../../config/index.js'
import { sendVerificationEmail, sendPasswordResetEmail } from '../services/email.js'
import { generateVerificationCode, hashPassword, verifyPassword, generateRandomString } from '../utils/helpers.js'
import bcrypt from 'bcryptjs'

export default async function authRoutes(fastify, options) {
  
  // 检查邮箱是否已注册
  fastify.post('/check-email', {
    schema: {
      body: {
        type: 'object',
        required: ['email'],
        properties: {
          email: { type: 'string', format: 'email' }
        }
      }
    }
  }, async (request, reply) => {
    const { email } = request.body
    
    try {
      const user = await prisma.user.findUnique({
        where: { email },
        select: { id: true, password: true, isActive: true }
      })
      
      return {
        exists: !!user,
        hasPassword: !!(user?.password),
        isActive: user?.isActive ?? false
      }
      
    } catch (error) {
      logger.error('检查邮箱失败:', { email, error: error.message })
      
      reply.status(500).send({
        error: true,
        message: '检查邮箱失败'
      })
    }
  })
  
  // 发送验证码（使用系统SMTP）
  fastify.post('/pre-send-code', {
    schema: {
      body: {
        type: 'object',
        required: ['email'],
        properties: {
          email: { type: 'string', format: 'email' }
        }
      }
    }
  }, async (request, reply) => {
    const { email } = request.body
    
    try {
      // 生成6位验证码
      const code = generateVerificationCode()
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000) // 5分钟后过期
      
      // 删除旧的验证码
      await prisma.emailCode.deleteMany({
        where: { email }
      })
      
      // 确保用户存在
      await prisma.user.upsert({
        where: { email },
        update: {},
        create: { email }
      })
      
      // 保存新验证码
      await prisma.emailCode.create({
        data: {
          email,
          code,
          expiresAt
        }
      })
      
      // 发送邮件
      await sendVerificationEmail(email, code)
      
      logger.info('验证码发送成功', { email })
      
      return {
        message: '验证码已发送',
        expireIn: 300 // 5分钟
      }
      
    } catch (error) {
      logger.error('发送验证码失败:', { email, error: error.message })
      
      reply.status(500).send({
        error: true,
        message: '发送验证码失败',
        detail: error.message
      })
    }
  })
  
  // 用户注册（邮箱验证码 + 设置密码）
  fastify.post('/register', {
    schema: {
      body: {
        type: 'object',
        required: ['email', 'code', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          code: { type: 'string', minLength: 6, maxLength: 6 },
          password: { type: 'string', minLength: 6 },
          name: { type: 'string' }
        }
      }
    }
  }, async (request, reply) => {
    const { email, code, password, name } = request.body
    
    try {
      // 验证验证码
      const emailCode = await prisma.emailCode.findFirst({
        where: {
          email,
          code,
          expiresAt: {
            gt: new Date()
          }
        }
      })
      
      if (!emailCode) {
        return reply.status(400).send({
          error: true,
          message: '验证码无效或已过期'
        })
      }
      
      // 检查用户是否已存在
      const existingUser = await prisma.user.findUnique({
        where: { email }
      })
      
      if (existingUser && existingUser.password) {
        return reply.status(400).send({
          error: true,
          message: '用户已存在，请直接登录'
        })
      }
      
      // 加密密码
      const hashedPassword = await bcrypt.hash(password, 12)
      
      // 创建或更新用户
      const user = await prisma.user.upsert({
        where: { email },
        update: { 
          password: hashedPassword,
          name: name || null,
          isActive: true
        },
        create: { 
          email,
          password: hashedPassword,
          name: name || null,
          isActive: true
        }
      })
      
      // 删除已使用的验证码
      await prisma.emailCode.delete({
        where: { id: emailCode.id }
      })
      
      // 生成JWT token
      const token = fastify.jwt.sign({
        sub: user.id,
        email: user.email,
        iat: Math.floor(Date.now() / 1000)
      })
      
      logger.info('用户注册成功', { userId: user.id, email })
      
      return {
        access_token: token,
        token_type: 'bearer',
        expires_in: config.jwt.expiresIn,
        user: {
          id: user.id,
          email: user.email,
          name: user.name
        },
        redirect_url: `http://localhost:${config.server.mainPort}/auth/callback`
      }
      
    } catch (error) {
      logger.error('用户注册失败:', { email, error: error.message })
      
      reply.status(500).send({
        error: true,
        message: '注册失败',
        detail: error.message
      })
    }
  })
  
  // 密码登录
  fastify.post('/login', {
    schema: {
      body: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 1 }
        }
      }
    }
  }, async (request, reply) => {
    const { email, password } = request.body
    
    try {
      // 查找用户
      const user = await prisma.user.findUnique({
        where: { email }
      })
      
      if (!user) {
        return reply.status(401).send({
          error: true,
          message: '邮箱或密码错误'
        })
      }
      
      if (!user.password) {
        return reply.status(401).send({
          error: true,
          message: '该账户未设置密码，请使用验证码登录'
        })
      }
      
      if (!user.isActive) {
        return reply.status(401).send({
          error: true,
          message: '账户已被禁用'
        })
      }
      
      // 验证密码
      const isValidPassword = await bcrypt.compare(password, user.password)
      
      if (!isValidPassword) {
        return reply.status(401).send({
          error: true,
          message: '邮箱或密码错误'
        })
      }
      
      // 生成JWT token
      const token = fastify.jwt.sign({
        sub: user.id,
        email: user.email,
        iat: Math.floor(Date.now() / 1000)
      })
      
      logger.info('用户密码登录成功', { userId: user.id, email })
      
      return {
        access_token: token,
        token_type: 'bearer',
        expires_in: config.jwt.expiresIn,
        user: {
          id: user.id,
          email: user.email,
          name: user.name
        },
        redirect_url: `http://localhost:${config.server.mainPort}/auth/callback`
      }
      
    } catch (error) {
      logger.error('密码登录失败:', { email, error: error.message })
      
      reply.status(500).send({
        error: true,
        message: '登录失败',
        detail: error.message
      })
    }
  })
  
  // 验证码登录
  fastify.post('/verify-code', {
    schema: {
      body: {
        type: 'object',
        required: ['email', 'code'],
        properties: {
          email: { type: 'string', format: 'email' },
          code: { type: 'string', minLength: 6, maxLength: 6 }
        }
      }
    }
  }, async (request, reply) => {
    const { email, code } = request.body
    
    try {
      // 查找验证码
      const emailCode = await prisma.emailCode.findFirst({
        where: {
          email,
          code,
          expiresAt: {
            gt: new Date()
          }
        }
      })
      
      if (!emailCode) {
        return reply.status(400).send({
          error: true,
          message: '验证码无效或已过期'
        })
      }
      
      // 查找或创建用户
      const user = await prisma.user.upsert({
        where: { email },
        update: {},
        create: { email }
      })
      
      // 删除已使用的验证码
      await prisma.emailCode.delete({
        where: { id: emailCode.id }
      })
      
      // 生成JWT token
      const token = fastify.jwt.sign({
        sub: user.id,
        email: user.email,
        iat: Math.floor(Date.now() / 1000)
      })
      
      logger.info('用户登录成功', { userId: user.id, email })
      
      return {
        access_token: token,
        token_type: 'bearer',
        expires_in: config.jwt.expiresIn,
        redirect_url: `http://localhost:${config.server.mainPort}/auth/callback`
      }
      
    } catch (error) {
      logger.error('验证码登录失败:', { email, error: error.message })
      
      reply.status(500).send({
        error: true,
        message: '登录失败',
        detail: error.message
      })
    }
  })
  
  // 发送密码重置邮件
  fastify.post('/forgot-password', {
    schema: {
      body: {
        type: 'object',
        required: ['email'],
        properties: {
          email: { type: 'string', format: 'email' }
        }
      }
    }
  }, async (request, reply) => {
    const { email } = request.body
    
    try {
      // 查找用户
      const user = await prisma.user.findUnique({
        where: { email }
      })
      
      if (!user) {
        // 为了安全，即使用户不存在也返回成功消息
        return {
          message: '如果该邮箱已注册，重置链接已发送'
        }
      }
      
      // 生成重置令牌
      const resetToken = generateRandomString(32)
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000) // 30分钟后过期
      
      // 删除旧的重置令牌
      await prisma.passwordReset.deleteMany({
        where: { userId: user.id }
      })
      
      // 创建新的重置令牌
      await prisma.passwordReset.create({
        data: {
          userId: user.id,
          token: resetToken,
          expiresAt
        }
      })
      
      // 发送重置邮件
      await sendPasswordResetEmail(email, resetToken)
      
      logger.info('密码重置邮件发送成功', { email })
      
      return {
        message: '如果该邮箱已注册，重置链接已发送'
      }
      
    } catch (error) {
      logger.error('发送密码重置邮件失败:', { email, error: error.message })
      
      reply.status(500).send({
        error: true,
        message: '发送重置邮件失败',
        detail: error.message
      })
    }
  })
  
  // 重置密码
  fastify.post('/reset-password', {
    schema: {
      body: {
        type: 'object',
        required: ['token', 'password'],
        properties: {
          token: { type: 'string' },
          password: { type: 'string', minLength: 6 }
        }
      }
    }
  }, async (request, reply) => {
    const { token, password } = request.body
    
    try {
      // 查找重置令牌
      const resetRecord = await prisma.passwordReset.findUnique({
        where: { token },
        include: { user: true }
      })
      
      if (!resetRecord) {
        return reply.status(400).send({
          error: true,
          message: '重置链接无效'
        })
      }
      
      if (resetRecord.used) {
        return reply.status(400).send({
          error: true,
          message: '重置链接已使用'
        })
      }
      
      if (resetRecord.expiresAt < new Date()) {
        return reply.status(400).send({
          error: true,
          message: '重置链接已过期'
        })
      }
      
      // 加密新密码
      const hashedPassword = await bcrypt.hash(password, 12)
      
      // 更新用户密码
      await prisma.user.update({
        where: { id: resetRecord.userId },
        data: { password: hashedPassword }
      })
      
      // 标记重置令牌为已使用
      await prisma.passwordReset.update({
        where: { id: resetRecord.id },
        data: { used: true }
      })
      
      logger.info('密码重置成功', { userId: resetRecord.userId })
      
      return {
        message: '密码重置成功，请使用新密码登录'
      }
      
    } catch (error) {
      logger.error('密码重置失败:', { error: error.message })
      
      reply.status(500).send({
        error: true,
        message: '密码重置失败',
        detail: error.message
      })
    }
  })
  
  // 验证JWT token
  fastify.post('/verify-token', {
    preHandler: async (request, reply) => {
      try {
        await request.jwtVerify()
      } catch (err) {
        reply.status(401).send({
          error: true,
          message: '无效的token'
        })
      }
    }
  }, async (request, reply) => {
    try {
      const { sub: userId, email } = request.user
      
      // 验证用户是否仍然存在
      const user = await prisma.user.findUnique({
        where: { id: userId }
      })
      
      if (!user) {
        return reply.status(401).send({
          error: true,
          message: '用户不存在'
        })
      }
      
      return {
        sub: userId,
        email,
        iat: request.user.iat,
        exp: request.user.exp
      }
      
    } catch (error) {
      logger.error('Token验证失败:', { error: error.message })
      
      reply.status(401).send({
        error: true,
        message: 'Token验证失败'
      })
    }
  })
  
  // 刷新token
  fastify.post('/refresh-token', {
    preHandler: async (request, reply) => {
      try {
        await request.jwtVerify()
      } catch (err) {
        reply.status(401).send({
          error: true,
          message: '无效的token'
        })
      }
    }
  }, async (request, reply) => {
    try {
      const { sub: userId, email } = request.user
      
      // 生成新的token
      const newToken = fastify.jwt.sign({
        sub: userId,
        email,
        iat: Math.floor(Date.now() / 1000)
      })
      
      logger.info('Token刷新成功', { userId })
      
      return {
        access_token: newToken,
        token_type: 'bearer',
        expires_in: config.jwt.expiresIn
      }
      
    } catch (error) {
      logger.error('Token刷新失败:', { error: error.message })
      
      reply.status(500).send({
        error: true,
        message: 'Token刷新失败'
      })
    }
  })
}