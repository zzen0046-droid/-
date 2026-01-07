"use strict";
/**
 * 认证页面TypeScript逻辑
 */
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
// 全局变量
var currentEmail = '';
var verificationToken = '';
// OAuth配置
var OAUTH_CONFIG = {
    googleClientId: '589951783868-hgtoelo0r574vp71ut7t2kjbe06th5l3.apps.googleusercontent.com',
    appleClientId: 'YOUR_APPLE_CLIENT_ID',
    authServiceUrl: window.location.origin
};
// 工具函数
function log(message, type) {
    if (type === void 0) { type = 'info'; }
    console.log("[".concat(type.toUpperCase(), "] ").concat(message));
}
function showError(message) {
    var errorDiv = document.getElementById('errorMessage');
    var successDiv = document.getElementById('successMessage');
    if (errorDiv && successDiv) {
        errorDiv.textContent = message;
        errorDiv.style.display = 'block';
        successDiv.style.display = 'none';
    }
    log(message, 'error');
}
function showSuccess(message) {
    var errorDiv = document.getElementById('errorMessage');
    var successDiv = document.getElementById('successMessage');
    if (errorDiv && successDiv) {
        successDiv.textContent = message;
        successDiv.style.display = 'block';
        errorDiv.style.display = 'none';
    }
    log(message, 'success');
}
function hideMessages() {
    var errorDiv = document.getElementById('errorMessage');
    var successDiv = document.getElementById('successMessage');
    if (errorDiv && successDiv) {
        errorDiv.style.display = 'none';
        successDiv.style.display = 'none';
    }
}
function setLoading(btnId, loading) {
    var btn = document.getElementById(btnId);
    if (!btn) {
        log("\u627E\u4E0D\u5230\u6309\u94AE: ".concat(btnId), 'error');
        return;
    }
    var spinner = btn.querySelector('.spinner-border');
    if (loading) {
        btn.disabled = true;
        if (spinner) {
            spinner.classList.remove('d-none');
        }
    }
    else {
        btn.disabled = false;
        if (spinner) {
            spinner.classList.add('d-none');
        }
    }
}
// 标签页切换
function switchTab(tab) {
    var tabButtons = document.querySelectorAll('.tab-btn');
    var tabContents = document.querySelectorAll('.tab-content');
    // 移除所有active类
    tabButtons.forEach(function (btn) { return btn.classList.remove('active'); });
    tabContents.forEach(function (content) { return content.style.display = 'none'; });
    // 激活对应标签
    if (tab === 'login') {
        var loginBtn = document.querySelector('[onclick="switchTab(\'login\')"]');
        var loginTab = document.getElementById('loginTab');
        if (loginBtn && loginTab) {
            loginBtn.classList.add('active');
            loginTab.style.display = 'block';
        }
    }
    else if (tab === 'register') {
        var registerBtn = document.querySelector('[onclick="switchTab(\'register\')"]');
        var registerTab = document.getElementById('registerTab');
        if (registerBtn && registerTab) {
            registerBtn.classList.add('active');
            registerTab.style.display = 'block';
            resetRegisterSteps();
        }
    }
    else if (tab === 'forgot') {
        var forgotBtn = document.querySelector('[onclick="switchTab(\'forgot\')"]');
        var forgotTab = document.getElementById('forgotTab');
        if (forgotBtn && forgotTab) {
            forgotBtn.classList.add('active');
            forgotTab.style.display = 'block';
            resetForgotSteps();
        }
    }
    hideMessages();
}
// 重置注册步骤
function resetRegisterSteps() {
    var emailStep = document.getElementById('emailStep');
    var codeStep = document.getElementById('codeStep');
    var passwordStep = document.getElementById('passwordStep');
    if (emailStep && codeStep && passwordStep) {
        emailStep.style.display = 'block';
        codeStep.style.display = 'none';
        passwordStep.style.display = 'none';
    }
}
// 重置忘记密码步骤
function resetForgotSteps() {
    var forgotEmailStep = document.getElementById('forgotEmailStep');
    var forgotSuccessStep = document.getElementById('forgotSuccessStep');
    if (forgotEmailStep && forgotSuccessStep) {
        forgotEmailStep.style.display = 'block';
        forgotSuccessStep.style.display = 'none';
    }
}
// 密码登录处理
function handleLogin(event) {
    return __awaiter(this, void 0, void 0, function () {
        var emailInput, passwordInput, email, password, requestData, response, data_1, errorMsg, error_1, errorMsg;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    event.preventDefault();
                    log('=== 开始登录流程 ===', 'info');
                    emailInput = document.getElementById('loginEmail');
                    passwordInput = document.getElementById('loginPassword');
                    if (!emailInput || !passwordInput) {
                        showError('找不到登录表单元素');
                        return [2 /*return*/];
                    }
                    email = emailInput.value.trim();
                    password = passwordInput.value;
                    log("\u90AE\u7BB1: ".concat(email), 'info');
                    log("\u5BC6\u7801\u957F\u5EA6: ".concat(password.length), 'info');
                    if (!email || !password) {
                        showError('请输入邮箱和密码');
                        return [2 /*return*/];
                    }
                    setLoading('loginBtn', true);
                    hideMessages();
                    showSuccess('正在登录...');
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 4, 5, 6]);
                    requestData = { email: email, password: password };
                    log("\u8BF7\u6C42\u6570\u636E: ".concat(JSON.stringify(requestData)), 'info');
                    return [4 /*yield*/, fetch('/auth/login', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            credentials: 'include',
                            body: JSON.stringify(requestData)
                        })];
                case 2:
                    response = _a.sent();
                    log("\u54CD\u5E94\u72B6\u6001: ".concat(response.status, " ").concat(response.statusText), response.ok ? 'success' : 'error');
                    return [4 /*yield*/, response.json()];
                case 3:
                    data_1 = _a.sent();
                    log("\u54CD\u5E94\u6570\u636E: ".concat(JSON.stringify(data_1, null, 2)), 'info');
                    if (response.ok && (data_1.token || data_1.success)) {
                        showSuccess('✅ 登录成功！正在跳转...');
                        if (data_1.user) {
                            log("\u7528\u6237\u4FE1\u606F: ".concat(JSON.stringify(data_1.user)), 'success');
                        }
                        setTimeout(function () {
                            // 通过URL参数传递token到主应用
                            var token = data_1.token;
                            if (!token) {
                                showError('登录失败：未获取到认证令牌');
                                return;
                            }
                            var redirectUrl = "http://localhost:5002/auth/callback?token=".concat(encodeURIComponent(token));
                            log("\u8DF3\u8F6C\u5230: ".concat(redirectUrl), 'info');
                            window.location.href = redirectUrl;
                        }, 1500);
                    }
                    else {
                        errorMsg = '❌ ' + (data_1.message || data_1.error || '登录失败');
                        showError(errorMsg);
                    }
                    return [3 /*break*/, 6];
                case 4:
                    error_1 = _a.sent();
                    errorMsg = '❌ 网络错误，请重试: ' + error_1.message;
                    showError(errorMsg);
                    log("\u8BF7\u6C42\u5F02\u5E38: ".concat(error_1.message), 'error');
                    return [3 /*break*/, 6];
                case 5:
                    setLoading('loginBtn', false);
                    log('=== 登录流程结束 ===', 'info');
                    return [7 /*endfinally*/];
                case 6: return [2 /*return*/];
            }
        });
    });
}
// Google登录处理
function handleGoogleLogin() {
    return __awaiter(this, void 0, void 0, function () {
        var btn, originalText, retryCount, maxRetries, error_2;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    log('Google登录按钮被点击', 'info');
                    btn = document.getElementById('googleLoginBtn');
                    if (!btn)
                        return [2 /*return*/];
                    originalText = btn.innerHTML;
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 6, , 7]);
                    btn.disabled = true;
                    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Google 登录中...';
                    showSuccess('正在初始化Google登录...');
                    if (!(typeof window.google === 'undefined' || !window.google.accounts)) return [3 /*break*/, 5];
                    retryCount = 0;
                    maxRetries = 10;
                    _a.label = 2;
                case 2:
                    if (!(retryCount < maxRetries)) return [3 /*break*/, 4];
                    return [4 /*yield*/, new Promise(function (resolve) { return setTimeout(resolve, 500); })];
                case 3:
                    _a.sent();
                    if (typeof window.google !== 'undefined' && window.google.accounts) {
                        return [3 /*break*/, 4];
                    }
                    retryCount++;
                    return [3 /*break*/, 2];
                case 4:
                    if (typeof window.google === 'undefined' || !window.google.accounts) {
                        throw new Error('Google登录服务未加载，请刷新页面重试');
                    }
                    _a.label = 5;
                case 5:
                    // 初始化Google登录
                    window.google.accounts.id.initialize({
                        client_id: OAUTH_CONFIG.googleClientId,
                        callback: handleGoogleCredentialResponse,
                        auto_select: false,
                        cancel_on_tap_outside: false
                    });
                    // 触发登录
                    window.google.accounts.id.prompt(function (notification) {
                        log("Google\u767B\u5F55\u63D0\u793A\u72B6\u6001: ".concat(JSON.stringify(notification)), 'info');
                        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
                            // 如果提示未显示，尝试使用renderButton方式
                            var tempDiv_1 = document.createElement('div');
                            tempDiv_1.style.display = 'none';
                            document.body.appendChild(tempDiv_1);
                            window.google.accounts.id.renderButton(tempDiv_1, {
                                theme: 'outline',
                                size: 'large',
                                type: 'standard'
                            });
                            // 模拟点击
                            setTimeout(function () {
                                var googleBtn = tempDiv_1.querySelector('div[role="button"]');
                                if (googleBtn) {
                                    googleBtn.click();
                                }
                                else {
                                    showError('Google登录按钮未找到，请刷新页面重试');
                                }
                                // 清理
                                setTimeout(function () {
                                    if (tempDiv_1.parentNode) {
                                        tempDiv_1.parentNode.removeChild(tempDiv_1);
                                    }
                                }, 1000);
                            }, 500);
                        }
                        btn.disabled = false;
                        btn.innerHTML = originalText;
                    });
                    return [3 /*break*/, 7];
                case 6:
                    error_2 = _a.sent();
                    log("Google \u767B\u5F55\u9519\u8BEF: ".concat(error_2.message), 'error');
                    showError('Google 登录失败：' + error_2.message);
                    btn.disabled = false;
                    btn.innerHTML = originalText;
                    return [3 /*break*/, 7];
                case 7: return [2 /*return*/];
            }
        });
    });
}
// OAuth登录成功处理
function handleOAuthSuccess(result, provider) {
    showSuccess("".concat(provider, " \u767B\u5F55\u6210\u529F\uFF01\u6B63\u5728\u8DF3\u8F6C..."));
    setTimeout(function () {
        var redirectUrl = result.redirectUrl || "http://localhost:5002";
        window.location.href = redirectUrl;
    }, 1500);
}
// Google登录回调
function handleGoogleCredentialResponse(response) {
    return __awaiter(this, void 0, void 0, function () {
        var result, data, error_3;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    log("Google\u767B\u5F55\u54CD\u5E94: ".concat(JSON.stringify(response)), 'info');
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 4, , 5]);
                    if (!response.credential) {
                        throw new Error('未获取到Google登录凭证');
                    }
                    return [4 /*yield*/, fetch('/auth/oauth/google', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json'
                            },
                            credentials: 'include',
                            body: JSON.stringify({ idToken: response.credential })
                        })];
                case 2:
                    result = _a.sent();
                    return [4 /*yield*/, result.json()];
                case 3:
                    data = _a.sent();
                    if (data.success) {
                        handleOAuthSuccess(data.data, 'Google');
                    }
                    else {
                        showError(data.message || 'Google 登录失败');
                    }
                    return [3 /*break*/, 5];
                case 4:
                    error_3 = _a.sent();
                    log("Google \u767B\u5F55\u5904\u7406\u9519\u8BEF: ".concat(error_3.message), 'error');
                    showError('Google 登录失败，请重试');
                    return [3 /*break*/, 5];
                case 5: return [2 /*return*/];
            }
        });
    });
}
// Apple登录处理
function handleAppleLogin() {
    return __awaiter(this, void 0, void 0, function () {
        var btn, originalText, appleConfig, response, result, data, error_4;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    log('Apple登录按钮被点击', 'info');
                    btn = document.getElementById('appleLoginBtn');
                    if (!btn)
                        return [2 /*return*/];
                    originalText = btn.innerHTML;
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 7, 8, 9]);
                    btn.disabled = true;
                    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Apple 登录中...';
                    showSuccess('正在初始化Apple登录...');
                    // 检查Apple SDK是否加载
                    if (typeof window.AppleID === 'undefined') {
                        throw new Error('Apple登录服务未加载，请刷新页面重试');
                    }
                    appleConfig = {
                        clientId: OAUTH_CONFIG.appleClientId,
                        scope: 'name email',
                        redirectURI: window.location.origin + '/auth/oauth/apple/callback',
                        state: 'apple-login-' + Date.now(),
                        usePopup: true
                    };
                    return [4 /*yield*/, window.AppleID.auth.signIn(appleConfig)];
                case 2:
                    response = _a.sent();
                    if (!(response.authorization && response.authorization.id_token)) return [3 /*break*/, 5];
                    return [4 /*yield*/, fetch('/auth/oauth/apple', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json'
                            },
                            credentials: 'include',
                            body: JSON.stringify({
                                idToken: response.authorization.id_token,
                                user: response.user
                            })
                        })];
                case 3:
                    result = _a.sent();
                    return [4 /*yield*/, result.json()];
                case 4:
                    data = _a.sent();
                    if (data.success) {
                        handleOAuthSuccess(data.data, 'Apple');
                    }
                    else {
                        showError(data.message || 'Apple 登录失败');
                    }
                    return [3 /*break*/, 6];
                case 5: throw new Error('未获取到Apple登录凭证');
                case 6: return [3 /*break*/, 9];
                case 7:
                    error_4 = _a.sent();
                    log("Apple \u767B\u5F55\u9519\u8BEF: ".concat(error_4.message), 'error');
                    if (error_4.message.includes('popup_closed_by_user')) {
                        showError('登录已取消');
                    }
                    else {
                        showError('Apple 登录失败：' + error_4.message);
                    }
                    return [3 /*break*/, 9];
                case 8:
                    btn.disabled = false;
                    btn.innerHTML = originalText;
                    return [7 /*endfinally*/];
                case 9: return [2 /*return*/];
            }
        });
    });
}
// 发送验证码
function handleSendCode(event) {
    return __awaiter(this, void 0, void 0, function () {
        var emailInput, email, response, data, emailStep, codeStep, step1, step2, error_5;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    event.preventDefault();
                    emailInput = document.getElementById('registerEmail');
                    if (!emailInput)
                        return [2 /*return*/];
                    email = emailInput.value.trim();
                    if (!email) {
                        showError('请输入邮箱地址');
                        return [2 /*return*/];
                    }
                    setLoading('sendCodeBtn', true);
                    hideMessages();
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 4, 5, 6]);
                    return [4 /*yield*/, fetch('/auth/send-verification', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ email: email })
                        })];
                case 2:
                    response = _a.sent();
                    return [4 /*yield*/, response.json()];
                case 3:
                    data = _a.sent();
                    if (data.success) {
                        currentEmail = email;
                        verificationToken = data.token;
                        showSuccess('验证码已发送到您的邮箱');
                        emailStep = document.getElementById('emailStep');
                        codeStep = document.getElementById('codeStep');
                        step1 = document.getElementById('step1');
                        step2 = document.getElementById('step2');
                        if (emailStep && codeStep && step1 && step2) {
                            emailStep.style.display = 'none';
                            codeStep.style.display = 'block';
                            step1.className = 'step completed';
                            step2.className = 'step active';
                        }
                    }
                    else {
                        showError(data.message || '发送验证码失败');
                    }
                    return [3 /*break*/, 6];
                case 4:
                    error_5 = _a.sent();
                    showError('网络错误，请重试');
                    return [3 /*break*/, 6];
                case 5:
                    setLoading('sendCodeBtn', false);
                    return [7 /*endfinally*/];
                case 6: return [2 /*return*/];
            }
        });
    });
}
// 验证验证码
function handleVerifyCode(event) {
    return __awaiter(this, void 0, void 0, function () {
        var codeInput, code, response, data, codeStep, passwordStep, step2, step3, error_6;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    event.preventDefault();
                    codeInput = document.getElementById('verificationCode');
                    if (!codeInput)
                        return [2 /*return*/];
                    code = codeInput.value.trim();
                    if (!code || code.length !== 6) {
                        showError('请输入6位验证码');
                        return [2 /*return*/];
                    }
                    setLoading('verifyCodeBtn', true);
                    hideMessages();
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 4, 5, 6]);
                    return [4 /*yield*/, fetch('/auth/verify-code', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                email: currentEmail,
                                code: code,
                                token: verificationToken
                            })
                        })];
                case 2:
                    response = _a.sent();
                    return [4 /*yield*/, response.json()];
                case 3:
                    data = _a.sent();
                    if (data.success) {
                        showSuccess('验证码验证成功');
                        codeStep = document.getElementById('codeStep');
                        passwordStep = document.getElementById('passwordStep');
                        step2 = document.getElementById('step2');
                        step3 = document.getElementById('step3');
                        if (codeStep && passwordStep && step2 && step3) {
                            codeStep.style.display = 'none';
                            passwordStep.style.display = 'block';
                            step2.className = 'step completed';
                            step3.className = 'step active';
                        }
                    }
                    else {
                        showError(data.message || '验证码错误');
                    }
                    return [3 /*break*/, 6];
                case 4:
                    error_6 = _a.sent();
                    showError('网络错误，请重试');
                    return [3 /*break*/, 6];
                case 5:
                    setLoading('verifyCodeBtn', false);
                    return [7 /*endfinally*/];
                case 6: return [2 /*return*/];
            }
        });
    });
}
// 设置密码
function handleSetPassword(event) {
    return __awaiter(this, void 0, void 0, function () {
        var passwordInput, confirmInput, password, confirmPassword, response, data, error_7;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    event.preventDefault();
                    passwordInput = document.getElementById('newPassword');
                    confirmInput = document.getElementById('confirmPassword');
                    if (!passwordInput || !confirmInput)
                        return [2 /*return*/];
                    password = passwordInput.value;
                    confirmPassword = confirmInput.value;
                    if (!password || password.length < 6) {
                        showError('密码长度至少6位');
                        return [2 /*return*/];
                    }
                    if (password !== confirmPassword) {
                        showError('两次输入的密码不一致');
                        return [2 /*return*/];
                    }
                    setLoading('setPasswordBtn', true);
                    hideMessages();
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 4, 5, 6]);
                    return [4 /*yield*/, fetch('/auth/register', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                email: currentEmail,
                                password: password,
                                token: verificationToken
                            })
                        })];
                case 2:
                    response = _a.sent();
                    return [4 /*yield*/, response.json()];
                case 3:
                    data = _a.sent();
                    if (data.success) {
                        showSuccess('注册成功！正在跳转到登录页面...');
                        setTimeout(function () {
                            switchTab('login');
                            // 自动填充邮箱
                            var loginEmailInput = document.getElementById('loginEmail');
                            if (loginEmailInput) {
                                loginEmailInput.value = currentEmail;
                            }
                        }, 2000);
                    }
                    else {
                        showError(data.message || '注册失败');
                    }
                    return [3 /*break*/, 6];
                case 4:
                    error_7 = _a.sent();
                    showError('网络错误，请重试');
                    return [3 /*break*/, 6];
                case 5:
                    setLoading('setPasswordBtn', false);
                    return [7 /*endfinally*/];
                case 6: return [2 /*return*/];
            }
        });
    });
}
// 忘记密码
function handleForgotPassword(event) {
    return __awaiter(this, void 0, void 0, function () {
        var emailInput, email, response, data, emailStep, successStep, step1, step2, error_8;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    event.preventDefault();
                    emailInput = document.getElementById('forgotEmail');
                    if (!emailInput)
                        return [2 /*return*/];
                    email = emailInput.value.trim();
                    if (!email) {
                        showError('请输入邮箱地址');
                        return [2 /*return*/];
                    }
                    setLoading('sendResetBtn', true);
                    hideMessages();
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 4, 5, 6]);
                    return [4 /*yield*/, fetch('/auth/forgot-password', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ email: email })
                        })];
                case 2:
                    response = _a.sent();
                    return [4 /*yield*/, response.json()];
                case 3:
                    data = _a.sent();
                    if (data.success) {
                        showSuccess('重置链接已发送到您的邮箱');
                        emailStep = document.getElementById('forgotEmailStep');
                        successStep = document.getElementById('forgotSuccessStep');
                        step1 = document.getElementById('forgotStep1');
                        step2 = document.getElementById('forgotStep2');
                        if (emailStep && successStep && step1 && step2) {
                            emailStep.style.display = 'none';
                            successStep.style.display = 'block';
                            step1.className = 'step completed';
                            step2.className = 'step active';
                        }
                    }
                    else {
                        showError(data.message || '发送重置链接失败');
                    }
                    return [3 /*break*/, 6];
                case 4:
                    error_8 = _a.sent();
                    showError('网络错误，请重试');
                    return [3 /*break*/, 6];
                case 5:
                    setLoading('sendResetBtn', false);
                    return [7 /*endfinally*/];
                case 6: return [2 /*return*/];
            }
        });
    });
}
// 重新发送验证码
function resendCode() {
    return __awaiter(this, void 0, void 0, function () {
        var response, data, error_9;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    if (!currentEmail) {
                        showError('请先输入邮箱地址');
                        return [2 /*return*/];
                    }
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 4, , 5]);
                    return [4 /*yield*/, fetch('/auth/send-verification', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ email: currentEmail })
                        })];
                case 2:
                    response = _a.sent();
                    return [4 /*yield*/, response.json()];
                case 3:
                    data = _a.sent();
                    if (data.success) {
                        verificationToken = data.token;
                        showSuccess('验证码已重新发送');
                    }
                    else {
                        showError(data.message || '重新发送失败');
                    }
                    return [3 /*break*/, 5];
                case 4:
                    error_9 = _a.sent();
                    showError('网络错误，请重试');
                    return [3 /*break*/, 5];
                case 5: return [2 /*return*/];
            }
        });
    });
}
// 更改邮箱
function changeEmail() {
    resetRegisterSteps();
    currentEmail = '';
    verificationToken = '';
}
// 重新发送重置链接
function resendResetLink() {
    return __awaiter(this, void 0, void 0, function () {
        var emailInput, email, response, data, error_10;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    emailInput = document.getElementById('forgotEmail');
                    if (!emailInput)
                        return [2 /*return*/];
                    email = emailInput.value.trim();
                    if (!email) {
                        showError('请先输入邮箱地址');
                        return [2 /*return*/];
                    }
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 4, , 5]);
                    return [4 /*yield*/, fetch('/auth/forgot-password', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ email: email })
                        })];
                case 2:
                    response = _a.sent();
                    return [4 /*yield*/, response.json()];
                case 3:
                    data = _a.sent();
                    if (data.success) {
                        showSuccess('重置链接已重新发送');
                    }
                    else {
                        showError(data.message || '重新发送失败');
                    }
                    return [3 /*break*/, 5];
                case 4:
                    error_10 = _a.sent();
                    showError('网络错误，请重试');
                    return [3 /*break*/, 5];
                case 5: return [2 /*return*/];
            }
        });
    });
}
// 更改忘记密码邮箱
function changeForgotEmail() {
    resetForgotSteps();
}
// 设置验证码输入格式化
function setupVerificationCodeInput() {
    var codeInput = document.getElementById('verificationCode');
    if (!codeInput)
        return;
    codeInput.addEventListener('input', function (e) {
        var target = e.target;
        var value = target.value.replace(/\D/g, ''); // 只保留数字
        if (value.length > 6) {
            value = value.substring(0, 6);
        }
        target.value = value;
    });
    codeInput.addEventListener('paste', function (e) {
        var _a;
        e.preventDefault();
        var paste = ((_a = e.clipboardData) === null || _a === void 0 ? void 0 : _a.getData('text')) || '';
        var numbers = paste.replace(/\D/g, '').substring(0, 6);
        codeInput.value = numbers;
    });
}
// 页面初始化
function initializePage() {
    log('页面加载完成，开始初始化...', 'success');
    // 检查关键元素
    var loginForm = document.getElementById('loginForm');
    var emailForm = document.getElementById('emailForm');
    var codeForm = document.getElementById('codeForm');
    var passwordForm = document.getElementById('passwordForm');
    var forgotEmailForm = document.getElementById('forgotEmailForm');
    var googleBtn = document.getElementById('googleLoginBtn');
    var appleBtn = document.getElementById('appleLoginBtn');
    log('关键元素检查:', 'info');
    log("- \u767B\u5F55\u8868\u5355: ".concat(loginForm ? '存在' : '不存在'), loginForm ? 'success' : 'error');
    log("- \u6CE8\u518C\u8868\u5355: ".concat(emailForm ? '存在' : '不存在'), emailForm ? 'success' : 'error');
    log("- Google\u6309\u94AE: ".concat(googleBtn ? '存在' : '不存在'), googleBtn ? 'success' : 'error');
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
    log("OAuth\u914D\u7F6E: ".concat(JSON.stringify(OAUTH_CONFIG)), 'info');
    log('页面初始化完成', 'success');
}
// 初始化 Google SDK
function initializeGoogleSDK() {
    log('开始初始化 Google SDK...', 'info');
    // 检查 Google SDK 是否已加载
    function checkAndInitGoogle() {
        if (typeof window.google !== 'undefined' && window.google.accounts) {
            log('✅ Google SDK 已加载', 'success');
            // 预初始化 Google 登录
            try {
                window.google.accounts.id.initialize({
                    client_id: OAUTH_CONFIG.googleClientId,
                    callback: handleGoogleCredentialResponse,
                    auto_select: false,
                    cancel_on_tap_outside: false
                });
                log('✅ Google 登录已预初始化', 'success');
            }
            catch (error) {
                log("Google \u521D\u59CB\u5316\u5931\u8D25: ".concat(error.message), 'error');
            }
            return true;
        }
        else {
            log('⏳ Google SDK 还未加载，等待中...', 'info');
            return false;
        }
    }
    // 立即检查
    if (!checkAndInitGoogle()) {
        // 如果未加载，定期检查
        var retryCount_1 = 0;
        var maxRetries_1 = 20; // 最多等待20秒
        var checkInterval_1 = setInterval(function () {
            retryCount_1++;
            if (checkAndInitGoogle()) {
                clearInterval(checkInterval_1);
            }
            else if (retryCount_1 >= maxRetries_1) {
                clearInterval(checkInterval_1);
                log('❌ Google SDK 加载超时', 'error');
                // 尝试手动加载 Google SDK
                if (!document.querySelector('script[src*="accounts.google.com"]')) {
                    log('尝试手动加载 Google SDK...', 'info');
                    var script = document.createElement('script');
                    script.src = 'https://accounts.google.com/gsi/client';
                    script.async = true;
                    script.defer = true;
                    script.onload = function () {
                        log('Google SDK 手动加载完成', 'success');
                        setTimeout(checkAndInitGoogle, 1000);
                    };
                    script.onerror = function () {
                        log('Google SDK 手动加载失败', 'error');
                    };
                    document.head.appendChild(script);
                }
            }
        }, 1000);
    }
}
// 全局错误捕获
window.addEventListener('error', function (e) {
    log("JavaScript\u9519\u8BEF: ".concat(e.message, " (").concat(e.filename, ":").concat(e.lineno, ")"), 'error');
});
window.addEventListener('unhandledrejection', function (e) {
    log("\u672A\u5904\u7406\u7684Promise\u62D2\u7EDD: ".concat(e.reason), 'error');
});
// 页面加载完成后初始化
window.addEventListener('load', initializePage);
// 导出全局函数（供HTML中的onclick使用）
window.switchTab = switchTab;
window.handleGoogleLogin = handleGoogleLogin;
window.handleAppleLogin = handleAppleLogin;
window.resendCode = resendCode;
window.changeEmail = changeEmail;
window.resendResetLink = resendResetLink;
window.changeForgotEmail = changeForgotEmail;
