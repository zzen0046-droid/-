/**
 * 认证页面TypeScript逻辑
 */

// 类型定义
interface LoginRequest {
  email: string;
  password: string;
}

interface LoginResponse {
  success: boolean;
  token?: string;
  user?: {
    id: string;
    email: string;
    name: string;
  };
  redirectUrl?: string;
  message?: string;
  error?: string;
}

interface RegisterRequest {
  email: string;
  password: string;
  code: string;
}

interface OAuthConfig {
  googleClientId: string;
  appleClientId: string;
  authServiceUrl: string;
}

// 全局变量
let currentEmail: string = '';
let verificationToken: string = '';

// OAuth配置
const OAUTH_CONFIG: OAuthConfig = {
  googleClientId: '589951783868-hgtoelo0r574vp71ut7t2kjbe06th5l3.apps.googleusercontent.com',
  appleClientId: 'YOUR_APPLE_CLIENT_ID',
  authServiceUrl: window.location.origin
};

// 工具函数
function log(message: string, type: 'info' | 'error' | 'success' = 'info'): void {
  console.log(`[${type.toUpperCase()}] ${message}`);
}

function showError(message: string): void {
  const errorDiv = document.getElementById('errorMessage') as HTMLElement;
  const successDiv = document.getElementById('successMessage') as HTMLElement;
  
  if (errorDiv && successDiv) {
    errorDiv.textContent = message;
    errorDiv.style.display = 'block';
    successDiv.style.display = 'none';
  }
  log(message, 'error');
}

function showSuccess(message: string): void {
  const errorDiv = document.getElementById('errorMessage') as HTMLElement;
  const successDiv = document.getElementById('successMessage') as HTMLElement;
  
  if (errorDiv && successDiv) {
    successDiv.textContent = message;
    successDiv.style.display = 'block';
    errorDiv.style.display = 'none';
  }
  log(message, 'success');
}

function hideMessages(): void {
  const errorDiv = document.getElementById('errorMessage') as HTMLElement;
  const successDiv = document.getElementById('successMessage') as HTMLElement;
  
  if (errorDiv && successDiv) {
    errorDiv.style.display = 'none';
    successDiv.style.display = 'none';
  }
}

function setLoading(btnId: string, loading: boolean): void {
  const btn = document.getElementById(btnId) as HTMLButtonElement;
  if (!btn) {
    log(`找不到按钮: ${btnId}`, 'error');
    return;
  }
  
  const spinner = btn.querySelector('.spinner-border') as HTMLElement;
  
  if (loading) {
    btn.disabled = true;
    if (spinner) {
      spinner.classList.remove('d-none');
    }
  } else {
    btn.disabled = false;
    if (spinner) {
      spinner.classList.add('d-none');
    }
  }
}

// 标签页切换
function switchTab(tab: 'login' | 'register' | 'forgot'): void {
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');
  
  // 移除所有active类
  tabButtons.forEach(btn => btn.classList.remove('active'));
  tabContents.forEach(content => (content as HTMLElement).style.display = 'none');
  
  // 激活对应标签
  if (tab === 'login') {
    const loginBtn = document.querySelector('[onclick="switchTab(\'login\')"]') as HTMLElement;
    const loginTab = document.getElementById('loginTab') as HTMLElement;
    if (loginBtn && loginTab) {
      loginBtn.classList.add('active');
      loginTab.style.display = 'block';
    }
  } else if (tab === 'register') {
    const registerBtn = document.querySelector('[onclick="switchTab(\'register\')"]') as HTMLElement;
    const registerTab = document.getElementById('registerTab') as HTMLElement;
    if (registerBtn && registerTab) {
      registerBtn.classList.add('active');
      registerTab.style.display = 'block';
      resetRegisterSteps();
    }
  } else if (tab === 'forgot') {
    const forgotBtn = document.querySelector('[onclick="switchTab(\'forgot\')"]') as HTMLElement;
    const forgotTab = document.getElementById('forgotTab') as HTMLElement;
    if (forgotBtn && forgotTab) {
      forgotBtn.classList.add('active');
      forgotTab.style.display = 'block';
      resetForgotSteps();
    }
  }
  
  hideMessages();
}

