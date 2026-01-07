import { logger } from '../config/logger.js'
import { callAIAPI } from './ai-service.js'

/**
 * 语义分析服务
 * 提供高级的文本理解和信息提取功能
 */

// 类型定义
interface EntityInfo {
  dates?: Array<{ type: string; value: string; confidence: number }>;
  amounts?: Array<{ type: string; value: number; currency: string; confidence: number }>;
  merchant?: { name: string; address?: string; phone?: string; confidence: number };
  items?: Array<{ name: string; quantity: number; price: number; confidence: number }>;
  invoice?: { number: string; type: string; confidence: number };
  payment?: { method: string; details: string; confidence: number };
  location?: { city: string; district: string; address: string; confidence: number };
}

interface SemanticInfo {
  scenario?: {
    category: string;
    subcategory: string;
    confidence: number;
    reasoning: string;
  };
  purpose?: {
    type: string;
    businessRelated: boolean;
    confidence: number;
    reasoning: string;
  };
  expenseNature?: {
    necessity: string;
    reasonableness: string;
    confidence: number;
    reasoning: string;
  };
  reimbursementCategory?: {
    primary: string;
    secondary: string;
    confidence: number;
    reasoning: string;
  };
  riskAssessment?: {
    level: string;
    factors: string[];
    confidence: number;
    reasoning: string;
  };
  suggestions?: Array<{
    type: string;
    content: string;
    priority: string;
  }>;
}

interface AnalysisResult {
  日期: string;
  费用名称: string;
  摘要: string;
  金额: number;
  是否有发票: string;
  语义分析: {
    entities: EntityInfo;
    semanticInfo: SemanticInfo;
    confidence: number;
  };
}

interface BatchResult {
  index: number;
  success: boolean;
  result?: AnalysisResult;
  error?: string;
}

interface QualityAssessment {
  overallScore: number;
  dimensions: {
    entityExtraction: number;
    semanticReasoning: number;
    structuredOutput: number;
    confidence: number;
  };
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
}

interface SemanticReport {
  summary: {
    totalAnalyzed: number;
    avgConfidence: number;
    avgQualityScore: number;
  };
  categoryDistribution: { [key: string]: number };
  qualityMetrics: {
    highQuality: number;
    mediumQuality: number;
    lowQuality: number;
  };
  commonPatterns: string[];
  recommendations: string[];
}

// 主要的语义分析函数
export async function analyzeInvoiceSemantics(text: string, imagePath: string | null = null): Promise<AnalysisResult> {
  try {
    logger.info('开始语义分析', { 
      hasText: !!text, 
      hasImage: !!imagePath,
      textLength: text?.length || 0 
    })
    
    // 1. 预处理文本
    const preprocessedText = preprocessText(text)
    
    // 2. 实体识别和信息提取
    const entities = await extractEntities(preprocessedText, imagePath)
    
    // 3. 语义理解和推理
    const semanticInfo = await performSemanticReasoning(entities, preprocessedText)
    
    // 4. 置信度评估
    const confidence = calculateSemanticConfidence(entities, semanticInfo)
    
    // 5. 生成结构化结果
    const result = generateStructuredResult(entities, semanticInfo, confidence)
    
    logger.info('语义分析完成', {
      entityCount: Object.keys(entities).length,
      confidence: confidence,
      hasStructuredResult: !!result
    })
    
    return result
    
  } catch (error: any) {
    logger.error('语义分析失败', { error: error.message })
    throw error
  }
}

// 文本预处理
function preprocessText(text: string): string {
  if (!text) return ''
  
  return text
    .replace(/\s+/g, ' ') // 标准化空格
    .replace(/[，。！？；：]/g, match => ` ${match} `) // 在标点符号周围添加空格
    .replace(/(\d+)([元￥$])/g, '$1 $2') // 在数字和货币符号间添加空格
    .replace(/(\d{4})[年\-\.\/](\d{1,2})[月\-\.\/](\d{1,2})[日]?/g, '$1.$2.$3') // 标准化日期格式
    .trim()
}

