import { logger } from '../config/logger.js'

/**
 * 发票数据校验服务
 * 提供多层次的数据验证和清洗功能
 */

// 类型定义
interface InvoiceData {
  日期?: string;
  费用名称?: string;
  摘要?: string;
  金额?: number;
  是否有发票?: string;
}

interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  cleanedData: InvoiceData;
  confidence: number;
}

interface FieldValidationResult {
  isValid: boolean;
  value: any;
  error?: string;
  warning?: string;
}

interface BusinessValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

interface BatchValidationResult {
  index: number;
  originalData: InvoiceData;
  validation: ValidationResult;
}

interface DataQualityReport {
  summary: {
    total: number;
    valid: number;
    invalid: number;
    avgConfidence: number;
  };
  issues: {
    commonErrors: Record<string, number>;
    commonWarnings: Record<string, number>;
    lowConfidenceItems: Array<{
      index: number;
      confidence: number;
      data: InvoiceData;
    }>;
  };
  recommendations: string[];
}

// 主要的数据校验函数
export function validateInvoiceData(data: InvoiceData): ValidationResult {
  const result: ValidationResult = {
    isValid: true,
    errors: [],
    warnings: [],
    cleanedData: { ...data },
    confidence: 0
  }
  
  try {
    // 1. 日期验证和修复
    const dateValidation = validateAndFixDate(data.日期)
    result.cleanedData.日期 = dateValidation.value
    if (!dateValidation.isValid) {
      result.errors.push(`日期格式错误: ${dateValidation.error}`)
      result.isValid = false
    }
    if (dateValidation.warning) {
      result.warnings.push(dateValidation.warning)
    }
    
    // 2. 金额验证和修复
    const amountValidation = validateAndFixAmount(data.金额)
    result.cleanedData.金额 = amountValidation.value
    if (!amountValidation.isValid) {
      result.errors.push(`金额格式错误: ${amountValidation.error}`)
      result.isValid = false
    }
    if (amountValidation.warning) {
      result.warnings.push(amountValidation.warning)
    }
    
    // 3. 费用名称验证和增强
    const expenseValidation = validateAndEnhanceExpenseName(data.费用名称)
    result.cleanedData.费用名称 = expenseValidation.value
    if (!expenseValidation.isValid) {
      result.errors.push(`费用名称无效: ${expenseValidation.error}`)
      result.isValid = false
    }
    if (expenseValidation.warning) {
      result.warnings.push(expenseValidation.warning)
    }
    
    // 4. 摘要验证和增强
    const summaryValidation = validateAndEnhanceSummary(data.摘要, data.费用名称)
    result.cleanedData.摘要 = summaryValidation.value
    if (!summaryValidation.isValid) {
      result.errors.push(`摘要无效: ${summaryValidation.error}`)
      result.isValid = false
    }
    if (summaryValidation.warning) {
      result.warnings.push(summaryValidation.warning)
    }
    
    // 5. 发票状态验证
    const invoiceValidation = validateInvoiceStatus(data.是否有发票)
    result.cleanedData.是否有发票 = invoiceValidation.value
    if (invoiceValidation.warning) {
      result.warnings.push(invoiceValidation.warning)
    }
    
    // 6. 计算数据置信度
    result.confidence = calculateDataConfidence(result.cleanedData, result.errors, result.warnings)
    
    // 7. 业务逻辑验证
    const businessValidation = validateBusinessLogic(result.cleanedData)
    if (!businessValidation.isValid) {
      result.errors.push(...businessValidation.errors)
      result.isValid = false
    }
    result.warnings.push(...businessValidation.warnings)
    
    logger.info('数据校验完成', {
      isValid: result.isValid,
      errorCount: result.errors.length,
      warningCount: result.warnings.length,
      confidence: result.confidence
    })
    
    return result
    
  } catch (error: any) {
    logger.error('数据校验失败', { error: error.message, data })
    return {
      isValid: false,
      errors: [`校验过程出错: ${error.message}`],
      warnings: [],
      cleanedData: data,
      confidence: 0
    }
  }
}

