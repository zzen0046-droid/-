import fs from 'fs/promises'
import path from 'path'
import sharp from 'sharp'
import pdfParse from 'pdf-parse'
import pdf2pic from 'pdf2pic'

import { logger } from '../config/logger.js'
import { config } from '../config/index.js'
import { callAIAPI } from './ai-service.js'
import { extractTextWithOCR } from './ocr-service.js'
import { validateInvoiceData } from './data-validation.js'
import { analyzeInvoiceSemantics } from './semantic-analysis.js'
import { analyzeInvoiceFromOCR } from './intelligent-analyzer.js'
import { analyzeInvoiceWithDeepSeek, analyzeImageWithDeepSeek } from './deepseek-analyzer.js'
import { analyzeInvoiceWithEnhancedOCR } from './enhanced-ocr-analyzer.js'
import { InvoiceData, ProcessingResult } from '../types/index.js'

// 处理结果类型定义
interface ProcessedInvoiceResult extends InvoiceData {
  ocrText?: string | null;
  aiAnalysis?: any;
  semanticAnalysis?: any;
  validation?: any;
}

// OCR结果类型
interface OCRResult {
  text: string;
  confidence?: number;
  engine?: string;
  keywords?: string[];
}

// AI分析结果类型
interface AnalysisResult {
  日期?: string;
  费用名称?: string;
  摘要?: string;
  金额?: number;
  是否有发票?: string;
  confidence?: number;
  analysisMethod?: string;
  ocrEngine?: string;
  aiModel?: string;
}

// 语义分析结果类型
interface SemanticAnalysisResult {
  日期?: string;
  费用名称?: string;
  摘要?: string;
  金额?: number;
  是否有发票?: string;
  语义分析?: {
    confidence?: number;
    [key: string]: any;
  };
}

// 文件信息类型
interface FileInfo {
  size: number;
  extension: string;
  isImage: boolean;
  isPDF: boolean;
  created: Date;
  modified: Date;
}

