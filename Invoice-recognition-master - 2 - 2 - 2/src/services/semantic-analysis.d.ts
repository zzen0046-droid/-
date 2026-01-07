/**
 * 语义分析服务类型声明
 */

export interface SemanticAnalysisResult {
  日期: any;
  费用名称: string;
  摘要: string;
  金额: any;
  是否有发票: string;
  语义分析?: {
    confidence: number;
  };
  [key: string]: any;
}

/**
 * 分析发票语义信息
 * @param text 要分析的文本
 * @param imagePath 图片路径，可选
 */
export function analyzeInvoiceSemantics(
  text: string, 
  imagePath?: string | null
): Promise<SemanticAnalysisResult>;

/**
 * 批量语义分析
 */
export function batchSemanticAnalysis(
  texts: string[], 
  imagePaths?: (string | null)[]
): Promise<SemanticAnalysisResult[]>;