// 重置注册步骤
function resetRegisterSteps(): void {
  const emailStep = document.getElementById('emailStep') as HTMLElement;
  const codeStep = document.getElementById('codeStep') as HTMLElement;
  const passwordStep = document.getElementById('passwordStep') as HTMLElement;
  
  if (emailStep && codeStep && passwordStep) {
    emailStep.style.display = 'block';
    codeStep.style.display = 'none';
    passwordStep.style.display = 'none';
  }
}

// 重置忘记密码步骤
function resetForgotSteps(): void {
  const forgotEmailStep = document.getElementById('forgotEmailStep') as HTMLElement;
  const forgotSuccessStep = document.getElementById('forgotSuccessStep') as HTMLElement;
  
  if (forgotEmailStep && forgotSuccessStep) {
    forgotEmailStep.style.display = 'block';
    forgotSuccessStep.style.display = 'none';
  }
}

// 密码登录处理
async function handleLogin(event: Event): Promise<void> {
  event.preventDefault();
  log('=== 开始登录流程 ===', 'info');
  
  const emailInput = document.getElementById('loginEmail') as HTMLInputElement;
  const passwordInput = document.getElementById('loginPassword') as HTMLInputElement;
  
  if (!emailInput || !passwordInput) {
    showError('找不到登录表单元素');
    return;
  }
  
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  
  log(`邮箱: ${email}`, 'info');
  log(`密码长度: ${password.length}`, 'info');
  
  if (!email || !password) {
    showError('请输入邮箱和密码');
    return;
  }
  
  setLoading('loginBtn', true);
  hideMessages();
  showSuccess('正在登录...');
  
  try {
    const requestData: LoginRequest = { email, password };
    log(`请求数据: ${JSON.stringify(requestData)}`, 'info');
    
    const response = await fetch('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(requestData)
    });
    
    log(`响应状态: ${response.status} ${response.statusText}`, response.ok ? 'success' : 'error');
    
    const data: LoginResponse = await response.json();
    log(`响应数据: ${JSON.stringify(data, null, 2)}`, 'info');
    
    if (response.ok && (data.token || data.success)) {
      showSuccess('✅ 登录成功！正在跳转...');
      
      if (data.user) {
        log(`用户信息: ${JSON.stringify(data.user)}`, 'success');
      }
      
      setTimeout(() => {
        // 通过URL参数传递token到主应用
        const token = data.token;
        if (!token) {
          showError('登录失败：未获取到认证令牌');
          return;
        }
        const redirectUrl = `http://localhost:5002/auth/callback?token=${encodeURIComponent(token)}`;
        log(`跳转到: ${redirectUrl}`, 'info');
        window.location.href = redirectUrl;
      }, 1500);
    } else {
      const errorMsg = '❌ ' + (data.message || data.error || '登录失败');
      showError(errorMsg);
    }
  } catch (error: any) {
    const errorMsg = '❌ 网络错误，请重试: ' + error.message;
    showError(errorMsg);
    log(`请求异常: ${error.message}`, 'error');
  } finally {
    setLoading('loginBtn', false);
    log('=== 登录流程结束 ===', 'info');
  }
}