// 处理发票文件的主函数
export async function processInvoiceFile(filePath: string | null, originalFileName: string | null): Promise<ProcessedInvoiceResult | null> {
  try {
    logger.info('开始处理发票文件', { filePath, originalFileName })
    
    if (!filePath || !originalFileName) {
      throw new Error('文件路径或文件名为空')
    }
    
    const fileExt = path.extname(originalFileName).toLowerCase()
    let imagePaths: string[] = []
    let ocrText: string | null = null
    let ocrConfidence = 0
    let ocrEngine: string | null = null
    let aiAnalysis: any = null
    let semanticAnalysis: SemanticAnalysisResult | null = null
    let analysisResult: AnalysisResult | null = null // 确保变量被声明
    
    // 根据文件类型进行处理
    if (fileExt === '.pdf') {
      // PDF文件处理
      try {
        imagePaths = await convertPdfToImages(filePath)
      } catch (pdfError: any) {
        logger.warn('PDF转换失败，将跳过OCR直接使用AI分析', { 
          originalFileName,
          error: pdfError.message 
        })
        // PDF转换失败时，我们可以尝试直接分析或使用模拟数据
        imagePaths = []
      }
    } else {
      // 图像文件处理
      imagePaths = [await processImageFile(filePath)]
    }
    
    if (imagePaths.length === 0 && fileExt === '.pdf') {
      // PDF转换失败，但我们仍然可以尝试处理
      logger.info('PDF转换失败，使用备用处理方案', { originalFileName })
      
      // 生成基于文件名的基础数据
      analysisResult = generateFallbackResult(originalFileName, filePath)
      aiAnalysis = { type: 'fallback', reason: 'PDF转换失败，使用备用方案' }
      
    } else if (imagePaths.length === 0) {
      throw new Error('无法处理文件或转换图像')
    } else {
      // 正常处理流程
      const primaryImagePath = imagePaths[0]
      
      // 尝试OCR文字识别
      if (config.ocr.enabled) {
        try {
          const ocrResult: OCRResult = await extractTextWithOCR(primaryImagePath, originalFileName)
          
          if (ocrResult && ocrResult.text) {
            ocrText = ocrResult.text
            ocrConfidence = ocrResult.confidence || 0
            ocrEngine = ocrResult.engine || 'Unknown'
            
            logger.info('OCR文字识别成功', { 
              originalFileName,
              textLength: ocrText.length,
              confidence: ocrConfidence,
              engine: ocrEngine,
              keywordCount: ocrResult.keywords?.length || 0
            })
          } else {
            throw new Error('OCR返回空结果')
          }
        } catch (ocrError: any) {
          logger.warn('OCR文字识别失败，将使用纯AI分析', { 
            originalFileName,
            error: ocrError.message 
          })
        }
      }
      
      // AI分析（优先使用增强OCR分析器）
      if (ocrText && ocrText.trim().length > 0) {
        try {
          // 优先使用增强OCR分析器 - 专门优化2026年发票
          analysisResult = await analyzeInvoiceWithEnhancedOCR(ocrText, originalFileName)
          
          logger.info('增强OCR分析成功', { 
            originalFileName,
            confidence: analysisResult?.confidence || 0,
            method: analysisResult?.analysisMethod
          })
          
          aiAnalysis = { 
            type: 'enhanced-ocr', 
            input: ocrText,
            confidence: analysisResult?.confidence || 0,
            method: analysisResult?.analysisMethod || 'unknown',
            engine: analysisResult?.ocrEngine || 'unknown'
          }
          
        } catch (enhancedError: any) {
          logger.warn('增强OCR分析失败，尝试DeepSeek分析', { 
            originalFileName,
            error: enhancedError.message 
          })
          
          try {
            // 备用方案1：DeepSeek AI分析OCR文本
            analysisResult = await analyzeInvoiceWithDeepSeek(ocrText, originalFileName)
            
            logger.info('DeepSeek分析成功', { 
              originalFileName,
              confidence: analysisResult?.confidence || 0,
              method: analysisResult?.analysisMethod
            })
            
            aiAnalysis = { 
              type: 'deepseek-ai', 
              input: ocrText,
              confidence: analysisResult?.confidence || 0,
              method: analysisResult?.analysisMethod || 'unknown',
              model: analysisResult?.aiModel || 'unknown'
            }
            
          } catch (deepseekError: any) {
            logger.warn('DeepSeek分析失败，尝试智能分析备用方案', { 
              originalFileName,
              error: deepseekError.message 
            })
            
            // 备用方案2：智能本地分析
            try {
              analysisResult = await analyzeInvoiceFromOCR(ocrText, originalFileName)
              
              logger.info('智能分析成功', { 
                originalFileName,
                confidence: analysisResult?.confidence || 0,
                method: analysisResult?.analysisMethod
              })
              
              aiAnalysis = { 
                type: 'intelligent-local', 
                input: ocrText,
                confidence: analysisResult?.confidence || 0,
                method: analysisResult?.analysisMethod || 'unknown'
              }
              
            } catch (intelligentError: any) {
              logger.warn('智能分析也失败，使用语义分析', { 
                originalFileName,
                error: intelligentError.message 
              })
              
              // 备用方案3：语义分析
              try {
                semanticAnalysis = await analyzeInvoiceSemantics(ocrText, primaryImagePath ?? null)
                logger.info('语义分析成功', { 
                  originalFileName,
                  confidence: semanticAnalysis.语义分析?.confidence || 0
                })
                
                analysisResult = {
                  日期: semanticAnalysis.日期,
                  费用名称: semanticAnalysis.费用名称,
                  摘要: semanticAnalysis.摘要,
                  金额: semanticAnalysis.金额,
                  是否有发票: semanticAnalysis.是否有发票
                }
                aiAnalysis = { type: 'semantic', input: ocrText, semanticData: semanticAnalysis.语义分析 }
                
              } catch (semanticError: any) {
                logger.error('所有分析方法都失败了', { 
                  originalFileName,
                  enhancedError: enhancedError.message,
                  deepseekError: deepseekError.message,
                  intelligentError: intelligentError.message,
                  semanticError: semanticError.message
                })
                throw new Error('发票分析失败')
              }
            }
          }
        }
      } else {
        // 使用图像进行AI分析
        analysisResult = await analyzeImageWithAI(primaryImagePath)
        aiAnalysis = { type: 'image', imagePath: primaryImagePath }
      }
    }
    
    // 数据校验和清洗
    let validationResult: any = null
    if (analysisResult) {
      try {
        validationResult = validateInvoiceData(analysisResult)
        logger.info('数据校验完成', { 
          originalFileName,
          isValid: validationResult.isValid,
          confidence: validationResult.confidence,
          errorCount: validationResult.errors.length,
          warningCount: validationResult.warnings.length
        })
        
        // 使用清洗后的数据
        if (validationResult.isValid || validationResult.confidence > 50) {
          analysisResult = validationResult.cleanedData
        }
      } catch (validationError: any) {
        logger.warn('数据校验失败，使用原始数据', { 
          originalFileName,
          error: validationError.message 
        })
      }
    }
    
    // 清理临时图像文件
    await cleanupTempImages(imagePaths, filePath)
    
    // 验证分析结果
    if (!isValidAnalysisResult(analysisResult)) {
      logger.warn('AI分析结果无效', { originalFileName, result: analysisResult })
      return null
    }
    
    logger.info('发票文件处理成功', { 
      originalFileName,
      hasOCR: !!ocrText,
      hasSemanticAnalysis: !!semanticAnalysis,
      hasValidation: !!validationResult,
      finalConfidence: validationResult?.confidence || 0,
      result: analysisResult 
    })
    
    return {
      ...analysisResult,
      ocrText,
      aiAnalysis,
      semanticAnalysis: semanticAnalysis?.语义分析 || null,
      validation: validationResult
    }
    
  } catch (error: any) {
    logger.error('处理发票文件失败', { 
      filePath, 
      originalFileName, 
      error: error.message 
    })
    
    // 清理可能的临时文件
    try {
      await cleanupTempImages([], filePath)
    } catch (cleanupError: any) {
      logger.warn('清理临时文件失败', { error: cleanupError.message })
    }
    
    throw error
  }
}
// 将PDF转换为图像
async function convertPdfToImages(pdfPath: string): Promise<string[]> {
  try {
    // 检查是否有pdf2pic依赖
    const convert = pdf2pic.fromPath(pdfPath, {
      density: 200,           // 输出分辨率
      saveFilename: "page",   // 输出文件名前缀
      savePath: config.paths.temp, // 输出目录
      format: "jpg",          // 输出格式
      width: 2000,            // 最大宽度
      height: 2000            // 最大高度
    })
    
    // 转换第一页（通常发票只有一页）
    const result = await convert(1, { responseType: "image" })
    
    if (!result || !result.path) {
      throw new Error('PDF转换失败')
    }
    
    logger.info('PDF转换成功', { 
      pdfPath, 
      imagePath: result.path 
    })
    
    return [result.path]
    
  } catch (error: any) {
    logger.error('PDF转换失败', { pdfPath, error: error.message })
    
    // 如果PDF转换失败，尝试直接使用PDF文件路径
    // 某些OCR服务可能支持直接处理PDF
    logger.warn('PDF转换失败，尝试直接处理PDF文件', { pdfPath })
    return [pdfPath] // 返回原PDF路径，让OCR服务尝试处理
  }
}

