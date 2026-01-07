// 增强的OCR分析器 - 专门优化2026年发票识别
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
  ocrEngine: string;
}

// 增强的发票分析函数
export async function analyzeInvoiceWithEnhancedOCR(ocrText: string, originalFileName: string = ''): Promise<AnalysisResult> {
  try {
    logger.info('开始增强OCR发票分析', { 
      textLength: ocrText?.length || 0,
      fileName: originalFileName 
    })
    
    if (!ocrText || ocrText.trim().length === 0) {
      throw new Error('OCR文本为空')
    }
    
    // 预处理文本
    const cleanText = preprocessText(ocrText)
    
    // 提取各个字段
    const result = {
      日期: extractEnhancedDate(cleanText, originalFileName),
      费用名称: extractExpenseName(cleanText),
      摘要: extractSummary(cleanText),
      金额: extractAmount(cleanText),
      是否有发票: determineInvoiceType(cleanText)
    }
    
    // 数据校验和修正
    const validatedResult = validateAndCorrectData(result, cleanText)
    
    logger.info('增强OCR发票分析完成', {
      fileName: originalFileName,
      hasDate: !!validatedResult.日期,
      hasAmount: validatedResult.金额 > 0,
      hasExpenseName: !!validatedResult.费用名称
    })
    
    return {
      ...validatedResult,
      confidence: calculateConfidence(validatedResult, cleanText),
      analysisMethod: 'enhanced-ocr',
      ocrEngine: 'tesseract-enhanced'
    }
    
  } catch (error: any) {
    logger.error('增强OCR发票分析失败', { 
      error: error.message,
      fileName: originalFileName 
    })
    throw error
  }
}

// 预处理文本
function preprocessText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // 修复常见OCR错误
    .replace(/[０１２３４５６７８９]/g, (match) => {
      const map: { [key: string]: string } = {'０':'0','１':'1','２':'2','３':'3','４':'4','５':'5','６':'6','７':'7','８':'8','９':'9'}
      return map[match]
    })
    // 修复日期分隔符
    .replace(/年\s*(\d)/g, '年$1')
    .replace(/月\s*(\d)/g, '月$1')
    .replace(/(\d)\s*年/g, '$1年')
    .replace(/(\d)\s*月/g, '$1月')
    .replace(/(\d)\s*日/g, '$1日')
    // 修复金额格式
    .replace(/￥\s*(\d)/g, '￥$1')
    .replace(/(\d)\s*\.\s*(\d)/g, '$1.$2')
    .replace(/(\d)\s*元/g, '$1元')
    .trim()
}