// 日期验证和修复
function validateAndFixDate(dateStr?: string): FieldValidationResult {
  if (!dateStr || typeof dateStr !== 'string') {
    return {
      isValid: false,
      error: '日期为空或格式错误',
      value: ''
    }
  }
  
  const cleanDate = dateStr.trim()
  
  // 标准格式检查 YYYY.MM.DD
  const standardPattern = /^(\d{4})\.(\d{1,2})\.(\d{1,2})$/
  const standardMatch = cleanDate.match(standardPattern)
  
  if (standardMatch) {
    const [, year, month, day] = standardMatch
    const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
    
    if (isValidDate(date, parseInt(year), parseInt(month), parseInt(day))) {
      return {
        isValid: true,
        value: `${year}.${month.padStart(2, '0')}.${day.padStart(2, '0')}`,
        warning: undefined
      }
    }
  }
  
  // 尝试其他常见格式并转换
  const formats = [
    /^(\d{4})-(\d{1,2})-(\d{1,2})$/, // YYYY-MM-DD
    /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/, // YYYY/MM/DD
    /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/, // DD.MM.YYYY
    /^(\d{1,2})-(\d{1,2})-(\d{4})$/, // DD-MM-YYYY
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/ // DD/MM/YYYY
  ]
  
  for (let i = 0; i < formats.length; i++) {
    const match = cleanDate.match(formats[i])
    if (match) {
      let year: string, month: string, day: string
      
      if (i < 3) { // YYYY-MM-DD 格式
        [, year, month, day] = match
      } else { // DD-MM-YYYY 格式
        [, day, month, year] = match
      }
      
      const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
      
      if (isValidDate(date, parseInt(year), parseInt(month), parseInt(day))) {
        return {
          isValid: true,
          value: `${year}.${month.padStart(2, '0')}.${day.padStart(2, '0')}`,
          warning: `日期格式已从 ${cleanDate} 转换为标准格式`
        }
      }
    }
  }
  
  // 尝试自然语言解析
  const naturalDate = parseNaturalDate(cleanDate)
  if (naturalDate) {
    return {
      isValid: true,
      value: naturalDate,
      warning: `从自然语言 "${cleanDate}" 解析出日期`
    }
  }
  
  return {
    isValid: false,
    error: `无法解析日期格式: ${cleanDate}`,
    value: cleanDate
  }
}

// 检查日期是否有效
function isValidDate(date: Date, year: number, month: number, day: number): boolean {
  return date.getFullYear() === year &&
         date.getMonth() === month - 1 &&
         date.getDate() === day &&
         year >= 1900 && year <= new Date().getFullYear() + 1 &&
         month >= 1 && month <= 12 &&
         day >= 1 && day <= 31
}

// 解析自然语言日期
function parseNaturalDate(dateStr: string): string | null {
  const today = new Date()
  const currentYear = today.getFullYear()
  
  // 今天、昨天等
  if (dateStr.includes('今天') || dateStr.includes('今日')) {
    return formatDate(today)
  }
  
  if (dateStr.includes('昨天') || dateStr.includes('昨日')) {
    const yesterday = new Date(today)
    yesterday.setDate(today.getDate() - 1)
    return formatDate(yesterday)
  }
  
  // 月日格式 (假设是当年)
  const monthDayPattern = /(\d{1,2})月(\d{1,2})日?/
  const monthDayMatch = dateStr.match(monthDayPattern)
  if (monthDayMatch) {
    const [, month, day] = monthDayMatch
    const date = new Date(currentYear, parseInt(month) - 1, parseInt(day))
    if (isValidDate(date, currentYear, parseInt(month), parseInt(day))) {
      return formatDate(date)
    }
  }
  
  return null
}

// 格式化日期为标准格式
function formatDate(date: Date): string {
  const year = date.getFullYear()
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const day = date.getDate().toString().padStart(2, '0')
  return `${year}.${month}.${day}`
}

// 金额验证和修复
function validateAndFixAmount(amount?: number | string): FieldValidationResult {
  if (amount === null || amount === undefined) {
    return {
      isValid: false,
      error: '金额为空',
      value: 0
    }
  }
  
  let numericAmount = amount
  
  // 如果是字符串，尝试解析
  if (typeof amount === 'string') {
    // 移除货币符号和空格
    const cleanAmount = amount.replace(/[￥$¥元,，\s]/g, '')
    numericAmount = parseFloat(cleanAmount)
  }
  
  // 检查是否为有效数字
  if (isNaN(Number(numericAmount))) {
    return {
      isValid: false,
      error: `无法解析金额: ${amount}`,
      value: 0
    }
  }
  
  const finalAmount = Number(numericAmount)
  
  // 检查金额范围
  if (finalAmount < 0) {
    return {
      isValid: false,
      error: '金额不能为负数',
      value: 0
    }
  }
  
  if (finalAmount > 1000000) {
    return {
      isValid: true,
      value: Math.round(finalAmount * 100) / 100, // 保留两位小数
      warning: '金额较大，请确认是否正确'
    }
  }
  
  return {
    isValid: true,
    value: Math.round(finalAmount * 100) / 100, // 保留两位小数
    warning: undefined
  }
}