// 实体识别和信息提取
async function extractEntities(text: string, imagePath: string | null = null): Promise<EntityInfo> {
  const prompt = `
请从以下发票/收据文本中识别和提取所有相关实体信息：

文本内容：
${text}

请识别以下类型的实体：
1. 日期信息（交易日期、开票日期等）
2. 金额信息（总金额、税额、小计等）
3. 商家信息（商家名称、地址、电话等）
4. 商品/服务信息（商品名称、数量、单价等）
5. 发票信息（发票号码、发票类型等）
6. 支付信息（支付方式、卡号等）
7. 人员信息（收银员、客户等）
8. 地理位置（城市、区域、具体地址等）

请以JSON格式返回，包含以下结构：
{
  "dates": [{"type": "交易日期", "value": "2024.01.04", "confidence": 0.95}],
  "amounts": [{"type": "总金额", "value": 89.50, "currency": "元", "confidence": 0.90}],
  "merchant": {"name": "商家名称", "address": "地址", "phone": "电话", "confidence": 0.85},
  "items": [{"name": "商品名称", "quantity": 1, "price": 89.50, "confidence": 0.80}],
  "invoice": {"number": "发票号码", "type": "发票类型", "confidence": 0.75},
  "payment": {"method": "支付方式", "details": "详细信息", "confidence": 0.70},
  "location": {"city": "城市", "district": "区域", "address": "详细地址", "confidence": 0.65}
}

请确保所有数值都是准确的，日期格式为YYYY.MM.DD，金额为数字类型。
`
  
  try {
    const response = await callAIAPI(prompt, imagePath ? 'image' : 'text', imagePath)
    return parseEntityResponse(response.content)
  } catch (error: any) {
    logger.error('实体提取失败', { error: error.message })
    return {}
  }
}

// 解析实体响应
function parseEntityResponse(content: string): EntityInfo {
  try {
    // 尝试提取JSON
    const jsonStart = content.indexOf('{')
    const jsonEnd = content.lastIndexOf('}')
    
    if (jsonStart !== -1 && jsonEnd !== -1) {
      const jsonStr = content.substring(jsonStart, jsonEnd + 1)
      return JSON.parse(jsonStr)
    }
    
    // 如果JSON解析失败，返回空对象
    return {}
    
  } catch (error: any) {
    logger.warn('实体响应解析失败', { error: error.message })
    return {}
  }
}

// 语义推理
async function performSemanticReasoning(entities: EntityInfo, text: string): Promise<SemanticInfo> {
  const prompt = `
基于以下提取的实体信息和原始文本，请进行语义推理和分析：

实体信息：
${JSON.stringify(entities, null, 2)}

原始文本：
${text}

请分析并推理以下信息：
1. 消费场景分析（餐饮、交通、办公用品、住宿等）
2. 消费目的推测（商务、个人、团队活动等）
3. 费用性质判断（必要性、合理性等）
4. 报销类别建议（差旅费、招待费、办公费等）
5. 风险评估（异常金额、可疑交易等）
6. 补充信息建议（需要额外说明的内容）

请以JSON格式返回：
{
  "scenario": {
    "category": "消费场景类别",
    "subcategory": "子类别",
    "confidence": 0.90,
    "reasoning": "推理依据"
  },
  "purpose": {
    "type": "消费目的",
    "businessRelated": true/false,
    "confidence": 0.85,
    "reasoning": "推理依据"
  },
  "expenseNature": {
    "necessity": "必要/一般/非必要",
    "reasonableness": "合理/一般/不合理",
    "confidence": 0.80,
    "reasoning": "推理依据"
  },
  "reimbursementCategory": {
    "primary": "主要报销类别",
    "secondary": "次要报销类别",
    "confidence": 0.75,
    "reasoning": "推理依据"
  },
  "riskAssessment": {
    "level": "低/中/高",
    "factors": ["风险因素1", "风险因素2"],
    "confidence": 0.70,
    "reasoning": "推理依据"
  },
  "suggestions": [
    {
      "type": "建议类型",
      "content": "具体建议内容",
      "priority": "高/中/低"
    }
  ]
}
`
  
  try {
    const response = await callAIAPI(prompt, 'text')
    return parseSemanticResponse(response.content)
  } catch (error: any) {
    logger.error('语义推理失败', { error: error.message })
    return {}
  }
}

