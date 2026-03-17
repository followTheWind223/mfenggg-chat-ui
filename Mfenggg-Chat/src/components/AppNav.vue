<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../utils/auth'

const router = useRouter()
const { user, logout } = useAuth()

const isOpen = ref<boolean>(false)
const userWrapRef = ref<HTMLElement | null>(null)

/**
 * 显示用头像字符
 */
const avatarText = computed<string>(() => {
  const name = user.value?.name?.trim() || 'U'
  return name.slice(0, 1).toUpperCase()
})

/**
 * 前往页面
 * @param {string} path 路由路径
 */
const go = async (path: string): Promise<void> => {
  isOpen.value = false
  await router.push(path)
}

/**
 * 切换用户菜单显示
 */
const toggleMenu = (): void => {
  isOpen.value = !isOpen.value
}

/**
 * 退出登录（mock）
 */
const handleLogout = async (): Promise<void> => {
  isOpen.value = false
  logout()
  await router.push('/login')
}

/**
 * 点击空白处关闭菜单
 * @param {MouseEvent} event 点击事件
 */
const handleDocumentClick = (event: MouseEvent): void => {
  const target = event.target as Node | null
  if (!target) return
  if (userWrapRef.value && userWrapRef.value.contains(target)) return
  isOpen.value = false
}

onMounted(() => {
  document.addEventListener('click', handleDocumentClick)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick)
})
</script>

<template>
  <header class="nav">
    <div class="nav-inner">
      <button type="button" class="brand" @click="go('/chat')">
        <span class="brand-logo">M</span>
        <span class="brand-text">Mfenggg Chat</span>
      </button>

      <div class="right">
        <template v-if="!user">
          <button type="button" class="link" @click="go('/login')">登录</button>
          <button type="button" class="primary" @click="go('/register')">注册</button>
        </template>

        <template v-else>
          <div ref="userWrapRef" class="user">
            <button type="button" class="avatar" aria-label="用户菜单" @click.stop="toggleMenu">
              <img v-if="user.avatarUrl" class="avatar-img" :src="user.avatarUrl" alt="avatar" />
              <span v-else class="avatar-text">{{ avatarText }}</span>
            </button>

            <div class="user-info">
              <span class="user-name">{{ user.name }}</span>
            </div>

            <div v-show="isOpen" class="menu" role="menu">
              <button type="button" class="menu-item" role="menuitem" @click="go('/me')">
                我的
              </button>
              <button type="button" class="menu-item danger" role="menuitem" @click="handleLogout">
                登出
              </button>
            </div>
          </div>
        </template>
      </div>
    </div>
  </header>
</template>

<style scoped>
.nav {
  position: sticky;
  top: 0;
  z-index: 20;

  padding: 10px 30px;

  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(16px) saturate(140%);
  -webkit-backdrop-filter: blur(16px) saturate(140%);

  border-bottom: 1px solid rgba(255, 255, 255, 0.45);
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
}

.nav-inner {
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 12px 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  border: 0;
  background: transparent;
  padding: 6px 8px;
  cursor: pointer;
}

.brand-logo {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-weight: 700;
  background: linear-gradient(135deg, #2563eb, #ec4899);
  box-shadow: 0 10px 24px rgba(37, 99, 235, 0.22);
}

.brand-text {
  font-size: 14px;
  font-weight: 600;
  color: #111827;
}

.right {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.link {
  border: 0;
  background: transparent;
  padding: 8px 12px;
  border-radius: 999px;
  cursor: pointer;
  font-size: 13px;
  color: #111827;
}

.primary {
  border: 0;
  background: #2563eb;
  color: #ffffff;
  padding: 8px 14px;
  border-radius: 999px;
  cursor: pointer;
  font-size: 13px;
  box-shadow: 0 12px 26px rgba(37, 99, 235, 0.22);
}

.user {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.user-name {
  font-size: 13px;
  color: #111827;
  font-weight: 600;
}

.avatar {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  border: 0;
  background: rgba(255, 255, 255, 0.75);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-text {
  font-size: 13px;
  font-weight: 700;
  color: #2563eb;
}

/* 下拉框：严格在头像正下方居中 */
.menu {
  position: absolute;
  top: calc(100% + 10px);
  left: 50%;
  transform: translateX(-50%);
  min-width: 160px;
  padding: 8px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.95);
  border: 1px solid rgba(229, 231, 235, 0.9);
  box-shadow:
    0 18px 48px rgba(15, 23, 42, 0.16),
    0 6px 16px rgba(15, 23, 42, 0.10);
}

.menu::before {
  content: '';
  position: absolute;
  top: -6px;
  left: 50%;
  margin-left: -6px;
  width: 12px;
  height: 12px;
  background: rgba(255, 255, 255, 0.95);
  border-left: 1px solid rgba(229, 231, 235, 0.9);
  border-top: 1px solid rgba(229, 231, 235, 0.9);
  transform: rotate(45deg);
}

.menu-item {
  width: 100%;
  text-align: left;
  padding: 10px 10px;
  border-radius: 10px;
  border: 0;
  background: transparent;
  cursor: pointer;
  font-size: 13px;
  color: #111827;
}

.menu-item:hover {
  background: rgba(37, 99, 235, 0.08);
}

.menu-item.danger {
  color: #dc2626;
}

.menu-item.danger:hover {
  background: rgba(220, 38, 38, 0.08);
}
</style>

