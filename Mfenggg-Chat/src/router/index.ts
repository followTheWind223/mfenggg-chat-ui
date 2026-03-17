import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import Chat from '../views/Chat.vue'
import Login from '../views/Login.vue'
import Register from '../views/Register.vue'
import Me from '../views/Me.vue'

/**
 * 应用路由配置
 */
const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/chat'
  },
  {
    path: '/chat',
    name: 'Chat',
    component: Chat
  },
  {
    path: '/login',
    name: 'Login',
    component: Login,
    meta: { hideNav: true }
  },
  {
    path: '/register',
    name: 'Register',
    component: Register,
    meta: { hideNav: true }
  },
  {
    path: '/me',
    name: 'Me',
    component: Me
  }
]

/**
 * 创建并返回应用路由实例
 */
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

/**
 * 需要登录才能访问的路由白名单（未登录可访问）
 */
const PUBLIC_PATHS = new Set<string>(['/login', '/register'])

/**
 * 判断是否已登录（以本地 token 为准）
 * @returns {boolean} 是否已登录
 */
const hasToken = (): boolean => {
  try {
    const raw = localStorage.getItem('mfenggg_chat_user')
    if (!raw) return false
    const parsed = JSON.parse(raw) as { token?: string }
    return !!parsed.token
  } catch {
    return false
  }
}

router.beforeEach((to) => {
  if (PUBLIC_PATHS.has(to.path)) return true
  if (hasToken()) return true
  return {
    path: '/login',
    query: { redirect: to.fullPath }
  }
})

export default router