// 解析语义响应
function parseSemanticResponse(content: string): SemanticInfo {
  try {
    const jsonStart = content.indexOf('{')
    const jsonEnd = content.lastIndexOf('}')
    
    if (jsonStart !== -1 && jsonEnd !== -1) {
      const jsonStr = content.substring(jsonStart, jsonEnd + 1)
      return JSON.parse(jsonStr)
    }
    
    return {}
    
  } catch (error: any) {
    logger.warn('语义响应解析失败', { error: error.message })
    return {}
  }
}

// 计算语义置信度
function calculateSemanticConfidence(entities: EntityInfo, semanticInfo: SemanticInfo): number {
  let confidence = 0
  let factors = 0
  
  // 实体信息质量评估
  if (entities.dates && entities.dates.length > 0) {
    confidence += entities.dates[0].confidence || 0
    factors++
  }
  
  if (entities.amounts && entities.amounts.length > 0) {
    confidence += entities.amounts[0].confidence || 0
    factors++
  }
  
  if (entities.merchant && entities.merchant.confidence) {
    confidence += entities.merchant.confidence
    factors++
  }
  
  // 语义推理质量评估
  if (semanticInfo.scenario && semanticInfo.scenario.confidence) {
    confidence += semanticInfo.scenario.confidence
    factors++
  }
  
  if (semanticInfo.purpose && semanticInfo.purpose.confidence) {
    confidence += semanticInfo.purpose.confidence
    factors++
  }
  
  return factors > 0 ? confidence / factors : 0
}

// 生成结构化结果
function generateStructuredResult(entities: EntityInfo, semanticInfo: SemanticInfo, confidence: number): AnalysisResult {
  // 提取主要信息
  const primaryDate = entities.dates && entities.dates.length > 0 ? entities.dates[0].value : ''
  const primaryAmount = entities.amounts && entities.amounts.length > 0 ? entities.amounts[0].value : 0
  const merchantName = entities.merchant ? entities.merchant.name : ''
  
  // 生成费用名称
  let expenseName = ''
  if (semanticInfo.scenario && semanticInfo.scenario.category) {
    expenseName = generateExpenseName(semanticInfo.scenario, merchantName, entities.items)
  } else if (merchantName) {
    expenseName = `在${merchantName}的消费`
  } else {
    expenseName = '费用支出'
  }
  
  // 生成摘要
  let summary = ''
  if (semanticInfo.purpose && semanticInfo.scenario) {
    summary = generateDetailedSummary(semanticInfo, entities, merchantName)
  } else {
    summary = `${expenseName}，金额${primaryAmount}元`
  }
  
  // 判断是否有发票
  let hasInvoice = '无'
  if (entities.invoice && entities.invoice.number) {
    hasInvoice = '有'
  } else if (entities.merchant && entities.merchant.name) {
    // 根据商家类型推测
    hasInvoice = inferInvoiceAvailability(entities.merchant.name, semanticInfo.scenario)
  }
  
  return {
    日期: primaryDate,
    费用名称: expenseName,
    摘要: summary,
    金额: primaryAmount,
    是否有发票: hasInvoice,
    语义分析: {
      entities,
      semanticInfo,
      confidence
    }
  }
}

// 生成费用名称
function generateExpenseName(scenario: any, merchantName: string, items?: any[]): string {
  const category = scenario.category
  const subcategory = scenario.subcategory
  
  if (merchantName) {
    if (category === '餐饮') {
      return `在${merchantName}用餐`
    } else if (category === '交通') {
      return `${merchantName}交通费`
    } else if (category === '住宿') {
      return `在${merchantName}住宿`
    } else if (category === '办公用品') {
      return `在${merchantName}购买办公用品`
    } else {
      return `在${merchantName}的${category}消费`
    }
  }
  
  if (items && items.length > 0) {
    const itemNames = items.slice(0, 2).map(item => item.name).join('、')
    return `购买${itemNames}${items.length > 2 ? '等' : ''}`
  }
  
  return subcategory || category || '费用支出'
}