// 处理图像文件（优化和标准化）
async function processImageFile(imagePath: string): Promise<string> {
  try {
    const outputPath = path.join(
      config.paths.temp, 
      `processed_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.jpg`
    )
    
    // 使用Sharp优化图像
    await sharp(imagePath)
      .resize(2000, 2000, { 
        fit: 'inside',
        withoutEnlargement: true 
      })
      .jpeg({ 
        quality: 90,
        progressive: true 
      })
      .toFile(outputPath)
    
    logger.info('图像处理成功', { 
      inputPath: imagePath, 
      outputPath 
    })
    
    return outputPath
    
  } catch (error: any) {
    logger.error('图像处理失败', { imagePath, error: error.message })
    throw new Error(`图像处理失败: ${error.message}`)
  }
}

// 使用AI分析OCR文本
async function analyzeTextWithAI(text: string): Promise<AnalysisResult> {
  const prompt = `
这是一张发票或收据的OCR文本。请从以下文本中提取信息：

${text}

请提取以下信息：
1. 日期（格式：YYYY.MM.DD）
2. 费用名称（请具体描述，例如：'去xx餐厅吃饭'而不是简单的'餐饮费'）
3. 摘要（请详细描述，例如：'和xxx同事去xx餐厅吃工作餐'）
4. 金额（元）
5. 是否有正式发票（有/无）

请以JSON格式返回，格式为：
{
  "日期": "YYYY.MM.DD",
  "费用名称": "文本",
  "摘要": "文本", 
  "金额": 数值,
  "是否有发票": "有/无"
}

请务必保持日期格式正确，如YYYY.MM.DD（例如2025.1.18），并且提供具体的费用名称和详细的摘要描述。
`
  
  try {
    const response = await callAIAPI(prompt, 'text')
    return parseAIResponse(response)
  } catch (error: any) {
    logger.error('AI文本分析失败', { error: error.message })
    throw error
  }
}