// Google登录处理
async function handleGoogleLogin(): Promise<void> {
  log('Google登录按钮被点击', 'info');
  
  const btn = document.getElementById('googleLoginBtn') as HTMLButtonElement;
  if (!btn) return;
  
  const originalText = btn.innerHTML;
  
  try {
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Google 登录中...';
    
    showSuccess('正在初始化Google登录...');
    
    // 检查Google SDK是否加载
    if (typeof (window as any).google === 'undefined' || !(window as any).google.accounts) {
      // 如果SDK未加载，尝试等待加载
      let retryCount = 0;
      const maxRetries = 10;
      
      while (retryCount < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, 500));
        if (typeof (window as any).google !== 'undefined' && (window as any).google.accounts) {
          break;
        }
        retryCount++;
      }
      
      if (typeof (window as any).google === 'undefined' || !(window as any).google.accounts) {
        throw new Error('Google登录服务未加载，请刷新页面重试');
      }
    }
    
    // 初始化Google登录
    (window as any).google.accounts.id.initialize({
      client_id: OAUTH_CONFIG.googleClientId,
      callback: handleGoogleCredentialResponse,
      auto_select: false,
      cancel_on_tap_outside: false
    });
    
    // 触发登录
    (window as any).google.accounts.id.prompt((notification: any) => {
      log(`Google登录提示状态: ${JSON.stringify(notification)}`, 'info');
      
      if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
        // 如果提示未显示，尝试使用renderButton方式
        const tempDiv = document.createElement('div');
        tempDiv.style.display = 'none';
        document.body.appendChild(tempDiv);
        
        (window as any).google.accounts.id.renderButton(tempDiv, {
          theme: 'outline',
          size: 'large',
          type: 'standard'
        });
        
        // 模拟点击
        setTimeout(() => {
          const googleBtn = tempDiv.querySelector('div[role="button"]') as HTMLElement;
          if (googleBtn) {
            googleBtn.click();
          } else {
            showError('Google登录按钮未找到，请刷新页面重试');
          }
          
          // 清理
          setTimeout(() => {
            if (tempDiv.parentNode) {
              tempDiv.parentNode.removeChild(tempDiv);
            }
          }, 1000);
        }, 500);
      }
      
      btn.disabled = false;
      btn.innerHTML = originalText;
    });
    
  } catch (error: any) {
    log(`Google 登录错误: ${error.message}`, 'error');
    showError('Google 登录失败：' + error.message);
    btn.disabled = false;
    btn.innerHTML = originalText;
  }
}

// OAuth登录成功处理
function handleOAuthSuccess(result: any, provider: string): void {
  showSuccess(`${provider} 登录成功！正在跳转...`);
  setTimeout(() => {
    const redirectUrl = result.redirectUrl || `http://localhost:5002`;
    window.location.href = redirectUrl;
  }, 1500);
}

// Google登录回调
async function handleGoogleCredentialResponse(response: any): Promise<void> {
  log(`Google登录响应: ${JSON.stringify(response)}`, 'info');
  
  try {
    if (!response.credential) {
      throw new Error('未获取到Google登录凭证');
    }
    
    // 发送到后端验证
    const result = await fetch('/auth/oauth/google', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      credentials: 'include',
      body: JSON.stringify({ idToken: response.credential })
    });
    
    const data = await result.json();
    
    if (data.success) {
      handleOAuthSuccess(data.data, 'Google');
    } else {
      showError(data.message || 'Google 登录失败');
    }
    
  } catch (error: any) {
    log(`Google 登录处理错误: ${error.message}`, 'error');
    showError('Google 登录失败，请重试');
  }
}

// Apple登录处理
async function handleAppleLogin(): Promise<void> {
  log('Apple登录按钮被点击', 'info');
  
  const btn = document.getElementById('appleLoginBtn') as HTMLButtonElement;
  if (!btn) return;
  
  const originalText = btn.innerHTML;
  
  try {
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Apple 登录中...';
    
    showSuccess('正在初始化Apple登录...');
    
    // 检查Apple SDK是否加载
    if (typeof (window as any).AppleID === 'undefined') {
      throw new Error('Apple登录服务未加载，请刷新页面重试');
    }
    
    // Apple登录配置
    const appleConfig = {
      clientId: OAUTH_CONFIG.appleClientId,
      scope: 'name email',
      redirectURI: window.location.origin + '/auth/oauth/apple/callback',
      state: 'apple-login-' + Date.now(),
      usePopup: true
    };
    
    // 触发Apple登录
    const response = await (window as any).AppleID.auth.signIn(appleConfig);
    
    if (response.authorization && response.authorization.id_token) {
      // 发送到后端验证
      const result = await fetch('/auth/oauth/apple', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({
          idToken: response.authorization.id_token,
          user: response.user
        })
      });
      
      const data = await result.json();
      
      if (data.success) {
        handleOAuthSuccess(data.data, 'Apple');
      } else {
        showError(data.message || 'Apple 登录失败');
      }
    } else {
      throw new Error('未获取到Apple登录凭证');
    }
    
  } catch (error: any) {
    log(`Apple 登录错误: ${error.message}`, 'error');
    if (error.message.includes('popup_closed_by_user')) {
      showError('登录已取消');
    } else {
      showError('Apple 登录失败：' + error.message);
    }
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalText;
  }
}