// 生成详细摘要
function generateDetailedSummary(semanticInfo: SemanticInfo, entities: EntityInfo, merchantName: string): string {
  let summary = ''
  
  // 基础信息
  const scenario = semanticInfo.scenario
  const purpose = semanticInfo.purpose
  
  if (purpose && purpose.businessRelated) {
    summary += '商务相关：'
  }
  
  if (merchantName) {
    summary += `在${merchantName}`
  }
  
  if (scenario && scenario.category === '餐饮') {
    if (purpose && purpose.type === '商务') {
      summary += '商务用餐'
    } else if (purpose && purpose.type === '团队活动') {
      summary += '团队聚餐'
    } else {
      summary += '用餐'
    }
  } else if (scenario && scenario.category === '交通') {
    summary += '交通出行'
  } else if (scenario && scenario.category === '住宿') {
    summary += '住宿'
  } else if (scenario) {
    summary += scenario.category
  }
  
  // 添加商品信息
  if (entities.items && entities.items.length > 0) {
    const itemNames = entities.items.slice(0, 3).map(item => item.name).join('、')
    summary += `，包含${itemNames}${entities.items.length > 3 ? '等' : ''}`
  }
  
  // 添加金额信息
  if (entities.amounts && entities.amounts.length > 0) {
    summary += `，总计${entities.amounts[0].value}元`
  }
  
  // 添加特殊说明
  if (semanticInfo.riskAssessment && semanticInfo.riskAssessment.level === '高') {
    summary += '（需要特别说明）'
  }
  
  return summary
}

// 推测发票可用性
function inferInvoiceAvailability(merchantName: string, scenario?: any): string {
  // 大型连锁店通常有发票
  const chainStores = ['麦当劳', '肯德基', '星巴克', '必胜客', '海底捞', '全家', '7-11']
  if (chainStores.some(store => merchantName.includes(store))) {
    return '有'
  }
  
  // 正规酒店通常有发票
  if (scenario && scenario.category === '住宿') {
    return '有'
  }
  
  // 加油站通常有发票
  if (merchantName.includes('加油') || merchantName.includes('石油') || merchantName.includes('石化')) {
    return '有'
  }
  
  // 超市通常有发票
  if (merchantName.includes('超市') || merchantName.includes('商场') || merchantName.includes('购物中心')) {
    return '有'
  }
  
  // 默认假设没有发票
  return '无'
}

// 批量语义分析
export async function batchAnalyzeSemantics(textList: string[], imagePaths: string[] = []): Promise<BatchResult[]> {
  const results: BatchResult[] = []
  
  logger.info('开始批量语义分析', { count: textList.length })
  
  for (let i = 0; i < textList.length; i++) {
    const text = textList[i]
    const imagePath = imagePaths[i] || null
    
    try {
      const result = await analyzeInvoiceSemantics(text, imagePath)
      results.push({
        index: i,
        success: true,
        result
      })
      
      logger.info(`语义分析进度: ${i + 1}/${textList.length}`)
      
      // 批次间延迟，避免API限流
      if (i < textList.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000))
      }
      
    } catch (error: any) {
      results.push({
        index: i,
        success: false,
        error: error.message
      })
      
      logger.warn(`语义分析失败: ${i}`, { error: error.message })
    }
  }
  
  const successCount = results.filter(r => r.success).length
  logger.info('批量语义分析完成', {
    total: results.length,
    success: successCount,
    failed: results.length - successCount
  })
  
  return results
}

