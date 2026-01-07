#!/usr/bin/env node
/**
 * 系统健康检查脚本
 */

import axios from 'axios'
import { PrismaClient } from '@prisma/client'
import fs from 'fs'
import path from 'path'

const prisma = new PrismaClient()

// 类型定义
interface ServiceResult {
  status: string;
  data?: any;
  code?: number;
  error?: string;
}

interface HealthResults {
  [key: string]: any;
}

interface PortInfo {
  port: number;
  service: string;
}

class HealthChecker {
  private results: HealthResults = {}
  private startTime: number = Date.now()

  async checkServices(): Promise<void> {
    console.log('🌐 检查服务状态...')
    
    const services = [
      { name: '认证服务', url: 'http://localhost:5003/health' },
      { name: '主应用服务', url: 'http://localhost:5002/health' }
    ]
    
    for (const service of services) {
      try {
        const response = await axios.get(service.url, { timeout: 5000 })
        if (response.status === 200) {
          console.log(`✅ ${service.name}: 运行正常`)
          this.results[service.name] = { status: '正常', data: response.data }
        } else {
          console.log(`⚠️ ${service.name}: 响应异常 (${response.status})`)
          this.results[service.name] = { status: '异常', code: response.status }
        }
      } catch (error: any) {
        console.log(`❌ ${service.name}: 无法连接`)
        this.results[service.name] = { status: '离线', error: error.message }
      }
    }
  }

  async checkAIService(): Promise<void> {
    console.log('🤖 检查AI服务配置...')
    
    const aiApiUrl = process.env.AI_API_URL
    const aiApiKey = process.env.AI_API_KEY
    
    if (!aiApiUrl || !aiApiKey) {
      console.log('⚠️ AI服务: 配置不完整')
      this.results['AI服务'] = { status: '配置不完整', configured: false }
      return
    }
    
    try {
      // 简单的连接测试（不发送实际请求）
      const url = new URL(aiApiUrl)
      console.log(`✅ AI服务: 配置正常 (${url.hostname})`)
      this.results['AI服务'] = { 
        status: '配置正常', 
        configured: true,
        endpoint: url.hostname 
      }
    } catch (error: any) {
      console.log(`⚠️ AI服务: URL格式错误`)
      this.results['AI服务'] = { status: 'URL格式错误', configured: false }
    }
  }