// 费用名称验证和增强
function validateAndEnhanceExpenseName(expenseName?: string): FieldValidationResult {
  if (!expenseName || typeof expenseName !== 'string') {
    return {
      isValid: false,
      error: '费用名称为空',
      value: ''
    }
  }
  
  const cleanName = expenseName.trim()
  
  if (cleanName.length < 2) {
    return {
      isValid: false,
      error: '费用名称过短',
      value: cleanName
    }
  }
  
  if (cleanName.length > 100) {
    return {
      isValid: true,
      value: cleanName.substring(0, 100),
      warning: '费用名称过长，已截断'
    }
  }
  
  // 检查是否为通用描述，建议更具体
  const genericTerms = ['费用', '支出', '消费', '花费', '开销']
  if (genericTerms.some(term => cleanName === term)) {
    return {
      isValid: true,
      value: cleanName,
      warning: '费用名称过于通用，建议提供更具体的描述'
    }
  }
  
  return {
    isValid: true,
    value: cleanName,
    warning: undefined
  }
}

// 摘要验证和增强
function validateAndEnhanceSummary(summary?: string, expenseName?: string): FieldValidationResult {
  if (!summary || typeof summary !== 'string') {
    // 如果摘要为空，尝试基于费用名称生成
    if (expenseName) {
      return {
        isValid: true,
        value: `${expenseName}相关费用`,
        warning: '摘要为空，已基于费用名称自动生成'
      }
    }
    
    return {
      isValid: false,
      error: '摘要为空且无法自动生成',
      value: ''
    }
  }
  
  const cleanSummary = summary.trim()
  
  if (cleanSummary.length < 5) {
    return {
      isValid: false,
      error: '摘要过短，请提供更详细的描述',
      value: cleanSummary
    }
  }
  
  if (cleanSummary.length > 500) {
    return {
      isValid: true,
      value: cleanSummary.substring(0, 500),
      warning: '摘要过长，已截断'
    }
  }
  
  return {
    isValid: true,
    value: cleanSummary,
    warning: undefined
  }
}

// 发票状态验证
function validateInvoiceStatus(status?: string): FieldValidationResult {
  if (!status || typeof status !== 'string') {
    return {
      isValid: true,
      value: '无',
      warning: '发票状态为空，默认设为"无"'
    }
  }
  
  const cleanStatus = status.trim().toLowerCase()
  
  // 标准化发票状态
  if (cleanStatus.includes('有') || cleanStatus.includes('yes') || cleanStatus.includes('true')) {
    return { isValid: true, value: '有', warning: undefined }
  }
  
  if (cleanStatus.includes('无') || cleanStatus.includes('没') || cleanStatus.includes('no') || cleanStatus.includes('false')) {
    return { isValid: true, value: '无', warning: undefined }
  }
  
  return {
    isValid: true,
    value: '无',
    warning: `无法识别发票状态"${status}"，默认设为"无"`
  }
}

// 计算数据置信度
function calculateDataConfidence(data: InvoiceData, errors: string[], warnings: string[]): number {
  let confidence = 100
  
  // 错误扣分
  confidence -= errors.length * 20
  
  // 警告扣分
  confidence -= warnings.length * 5
  
  // 数据完整性加分
  if (data.日期 && data.日期.match(/^\d{4}\.\d{2}\.\d{2}$/)) confidence += 5
  if (data.金额 && data.金额 > 0) confidence += 5
  if (data.费用名称 && data.费用名称.length > 5) confidence += 5
  if (data.摘要 && data.摘要.length > 10) confidence += 5
  
  // 数据合理性检查
  if (data.金额 && data.金额 > 0 && data.金额 < 10000) confidence += 5 // 合理金额范围
  if (data.日期) {
    const date = new Date(data.日期.replace(/\./g, '-'))
    const now = new Date()
    const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate())
    
    if (date >= oneYearAgo && date <= now) {
      confidence += 5 // 合理日期范围
    }
  }
  
  return Math.max(0, Math.min(100, confidence))
}