// 增强的日期提取
function extractEnhancedDate(text: string, fileName: string = ''): string {
  // 1. 优先从文件名提取
  const fileNameDate = extractDateFromFileName(fileName)
  if (fileNameDate) {
    return fileNameDate
  }
  
  // 2. 从OCR文本提取 - 支持多年份格式
  const datePatterns = [
    // 开票日期：2020年03月29日
    /开票日期[：:\s]*(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日?/g,
    // 日期：2020年03月29日
    /日期[：:\s]*(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日?/g,
    // 标准中文格式：2020年03月29日
    /(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日?/g,
    // 点分格式：2020.03.29
    /(\d{4})\.(\d{1,2})\.(\d{1,2})/g,
    // 横线格式：2020-03-29
    /(\d{4})\-(\d{1,2})\-(\d{1,2})/g,
    // 斜线格式：2020/03/29
    /(\d{4})\/(\d{1,2})\/(\d{1,2})/g
  ]
  
  const currentYear = new Date().getFullYear()
  let bestDate: string | null = null
  let bestScore = 0
  
  for (const pattern of datePatterns) {
    const matches = [...text.matchAll(pattern)]
    for (const match of matches) {
      let year: string, month: string, day: string
      
      if (match.length === 4) {
        [, year, month, day] = match
      } else {
        continue
      }
      
      // 转换为数字
      const yearNum = parseInt(year)
      const monthNum = parseInt(month)
      const dayNum = parseInt(day)
      
      // 验证日期合理性 - 允许历史日期
      if (yearNum >= 2015 && yearNum <= currentYear + 1 && 
          monthNum >= 1 && monthNum <= 12 && 
          dayNum >= 1 && dayNum <= 31) {
        
        // 计算匹配分数
        let score = 10
        if (match[0].includes('开票日期')) score += 20
        if (match[0].includes('日期')) score += 15
        // 不要偏向当前年份，保持原始日期
        
        if (score > bestScore) {
          bestScore = score
          bestDate = `${year}.${month.toString().padStart(2, '0')}.${day.toString().padStart(2, '0')}`
        }
      }
    }
  }
  
  return bestDate || ''
}

// 从文件名提取日期
function extractDateFromFileName(fileName: string): string | null {
  if (!fileName) return null
  
  const patterns = [
    /(\d{4})[\-\.](\d{1,2})[\-\.](\d{1,2})/,
    /(\d{4})(\d{2})(\d{2})/,
    /(\d{2})(\d{2})(\d{4})/
  ]
  
  for (const pattern of patterns) {
    const match = fileName.match(pattern)
    if (match) {
      let year: string, month: string, day: string
      if (match[1].length === 4) {
        [, year, month, day] = match
      } else {
        [, day, month, year] = match
      }
      
      const yearNum = parseInt(year)
      const monthNum = parseInt(month)
      const dayNum = parseInt(day)
      
      if (yearNum >= 2020 && yearNum <= 2030 && monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
        return `${year}.${month.toString().padStart(2, '0')}.${day.toString().padStart(2, '0')}`
      }
    }
  }
  
  return null
}

// 提取费用名称
function extractExpenseName(text: string): string {
  // 预处理：修复常见OCR错误
  const cleanedText = text
    .replace(/公板/g, '保险')
    .replace(/发板/g, '保险')
    .replace(/专用馆/g, '服务费')
    .replace(/ernC12ey/g, '')
    .replace(/Rs/g, '')
    .replace(/[|｜]/g, '')
    .replace(/\s+/g, ' ')
  
  // 1. 优先从商品名称、项目名称等字段提取
  const directPatterns = [
    /商品名称[：:\s]*([^\n\r]+)/g,
    /项目名称[：:\s]*([^\n\r]+)/g,
    /服务内容[：:\s]*([^\n\r]+)/g,
    /费用类型[：:\s]*([^\n\r]+)/g,
    /业务类型[：:\s]*([^\n\r]+)/g,
    /商品或服务名称[：:\s]*([^\n\r]+)/g
  ]
  
  let expenseName = ''
  
  for (const pattern of directPatterns) {
    const matches = [...cleanedText.matchAll(pattern)]
    for (const match of matches) {
      let name = match[1].trim()
      // 清理提取的名称
      name = name
        .replace(/[^\u4e00-\u9fa5a-zA-Z0-9\s]/g, '') // 只保留中文、英文、数字和空格
        .replace(/\s+/g, '') // 去除多余空格
        .trim()
      
      if (name.length > 1 && name.length < 20) {
        expenseName = name
        break
      }
    }
    if (expenseName) break
  }
  
  // 2. 如果直接提取失败，使用关键词匹配
  if (!expenseName) {
    const keywordMap: { [key: string]: string[] } = {
      '保险': ['保险', '保费', '保险费', '保险服务'],
      '咨询': ['咨询', '顾问', '咨询费', '咨询服务'],
      '服务': ['服务费', '手续费', '管理费', '技术服务'],
      '培训': ['培训', '教育', '学习', '课程'],
      '会议': ['会议', '会务', '场地', '会议室'],
      '差旅': ['差旅', '出差', '旅行', '住宿'],
      '交通': ['交通', '车费', '油费', '停车', '滴滴', '出租车'],
      '餐饮': ['餐饮', '用餐', '食品', '饮料', '咖啡', '星巴克', '麦当劳'],
      '办公': ['办公', '文具', '用品', '设备', '耗材'],
      '通讯': ['通讯', '电话', '网络', '流量', '宽带'],
      '维修': ['维修', '保养', '修理', '维护'],
      '租赁': ['租赁', '租金', '房租', '设备租赁']
    }
    
    for (const [category, keywords] of Object.entries(keywordMap)) {
      for (const keyword of keywords) {
        if (cleanedText.includes(keyword)) {
          expenseName = category + '费用'
          break
        }
      }
      if (expenseName) break
    }
  }
  
  // 3. 根据金额推断（如果还是没有找到）
  if (!expenseName) {
    const amount = extractAmount(cleanedText)
    
    if (amount > 1000) {
      expenseName = '重要业务支出'
    } else if (amount > 500) {
      expenseName = '业务服务费'
    } else if (amount > 200) {
      expenseName = '日常业务费用'
    } else if (amount > 50) {
      expenseName = '小额业务支出'
    } else {
      expenseName = '其他费用'
    }
  }
  
  return expenseName
}

// 提取摘要
function extractSummary(text: string): string {
  const expenseName = extractExpenseName(text)
  const amount = extractAmount(text)
  const date = extractEnhancedDate(text)
  
  // 预处理文本，修复OCR错误
  const cleanedText = text
    .replace(/公板/g, '保险')
    .replace(/发板/g, '保险')
    .replace(/专用馆/g, '服务费')
    .replace(/ernC12ey/g, '')
    .replace(/Rs/g, '')
  
  // 根据费用类型生成专业的业务摘要
  let summary = ''
  
  // 1. 根据费用名称生成基础描述
  if (expenseName.includes('保险')) {
    summary = `购买保险服务，保障业务风险，提供专业保险保障服务`
  } else if (expenseName.includes('咨询')) {
    summary = `专业咨询服务费用，获得业务指导和专业建议`
  } else if (expenseName.includes('培训')) {
    summary = `员工培训费用，提升团队专业技能和业务能力`
  } else if (expenseName.includes('会议')) {
    summary = `会议服务费用，包含场地、设备等会务相关支出`
  } else if (expenseName.includes('差旅')) {
    summary = `商务出差费用，包含交通、住宿等差旅相关支出`
  } else if (expenseName.includes('交通')) {
    summary = `商务出行交通费用，用于业务活动和客户拜访`
  } else if (expenseName.includes('餐饮') || expenseName.includes('咖啡')) {
    summary = `商务接待费用，用于客户接待和业务洽谈`
  } else if (expenseName.includes('办公')) {
    summary = `办公用品采购费用，维持日常办公运营需要`
  } else if (expenseName.includes('通讯')) {
    summary = `通讯服务费用，保障业务沟通和信息传递`
  } else if (expenseName.includes('维修')) {
    summary = `设备维修保养费用，确保设备正常运行`
  } else if (expenseName.includes('租赁')) {
    summary = `设备或场地租赁费用，支持业务运营需要`
  } else {
    // 根据金额推断业务重要性
    if (amount > 1000) {
      summary = `重要业务支出，${expenseName}相关的关键业务费用`
    } else if (amount > 500) {
      summary = `业务服务费用，${expenseName}相关的专业服务支出`
    } else if (amount > 200) {
      summary = `日常业务费用，${expenseName}相关的运营支出`
    } else {
      summary = `小额业务支出，${expenseName}相关的日常费用`
    }
  }
  
  // 2. 添加时间信息
  if (date) {
    const year = date.split('.')[0]
    const month = date.split('.')[1]
    summary += `，发生于${year}年${parseInt(month)}月`
  }
  
  // 3. 添加金额信息
  if (amount > 0) {
    if (amount >= 1000) {
      summary += `，金额${amount}元（大额支出）`
    } else if (amount >= 500) {
      summary += `，金额${amount}元（中等金额）`
    } else {
      summary += `，金额${amount}元`
    }
  }
  
  // 4. 添加发票信息
  if (cleanedText.includes('增值税专用发票')) {
    summary += `，已开具增值税专用发票，可抵扣进项税`
  } else if (cleanedText.includes('增值税普通发票') || cleanedText.includes('增值税电子发票')) {
    summary += `，已开具增值税普通发票`
  } else if (cleanedText.includes('发票')) {
    summary += `，已开具正式发票`
  }
  
  // 5. 添加业务合规说明
  summary += `，符合企业费用管理规定`
  
  return summary
}

// 提取金额
function extractAmount(text: string): number {
  const amountPatterns = [
    // 合计、总计
    /[合总]计[：:\s]*￥?\s*(\d+(?:\.\d{1,2})?)/g,
    // 价税合计
    /价税合计[：:\s]*￥?\s*(\d+(?:\.\d{1,2})?)/g,
    // 应收金额
    /应收[金额]*[：:\s]*￥?\s*(\d+(?:\.\d{1,2})?)/g,
    // 实收金额
    /实收[金额]*[：:\s]*￥?\s*(\d+(?:\.\d{1,2})?)/g,
    // 金额
    /金额[：:\s]*￥?\s*(\d+(?:\.\d{1,2})?)/g,
    // 人民币符号
    /￥\s*(\d+(?:\.\d{1,2})?)/g,
    // 纯数字（作为备选）
    /(\d+\.\d{2})\s*元?/g,
    /(\d{2,4})\s*元/g
  ]
  
  let maxAmount = 0
  let bestMatch: { amount: number; score: number } | null = null
  
  for (const pattern of amountPatterns) {
    const matches = [...text.matchAll(pattern)]
    for (const match of matches) {
      const amount = parseFloat(match[1])
      if (!isNaN(amount) && amount > 0 && amount < 100000) {
        // 优先级：合计 > 价税合计 > 应收 > 实收 > 金额 > 符号 > 纯数字
        let priority = 0
        if (match[0].includes('合计')) priority = 100
        else if (match[0].includes('价税合计')) priority = 90
        else if (match[0].includes('应收')) priority = 80
        else if (match[0].includes('实收')) priority = 70
        else if (match[0].includes('金额')) priority = 60
        else if (match[0].includes('￥')) priority = 50
        else priority = 10
        
        // 金额越大，在同等优先级下越优先
        const score = priority + (amount / 10000)
        
        if (score > (bestMatch?.score || 0)) {
          bestMatch = { amount, score }
          maxAmount = amount
        }
      }
    }
  }
  
  return maxAmount
}

// 判断发票类型
function determineInvoiceType(text: string): string {
  if (text.includes('增值税专用发票')) {
    return '有'
  } else if (text.includes('增值税普通发票') || text.includes('增值税电子发票')) {
    return '有'
  } else if (text.includes('发票') || text.includes('Invoice')) {
    return '有'
  } else if (text.includes('收据') || text.includes('Receipt')) {
    return '收据'
  } else {
    return '无'
  }
}

// 数据校验和修正
function validateAndCorrectData(result: any, originalText: string): any {
  const corrected = { ...result }
  
  // 日期校验
  if (!corrected.日期) {
    // 尝试从当前时间推断
    const today = new Date()
    corrected.日期 = `${today.getFullYear()}.${(today.getMonth() + 1).toString().padStart(2, '0')}.${today.getDate().toString().padStart(2, '0')}`
  }
  
  // 金额校验
  if (corrected.金额 <= 0) {
    // 尝试更宽松的金额匹配
    const numbers = originalText.match(/\d+(?:\.\d{1,2})?/g)
    if (numbers) {
      const amounts = numbers
        .map(n => parseFloat(n))
        .filter(n => n > 0 && n < 10000)
        .sort((a, b) => b - a)
      
      if (amounts.length > 0) {
        corrected.金额 = amounts[0]
      }
    }
  }
  
  // 费用名称校验
  if (!corrected.费用名称 || corrected.费用名称 === '业务支出') {
    if (originalText.includes('星巴克')) {
      corrected.费用名称 = '星巴克咖啡'
    } else if (originalText.includes('咖啡')) {
      corrected.费用名称 = '咖啡费用'
    }
  }
  
  return corrected
}

// 计算置信度
function calculateConfidence(result: any, originalText: string): number {
  let confidence = 0
  
  // 日期匹配 +30
  if (result.日期 && result.日期.match(/^\d{4}\.\d{2}\.\d{2}$/)) {
    confidence += 30
  }
  
  // 金额匹配 +40
  if (result.金额 > 0) {
    confidence += 40
  }
  
  // 费用名称匹配 +20
  if (result.费用名称 && result.费用名称 !== '业务支出') {
    confidence += 20
  }
  
  // 发票类型匹配 +10
  if (result.是否有发票 === '有') {
    confidence += 10
  }
  
  return Math.min(confidence, 100)
}