// 语义分析质量评估
export function assessSemanticQuality(analysisResult: AnalysisResult): QualityAssessment {
  const assessment: QualityAssessment = {
    overallScore: 0,
    dimensions: {
      entityExtraction: 0,
      semanticReasoning: 0,
      structuredOutput: 0,
      confidence: 0
    },
    strengths: [],
    weaknesses: [],
    recommendations: []
  }
  
  const semanticAnalysis = analysisResult.语义分析
  
  if (!semanticAnalysis) {
    assessment.weaknesses.push('缺少语义分析数据')
    return assessment
  }
  
  // 实体提取质量评估
  const entities = semanticAnalysis.entities
  let entityScore = 0
  
  if (entities.dates && entities.dates.length > 0) entityScore += 20
  if (entities.amounts && entities.amounts.length > 0) entityScore += 20
  if (entities.merchant && entities.merchant.name) entityScore += 20
  if (entities.items && entities.items.length > 0) entityScore += 20
  if (entities.invoice && entities.invoice.number) entityScore += 20
  
  assessment.dimensions.entityExtraction = entityScore
  
  // 语义推理质量评估
  const semanticInfo = semanticAnalysis.semanticInfo
  let reasoningScore = 0
  
  if (semanticInfo.scenario && semanticInfo.scenario.category) reasoningScore += 25
  if (semanticInfo.purpose && semanticInfo.purpose.type) reasoningScore += 25
  if (semanticInfo.expenseNature && semanticInfo.expenseNature.necessity) reasoningScore += 25
  if (semanticInfo.reimbursementCategory && semanticInfo.reimbursementCategory.primary) reasoningScore += 25
  
  assessment.dimensions.semanticReasoning = reasoningScore
  
  // 结构化输出质量评估
  let outputScore = 0
  
  if (analysisResult.日期 && analysisResult.日期.match(/^\d{4}\.\d{2}\.\d{2}$/)) outputScore += 25
  if (analysisResult.费用名称 && analysisResult.费用名称.length > 5) outputScore += 25
  if (analysisResult.摘要 && analysisResult.摘要.length > 10) outputScore += 25
  if (analysisResult.金额 && analysisResult.金额 > 0) outputScore += 25
  
  assessment.dimensions.structuredOutput = outputScore
  
  // 置信度评估
  const confidence = semanticAnalysis.confidence || 0
  assessment.dimensions.confidence = confidence
  
  // 计算总分
  assessment.overallScore = (
    assessment.dimensions.entityExtraction * 0.3 +
    assessment.dimensions.semanticReasoning * 0.3 +
    assessment.dimensions.structuredOutput * 0.2 +
    assessment.dimensions.confidence * 0.2
  )
  
  // 生成优势和劣势分析
  if (assessment.dimensions.entityExtraction >= 80) {
    assessment.strengths.push('实体提取准确度高')
  } else {
    assessment.weaknesses.push('实体提取不够完整')
    assessment.recommendations.push('建议提高图像质量或使用更先进的OCR技术')
  }
  
  if (assessment.dimensions.semanticReasoning >= 80) {
    assessment.strengths.push('语义推理能力强')
  } else {
    assessment.weaknesses.push('语义理解有待提升')
    assessment.recommendations.push('建议优化AI模型或提供更多上下文信息')
  }
  
  if (assessment.dimensions.confidence >= 80) {
    assessment.strengths.push('分析结果置信度高')
  } else {
    assessment.weaknesses.push('分析结果置信度较低')
    assessment.recommendations.push('建议人工审核和确认')
  }
  
  return assessment
}

// 导出语义分析报告
export function generateSemanticReport(analysisResults: AnalysisResult[]): SemanticReport {
  const report: SemanticReport = {
    summary: {
      totalAnalyzed: analysisResults.length,
      avgConfidence: 0,
      avgQualityScore: 0
    },
    categoryDistribution: {},
    qualityMetrics: {
      highQuality: 0,
      mediumQuality: 0,
      lowQuality: 0
    },
    commonPatterns: [],
    recommendations: []
  }
  
  let totalConfidence = 0
  let totalQualityScore = 0
  
  analysisResults.forEach(result => {
    const semanticAnalysis = result.语义分析
    
    if (semanticAnalysis) {
      totalConfidence += semanticAnalysis.confidence || 0
      
      // 统计类别分布
      const category = semanticAnalysis.semanticInfo?.scenario?.category
      if (category) {
        report.categoryDistribution[category] = (report.categoryDistribution[category] || 0) + 1
      }
      
      // 质量评估
      const quality = assessSemanticQuality(result)
      totalQualityScore += quality.overallScore
      
      if (quality.overallScore >= 80) {
        report.qualityMetrics.highQuality++
      } else if (quality.overallScore >= 60) {
        report.qualityMetrics.mediumQuality++
      } else {
        report.qualityMetrics.lowQuality++
      }
    }
  })
  
  report.summary.avgConfidence = totalConfidence / analysisResults.length
  report.summary.avgQualityScore = totalQualityScore / analysisResults.length
  
  // 生成建议
  if (report.summary.avgQualityScore < 70) {
    report.recommendations.push('整体分析质量有待提升，建议优化识别流程')
  }
  
  if (report.qualityMetrics.lowQuality > analysisResults.length * 0.3) {
    report.recommendations.push('低质量分析结果较多，建议加强人工审核')
  }
  
  return report
}