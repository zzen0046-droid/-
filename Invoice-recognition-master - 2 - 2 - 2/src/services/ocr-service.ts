import { spawn, ChildProcess } from 'child_process'
import fs from 'fs/promises'
import path from 'path'
import { config } from '../config/index.js'
import { logger } from '../config/logger.js'
import { checkTesseractAvailability, extractTextWithTesseract, processOCRText } from './tesseract-ocr.js'
import { smartTextExtraction } from './simple-ocr.js'

// OCR结果类型定义
interface OCRResult {
  text: string;
  confidence: number;
  engine: string;
  keywords: string[];
  lines: string[];
}

interface BatchOCRResult {
  imagePath: string;
  text?: OCRResult;
  error?: string;
  success: boolean;
}

interface OCRValidationResult {
  valid: boolean;
  reason?: string;
  suggestion?: string;
  text?: string;
}

interface SmartExtractionResult {
  text: string;
  confidence: number;
  engine: string;
  fileNameInfo?: {
    keywords: string[];
  };
}

// OCR实例缓存
let ocrInstance: any = null
let ocrAvailable: boolean | null = null

// 检查OCR是否可用
export async function checkOCRAvailability(): Promise<boolean> {
  if (ocrAvailable !== null) {
    return ocrAvailable
  }
  
  try {
    // 优先检查Tesseract OCR
    const tesseractAvailable = await checkTesseractAvailability()
    if (tesseractAvailable) {
      ocrAvailable = true
      logger.info('OCR服务可用', { engine: 'Tesseract' })
      return true
    }
    
    // 如果Tesseract不可用，尝试PaddleOCR
    const paddleAvailable = await testPythonOCR()
    ocrAvailable = paddleAvailable
    
    logger.info('OCR可用性检查完成', { 
      tesseract: tesseractAvailable,
      paddle: paddleAvailable,
      available: ocrAvailable 
    })
    return ocrAvailable
    
  } catch (error: any) {
    logger.warn('OCR不可用', { error: error.message })
    ocrAvailable = false
    return false
  }
}

// 测试Python OCR环境
async function testPythonOCR(): Promise<boolean> {
  return new Promise((resolve) => {
    const pythonProcess = spawn('python', ['-c', 'import paddleocr; print("OCR_AVAILABLE")'], {
      stdio: ['pipe', 'pipe', 'pipe']
    })
    
    let output = ''
    let errorOutput = ''
    
    pythonProcess.stdout.on('data', (data) => {
      output += data.toString()
    })
    
    pythonProcess.stderr.on('data', (data) => {
      errorOutput += data.toString()
    })
    
    pythonProcess.on('close', (code) => {
      if (code === 0 && output.includes('OCR_AVAILABLE')) {
        resolve(true)
      } else {
        logger.debug('Python OCR测试失败', { code, output, errorOutput })
        resolve(false)
      }
    })
    
    pythonProcess.on('error', (error) => {
      logger.debug('Python OCR进程错误', { error: error.message })
      resolve(false)
    })
    
    // 5秒超时
    setTimeout(() => {
      pythonProcess.kill()
      resolve(false)
    }, 5000)
  })
}

