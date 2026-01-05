import Fastify from 'fastify'
import fastifyStatic from '@fastify/static'
import fastifyView from '@fastify/view'
import fastifyCors from '@fastify/cors'
import fastifyJwt from '@fastify/jwt'
import fastifyCookie from '@fastify/cookie'
import fastifySession from '@fastify/session'
import fastifyMultipart from '@fastify/multipart'
import handlebars from 'handlebars'
import bcrypt from 'bcryptjs'
import nodemailer from 'nodemailer'
import path from 'path'
import { fileURLToPath } from 'url'
import { PrismaClient } from '@prisma/client'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// 初始化Prisma客户端
const prisma = new PrismaClient()

// 创建Fastify实例
const fastify = Fastify({
  logger: false,
  trustProxy: true
})

// 注册插件
await fastify.register(fastifyCors, {
  origin: true,
  credentials: true
})

await fastify.register(fastifyCookie)

await fastify.register(fastifySession, {
  secret: 'your-secret-key-here-make-it-long-and-random-for-production',
  cookie: {
    maxAge: 24 * 60 * 60 * 1000, // 24小时
    secure: false,
    httpOnly: true
  }
})

await fastify.register(fastifyJwt, {
  secret: 'your-super-secret-jwt-key'
})

await fastify.register(fastifyMultipart)

await fastify.register(fastifyView, {
  engine: {
    handlebars: handlebars
  },
  root: path.join(process.cwd(), '..', 'templates'),
  layout: false
})

// 邮件配置
const transporter = nodemailer.createTransport({
  host: 'smtp.qq.com',
  port: 587,
  secure: false,
  auth: {
    user: '2217778082@qq.com',
    pass: 'jtbwqdresyonebgf'
  }
})

// 验证码存储（生产环境应使用Redis）
const verificationCodes = new Map()

// 健康检查
fastify.get('/health', async (request, reply) => {
  return {
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'auth-service',
    version: '1.0.0'
  }
})

// 登录页面
fastify.get('/', async (request, reply) => {
  return reply.view('login.html')
})