// 发送验证码
async function handleSendCode(event: Event): Promise<void> {
  event.preventDefault();
  
  const emailInput = document.getElementById('registerEmail') as HTMLInputElement;
  if (!emailInput) return;
  
  const email = emailInput.value.trim();
  if (!email) {
    showError('请输入邮箱地址');
    return;
  }
  
  setLoading('sendCodeBtn', true);
  hideMessages();
  
  try {
    const response = await fetch('/auth/send-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    
    const data = await response.json();
    
    if (data.success) {
      currentEmail = email;
      verificationToken = data.token;
      showSuccess('验证码已发送到您的邮箱');
      
      // 切换到验证码步骤
      const emailStep = document.getElementById('emailStep') as HTMLElement;
      const codeStep = document.getElementById('codeStep') as HTMLElement;
      const step1 = document.getElementById('step1') as HTMLElement;
      const step2 = document.getElementById('step2') as HTMLElement;
      
      if (emailStep && codeStep && step1 && step2) {
        emailStep.style.display = 'none';
        codeStep.style.display = 'block';
        step1.className = 'step completed';
        step2.className = 'step active';
      }
    } else {
      showError(data.message || '发送验证码失败');
    }
  } catch (error: any) {
    showError('网络错误，请重试');
  } finally {
    setLoading('sendCodeBtn', false);
  }
}

// 验证验证码
async function handleVerifyCode(event: Event): Promise<void> {
  event.preventDefault();
  
  const codeInput = document.getElementById('verificationCode') as HTMLInputElement;
  if (!codeInput) return;
  
  const code = codeInput.value.trim();
  if (!code || code.length !== 6) {
    showError('请输入6位验证码');
    return;
  }
  
  setLoading('verifyCodeBtn', true);
  hideMessages();
  
  try {
    const response = await fetch('/auth/verify-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        email: currentEmail, 
        code,
        token: verificationToken 
      })
    });
    
    const data = await response.json();
    
    if (data.success) {
      showSuccess('验证码验证成功');
      
      // 切换到设置密码步骤
      const codeStep = document.getElementById('codeStep') as HTMLElement;
      const passwordStep = document.getElementById('passwordStep') as HTMLElement;
      const step2 = document.getElementById('step2') as HTMLElement;
      const step3 = document.getElementById('step3') as HTMLElement;
      
      if (codeStep && passwordStep && step2 && step3) {
        codeStep.style.display = 'none';
        passwordStep.style.display = 'block';
        step2.className = 'step completed';
        step3.className = 'step active';
      }
    } else {
      showError(data.message || '验证码错误');
    }
  } catch (error: any) {
    showError('网络错误，请重试');
  } finally {
    setLoading('verifyCodeBtn', false);
  }
}

// 设置密码
async function handleSetPassword(event: Event): Promise<void> {
  event.preventDefault();
  
  const passwordInput = document.getElementById('newPassword') as HTMLInputElement;
  const confirmInput = document.getElementById('confirmPassword') as HTMLInputElement;
  
  if (!passwordInput || !confirmInput) return;
  
  const password = passwordInput.value;
  const confirmPassword = confirmInput.value;
  
  if (!password || password.length < 6) {
    showError('密码长度至少6位');
    return;
  }
  
  if (password !== confirmPassword) {
    showError('两次输入的密码不一致');
    return;
  }
  
  setLoading('setPasswordBtn', true);
  hideMessages();
  
  try {
    const response = await fetch('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: currentEmail,
        password,
        token: verificationToken
      })
    });
    
    const data = await response.json();
    
    if (data.success) {
      showSuccess('注册成功！正在跳转到登录页面...');
      setTimeout(() => {
        switchTab('login');
        // 自动填充邮箱
        const loginEmailInput = document.getElementById('loginEmail') as HTMLInputElement;
        if (loginEmailInput) {
          loginEmailInput.value = currentEmail;
        }
      }, 2000);
    } else {
      showError(data.message || '注册失败');
    }
  } catch (error: any) {
    showError('网络错误，请重试');
  } finally {
    setLoading('setPasswordBtn', false);
  }
}