// 使用OCR提取文本
export async function extractTextWithOCR(imagePath: string, originalFileName: string = ''): Promise<OCRResult> {
  try {
    if (!config.ocr.enabled) {
      throw new Error('OCR功能已禁用')
    }
    
    logger.info('开始OCR文本提取', { imagePath, originalFileName })
    
    // 1. 优先使用Tesseract OCR
    try {
      const tesseractAvailable = await checkTesseractAvailability()
      if (tesseractAvailable) {
        const rawText = await extractTextWithTesseract(imagePath)
        const processedResult = processOCRText(rawText)
        
        logger.info('Tesseract OCR提取成功', {
          imagePath,
          textLength: processedResult.cleanedText.length,
          confidence: processedResult.confidence,
          keywordCount: processedResult.keywords.length
        })
        
        return {
          text: processedResult.cleanedText,
          confidence: processedResult.confidence,
          engine: 'Tesseract',
          keywords: processedResult.keywords,
          lines: processedResult.lines
        }
      }
    } catch (tesseractError: any) {
      logger.warn('Tesseract OCR失败，尝试备用方案', { error: tesseractError.message })
    }
    
    // 2. 备用方案：使用PaddleOCR
    try {
      const isAvailable = await checkOCRAvailability()
      if (isAvailable) {
        const ocrResult = await runPythonOCR(imagePath)
        
        if (ocrResult && ocrResult.trim().length > 0) {
          logger.info('PaddleOCR提取成功', {
            imagePath,
            textLength: ocrResult.length,
            preview: ocrResult.substring(0, 100) + '...'
          })
          
          return {
            text: ocrResult,
            confidence: 85,
            engine: 'PaddleOCR',
            keywords: [],
            lines: ocrResult.split('\n').filter(line => line.trim())
          }
        }
      }
    } catch (paddleError: any) {
      logger.warn('PaddleOCR也失败了，使用智能分析', { error: paddleError.message })
    }
    
    // 3. 最后备用方案：智能文本提取
    try {
      const smartResult: SmartExtractionResult = await smartTextExtraction(imagePath, originalFileName)
      
      logger.info('智能文本提取成功', {
        imagePath,
        textLength: smartResult.text.length,
        confidence: smartResult.confidence,
        engine: smartResult.engine
      })
      
      return {
        text: smartResult.text,
        confidence: smartResult.confidence,
        engine: smartResult.engine,
        keywords: smartResult.fileNameInfo?.keywords || [],
        lines: smartResult.text.split('\n').filter(line => line.trim())
      }
      
    } catch (smartError: any) {
      logger.error('所有OCR方案都失败了', { 
        imagePath,
        error: smartError.message
      })
      throw new Error('OCR识别完全失败')
    }
    
  } catch (error: any) {
    logger.error('OCR文本提取失败', {
      imagePath,
      error: error.message
    })
    
    throw error
  }
}

// 运行Python OCR脚本
async function runPythonOCR(imagePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    // Python OCR脚本
    const pythonScript = `
import sys
import json
from paddleocr import PaddleOCR
import warnings
warnings.filterwarnings("ignore")

def extract_text(image_path):
    try:
        # 初始化OCR
        ocr = PaddleOCR(
            use_angle_cls=True, 
            lang='${config.ocr.language}',
            use_gpu=False,
            show_log=False
        )
        
        # 进行OCR识别
        result = ocr.ocr(image_path, cls=True)
        
        if not result or len(result) == 0:
            return ""
        
        # 提取文本
        text_lines = []
        for line in result[0]:
            if len(line) >= 2 and len(line[1]) >= 1:
                text_lines.append(line[1][0])
        
        return "\\n".join(text_lines)
        
    except Exception as e:
        print(f"OCR_ERROR: {str(e)}", file=sys.stderr)
        return ""

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python ocr_script.py <image_path>", file=sys.stderr)
        sys.exit(1)
    
    image_path = sys.argv[1]
    text = extract_text(image_path)
    print(text)
`
    
    const pythonProcess = spawn('python', ['-c', pythonScript, imagePath], {
      stdio: ['pipe', 'pipe', 'pipe']
    })
    
    let output = ''
    let errorOutput = ''
    
    pythonProcess.stdout.on('data', (data) => {
      output += data.toString()
    })
    
    pythonProcess.stderr.on('data', (data) => {
      errorOutput += data.toString()
    })
    
    pythonProcess.on('close', (code) => {
      if (code === 0) {
        resolve(output.trim())
      } else {
        const errorMsg = errorOutput.includes('OCR_ERROR:') 
          ? errorOutput.split('OCR_ERROR:')[1].trim()
          : `OCR进程退出码: ${code}`
        reject(new Error(errorMsg))
      }
    })
    
    pythonProcess.on('error', (error) => {
      reject(new Error(`OCR进程错误: ${error.message}`))
    })
    
    // 30秒超时
    setTimeout(() => {
      pythonProcess.kill()
      reject(new Error('OCR处理超时'))
    }, 30000)
  })
}

