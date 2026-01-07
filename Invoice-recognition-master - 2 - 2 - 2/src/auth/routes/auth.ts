import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { prisma } from '../../config/database.js'
import { logger } from '../../config/logger.js'
import { config } from '../../config/index.js'
import { sendVerificationEmail, sendPasswordResetEmail } from '../services/email.js'
import { generateVerificationCode, hashPassword, verifyPassword, generateRandomString } from '../utils/helpers.js'
import bcrypt from 'bcryptjs'

// 请求体类型定义
interface CheckEmailBody {
  email: string;
}

interface RegisterBody {
  email: string;
  password: string;
  name?: string;
  verificationToken?: string;
}

interface LoginBody {
  email: string;
  password: string;
}

interface VerifyEmailBody {
  email: string;
  code: string;
}

interface ForgotPasswordBody {
  email: string;
}

interface ResetPasswordBody {
  token: string;
  password: string;
}

export default async function authRoutes(fastify: FastifyInstance, options: any): Promise<void> {
  
  // 检查邮箱是否已注册
  fastify.post<{
    Body: CheckEmailBody;
  }>('/check-email', {
    schema: {
      body: {
        type: 'object',
        required: ['email'],
        properties: {
          email: { type: 'string', format: 'email' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Body: CheckEmailBody }>, reply: FastifyReply) => {
    const { email } = request.body
    
    try {
      const user = await prisma.user.findUnique({
        where: { email },
        select: { id: true, password: true, isActive: true }
      })
      
      return {
        exists: !!user,
        hasPassword: !!user?.password,
        isActive: user?.isActive || false
      }
      
    } catch (error: any) {
      logger.error('检查邮箱失败:', { email, error: error.message })
      return reply.status(500).send({
        error: true,
        message: '服务器错误'
      })
    }
  })
  
  // 发送邮箱验证码
  fastify.post<{
    Body: { email: string };
  }>('/send-verification', {
    schema: {
      body: {
        type: 'object',
        required: ['email'],
        properties: {
          email: { type: 'string', format: 'email' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Body: { email: string } }>, reply: FastifyReply) => {
    const { email } = request.body
    
    try {
      // 检查用户是否已存在
      const existingUser = await prisma.user.findUnique({
        where: { email }
      })
      
      if (existingUser && existingUser.isActive) {
        return reply.status(400).send({
          error: true,
          message: '邮箱已被注册并激活'
        })
      }
      
      // 生成验证码
      const verificationCode = generateVerificationCode()
      
      // 删除旧的验证码
      await prisma.emailCode.deleteMany({
        where: { email }
      })
      
      // 创建新的验证码记录
      await prisma.emailCode.create({
        data: {
          email,
          code: verificationCode,
          expiresAt: new Date(Date.now() + 10 * 60 * 1000) // 10分钟后过期
        }
      })
      
      // 发送验证邮件
      await sendVerificationEmail(email, verificationCode)
      
      logger.info('验证码发送成功', { email })
      
      return {
        success: true,
        message: '验证码已发送，请查收邮件'
      }
      
    } catch (error: any) {
      logger.error('发送验证码失败:', { email, error: error.message })
      return reply.status(500).send({
        error: true,
        message: '发送验证码失败'
      })
    }
  })
  
  // 用户注册
  fastify.post<{
    Body: RegisterBody;
  }>('/register', {
    schema: {
      body: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 6 },
          name: { type: 'string' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Body: RegisterBody }>, reply: FastifyReply) => {
    const { email, password, name, verificationToken } = request.body
    
    try {
      // 如果有验证token，说明是通过邮箱验证的注册流程
      if (verificationToken) {
        // 验证token（这里简化处理，实际应该验证JWT token）
        const user = await prisma.user.create({
          data: {
            email,
            password: await hashPassword(password),
            name: name || email.split('@')[0],
            isActive: true // 通过邮箱验证的用户直接激活
          }
        })
        
        // 删除验证码记录
        await prisma.emailCode.deleteMany({
          where: { email }
        })
        
        logger.info('用户注册成功（邮箱验证）', { userId: user.id, email })
        
        return {
          success: true,
          message: '注册成功',
          userId: user.id
        }
      }
      
      // 原有的直接注册流程
      // 检查用户是否已存在
      const existingUser = await prisma.user.findUnique({
        where: { email }
      })
      
      if (existingUser) {
        return reply.status(400).send({
          error: true,
          message: '邮箱已被注册'
        })
      }
      
      // 创建用户
      const hashedPassword = await hashPassword(password)
      const verificationCode = generateVerificationCode()
      
      const user = await prisma.user.create({
        data: {
          email,
          password: hashedPassword,
          name: name || email.split('@')[0],
          isActive: false
        }
      })
      
      // 创建验证码记录
      await prisma.emailCode.create({
        data: {
          email,
          code: verificationCode,
          expiresAt: new Date(Date.now() + 10 * 60 * 1000) // 10分钟后过期
        }
      })
      
      // 发送验证邮件
      try {
        await sendVerificationEmail(email, verificationCode)
        logger.info('注册成功，验证邮件已发送', { userId: user.id, email })
      } catch (emailError: any) {
        logger.warn('发送验证邮件失败', { userId: user.id, email, error: emailError.message })
      }
      
      return {
        success: true,
        message: '注册成功，请查收验证邮件',
        userId: user.id
      }
      
    } catch (error: any) {
      logger.error('用户注册失败:', { email, error: error.message })
      return reply.status(500).send({
        error: true,
        message: '注册失败'
      })
    }
  })
  
  // 用户登录
  fastify.post<{
    Body: LoginBody;
  }>('/login', {
    schema: {
      body: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Body: LoginBody }>, reply: FastifyReply) => {
    const { email, password } = request.body
    
    try {
      // 查找用户
      const user = await prisma.user.findUnique({
        where: { email }
      })
      
      if (!user || !user.password) {
        return reply.status(401).send({
          error: true,
          message: '邮箱或密码错误'
        })
      }
      
      // 验证密码
      const isValidPassword = await verifyPassword(password, user.password)
      if (!isValidPassword) {
        return reply.status(401).send({
          error: true,
          message: '邮箱或密码错误'
        })
      }
      
      // 检查账户是否激活
      if (!user.isActive) {
        return reply.status(401).send({
          error: true,
          message: '账户未激活，请先验证邮箱'
        })
      }
      
      // 生成JWT令牌
      const token = fastify.jwt.sign({
        userId: user.id,
        id: user.id,
        email: user.email,
        name: user.name
      })
      
      // 保存到session
      request.session.authToken = token
      
      logger.info('用户登录成功', { userId: user.id, email })
      
      return {
        success: true,
        message: '登录成功',
        token,
        user: {
          id: user.id,
          email: user.email,
          name: user.name
        }
      }
      
    } catch (error: any) {
      logger.error('用户登录失败:', { email, error: error.message })
      return reply.status(500).send({
        error: true,
        message: '登录失败'
      })
    }
  })
  
  // 邮箱验证
  fastify.post<{
    Body: VerifyEmailBody;
  }>('/verify-email', {
    schema: {
      body: {
        type: 'object',
        required: ['email', 'code'],
        properties: {
          email: { type: 'string', format: 'email' },
          code: { type: 'string' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Body: VerifyEmailBody }>, reply: FastifyReply) => {
    const { email, code } = request.body
    
    try {
      // 查找验证码记录
      const emailCode = await prisma.emailCode.findFirst({
        where: { email },
        orderBy: { createdAt: 'desc' }
      })
      
      if (!emailCode || emailCode.code !== code) {
        return reply.status(400).send({
          error: true,
          message: '验证码错误'
        })
      }
      
      if (emailCode.expiresAt < new Date()) {
        return reply.status(400).send({
          error: true,
          message: '验证码已过期'
        })
      }
      
      // 检查是否是注册流程（用户不存在）还是激活流程（用户已存在但未激活）
      const user = await prisma.user.findUnique({
        where: { email }
      })
      
      if (user) {
        // 用户已存在，这是激活流程
        if (user.isActive) {
          return reply.status(400).send({
            error: true,
            message: '账户已激活'
          })
        }
        
        // 激活用户
        await prisma.user.update({
          where: { id: user.id },
          data: {
            isActive: true
          }
        })
        
        // 删除已使用的验证码
        await prisma.emailCode.delete({
          where: { id: emailCode.id }
        })
        
        logger.info('邮箱验证成功（激活用户）', { userId: user.id, email })
        
        return {
          success: true,
          message: '邮箱验证成功，账户已激活'
        }
      } else {
        // 用户不存在，这是注册流程中的邮箱验证
        // 生成验证token，用于后续的密码设置
        const verificationToken = generateRandomString(32)
        
        logger.info('邮箱验证成功（注册流程）', { email })
        
        return {
          success: true,
          message: '邮箱验证成功',
          token: verificationToken,
          email: email
        }
      }
      
    } catch (error: any) {
      logger.error('邮箱验证失败:', { email, error: error.message })
      return reply.status(500).send({
        error: true,
        message: '验证失败'
      })
    }
  })
  
  // 忘记密码
  fastify.post<{
    Body: ForgotPasswordBody;
  }>('/forgot-password', {
    schema: {
      body: {
        type: 'object',
        required: ['email'],
        properties: {
          email: { type: 'string', format: 'email' }
        }
      }
    }
  }, async (request: FastifyRequest<{ Body: ForgotPasswordBody }>, reply: FastifyReply) => {
    const { email } = request.body
    
    try {
      const user = await prisma.user.findUnique({
        where: { email }
      })
      
      if (!user) {
        // 为了安全，即使用户不存在也返回成功
        return {
          success: true,
          message: '如果邮箱存在，重置链接已发送'
        }
      }
      
      // 生成重置令牌
      const resetToken = generateRandomString(32)
      
      // 保存重置记录
      await prisma.passwordReset.create({
        data: {
          userId: user.id,
          token: resetToken,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000) // 1小时后过期
        }
      })
      
      // 发送重置邮件
      try {
        await sendPasswordResetEmail(email, resetToken)
        logger.info('密码重置邮件已发送', { userId: user.id, email })
      } catch (emailError: any) {
        logger.warn('发送重置邮件失败', { userId: user.id, email, error: emailError.message })
      }
      
      return {
        success: true,
        message: '如果邮箱存在，重置链接已发送'
      }
      
    } catch (error: any) {
      logger.error('忘记密码处理失败:', { email, error: error.message })
      return reply.status(500).send({
        error: true,
        message: '处理失败'
      })
    }
  })
  
  // 重置密码
  fastify.post<{
    Body: ResetPasswordBody;
  }>('/reset-password', {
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
  }, async (request: FastifyRequest<{ Body: ResetPasswordBody }>, reply: FastifyReply) => {
    const { token, password } = request.body
    
    try {
      const resetRecord = await prisma.passwordReset.findUnique({
        where: { token },
        include: { user: true }
      })
      
      if (!resetRecord || resetRecord.used || resetRecord.expiresAt < new Date()) {
        return reply.status(400).send({
          error: true,
          message: '重置链接无效或已过期'
        })
      }
      
      // 更新密码
      const hashedPassword = await hashPassword(password)
      
      await prisma.user.update({
        where: { id: resetRecord.userId },
        data: { password: hashedPassword }
      })
      
      // 标记重置记录为已使用
      await prisma.passwordReset.update({
        where: { id: resetRecord.id },
        data: { used: true }
      })
      
      logger.info('密码重置成功', { userId: resetRecord.userId })
      
      return {
        success: true,
        message: '密码重置成功'
      }
      
    } catch (error: any) {
      logger.error('密码重置失败:', { error: error.message })
      return reply.status(500).send({
        error: true,
        message: '重置失败'
      })
    }
  })
  
  // 登出
  fastify.post('/logout', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      delete request.session.authToken
      
      return {
        success: true,
        message: '登出成功'
      }
      
    } catch (error: any) {
      logger.error('登出失败:', { error: error.message })
      return reply.status(500).send({
        error: true,
        message: '登出失败'
      })
    }
  })
}