// 使用AI分析图像
async function analyzeImageWithAI(imagePath: string): Promise<AnalysisResult> {
  const prompt = `
这是一张发票或收据图片。请提取以下信息：
1. 日期（格式：YYYY.MM.DD）
2. 费用名称（请具体描述，例如：'去xx餐厅吃饭'而不是简单的'餐饮费'）
3. 摘要（请详细描述，例如：'和xxx同事去xx餐厅吃工作餐'）
4. 金额（元）
5. 是否有正式发票（有/无）

请以JSON格式返回，格式为：
{
  "日期": "YYYY.MM.DD",
  "费用名称": "文本",
  "摘要": "文本",
  "金额": 数值,
  "是否有发票": "有/无"
}

请务必保持日期格式正确，如YYYY.MM.DD（例如2025.1.18），并且提供具体的费用名称和详细的摘要描述。
`
  
  try {
    const response = await callAIAPI(prompt, 'image', imagePath)
    return parseAIResponse(response)
  } catch (error: any) {
    logger.error('AI图像分析失败', { imagePath, error: error.message })
    throw error
  }
}

// 解析AI响应
function parseAIResponse(response: any): AnalysisResult {
  try {
    // 尝试从响应中提取JSON
    const content = response.content || response
    
    // 查找JSON部分
    const jsonStart = content.indexOf('{')
    const jsonEnd = content.lastIndexOf('}')
    
    if (jsonStart === -1 || jsonEnd === -1) {
      throw new Error('响应中未找到JSON数据')
    }
    
    const jsonStr = content.substring(jsonStart, jsonEnd + 1)
    const parsed = JSON.parse(jsonStr)
    
    // 标准化字段名
    const result: AnalysisResult = {
      日期: parsed.日期 || parsed.date || '',
      费用名称: parsed.费用名称 || parsed.expenseName || parsed.description || '',
      摘要: parsed.摘要 || parsed.summary || parsed.detail || '',
      金额: parseFloat(parsed.金额 || parsed.amount || 0),
      是否有发票: parsed.是否有发票 || parsed.hasInvoice || '无'
    }
    
    return result
    
  } catch (error: any) {
    logger.error('解析AI响应失败', { response, error: error.message })
    
    // 尝试手动提取信息
    return extractDataManually(response.content || response)
  }
}

// 手动提取数据（当JSON解析失败时）
function extractDataManually(text: string): AnalysisResult {
  const data: AnalysisResult = {
    日期: '',
    费用名称: '',
    摘要: '',
    金额: 0,
    是否有发票: '无'
  }
  
  const lines = text.split('\n')
  
  for (const line of lines) {
    const lowerLine = line.toLowerCase()
    
    if ((lowerLine.includes('日期') || lowerLine.includes('date')) && line.includes(':')) {
      data.日期 = extractValue(line)
    } else if ((lowerLine.includes('费用') || lowerLine.includes('expense')) && line.includes(':')) {
      data.费用名称 = extractValue(line)
    } else if ((lowerLine.includes('摘要') || lowerLine.includes('summary')) && line.includes(':')) {
      data.摘要 = extractValue(line)
    } else if ((lowerLine.includes('金额') || lowerLine.includes('amount')) && line.includes(':')) {
      const amountStr = extractValue(line)
      data.金额 = parseFloat(amountStr.replace(/[^\d.]/g, '')) || 0
    } else if ((lowerLine.includes('发票') || lowerLine.includes('invoice')) && line.includes(':')) {
      const invoiceValue = extractValue(line).toLowerCase()
      data.是否有发票 = (invoiceValue.includes('有') || invoiceValue.includes('yes') || invoiceValue.includes('true')) ? '有' : '无'
    }
  }
  
  return data
}