// 批量OCR处理
export async function batchExtractText(imagePaths: string[]): Promise<BatchOCRResult[]> {
  const results: BatchOCRResult[] = []
  
  logger.info('开始批量OCR处理', { count: imagePaths.length })
  
  for (let i = 0; i < imagePaths.length; i++) {
    const imagePath = imagePaths[i]
    
    try {
      const text = await extractTextWithOCR(imagePath)
      results.push({
        imagePath,
        text,
        success: true
      })
      
      logger.info(`OCR处理进度: ${i + 1}/${imagePaths.length}`)
      
    } catch (error: any) {
      results.push({
        imagePath,
        error: error.message,
        success: false
      })
      
      logger.warn(`OCR处理失败: ${imagePath}`, { error: error.message })
    }
    
    // 批次间延迟，避免资源占用过高
    if (i < imagePaths.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 500))
    }
  }
  
  const successCount = results.filter(r => r.success).length
  logger.info('批量OCR处理完成', {
    total: results.length,
    success: successCount,
    failed: results.length - successCount
  })
  
  return results
}

// 获取OCR配置信息
export function getOCRInfo(): { enabled: boolean; language: string; available: boolean | null } {
  return {
    enabled: config.ocr.enabled,
    language: config.ocr.language,
    available: ocrAvailable
  }
}

// 预处理图像以提高OCR准确性
export async function preprocessImageForOCR(inputPath: string, outputPath: string): Promise<string> {
  try {
    // 这里可以使用Sharp进行图像预处理
    const sharp = await import('sharp')
    
    await sharp.default(inputPath)
      .resize(2000, 2000, { 
        fit: 'inside',
        withoutEnlargement: true 
      })
      .greyscale() // 转为灰度图
      .normalize() // 标准化对比度
      .sharpen() // 锐化
      .jpeg({ quality: 95 })
      .toFile(outputPath)
    
    logger.info('图像预处理完成', { inputPath, outputPath })
    return outputPath
    
  } catch (error: any) {
    logger.error('图像预处理失败', {
      inputPath,
      outputPath,
      error: error.message
    })
    
    throw error
  }
}

// 清理OCR文本
export function cleanOCRText(text: string): string {
  if (!text) return ''
  
  return text
    .replace(/\s+/g, ' ') // 合并多个空格
    .replace(/\n\s*\n/g, '\n') // 合并多个换行
    .trim()
}

// 验证OCR结果质量
export function validateOCRResult(text: string): OCRValidationResult {
  if (!text || typeof text !== 'string') {
    return { valid: false, reason: '文本为空或格式错误' }
  }
  
  const cleanText = cleanOCRText(text)
  
  if (cleanText.length < 10) {
    return { valid: false, reason: '提取的文本过短' }
  }
  
  // 检查是否包含常见的发票关键词
  const invoiceKeywords = [
    '发票', '收据', '金额', '日期', '总计', '小计',
    '税', '价格', '数量', '单价', '合计', '元', '￥'
  ]
  
  const hasKeywords = invoiceKeywords.some(keyword => 
    cleanText.includes(keyword)
  )
  
  if (!hasKeywords) {
    return { 
      valid: false, 
      reason: '文本中未发现发票相关关键词',
      suggestion: '可能需要提高图像质量或使用AI分析'
    }
  }
  
  return { valid: true, text: cleanText }
}

// 安装OCR依赖的辅助函数
export async function installOCRDependencies(): Promise<boolean> {
  try {
    logger.info('开始安装OCR依赖...')
    
    // 检查Python是否可用
    const pythonAvailable = await new Promise<boolean>((resolve) => {
      const pythonProcess = spawn('python', ['--version'], { stdio: 'pipe' })
      pythonProcess.on('close', (code) => resolve(code === 0))
      pythonProcess.on('error', () => resolve(false))
    })
    
    if (!pythonAvailable) {
      throw new Error('Python环境不可用，请先安装Python')
    }
    
    // 安装PaddleOCR
    const installProcess = spawn('pip', [
      'install', 
      'paddlepaddle', 
      'paddleocr',
      '-i', 
      'https://pypi.tuna.tsinghua.edu.cn/simple'
    ], {
      stdio: 'inherit'
    })
    
    return new Promise((resolve, reject) => {
      installProcess.on('close', (code) => {
        if (code === 0) {
          logger.info('OCR依赖安装成功')
          ocrAvailable = null // 重置缓存，下次检查时重新测试
          resolve(true)
        } else {
          reject(new Error(`OCR依赖安装失败，退出码: ${code}`))
        }
      })
      
      installProcess.on('error', (error) => {
        reject(new Error(`OCR依赖安装出错: ${error.message}`))
      })
    })
    
  } catch (error: any) {
    logger.error('安装OCR依赖失败', { error: error.message })
    throw error
  }
}