// 业务逻辑验证
function validateBusinessLogic(data: InvoiceData): BusinessValidationResult {
  const errors: string[] = []
  const warnings: string[] = []
  
  // 检查日期是否在合理范围内
  if (data.日期) {
    const date = new Date(data.日期.replace(/\./g, '-'))
    const now = new Date()
    const twoYearsAgo = new Date(now.getFullYear() - 2, now.getMonth(), now.getDate())
    const oneMonthLater = new Date(now.getFullYear(), now.getMonth() + 1, now.getDate())
    
    if (date < twoYearsAgo) {
      warnings.push('发票日期超过两年，请确认是否正确')
    }
    
    if (date > oneMonthLater) {
      errors.push('发票日期不能是未来时间')
    }
  }
  
  // 检查金额合理性
  if (data.金额 && data.金额 > 50000) {
    warnings.push('金额超过5万元，请确认是否正确')
  }
  
  if (data.金额 === 0) {
    warnings.push('金额为0，请确认是否正确')
  }
  
  // 检查费用名称和摘要的一致性
  if (data.费用名称 && data.摘要) {
    const expenseKeywords = extractKeywords(data.费用名称)
    const summaryKeywords = extractKeywords(data.摘要)
    
    const hasCommonKeywords = expenseKeywords.some(keyword => 
      summaryKeywords.includes(keyword)
    )
    
    if (!hasCommonKeywords && expenseKeywords.length > 0) {
      warnings.push('费用名称和摘要内容不太匹配，请检查')
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  }
}

// 提取关键词
function extractKeywords(text: string): string[] {
  if (!text) return []
  
  // 简单的关键词提取（可以后续优化为更复杂的NLP算法）
  const keywords = text
    .replace(/[，。！？；：""''（）【】]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 1)
    .map(word => word.toLowerCase())
  
  return [...new Set(keywords)] // 去重
}

// 批量验证数据
export function batchValidateInvoiceData(dataList: InvoiceData[]): BatchValidationResult[] {
  const results: BatchValidationResult[] = []
  
  logger.info('开始批量数据验证', { count: dataList.length })
  
  for (let i = 0; i < dataList.length; i++) {
    const data = dataList[i]
    
    try {
      const validation = validateInvoiceData(data)
      results.push({
        index: i,
        originalData: data,
        validation
      })
    } catch (error: any) {
      results.push({
        index: i,
        originalData: data,
        validation: {
          isValid: false,
          errors: [`验证过程出错: ${error.message}`],
          warnings: [],
          cleanedData: data,
          confidence: 0
        }
      })
    }
  }
  
  const validCount = results.filter(r => r.validation.isValid).length
  const avgConfidence = results.reduce((sum, r) => sum + r.validation.confidence, 0) / results.length
  
  logger.info('批量数据验证完成', {
    total: results.length,
    valid: validCount,
    invalid: results.length - validCount,
    avgConfidence: Math.round(avgConfidence)
  })
  
  return results
}

// 数据质量报告
export function generateDataQualityReport(validationResults: BatchValidationResult[]): DataQualityReport {
  const report: DataQualityReport = {
    summary: {
      total: validationResults.length,
      valid: 0,
      invalid: 0,
      avgConfidence: 0
    },
    issues: {
      commonErrors: {},
      commonWarnings: {},
      lowConfidenceItems: []
    },
    recommendations: []
  }
  
  let totalConfidence = 0
  
  validationResults.forEach((result, index) => {
    const validation = result.validation
    
    if (validation.isValid) {
      report.summary.valid++
    } else {
      report.summary.invalid++
    }
    
    totalConfidence += validation.confidence
    
    // 统计常见错误
    validation.errors.forEach(error => {
      report.issues.commonErrors[error] = (report.issues.commonErrors[error] || 0) + 1
    })
    
    // 统计常见警告
    validation.warnings.forEach(warning => {
      report.issues.commonWarnings[warning] = (report.issues.commonWarnings[warning] || 0) + 1
    })
    
    // 收集低置信度项目
    if (validation.confidence < 70) {
      report.issues.lowConfidenceItems.push({
        index,
        confidence: validation.confidence,
        data: result.originalData
      })
    }
  })
  
  report.summary.avgConfidence = Math.round(totalConfidence / validationResults.length)
  
  // 生成建议
  if (report.summary.invalid > 0) {
    report.recommendations.push('存在无效数据，建议人工审核并修正')
  }
  
  if (report.summary.avgConfidence < 80) {
    report.recommendations.push('整体数据置信度较低，建议提高图像质量或使用更准确的识别方法')
  }
  
  if (report.issues.lowConfidenceItems.length > 0) {
    report.recommendations.push(`有${report.issues.lowConfidenceItems.length}项数据置信度较低，建议重点检查`)
  }
  
  return report
}