<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../utils/auth'

const router = useRouter()
const { user } = useAuth()

const nickname = ref<string>(user.value?.name ?? '')

/**
 * 页面展示名
 */
const displayName = computed<string>(() => user.value?.name ?? '未登录')

/**
 * 保存（演示用）
 */
const handleSave = async (): Promise<void> => {
  await router.push('/chat')
}
</script>

<template>
  <div class="me-page">
    <div class="card">
      <h2 class="title">我的</h2>
      <p class="sub">这里是设置页示例（当前仅演示 UI 与跳转）。</p>

      <div class="row">
        <span class="k">当前用户</span>
        <span class="v">{{ displayName }}</span>
      </div>

      <label class="label">
        昵称（演示用）
        <input v-model="nickname" class="input" placeholder="这里可以做设置项" />
      </label>

      <div class="actions">
        <button type="button" class="ghost" @click="router.push('/chat')">返回对话</button>
        <button type="button" class="primary" @click="handleSave">保存</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.me-page {
  min-height: calc(100vh - 60px);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 32px 16px;
}

.card {
  width: min(760px, 92vw);
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(229, 231, 235, 0.9);
  border-radius: 18px;
  padding: 22px;
  box-shadow:
    0 20px 56px rgba(15, 23, 42, 0.18),
    0 8px 18px rgba(15, 23, 42, 0.12);
  backdrop-filter: blur(14px);
}

.title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #111827;
}

.sub {
  margin: 8px 0 18px;
  color: #6b7280;
  font-size: 13px;
  line-height: 1.5;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(249, 250, 251, 0.8);
  border: 1px solid rgba(229, 231, 235, 0.9);
  margin-bottom: 14px;
}

.k {
  font-size: 13px;
  color: #6b7280;
}

.v {
  font-size: 13px;
  color: #111827;
  font-weight: 600;
}

.label {
  display: grid;
  gap: 6px;
  font-size: 13px;
  color: #111827;
  margin-bottom: 16px;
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

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.ghost {
  border: 1px solid rgba(229, 231, 235, 0.9);
  background: rgba(255, 255, 255, 0.8);
  padding: 10px 14px;
  border-radius: 12px;
  cursor: pointer;
  font-size: 13px;
  color: #111827;
}

.primary {
  border: 0;
  border-radius: 12px;
  padding: 10px 14px;
  background: #2563eb;
  color: #ffffff;
  cursor: pointer;
  font-size: 13px;
  font-weight: 700;
}

.primary:hover {
  background: #1d4ed8;
}
</style>

