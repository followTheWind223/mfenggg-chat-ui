import { ref } from 'vue'

/**
 * 登录用户信息（前端 mock）
 */
export interface AuthUser {
  /**
   * 用户 id
   */
  id: string

  /**
   * 显示名称
   */
  name: string

  /**
   * 登录 token
   */
  token?: string

  /**
   * 头像 URL（可选）
   */
  avatarUrl?: string
}

const STORAGE_KEY = 'mfenggg_chat_user'

const userRef = ref<AuthUser | null>(null)

/**
 * 从 localStorage 读取用户
 */
const loadUser = (): AuthUser | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as AuthUser
  } catch {
    return null
  }
}

/**
 * 写入 localStorage 用户
 */
const persistUser = (user: AuthUser | null): void => {
  if (!user) {
    localStorage.removeItem(STORAGE_KEY)
    return
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
}

userRef.value = loadUser()

/**
 * 获取登录态（响应式）
 */
export const useAuth = () => {
  /**
   * 设置当前用户（mock 登录）
   * @param {AuthUser} user 用户信息
   */
  const login = (user: AuthUser): void => {
    userRef.value = user
    persistUser(user)
  }

  /**
   * 清除当前用户（登出）
   */
  const logout = (): void => {
    userRef.value = null
    persistUser(null)
  }

  return {
    user: userRef,
    login,
    logout
  }
}

