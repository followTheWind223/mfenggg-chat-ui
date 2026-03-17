<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '../utils/auth'
import type { LoginParams } from '../utils/api'
import { loginApi } from '../utils/api'

const router = useRouter()
const route = useRoute()
const { login } = useAuth()

const username = ref<string>('')
const password = ref<string>('')
const loading = ref<boolean>(false)
const errorMsg = ref<string>('')

/**
 * 提交登录表单
 */
const handleLogin = async (): Promise<void> => {
  const userName = username.value.trim()
  const pwd = password.value.trim()

  if (!userName || !pwd) {
    errorMsg.value = '请输入用户名和密码'
    return
  }

  loading.value = true
  errorMsg.value = ''

  try {
    const payload: LoginParams = {
      userName,
      password: pwd
    }

    const data = await loginApi(payload)

    login({
      id: String(data.id ?? ''),
      name: data.nickName || data.userName,
      token: data.token
    })

    const redirect = (route.query.redirect as string | undefined) || '/chat'
    await router.push(redirect)
  } catch (error) {
    errorMsg.value = (error as Error).message || '登录失败，请稍后重试'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="auth-page">
    <button type="button" class="page-back" @click="router.push('/chat')">返回</button>
    <div class="card">
      <h2 class="title">登录</h2>
      <p class="sub">请输入用户名和密码进行登录。</p>

      <label class="label">
        用户名
        <input v-model="username" class="input" placeholder="请输入用户名" />
      </label>

      <label class="label">
        密码
        <input v-model="password" type="password" class="input" placeholder="请输入密码" />
      </label>

      <p v-if="errorMsg" class="error">{{ errorMsg }}</p>

      <button type="button" class="primary" :disabled="loading" @click="handleLogin">
        {{ loading ? '登录中...' : '登录' }}
      </button>

      <div class="footer">
        <span>还没有账号？</span>
        <button type="button" class="link" @click="router.push('/register')">去注册</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-page {
  position: relative;
  min-height: calc(100vh - 60px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px 16px;
}

.card {
  width: min(460px, 92vw);
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(229, 231, 235, 0.9);
  border-radius: 18px;
  padding: 22px;
  box-shadow:
    0 20px 56px rgba(15, 23, 42, 0.18),
    0 8px 18px rgba(15, 23, 42, 0.12);
  backdrop-filter: blur(14px);
}

.page-back {
  position: absolute;
  top: 18px;
  left: 18px;
  border: 1px solid rgba(229, 231, 235, 0.9);
  background: rgba(255, 255, 255, 0.9);
  padding: 6px 10px;
  border-radius: 12px;
  cursor: pointer;
  font-size: 12px;
  color: #111827;
}

.page-back:hover {
  background: #ffffff;
}

.title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #111827;
}

.sub {
  margin: 8px 0 16px;
  color: #6b7280;
  font-size: 13px;
  line-height: 1.5;
}

.error {
  margin: 4px 0 8px;
  color: #dc2626;
  font-size: 12px;
}

.label {
  display: grid;
  gap: 6px;
  font-size: 13px;
  color: #111827;
  margin-bottom: 14px;
}

.input {
  border: 1px solid #d1d5db;
  border-radius: 12px;
  padding: 10px 12px;
  font-size: 14px;
  outline: none;
}

.input:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 1px rgba(37, 99, 235, 0.25);
}

.primary {
  width: 100%;
  border: 0;
  border-radius: 12px;
  padding: 10px 12px;
  background: #2563eb;
  color: #ffffff;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
}

.primary:hover {
  background: #1d4ed8;
}

.footer {
  margin-top: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 13px;
  color: #6b7280;
}

.link {
  border: 0;
  background: transparent;
  color: #2563eb;
  cursor: pointer;
  font-weight: 600;
}
</style>

