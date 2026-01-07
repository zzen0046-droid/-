// Tesseract OCR服务 - 更简单易用的OCR解决方案
import { spawn, ChildProcess } from 'child_process'
import fs from 'fs/promises'
import path from 'path'
import { logger } from '../config/logger.js'

// OCR结果接口
interface OCRResult {
  cleanedText: string;
  confidence: number;
  lines: string[];
  keywords: string[];
}

// 检查Tesseract是否可用
export async function checkTesseractAvailability(): Promise<boolean> {
  try {
    return new Promise<boolean>((resolve) => {
      // 使用完整路径调用Tesseract
      const tesseractPath = 'D:\\Tesseract OCR\\tesseract.exe'
      const tesseract: ChildProcess = spawn(tesseractPath, ['--version'], {
        stdio: ['pipe', 'pipe', 'pipe']
      })
      
      let output = ''
      
      tesseract.stdout?.on('data', (data: Buffer) => {
        output += data.toString()
      })
      
      tesseract.on('close', (code: number | null) => {
        const available = code === 0 && output.includes('tesseract')
        if (available) {
          const version = output.split('\n')[0]
          logger.info('Tesseract可用性检查', { available, version })
        }
        resolve(available)
      })
      
      tesseract.on('error', (error: Error) => {
        logger.warn('Tesseract不可用', { error: error.message })
        resolve(false)
      })
    })
  } catch (error: any) {
    logger.error('Tesseract检查失败', { error: error.message })
    return false
  }
}

// 使用Tesseract进行OCR识别
export async function extractTextWithTesseract(imagePath: string): Promise<string> {
  try {
    logger.info('开始Tesseract OCR识别', { imagePath })
    
    return new Promise<string>((resolve, reject) => {
      // 使用完整路径和中文+英文识别
      const tesseractPath = 'D:\\Tesseract OCR\\tesseract.exe'
      const tesseract: ChildProcess = spawn(tesseractPath, [
        imagePath,
        'stdout',
        '-l', 'chi_sim+eng',  // 简体中文+英文
        '--psm', '6',         // 统一文本块模式
        '--oem', '3'          // 默认OCR引擎模式
      ], {
        stdio: ['pipe', 'pipe', 'pipe']
      })
      
      let output = ''
      let errorOutput = ''
      
      tesseract.stdout?.on('data', (data: Buffer) => {
        output += data.toString()
      })
      
      tesseract.stderr?.on('data', (data: Buffer) => {
        errorOutput += data.toString()
      })
      
      tesseract.on('close', (code: number | null) => {
        if (code === 0) {
          const cleanedText = output.trim()
          logger.info('Tesseract OCR识别成功', { 
            imagePath, 
            textLength: cleanedText.length,
            preview: cleanedText.substring(0, 100) + '...'
          })
          resolve(cleanedText)
        } else {
          logger.error('Tesseract OCR识别失败', { 
            imagePath, 
            code, 
            error: errorOutput 
          })
          reject(new Error(`Tesseract失败，退出码: ${code}`))
        }
      })
      
      tesseract.on('error', (error: Error) => {
        logger.error('Tesseract进程错误', { imagePath, error: error.message })
        reject(error)
      })
    })
    
  } catch (error: any) {
    logger.error('Tesseract OCR调用失败', { imagePath, error: error.message })
    throw error
  }
}

// 简化的OCR文本处理
export function processOCRText(rawText: string): OCRResult {
  if (!rawText || rawText.trim().length === 0) {
    return {
      cleanedText: '',
      confidence: 0,
      lines: [],
      keywords: []
    }
  }
  
  // 清理文本
  const lines = rawText
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0)
  
  const cleanedText = lines.join('\n')
  
  // 提取关键词（简单的关键词识别）
  const keywords: string[] = []
  const keywordPatterns = [
    /发票|收据|小票/g,
    /金额|总计|合计|应付/g,
    /日期|时间/g,
    /商品|项目|服务/g,
    /税号|纳税人/g
  ]
  
  keywordPatterns.forEach(pattern => {
    const matches = cleanedText.match(pattern)
    if (matches) {
      keywords.push(...matches)
    }
  })
  
  // 简单的置信度评估
  let confidence = 50 // 基础置信度
  
  if (cleanedText.length > 20) confidence += 20
  if (keywords.length > 0) confidence += 20
  if (/\d+\.?\d*/.test(cleanedText)) confidence += 10 // 包含数字
  
  confidence = Math.min(confidence, 95) // 最高95%
  
  return {
    cleanedText,
    confidence,
    lines,
    keywords: [...new Set(keywords)] // 去重
  }
}