  async checkNodeVersion(): Promise<void> {
    console.log('📋 检查Node.js版本...')
    
    const nodeVersion = process.version
    const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0])
    
    if (majorVersion >= 18) {
      console.log(`✅ Node.js版本: ${nodeVersion} (支持)`)
      this.results['Node.js版本'] = { 
        version: nodeVersion, 
        supported: true,
        major: majorVersion 
      }
    } else {
      console.log(`⚠️ Node.js版本: ${nodeVersion} (建议升级到18+)`)
      this.results['Node.js版本'] = { 
        version: nodeVersion, 
        supported: false,
        major: majorVersion 
      }
    }
  }

  async checkPorts(): Promise<void> {
    console.log('🔌 检查端口占用...')
    
    const requiredPorts: PortInfo[] = [
      { port: 5002, service: '主应用服务' },
      { port: 5003, service: '认证服务' }
    ]
    
    const portStatus: Record<string, any> = {}
    
    for (const { port, service } of requiredPorts) {
      try {
        // 尝试连接端口来检查是否被占用
        const response = await axios.get(`http://localhost:${port}/health`, { 
          timeout: 2000 
        })
        
        if (response.status === 200) {
          console.log(`✅ 端口 ${port}: 正常运行 (${service})`)
          portStatus[`端口${port}`] = { 
            occupied: true, 
            service, 
            status: '正常' 
          }
        }
      } catch (error: any) {
        if (error.code === 'ECONNREFUSED') {
          console.log(`⚠️ 端口 ${port}: 未被占用 (${service}未启动)`)
          portStatus[`端口${port}`] = { 
            occupied: false, 
            service, 
            status: '未启动' 
          }
        } else {
          console.log(`❌ 端口 ${port}: 检查失败 (${service})`)
          portStatus[`端口${port}`] = { 
            occupied: false, 
            service, 
            status: '检查失败',
            error: error.message 
          }
        }
      }
    }
    
    this.results['端口状态'] = portStatus
  }

  async checkDatabase(): Promise<void> {
    console.log('🗄️ 检查数据库连接...')
    
    try {
      await prisma.$connect()
      
      // 检查表是否存在
      const userCount = await prisma.user.count()
      console.log(`✅ 数据库连接正常，用户数量: ${userCount}`)
      
      this.results['数据库'] = { 
        status: '正常', 
        userCount,
        connected: true 
      }
    } catch (error: any) {
      console.log(`❌ 数据库连接失败: ${error.message}`)
      this.results['数据库'] = { 
        status: '异常', 
        error: error.message,
        connected: false 
      }
    } finally {
      await prisma.$disconnect()
    }
  }

  async checkFileSystem(): Promise<void> {
    console.log('📁 检查文件系统...')
    
    const requiredDirs = ['uploads', 'output', 'temp', 'logs']
    const dirStatus: Record<string, any> = {}
    
    for (const dir of requiredDirs) {
      try {
        const stats = await fs.promises.stat(dir)
        if (stats.isDirectory()) {
          const files = await fs.promises.readdir(dir)
          dirStatus[dir] = { exists: true, fileCount: files.length }
          console.log(`✅ ${dir}/: 存在 (${files.length} 个文件)`)
        }
      } catch (error: any) {
        dirStatus[dir] = { exists: false, error: error.message }
        console.log(`❌ ${dir}/: 不存在`)
      }
    }
    
    this.results['文件系统'] = dirStatus
  }

  async checkEnvironment(): Promise<void> {
    console.log('⚙️ 检查环境配置...')
    
    const requiredEnvVars = [
      'DATABASE_URL',
      'JWT_SECRET', 
      'AI_API_KEY',
      'AI_API_URL',
      'SESSION_SECRET'
    ]
    
    const envStatus: Record<string, any> = {}
    
    for (const envVar of requiredEnvVars) {
      const value = process.env[envVar]
      if (value) {
        envStatus[envVar] = { configured: true, hasValue: true }
        console.log(`✅ ${envVar}: 已配置`)
      } else {
        envStatus[envVar] = { configured: false, hasValue: false }
        console.log(`❌ ${envVar}: 未配置`)
      }
    }
    
    this.results['环境变量'] = envStatus
  }

  async checkDiskSpace(): Promise<void> {
    console.log('💾 检查磁盘空间...')
    
    try {
      const stats = await fs.promises.statfs('.')
      const totalSpace = stats.bavail * stats.bsize
      const totalSpaceGB = Math.round(totalSpace / (1024 ** 3))
      
      console.log(`✅ 可用磁盘空间: ${totalSpaceGB} GB`)
      
      this.results['磁盘空间'] = {
        availableGB: totalSpaceGB,
        sufficient: totalSpaceGB > 1
      }
    } catch (error: any) {
      console.log(`⚠️ 无法检查磁盘空间: ${error.message}`)
      this.results['磁盘空间'] = { error: error.message }
    }
  }

  async generateReport(): Promise<void> {
    const duration = Date.now() - this.startTime
    
    console.log('\n' + '='.repeat(60))
    console.log('📊 系统健康检查报告')
    console.log('='.repeat(60))
    console.log(`⏱️ 检查耗时: ${duration}ms`)
    console.log(`📅 检查时间: ${new Date().toLocaleString('zh-CN')}`)
    
    // 计算健康分数
    let totalChecks = 0
    let healthyChecks = 0
    
    for (const [category, result] of Object.entries(this.results)) {
      totalChecks++
      
      if (category === '数据库' && result.connected) {
        healthyChecks++
      } else if (category === '文件系统') {
        const allDirsExist = Object.values(result).every((dir: any) => dir.exists)
        if (allDirsExist) healthyChecks++
      } else if (category === '环境变量') {
        const allConfigured = Object.values(result).every((env: any) => env.configured)
        if (allConfigured) healthyChecks++
      } else if (category === '磁盘空间' && result.sufficient) {
        healthyChecks++
      } else if (category === 'AI服务' && result.configured) {
        healthyChecks++
      } else if (category === 'Node.js版本' && result.supported) {
        healthyChecks++
      } else if (category === '端口状态') {
        const allPortsRunning = Object.values(result).every((port: any) => port.status === '正常')
        if (allPortsRunning) healthyChecks++
      } else if (result.status === '正常') {
        healthyChecks++
      }
    }
    
    const healthScore = Math.round((healthyChecks / totalChecks) * 100)
    
    console.log(`🏥 总体健康分数: ${healthScore}%`)
    
    if (healthScore >= 90) {
      console.log('🎉 系统状态优秀!')
    } else if (healthScore >= 70) {
      console.log('⚠️ 系统基本正常，但有一些问题需要关注')
    } else {
      console.log('❌ 系统存在较多问题，建议进行修复')
    }
    
    // 显示具体建议
    this.showRecommendations()
    
    // 保存详细报告
    const reportPath = path.join(process.cwd(), 'health-report.json')
    const report = {
      timestamp: new Date().toISOString(),
      healthScore,
      duration,
      results: this.results
    }
    
    try {
      await fs.promises.writeFile(reportPath, JSON.stringify(report, null, 2))
      console.log(`📄 详细报告已保存到: ${reportPath}`)
    } catch (error: any) {
      console.log(`⚠️ 保存报告失败: ${error.message}`)
    }
  }

  showRecommendations(): void {
    const recommendations: string[] = []
    
    // 检查各项状态并给出建议
    for (const [category, result] of Object.entries(this.results)) {
      if (category === '数据库' && !result.connected) {
        recommendations.push('🔧 检查数据库连接配置和服务状态')
      }
      
      if (category === '环境变量') {
        const unconfigured = Object.entries(result)
          .filter(([_, env]: [string, any]) => !env.configured)
          .map(([name, _]) => name)
        if (unconfigured.length > 0) {
          recommendations.push(`🔧 配置缺失的环境变量: ${unconfigured.join(', ')}`)
        }
      }
      
      if (category === 'AI服务' && !result.configured) {
        recommendations.push('🔧 检查AI服务配置 (AI_API_URL 和 AI_API_KEY)')
      }
      
      if (category === 'Node.js版本' && !result.supported) {
        recommendations.push('🔧 建议升级Node.js到18或更高版本')
      }
      
      if (category === '端口状态') {
        const failedPorts = Object.entries(result)
          .filter(([_, port]: [string, any]) => port.status !== '正常')
          .map(([name, _]) => name)
        if (failedPorts.length > 0) {
          recommendations.push(`🔧 检查端口服务: ${failedPorts.join(', ')}`)
        }
      }
      
      if (result.status === '离线') {
        recommendations.push(`🔧 检查${category}的启动状态和端口配置`)
      }
    }
    
    if (recommendations.length > 0) {
      console.log('\n💡 改进建议:')
      recommendations.forEach(rec => console.log(`   ${rec}`))
    }
  }

  async run(): Promise<void> {
    console.log('🏥 开始系统健康检查...\n')
    
    await this.checkNodeVersion()
    await this.checkEnvironment()
    await this.checkFileSystem()
    await this.checkDatabase()
    await this.checkPorts()
    await this.checkServices()
    await this.checkAIService()
    await this.checkDiskSpace()
    
    await this.generateReport()
  }
}

// 运行健康检查
const checker = new HealthChecker()
checker.run().catch((error: Error) => {
  console.error('❌ 健康检查失败:', error.message)
  process.exit(1)
})