// 忘记密码
async function handleForgotPassword(event: Event): Promise<void> {
  event.preventDefault();
  
  const emailInput = document.getElementById('forgotEmail') as HTMLInputElement;
  if (!emailInput) return;
  
  const email = emailInput.value.trim();
  if (!email) {
    showError('请输入邮箱地址');
    return;
  }
  
  setLoading('sendResetBtn', true);
  hideMessages();
  
  try {
    const response = await fetch('/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    
    const data = await response.json();
    
    if (data.success) {
      showSuccess('重置链接已发送到您的邮箱');
      
      // 切换到成功步骤
      const emailStep = document.getElementById('forgotEmailStep') as HTMLElement;
      const successStep = document.getElementById('forgotSuccessStep') as HTMLElement;
      const step1 = document.getElementById('forgotStep1') as HTMLElement;
      const step2 = document.getElementById('forgotStep2') as HTMLElement;
      
      if (emailStep && successStep && step1 && step2) {
        emailStep.style.display = 'none';
        successStep.style.display = 'block';
        step1.className = 'step completed';
        step2.className = 'step active';
      }
    } else {
      showError(data.message || '发送重置链接失败');
    }
  } catch (error: any) {
    showError('网络错误，请重试');
  } finally {
    setLoading('sendResetBtn', false);
  }
}

// 重新发送验证码
async function resendCode(): Promise<void> {
  if (!currentEmail) {
    showError('请先输入邮箱地址');
    return;
  }
  
  try {
    const response = await fetch('/auth/send-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: currentEmail })
    });
    
    const data = await response.json();
    
    if (data.success) {
      verificationToken = data.token;
      showSuccess('验证码已重新发送');
    } else {
      showError(data.message || '重新发送失败');
    }
  } catch (error: any) {
    showError('网络错误，请重试');
  }
}

// 更改邮箱
function changeEmail(): void {
  resetRegisterSteps();
  currentEmail = '';
  verificationToken = '';
}

