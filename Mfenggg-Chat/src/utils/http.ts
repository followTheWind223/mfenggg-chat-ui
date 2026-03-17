/**
 * 通用 HTTP 请求工具
 * - 统一 baseURL
 * - 自动附带 JSON 头
 * - 自动从 localStorage 读取 token
 */
export const API_BASE_URL = 'http://localhost:8080'

/**
 * 后端统一响应结构
 */
export interface ApiResponse<T> {
  /**
   * 业务状态码
   */
  code: number

  /**
   * 说明信息
   */
  message: string

  /**
   * 真实数据
   */
  data: T
}

/**
 * 获取当前本地存储的 token（若无则返回空字符串）
 * @returns {string} token 字符串
 */
export const getStoredToken = (): string => {
  try {
    const raw = localStorage.getItem('mfenggg_chat_user')
    if (!raw) return ''
    const parsed = JSON.parse(raw) as { token?: string }
    return parsed.token ?? ''
  } catch {
    return ''
  }
}

/**
 * 发送 HTTP 请求
 * @param {string} path 接口路径（如 /auth/login）
 * @param {RequestInit} options fetch 原始参数
 * @returns {Promise<T>} 泛型数据
 */
export const request = async <T>(path: string, options: RequestInit = {}): Promise<T> => {
  const token = getStoredToken()

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  }

  // 如果有 token，直接附带到 Authorization 头（不加 Bearer 前缀）
  if (token) {
    ;(headers as Record<string, string>).Authorization = token
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers
  })

  if (!res.ok) {
    throw new Error(`网络请求失败: ${res.status}`)
  }

  const json = (await res.json()) as ApiResponse<T>

  if (json.code !== 200) {
    throw new Error(json.message || '请求失败')
  }

  return json.data
}