// 从行中提取值
function extractValue(line: string): string {
  const parts = line.split(':')
  if (parts.length > 1) {
    return parts[1].trim().replace(/["""]/g, '').replace(/,$/, '')
  }
  return ''
}

// 验证分析结果是否有效
function isValidAnalysisResult(result: AnalysisResult | null): boolean {
  if (!result || typeof result !== 'object') {
    return false
  }
  
  // 检查必要字段
  const requiredFields: (keyof AnalysisResult)[] = ['日期', '费用名称', '摘要', '金额']
  for (const field of requiredFields) {
    if (!result.hasOwnProperty(field)) {
      return false
    }
  }
  
  // 检查日期格式
  if (result.日期) {
    const datePattern = /^\d{4}\.\d{1,2}\.\d{1,2}$/
    if (!datePattern.test(result.日期)) {
      logger.warn('日期格式不正确', { date: result.日期 })
      // 不直接返回false，允许日期格式稍有偏差
    }
  }
  
  // 检查金额是否为有效数字
  const amount = parseFloat(String(result.金额))
  if (isNaN(amount) || amount < 0) {
    logger.warn('金额无效', { amount: result.金额 })
    result.金额 = 0 // 设置默认值
  }
  
  // 检查是否有基本内容
  if (!result.费用名称 && !result.摘要) {
    logger.warn('缺少费用名称和摘要')
    return false
  }
  
  return true
}

// 清理临时图像文件
async function cleanupTempImages(imagePaths: string[], originalPath: string | null): Promise<void> {
  const pathsToClean = [...imagePaths]
  
  // 如果原文件在temp目录中，也要清理
  if (originalPath && originalPath.includes(config.paths.temp)) {
    pathsToClean.push(originalPath)
  }
  
  for (const imagePath of pathsToClean) {
    try {
      await fs.unlink(imagePath)
      logger.debug('临时文件清理成功', { imagePath })
    } catch (error: any) {
      logger.warn('清理临时文件失败', { 
        imagePath, 
        error: error.message 
      })
    }
  }
}

// 获取文件信息
export async function getFileInfo(filePath: string): Promise<FileInfo> {
  try {
    const stats = await fs.stat(filePath)
    const ext = path.extname(filePath).toLowerCase()
    
    return {
      size: stats.size,
      extension: ext,
      isImage: ['.jpg', '.jpeg', '.png', '.webp'].includes(ext),
      isPDF: ext === '.pdf',
      created: stats.birthtime,
      modified: stats.mtime
    }
  } catch (error: any) {
    logger.error('获取文件信息失败', { filePath, error: error.message })
    throw error
  }
}

// 生成备用结果（当PDF转换失败时）
function generateFallbackResult(originalFileName: string, filePath: string): AnalysisResult {
  const today = new Date()
  const dateStr = `${today.getFullYear()}.${(today.getMonth() + 1).toString().padStart(2, '0')}.${today.getDate().toString().padStart(2, '0')}`
  
  // 基于文件名推测内容
  let expenseName = '费用支出'
  let summary = '无法自动识别，请手动填写'
  
  const fileName = originalFileName.toLowerCase()
  
  if (fileName.includes('发票') || fileName.includes('invoice')) {
    expenseName = '发票费用'
    summary = '发票文件，请查看原文件并手动填写详细信息'
  } else if (fileName.includes('收据') || fileName.includes('receipt')) {
    expenseName = '收据费用'
    summary = '收据文件，请查看原文件并手动填写详细信息'
  } else if (fileName.includes('餐') || fileName.includes('meal')) {
    expenseName = '餐饮费用'
    summary = '餐饮相关费用，请查看原文件确认详情'
  } else if (fileName.includes('交通') || fileName.includes('transport')) {
    expenseName = '交通费用'
    summary = '交通相关费用，请查看原文件确认详情'
  }
  
  return {
    日期: dateStr,
    费用名称: expenseName,
    摘要: summary,
    金额: 0,
    是否有发票: '需确认'
  }
}

// 验证文件是否可处理
export function isProcessableFile(filename: string): boolean {
  const ext = path.extname(filename).toLowerCase().substring(1)
  return config.files.allowedExtensions.includes(ext)
}