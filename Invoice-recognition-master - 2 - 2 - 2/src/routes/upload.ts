import path from 'path'
import fs from 'fs/promises'
import { pipeline } from 'stream/promises'
import { createWriteStream } from 'fs'
import { v4 as uuidv4 } from 'uuid'
import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'

import { logger } from '../config/logger.js'
import { config } from '../config/index.js'
import { prisma } from '../config/database.js'
import { processInvoiceFile } from '../services/invoice-processor.js'
import { AuthenticatedFastifyRequest, AuthUser, ApiResponse } from '../types/index.js'

// 请求参数类型定义
interface ProgressParams {
  sessionId: string;
}

// 使用自定义的认证请求类型
interface AuthenticatedRequest extends AuthenticatedFastifyRequest {
  authUser: NonNullable<AuthenticatedFastifyRequest['authUser']>; // 确保authUser存在
}

// 文件信息类型
interface UploadedFileInfo {
  originalName: string;
  filename: string;
  path: string;
  size: number;
}

export default async function uploadRoutes(fastify: FastifyInstance, options: any): Promise<void> {
  
  // 文件上传处理
  fastify.post('/upload', async (request: FastifyRequest, reply: FastifyReply) => {
    // 手动检查认证状态
    const token = request.session?.authToken
    if (!token) {
      logger.error('上传文件时缺少认证token')
      return reply.status(401).send({
        error: true,
        message: '用户未登录，请重新登录'
      })
    }
    
    // 获取认证用户信息
    let user: AuthUser | undefined
    
    try {
      const decoded = fastify.jwt.verify(token) as any
      user = {
        id: decoded.userId || decoded.sub,
        email: decoded.email,
        name: decoded.name
      }
      logger.info('从token获取用户信息成功', { userId: user.id, email: user.email })
    } catch (error: any) {
      logger.error('Token验证失败', { error: error.message })
      return reply.status(401).send({
        error: true,
        message: 'Token无效，请重新登录'
      })
    }
    
    // 确保用户ID存在
    if (!user || !user.id) {
      logger.error('用户ID缺失', { user })
      return reply.status(401).send({
        error: true,
        message: '用户信息不完整，请重新登录'
      })
    }
    
    try {
      // 获取上传的文件
      const files: UploadedFileInfo[] = []
      const parts = request.parts()
      
      logger.info('开始处理上传文件', { userId: user.id })
      
      for await (const part of parts) {
        logger.info('处理part', { 
          type: part.type,
          fieldname: part.fieldname,
          filename: (part as any).filename, // 类型断言处理filename
          mimetype: part.mimetype
        })
        
        if (part.type === 'file') {
          // 验证文件类型
          const filename = (part as any).filename as string
          const ext = path.extname(filename).toLowerCase().substring(1)
          
          logger.info('文件信息', { filename, ext, allowedExtensions: config.files.allowedExtensions })
          
          if (!config.files.allowedExtensions.includes(ext)) {
            throw new Error(`不支持的文件类型: ${ext}`)
          }
          
          // 生成唯一文件名
          const uniqueFilename = `${uuidv4()}_${filename}`
          const filePath = path.join(config.paths.uploads, uniqueFilename)
          
          // 保存文件
          await pipeline(part.file, createWriteStream(filePath))
          
          files.push({
            originalName: filename,
            filename: uniqueFilename,
            path: filePath,
            size: (await fs.stat(filePath)).size
          })
          
          logger.info('文件上传成功', {
            userId: user.id,
            filename,
            size: files[files.length - 1].size
          })
        }
      }
      
      logger.info('文件处理完成', { fileCount: files.length })
      
      if (files.length === 0) {
        return reply.status(400).send({
          error: true,
          message: '没有找到有效的文件'
        })
      }
      
      // 创建处理会话
      const session = await prisma.invoiceSession.create({
        data: {
          userId: user.id,
          status: 'processing',
          totalFiles: files.length,
          processedFiles: 0
        }
      })
      
      // 为每个文件创建发票记录，并添加初始的模拟数据
      const invoicePromises = files.map(file => 
        prisma.invoice.create({
          data: {
            sessionId: session.id,
            originalFileName: file.originalName,
            filePath: file.path,
            status: 'processing',
            // 添加初始的模拟数据，避免审核页面为空
            date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
            expenseName: '正在识别中...',
            summary: '系统正在分析发票内容，请稍候...',
            amount: 0,
            hasInvoice: '识别中'
          }
        })
      )
      
      const invoices = await Promise.all(invoicePromises)
      
      logger.info('处理会话创建成功', {
        sessionId: session.id,
        userId: user.id,
        fileCount: files.length
      })
      
      // 异步处理文件
      processFilesAsync(session.id, invoices, files)
      
      // 重定向到审核页面
      return reply.redirect(`/review/${session.id}`)
      
    } catch (error: any) {
      logger.error('文件上传失败:', {
        userId: user.id,
        error: error.message
      })
      
      return reply.status(500).send({
        error: true,
        message: '文件上传失败',
        detail: error.message
      })
    }
  })
  
  // 异步处理文件函数
  async function processFilesAsync(sessionId: string, invoices: any[], files: UploadedFileInfo[]): Promise<void> {
    try {
      let processedCount = 0
      
      // 并发处理文件（限制并发数为2）
      const concurrency = 2
      const chunks: any[][] = []
      
      for (let i = 0; i < invoices.length; i += concurrency) {
        chunks.push(invoices.slice(i, i + concurrency))
      }
      
      for (const chunk of chunks) {
        const promises = chunk.map(async (invoice, index) => {
          const file = files.find(f => f.originalName === invoice.originalFileName)
          
          if (!file) {
            logger.error('找不到对应的文件', { invoiceId: invoice.id, originalFileName: invoice.originalFileName })
            return
          }
          
          try {
            // 更新状态为处理中
            await prisma.invoice.update({
              where: { id: invoice.id },
              data: { status: 'processing' }
            })
            
            // 处理文件
            const result = await processInvoiceFile(file.path, invoice.originalFileName)
            
            if (result) {
              // 更新发票数据
              await prisma.invoice.update({
                where: { id: invoice.id },
                data: {
                  status: 'completed',
                  date: result.日期,
                  expenseName: result.费用名称,
                  summary: result.摘要,
                  amount: parseFloat(String(result.金额)) || 0,
                  hasInvoice: result.是否有发票,
                  ocrText: result.ocrText,
                  aiAnalysis: result.aiAnalysis,
                  // 新增字段：语义分析和数据校验结果
                  semanticAnalysis: result.semanticAnalysis ? JSON.stringify(result.semanticAnalysis) : undefined,
                  validationResult: result.validation ? JSON.stringify(result.validation) : undefined,
                  confidence: result.validation?.confidence || 0
                }
              })
              
              logger.info('文件处理成功', {
                sessionId,
                invoiceId: invoice.id,
                filename: invoice.originalFileName
              })
            } else {
              // 处理失败
              await prisma.invoice.update({
                where: { id: invoice.id },
                data: {
                  status: 'failed',
                  errorMessage: '无法提取有效数据'
                }
              })
              
              logger.warn('文件处理失败', {
                sessionId,
                invoiceId: invoice.id,
                filename: invoice.originalFileName
              })
            }
            
          } catch (error: any) {
            // 处理出错
            await prisma.invoice.update({
              where: { id: invoice.id },
              data: {
                status: 'failed',
                errorMessage: error.message
              }
            })
            
            logger.error('文件处理出错', {
              sessionId,
              invoiceId: invoice.id,
              filename: invoice.originalFileName,
              error: error.message
            })
          } finally {
            // 清理临时文件
            try {
              await fs.unlink(file.path)
            } catch (cleanupError: any) {
              logger.warn('清理临时文件失败', {
                filePath: file.path,
                error: cleanupError.message
              })
            }
          }
          
          processedCount++
          
          // 更新会话进度
          await prisma.invoiceSession.update({
            where: { id: sessionId },
            data: { processedFiles: processedCount }
          })
        })
        
        // 等待当前批次完成
        await Promise.all(promises)
      }
      
      // 更新会话状态为完成
      await prisma.invoiceSession.update({
        where: { id: sessionId },
        data: { 
          status: 'completed',
          processedFiles: invoices.length
        }
      })
      
      logger.info('所有文件处理完成', {
        sessionId,
        totalFiles: invoices.length
      })
      
    } catch (error: any) {
      logger.error('批量文件处理失败', {
        sessionId,
        error: error.message
      })
      
      // 更新会话状态为失败
      await prisma.invoiceSession.update({
        where: { id: sessionId },
        data: { status: 'failed' }
      })
    }
  }
  
  // 进度查询接口
  fastify.get<{
    Params: ProgressParams;
  }>('/progress/:sessionId', async (request: FastifyRequest<{ Params: ProgressParams }>, reply: FastifyReply) => {
    const { sessionId } = request.params
    
    // 手动检查认证状态
    const token = request.session?.authToken
    if (!token) {
      return reply.status(401).send({
        error: '用户未登录'
      })
    }
    
    // 获取认证用户信息
    let user: AuthUser | undefined
    
    try {
      const decoded = fastify.jwt.verify(token) as any
      user = {
        id: decoded.userId || decoded.sub,
        email: decoded.email,
        name: decoded.name
      }
    } catch (error: any) {
      logger.error('进度查询Token验证失败', { error: error.message })
      return reply.status(401).send({
        error: 'Token无效'
      })
    }
    
    if (!user || !user.id) {
      return reply.status(401).send({
        error: '用户信息不完整'
      })
    }
    
    try {
      const session = await prisma.invoiceSession.findFirst({
        where: {
          id: sessionId,
          userId: user.id
        }
      })
      
      if (!session) {
        return reply.status(404).send({
          error: '会话不存在'
        })
      }
      
      return {
        current: session.processedFiles,
        total: session.totalFiles,
        status: session.status === 'completed' ? '处理完成' : '处理中...',
        detail: `已处理 ${session.processedFiles}/${session.totalFiles} 个文件`
      }
      
    } catch (error: any) {
      logger.error('获取进度失败:', { 
        sessionId, 
        userId: user.id, 
        error: error.message 
      })
      
      return reply.status(500).send({
        error: '获取进度失败'
      })
    }
  })
}