// 重新发送重置链接
async function resendResetLink(): Promise<void> {
  const emailInput = document.getElementById('forgotEmail') as HTMLInputElement;
  if (!emailInput) return;
  
  const email = emailInput.value.trim();
  if (!email) {
    showError('请先输入邮箱地址');
    return;
  }
  
  try {
    const response = await fetch('/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    
    const data = await response.json();
    
    if (data.success) {
      showSuccess('重置链接已重新发送');
    } else {
      showError(data.message || '重新发送失败');
    }
  } catch (error: any) {
    showError('网络错误，请重试');
  }
}

// 更改忘记密码邮箱
function changeForgotEmail(): void {
  resetForgotSteps();
}

// 设置验证码输入格式化
function setupVerificationCodeInput(): void {
  const codeInput = document.getElementById('verificationCode') as HTMLInputElement;
  if (!codeInput) return;
  
  codeInput.addEventListener('input', (e: Event) => {
    const target = e.target as HTMLInputElement;
    let value = target.value.replace(/\D/g, ''); // 只保留数字
    if (value.length > 6) {
      value = value.substring(0, 6);
    }
    target.value = value;
  });
  
  codeInput.addEventListener('paste', (e: ClipboardEvent) => {
    e.preventDefault();
    const paste = e.clipboardData?.getData('text') || '';
    const numbers = paste.replace(/\D/g, '').substring(0, 6);
    codeInput.value = numbers;
  });
}

// 页面初始化
function initializePage(): void {
  log('页面加载完成，开始初始化...', 'success');
  
  // 检查关键元素
  const loginForm = document.getElementById('loginForm') as HTMLFormElement;
  const emailForm = document.getElementById('emailForm') as HTMLFormElement;
  const codeForm = document.getElementById('codeForm') as HTMLFormElement;
  const passwordForm = document.getElementById('passwordForm') as HTMLFormElement;
  const forgotEmailForm = document.getElementById('forgotEmailForm') as HTMLFormElement;
  const googleBtn = document.getElementById('googleLoginBtn') as HTMLButtonElement;
  const appleBtn = document.getElementById('appleLoginBtn') as HTMLButtonElement;
  
  log('关键元素检查:', 'info');
  log(`- 登录表单: ${loginForm ? '存在' : '不存在'}`, loginForm ? 'success' : 'error');
  log(`- 注册表单: ${emailForm ? '存在' : '不存在'}`, emailForm ? 'success' : 'error');
  log(`- Google按钮: ${googleBtn ? '存在' : '不存在'}`, googleBtn ? 'success' : 'error');
  
  // 绑定所有事件
  if (loginForm) {
    loginForm.addEventListener('submit', handleLogin);
    log('登录表单事件已绑定', 'success');
  }
  
  if (emailForm) {
    emailForm.addEventListener('submit', handleSendCode);
    log('发送验证码表单事件已绑定', 'success');
  }
  
  if (codeForm) {
    codeForm.addEventListener('submit', handleVerifyCode);
    log('验证码表单事件已绑定', 'success');
  }
  
  if (passwordForm) {
    passwordForm.addEventListener('submit', handleSetPassword);
    log('设置密码表单事件已绑定', 'success');
  }
  
  if (forgotEmailForm) {
    forgotEmailForm.addEventListener('submit', handleForgotPassword);
    log('忘记密码表单事件已绑定', 'success');
  }
  
  if (googleBtn) {
    googleBtn.addEventListener('click', handleGoogleLogin);
    log('Google登录按钮事件已绑定', 'success');
  }
  
  if (appleBtn) {
    appleBtn.addEventListener('click', handleAppleLogin);
    log('Apple登录按钮事件已绑定', 'success');
  }
  
  // 设置验证码输入格式化
  setupVerificationCodeInput();
  
  // 初始化 Google SDK
  initializeGoogleSDK();
  
  log(`OAuth配置: ${JSON.stringify(OAUTH_CONFIG)}`, 'info');
  log('页面初始化完成', 'success');
}

// 初始化 Google SDK
function initializeGoogleSDK(): void {
  log('开始初始化 Google SDK...', 'info');
  
  // 检查 Google SDK 是否已加载
  function checkAndInitGoogle(): boolean {
    if (typeof (window as any).google !== 'undefined' && (window as any).google.accounts) {
      log('✅ Google SDK 已加载', 'success');
      
      // 预初始化 Google 登录
      try {
        (window as any).google.accounts.id.initialize({
          client_id: OAUTH_CONFIG.googleClientId,
          callback: handleGoogleCredentialResponse,
          auto_select: false,
          cancel_on_tap_outside: false
        });
        log('✅ Google 登录已预初始化', 'success');
      } catch (error: any) {
        log(`Google 初始化失败: ${error.message}`, 'error');
      }
      
      return true;
    } else {
      log('⏳ Google SDK 还未加载，等待中...', 'info');
      return false;
    }
  }
  
  // 立即检查
  if (!checkAndInitGoogle()) {
    // 如果未加载，定期检查
    let retryCount = 0;
    const maxRetries = 20; // 最多等待20秒
    
    const checkInterval = setInterval(() => {
      retryCount++;
      
      if (checkAndInitGoogle()) {
        clearInterval(checkInterval);
      } else if (retryCount >= maxRetries) {
        clearInterval(checkInterval);
        log('❌ Google SDK 加载超时', 'error');
        
        // 尝试手动加载 Google SDK
        if (!document.querySelector('script[src*="accounts.google.com"]')) {
          log('尝试手动加载 Google SDK...', 'info');
          const script = document.createElement('script');
          script.src = 'https://accounts.google.com/gsi/client';
          script.async = true;
          script.defer = true;
          script.onload = () => {
            log('Google SDK 手动加载完成', 'success');
            setTimeout(checkAndInitGoogle, 1000);
          };
          script.onerror = () => {
            log('Google SDK 手动加载失败', 'error');
          };
          document.head.appendChild(script);
        }
      }
    }, 1000);
  }
}

// 全局错误捕获
window.addEventListener('error', (e: ErrorEvent) => {
  log(`JavaScript错误: ${e.message} (${e.filename}:${e.lineno})`, 'error');
});

window.addEventListener('unhandledrejection', (e: PromiseRejectionEvent) => {
  log(`未处理的Promise拒绝: ${e.reason}`, 'error');
});

// 页面加载完成后初始化
window.addEventListener('load', initializePage);

// 导出全局函数（供HTML中的onclick使用）
(window as any).switchTab = switchTab;
(window as any).handleGoogleLogin = handleGoogleLogin;
(window as any).handleAppleLogin = handleAppleLogin;
(window as any).resendCode = resendCode;
(window as any).changeEmail = changeEmail;
(window as any).resendResetLink = resendResetLink;
(window as any).changeForgotEmail = changeForgotEmail;