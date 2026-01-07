// DeepSeek AI 发票分析器
import { callAIAPI } from './ai-service.js'
import { createInvoiceAnalysisPrompt, createImageAnalysisPrompt } from './deepseek-prompts.js'
import { logger } from '../config/logger.js'

// 类型定义
interface AnalysisResult {
  日期: string;
  费用名称: string;
  摘要: string;
  金额: number;
  是否有发票: string;
  confidence: number;
  analysisMethod: string;
  aiModel: string;
}

interface StandardizedResult {
  日期: string;
  费用名称: string;
  摘要: string;
  金额: number;
  是否有发票: string;
}

// 使用DeepSeek分析OCR文本
export async function analyzeInvoiceWithDeepSeek(ocrText: string, originalFileName: string = ''): Promise<AnalysisResult> {
  try {
    logger.info('开始DeepSeek发票分析', { 
      textLength: ocrText?.length || 0,
      fileName: originalFileName 
    })
    
    if (!ocrText || ocrText.trim().length === 0) {
      throw new Error('OCR文本为空')
    }
    
    // 使用DeepSeek专用提示词
    const prompt = createInvoiceAnalysisPrompt(ocrText)
    
    // 调用DeepSeek API
    const aiResponse = await callAIAPI(prompt, 'text')
    
    if (!aiResponse || !aiResponse.content) {
      throw new Error('DeepSeek API返回空结果')
    }
    
    // 解析AI返回的JSON
    let analysisResult: any
    try {
      // 清理可能的markdown格式
      let cleanContent = aiResponse.content.trim()
      if (cleanContent.startsWith('```json')) {
        cleanContent = cleanContent.replace(/```json\n?/, '').replace(/\n?```$/, '')
      }
      if (cleanContent.startsWith('```')) {
        cleanContent = cleanContent.replace(/```\n?/, '').replace(/\n?```$/, '')
      }
      
      analysisResult = JSON.parse(cleanContent)
    } catch (parseError: any) {
      logger.warn('DeepSeek返回结果解析失败，使用备用解析', { 
        error: parseError.message,
        content: aiResponse.content.substring(0, 200)
      })
      
      // 备用解析方法
      analysisResult = parseAIResponseFallback(aiResponse.content)
    }
    
    // 验证和标准化结果
    const standardizedResult = standardizeAnalysisResult(analysisResult)
    
    logger.info('DeepSeek发票分析完成', {
      fileName: originalFileName,
      hasDate: !!standardizedResult.日期,
      hasAmount: standardizedResult.金额 > 0,
      hasExpenseName: !!standardizedResult.费用名称
    })
    
    return {
      ...standardizedResult,
      confidence: 90, // DeepSeek通常有较高的准确性
      analysisMethod: 'deepseek-ai',
      aiModel: 'deepseek-chat'
    }
    
  } catch (error: any) {
    logger.error('DeepSeek发票分析失败', { 
      error: error.message,
      fileName: originalFileName 
    })
    throw error
  }
}

// 使用DeepSeek分析图像
export async function analyzeImageWithDeepSeek(imagePath: string, originalFileName: string = ''): Promise<AnalysisResult> {
  try {
    logger.info('开始DeepSeek图像分析', { 
      imagePath,
      fileName: originalFileName 
    })
    
    // 使用DeepSeek图像分析提示词
    const prompt = createImageAnalysisPrompt()
    
    // 调用DeepSeek API进行图像分析
    const aiResponse = await callAIAPI(prompt, 'image', imagePath)
    
    if (!aiResponse || !aiResponse.content) {
      throw new Error('DeepSeek图像分析返回空结果')
    }
    
    // 解析AI返回的JSON
    let analysisResult: any
    try {
      let cleanContent = aiResponse.content.trim()
      if (cleanContent.startsWith('```json')) {
        cleanContent = cleanContent.replace(/```json\n?/, '').replace(/\n?```$/, '')
      }
      
      analysisResult = JSON.parse(cleanContent)
    } catch (parseError: any) {
      logger.warn('DeepSeek图像分析结果解析失败', { 
        error: parseError.message 
      })
      analysisResult = parseAIResponseFallback(aiResponse.content)
    }
    
    const standardizedResult = standardizeAnalysisResult(analysisResult)
    
    logger.info('DeepSeek图像分析完成', {
      fileName: originalFileName,
      confidence: 85
    })
    
    return {
      ...standardizedResult,
      confidence: 85,
      analysisMethod: 'deepseek-image',
      aiModel: 'deepseek-chat'
    }
    
  } catch (error: any) {
    logger.error('DeepSeek图像分析失败', { 
      error: error.message,
      fileName: originalFileName 
    })
    throw error
  }
}

// 备用解析方法 - 当JSON解析失败时使用
function parseAIResponseFallback(content: string): any {
  const result = {
    日期: '',
    费用名称: '商业支出',
    摘要: '费用支出',
    金额: 0,
    是否有发票: '无'
  }
  
  // 尝试从文本中提取信息
  const lines = content.split('\n')
  
  for (const line of lines) {
    // 提取日期
    const dateMatch = line.match(/日期[：:]\s*["']?([^"'\n,]+)["']?/i)
    if (dateMatch) {
      result.日期 = dateMatch[1].trim()
    }
    
    // 提取费用名称
    const expenseMatch = line.match(/费用名称[：:]\s*["']?([^"'\n,]+)["']?/i)
    if (expenseMatch) {
      result.费用名称 = expenseMatch[1].trim()
    }
    
    // 提取摘要
    const summaryMatch = line.match(/摘要[：:]\s*["']?([^"'\n,]+)["']?/i)
    if (summaryMatch) {
      result.摘要 = summaryMatch[1].trim()
    }
    
    // 提取金额
    const amountMatch = line.match(/金额[：:]\s*["']?(\d+\.?\d*)["']?/i)
    if (amountMatch) {
      result.金额 = parseFloat(amountMatch[1])
    }
    
    // 提取发票状态
    const invoiceMatch = line.match(/是否有发票[：:]\s*["']?([^"'\n,]+)["']?/i)
    if (invoiceMatch) {
      result.是否有发票 = invoiceMatch[1].trim()
    }
  }
  
  return result
}

// 标准化分析结果
function standardizeAnalysisResult(result: any): StandardizedResult {
  const standardized: StandardizedResult = {
    日期: result.日期 || result.date || '',
    费用名称: result.费用名称 || result.expenseName || '商业支出',
    摘要: result.摘要 || result.summary || '费用支出',
    金额: parseFloat(result.金额 || result.amount || 0),
    是否有发票: result.是否有发票 || result.hasInvoice || '无'
  }
  
  // 验证日期格式
  if (standardized.日期 && !standardized.日期.match(/^\d{4}\.\d{2}\.\d{2}$/)) {
    // 尝试转换日期格式
    const dateStr = standardized.日期.replace(/[年月]/g, '.').replace(/日/g, '').replace(/[-\/]/g, '.')
    const dateParts = dateStr.split('.').filter(p => p.trim())
    
    if (dateParts.length >= 3) {
      const [year, month, day] = dateParts
      if (year.length === 4) {
        standardized.日期 = `${year}.${month.padStart(2, '0')}.${day.padStart(2, '0')}`
      }
    }
  }
  
  // 验证金额
  if (isNaN(standardized.金额) || standardized.金额 < 0) {
    standardized.金额 = 0
  }
  
  return standardized
}