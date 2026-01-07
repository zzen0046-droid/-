import axios, { AxiosResponse } from 'axios'
import fs from 'fs/promises'
import { config } from '../config/index.js'
import { logger } from '../config/logger.js'
import { createInvoiceAnalysisPrompt, createImageAnalysisPrompt, createSemanticAnalysisPrompt } from './deepseek-prompts.js'

// AI API响应类型定义
interface AIUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

interface AIResponse {
  content: string;
  usage?: AIUsage;
  model?: string;
  timestamp: string;
}

interface AIAPIResponse {
  choices: Array<{
    message: {
      content: string;
    };
  }>;
  usage?: AIUsage;
  model?: string;
}

interface MockInvoiceData {
  日期: string;
  费用名称: string;
  摘要: string;
  金额: number;
  是否有发票: string;
}

interface TestConnectionResult {
  success: boolean;
  message: string;
  model?: string;
  responseTime?: string;
  timestamp?: string;
}

interface BatchAnalysisResult {
  content?: string;
  usage?: AIUsage;
  model?: string;
  timestamp?: string;
  error?: string;
  text?: string;
}

interface ModelInfo {
  model: string;
  apiUrl: string;
  timeout: number;
  hasApiKey: boolean;
  isMockMode: boolean;
}

interface PromptContext {
  fileType?: string;
  language?: string;
  requireJson?: boolean;
}

interface APIUsageLog extends AIUsage {
  timestamp: string;
  type: string;
  success: boolean;
  model: string;
}