// 发送验证码
fastify.post('/auth/pre-send-code', async (request, reply) => {
  const { email } = request.body
  
  if (!email) {
    return reply.status(400).send({
      success: false,
      error: '邮箱地址不能为空'
    })
  }
  
  // 生成6位验证码
  const code = Math.floor(100000 + Math.random() * 900000).toString()
  
  // 存储验证码（5分钟有效期）
  verificationCodes.set(email, {
    code,
    expires: Date.now() + 5 * 60 * 1000
  })
  
  try {
    // 发送邮件
    await transporter.sendMail({
      from: '2217778082@qq.com',
      to: email,
      subject: '发票识别系统 - 登录验证码',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">发票识别系统</h2>
          <p>您的登录验证码是：</p>
          <div style="background: #f5f5f5; padding: 20px; text-align: center; font-size: 24px; font-weight: bold; color: #667eea; margin: 20px 0;">
            ${code}
          </div>
          <p style="color: #666;">验证码有效期为5分钟，请及时使用。</p>
          <p style="color: #999; font-size: 12px;">如果这不是您的操作，请忽略此邮件。</p>
        </div>
      `
    })
    
    console.log(`验证码已发送到 ${email}: ${code}`)
    
    return {
      success: true,
      message: '验证码已发送到您的邮箱'
    }
  } catch (error) {
    console.error('发送邮件失败:', error)
    return reply.status(500).send({
      success: false,
      error: '发送验证码失败，请稍后重试'
    })
  }
})

// 验证码登录
fastify.post('/auth/verify-code', async (request, reply) => {
  const { email, code } = request.body
  
  if (!email || !code) {
    return reply.status(400).send({
      success: false,
      error: '邮箱和验证码不能为空'
    })
  }
  
  // 检查验证码
  const storedData = verificationCodes.get(email)
  if (!storedData) {
    return reply.status(400).send({
      success: false,
      error: '验证码不存在或已过期'
    })
  }
  
  if (Date.now() > storedData.expires) {
    verificationCodes.delete(email)
    return reply.status(400).send({
      success: false,
      error: '验证码已过期'
    })
  }
  
  if (storedData.code !== code) {
    return reply.status(400).send({
      success: false,
      error: '验证码错误'
    })
  }
  
  // 验证码正确，删除已使用的验证码
  verificationCodes.delete(email)
  
  try {
    // 查找或创建用户
    let user = await prisma.user.findUnique({
      where: { email }
    })
    
    if (!user) {
      // 新用户，创建账户
      user = await prisma.user.create({
        data: {
          email,
          isActive: true,
          createdAt: new Date()
        }
      })
    }
    
    // 生成JWT token
    const token = fastify.jwt.sign({
      sub: user.id,
      email: user.email,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60) // 24小时
    })
    
    console.log(`用户登录成功: ${email}`)
    
    return {
      success: true,
      message: '登录成功',
      token,
      user: {
        id: user.id,
        email: user.email
      },
      redirectUrl: 'http://localhost:5002/auth/callback'
    }
  } catch (error) {
    console.error('登录处理失败:', error)
    return reply.status(500).send({
      success: false,
      error: '登录失败，请稍后重试'
    })
  }
})

// 密码登录
fastify.post('/auth/login', async (request, reply) => {
  const { email, password } = request.body
  
  if (!email || !password) {
    return reply.status(400).send({
      success: false,
      error: '邮箱和密码不能为空'
    })
  }
  
  try {
    // 查找用户
    const user = await prisma.user.findUnique({
      where: { email }
    })
    
    if (!user || !user.password) {
      return reply.status(400).send({
        success: false,
        error: '用户不存在或未设置密码'
      })
    }
    
    // 验证密码
    const isValidPassword = await bcrypt.compare(password, user.password)
    if (!isValidPassword) {
      return reply.status(400).send({
        success: false,
        error: '密码错误'
      })
    }
    
    // 生成JWT token
    const token = fastify.jwt.sign({
      sub: user.id,
      email: user.email,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60) // 24小时
    })
    
    console.log(`用户密码登录成功: ${email}`)
    
    return {
      success: true,
      message: '登录成功',
      token,
      user: {
        id: user.id,
        email: user.email
      },
      redirectUrl: 'http://localhost:5002/auth/callback'
    }
  } catch (error) {
    console.error('密码登录失败:', error)
    return reply.status(500).send({
      success: false,
      error: '登录失败，请稍后重试'
    })
  }
})

// 设置密码
fastify.post('/auth/set-password', async (request, reply) => {
  const { email, password } = request.body
  
  if (!email || !password) {
    return reply.status(400).send({
      success: false,
      error: '邮箱和密码不能为空'
    })
  }
  
  if (password.length < 6) {
    return reply.status(400).send({
      success: false,
      error: '密码长度至少6位'
    })
  }
  
  try {
    // 加密密码
    const hashedPassword = await bcrypt.hash(password, 10)
    
    // 更新用户密码
    const user = await prisma.user.update({
      where: { email },
      data: { password: hashedPassword }
    })
    
    // 生成JWT token
    const token = fastify.jwt.sign({
      sub: user.id,
      email: user.email,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60) // 24小时
    })
    
    console.log(`用户设置密码成功: ${email}`)
    
    return {
      success: true,
      message: '密码设置成功',
      token,
      user: {
        id: user.id,
        email: user.email
      },
      redirectUrl: 'http://localhost:5002/auth/callback'
    }
  } catch (error) {
    console.error('设置密码失败:', error)
    return reply.status(500).send({
      success: false,
      error: '设置密码失败，请稍后重试'
    })
  }
})

// 注册路由（与验证码登录相同的逻辑）
fastify.post('/auth/register', async (request, reply) => {
  const { email, code } = request.body
  
  if (!email || !code) {
    return reply.status(400).send({
      success: false,
      error: '邮箱和验证码不能为空'
    })
  }
  
  // 检查验证码
  const storedData = verificationCodes.get(email)
  if (!storedData) {
    return reply.status(400).send({
      success: false,
      error: '验证码不存在或已过期'
    })
  }
  
  if (Date.now() > storedData.expires) {
    verificationCodes.delete(email)
    return reply.status(400).send({
      success: false,
      error: '验证码已过期'
    })
  }
  
  if (storedData.code !== code) {
    return reply.status(400).send({
      success: false,
      error: '验证码错误'
    })
  }
  
  // 验证码正确，删除已使用的验证码
  verificationCodes.delete(email)
  
  try {
    // 查找或创建用户
    let user = await prisma.user.findUnique({
      where: { email }
    })
    
    if (!user) {
      // 新用户，创建账户
      user = await prisma.user.create({
        data: {
          email,
          isActive: true,
          createdAt: new Date()
        }
      })
      console.log(`新用户注册成功: ${email}`)
    } else {
      console.log(`用户登录成功: ${email}`)
    }
    
    // 生成JWT token
    const token = fastify.jwt.sign({
      sub: user.id,
      email: user.email,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60) // 24小时
    })
    
    return {
      success: true,
      message: user.password ? '登录成功' : '注册成功',
      token,
      user: {
        id: user.id,
        email: user.email,
        hasPassword: !!user.password
      },
      redirectUrl: 'http://localhost:5002/auth/callback'
    }
  } catch (error) {
    console.error('注册/登录处理失败:', error)
    return reply.status(500).send({
      success: false,
      error: '注册失败，请稍后重试'
    })
  }
})

// 启动服务器
async function start() {
  try {
    const address = await fastify.listen({
      port: 5003,
      host: '0.0.0.0'
    })
    
    console.log(`🚀 认证服务启动成功`)
    console.log(`📡 服务地址: ${address}`)
    console.log(`🏥 健康检查: ${address}/health`)
    console.log(`🔐 登录页面: ${address}/`)
    
  } catch (error) {
    console.error('❌ 认证服务启动失败:', error)
    process.exit(1)
  }
}

start()