// 调用AI API的主函数
export async function callAIAPI(prompt: string, type: 'text' | 'image' = 'text', imagePath: string | null = null): Promise<AIResponse> {
  try {
    logger.info('开始调用AI API', { type, hasImage: !!imagePath })
    
    // 如果是开发环境且API密钥是测试密钥，使用模拟响应
    if (config.ai.apiKey === 'sk-proj-test-key-for-development' || 
        (config.ai.apiKey && config.ai.apiKey.includes('test-key'))) {
      logger.info('使用模拟AI响应 (测试密钥)')
      return await mockAIResponse(prompt, type, imagePath)
    }
    
    logger.info('使用真实AI API', { 
      model: config.ai.model,
      apiUrl: config.ai.apiUrl,
      hasApiKey: !!config.ai.apiKey
    })
    
    const messages: any[] = []
    
    if (type === 'text') {
      // 纯文本分析
      messages.push({
        role: 'user',
        content: prompt
      })
    } else if (type === 'image' && imagePath) {
      // 图像分析
      const base64Image = await encodeImageToBase64(imagePath)
      
      messages.push({
        role: 'user',
        content: [
          {
            type: 'text',
            text: prompt
          },
          {
            type: 'image_url',
            image_url: {
              url: `data:image/jpeg;base64,${base64Image}`
            }
          }
        ]
      })
    } else {
      throw new Error('无效的分析类型或缺少图像路径')
    }
    
    const requestData = {
      model: config.ai.model,
      messages,
      max_tokens: 800,
      temperature: 0.1, // 降低随机性，提高准确性
      top_p: 0.9
    }
    
    const response: AxiosResponse<AIAPIResponse> = await axios.post(config.ai.apiUrl, requestData, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.ai.apiKey}`
      },
      timeout: config.ai.timeout
    })
    
    // 记录API调用
    logger.info('AI API调用成功', {
      type,
      model: config.ai.model,
      tokensUsed: response.data.usage?.total_tokens || 0,
      responseLength: response.data.choices?.[0]?.message?.content?.length || 0
    })
    
    // 提取响应内容
    if (response.data.choices && response.data.choices.length > 0) {
      const content = response.data.choices[0].message.content
      
      return {
        content,
        usage: response.data.usage,
        model: response.data.model,
        timestamp: new Date().toISOString()
      }
    } else {
      throw new Error('AI API响应格式异常')
    }
    
  } catch (error: any) {
    logger.error('AI API调用失败', {
      type,
      error: error.message,
      status: error.response?.status,
      statusText: error.response?.statusText
    })
    
    // 根据错误类型提供更具体的错误信息
    if (error.response) {
      const status = error.response.status
      const data = error.response.data
      
      if (status === 401) {
        throw new Error('AI API密钥无效或已过期')
      } else if (status === 429) {
        throw new Error('AI API调用频率超限，请稍后重试')
      } else if (status === 400) {
        throw new Error(`AI API请求参数错误: ${data.error?.message || '未知错误'}`)
      } else if (status >= 500) {
        throw new Error('AI API服务器错误，请稍后重试')
      } else {
        throw new Error(`AI API调用失败: ${data.error?.message || error.message}`)
      }
    } else if (error.code === 'ECONNABORTED') {
      throw new Error('AI API调用超时，请检查网络连接')
    } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
      throw new Error('无法连接到AI API服务器，请检查网络连接')
    } else {
      throw new Error(`AI API调用失败: ${error.message}`)
    }
  }
}

// 模拟AI响应（用于开发和测试）
async function mockAIResponse(prompt: string, type: 'text' | 'image', imagePath: string | null): Promise<AIResponse> {
  logger.info('使用模拟AI响应', { type, hasImage: !!imagePath })
  
  // 模拟处理延迟
  await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000))
  
  // 根据提示词类型生成不同的模拟响应
  let mockContent = ''
  
  if (prompt.includes('发票') || prompt.includes('收据')) {
    // 生成模拟的发票数据
    const mockInvoiceData = generateMockInvoiceData()
    mockContent = JSON.stringify(mockInvoiceData, null, 2)
  } else {
    mockContent = '这是一个模拟的AI响应，用于开发和测试目的。'
  }
  
  return {
    content: mockContent,
    usage: {
      prompt_tokens: 150,
      completion_tokens: 100,
      total_tokens: 250
    },
    model: 'mock-ai-model',
    timestamp: new Date().toISOString()
  }
}

// 生成模拟发票数据
function generateMockInvoiceData(): MockInvoiceData {
  const mockData: MockInvoiceData[] = [
    {
      日期: '2026.01.04',
      费用名称: '去麦当劳用餐',
      摘要: '和同事张三、李四在麦当劳吃工作午餐，讨论项目进展',
      金额: 89.5,
      是否有发票: '有'
    },
    {
      日期: '2026.01.03',
      费用名称: '滴滴打车费',
      摘要: '从公司到客户办公室参加会议的交通费',
      金额: 32.8,
      是否有发票: '有'
    },
    {
      日期: '2026.01.02',
      费用名称: '星巴克咖啡',
      摘要: '客户会议期间购买咖啡招待费用',
      金额: 156.0,
      是否有发票: '有'
    },
    {
      日期: '2026.01.01',
      费用名称: '办公用品采购',
      摘要: '购买打印纸、文件夹、签字笔等办公用品',
      金额: 245.6,
      是否有发票: '有'
    }
  ]
  
  // 随机选择一个模拟数据
  const randomIndex = Math.floor(Math.random() * mockData.length)
  return mockData[randomIndex]
}

// 将图像编码为Base64
async function encodeImageToBase64(imagePath: string): Promise<string> {
  try {
    const imageBuffer = await fs.readFile(imagePath)
    const base64String = imageBuffer.toString('base64')
    
    logger.debug('图像编码成功', {
      imagePath,
      size: imageBuffer.length,
      base64Length: base64String.length
    })
    
    return base64String
    
  } catch (error: any) {
    logger.error('图像编码失败', {
      imagePath,
      error: error.message
    })
    
    throw new Error(`图像编码失败: ${error.message}`)
  }
}

// 测试AI API连接
export async function testAIConnection(): Promise<TestConnectionResult> {
  try {
    const testPrompt = '请回复"连接测试成功"'
    
    const response = await callAIAPI(testPrompt, 'text')
    
    if (response.content) {
      logger.info('AI API连接测试成功')
      return {
        success: true,
        message: 'AI API连接正常',
        model: response.model,
        responseTime: new Date().toISOString()
      }
    } else {
      throw new Error('AI API响应为空')
    }
    
  } catch (error: any) {
    logger.error('AI API连接测试失败', { error: error.message })
    
    return {
      success: false,
      message: error.message,
      timestamp: new Date().toISOString()
    }
  }
}

// 批量处理文本
export async function batchAnalyzeTexts(texts: string[], batchSize: number = 5): Promise<BatchAnalysisResult[]> {
  const results: BatchAnalysisResult[] = []
  const batches: string[][] = []
  
  // 将文本分批
  for (let i = 0; i < texts.length; i += batchSize) {
    batches.push(texts.slice(i, i + batchSize))
  }
  
  logger.info('开始批量文本分析', {
    totalTexts: texts.length,
    batchCount: batches.length,
    batchSize
  })
  
  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i]
    const batchPromises = batch.map(text => 
      callAIAPI(text, 'text').catch((error: Error) => ({
        error: error.message,
        text
      }))
    )
    
    try {
      const batchResults = await Promise.all(batchPromises)
      results.push(...batchResults)
      
      logger.info(`批次 ${i + 1}/${batches.length} 处理完成`, {
        batchSize: batch.length,
        successCount: batchResults.filter(r => !('error' in r)).length
      })
      
      // 批次间延迟，避免API限流
      if (i < batches.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000))
      }
      
    } catch (error: any) {
      logger.error(`批次 ${i + 1} 处理失败`, { error: error.message })
      
      // 为失败的批次添加错误结果
      batch.forEach(text => {
        results.push({
          error: error.message,
          text
        })
      })
    }
  }
  
  logger.info('批量文本分析完成', {
    totalResults: results.length,
    successCount: results.filter(r => !('error' in r)).length,
    errorCount: results.filter(r => 'error' in r).length
  })
  
  return results
}

// 获取AI模型信息
export function getAIModelInfo(): ModelInfo {
  return {
    model: config.ai.model,
    apiUrl: config.ai.apiUrl,
    timeout: config.ai.timeout,
    hasApiKey: !!config.ai.apiKey,
    isMockMode: config.env === 'development' && config.ai.apiKey === 'sk-proj-test-key-for-development'
  }
}

// 估算token使用量（粗略估算）
export function estimateTokens(text: string): number {
  // 中文字符大约1个字符 = 1.5个token
  // 英文单词大约1个单词 = 1.3个token
  const chineseChars = (text.match(/[\u4e00-\u9fff]/g) || []).length
  const englishWords = (text.match(/[a-zA-Z]+/g) || []).length
  const otherChars = text.length - chineseChars - englishWords
  
  return Math.ceil(chineseChars * 1.5 + englishWords * 1.3 + otherChars * 0.5)
}

// 优化提示词
export function optimizePrompt(originalPrompt: string, context: PromptContext = {}): string {
  let optimizedPrompt = originalPrompt
  
  // 添加上下文信息
  if (context.fileType) {
    optimizedPrompt = `文件类型：${context.fileType}\n\n${optimizedPrompt}`
  }
  
  if (context.language) {
    optimizedPrompt = `请用${context.language}回复。\n\n${optimizedPrompt}`
  }
  
  // 添加格式要求
  if (context.requireJson) {
    optimizedPrompt += '\n\n请严格按照JSON格式返回结果，不要包含其他文字说明。'
  }
  
  return optimizedPrompt
}

// 记录AI API使用统计
export async function logAPIUsage(usage: AIUsage, type: string, success: boolean = true): Promise<void> {
  try {
    const logData: APIUsageLog = {
      timestamp: new Date().toISOString(),
      type,
      success,
      model: config.ai.model,
      ...usage
    }
    
    // 这里可以将使用统计保存到数据库
    logger.info('AI API使用统计', logData)
    
  } catch (error: any) {
    logger.error('记录API使用统计失败', { error: error.message })
  }
}