import { API_BASE_URL, getStoredToken, request } from './http'

/**
 * 登录接口入参
 */
export interface LoginParams {
  /**
   * 用户名
   */
  userName: string

  /**
   * 登录密码
   */
  password: string
}

/**
 * 登录接口返回的用户数据
 */
export interface LoginUser {
  /**
   * 用户 ID
   */
  id: number | null

  /**
   * 用户名
   */
  userName: string

  /**
   * 昵称
   */
  nickName: string

  /**
   * 登录 token
   */
  token: string
}

/**
 * 注册接口入参
 */
export interface RegisterParams {
  /**
   * 用户名
   */
  userName: string

  /**
   * 登录密码
   */
  password: string
}

/**
 * 创建会话入参
 */
export interface CreateConversationParams {
  /**
   * 首条对话内容（用于生成会话标题等）
   */
  prompt: string
}

/**
 * 创建会话返回数据
 */
export interface ConversationInfo {
  /**
   * 会话 ID
   */
  chatConversationId: number
}

/**
 * 会话列表项
 */
export interface ConversationListItem {
  /**
   * 会话 ID（用于查询历史 / 继续对话）
   */
  id: number

  /**
   * 会话标题
   */
  title: string | null

  /**
   * 更新时间（后端可能为空）
   */
  updateTime?: string | null
}

/**
 * 历史消息项
 */
export interface ChatHistoryItem {
  /**
   * 记忆/消息 ID
   */
  memoryId: number

  /**
   * 会话 ID
   */
  conversationId: number

  /**
   * 用户提问
   */
  prompt: string

  /**
   * 助手回复（Markdown 文本）
   */
  content: string

  /**
   * 创建时间
   */
  createTime?: string | null
}

/**
 * 通过 token 获取用户 ID 返回值
 */
export type UserIdResult = number

/**
 * 调用登录接口
 * @param {LoginParams} payload 登录参数
 * @returns {Promise<LoginUser>} 登录后的用户数据
 */
export const loginApi = (payload: LoginParams): Promise<LoginUser> => {
  return request<LoginUser>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

/**
 * 调用注册接口
 * @param {RegisterParams} payload 注册参数
 * @returns {Promise<null>} 注册结果（无数据）
 */
export const registerApi = (payload: RegisterParams): Promise<null> => {
  return request<null>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

/**
 * 通过 token 获取用户 ID
 * @returns {Promise<UserIdResult>} 用户 ID
 */
export const fetchUserIdByToken = (): Promise<UserIdResult> => {
  // 文档中该接口路径写成 /auth/register，这里改为更合理的 /auth/me
  return request<UserIdResult>('/auth/me', {
    method: 'GET'
  })
}

/**
 * 创建会话
 * @param {CreateConversationParams} payload 创建参数
 * @returns {Promise<ConversationInfo>} 会话信息
 */
export const createConversationApi = (
  payload: CreateConversationParams
): Promise<ConversationInfo> => {
  return request<ConversationInfo>('/conversation/create', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

/**
 * 获取用户所有会话列表
 * @returns {Promise<ConversationListItem[]>} 会话列表
 */
export const listConversationsApi = (): Promise<ConversationListItem[]> => {
  return request<ConversationListItem[]>('/conversation/list', {
    method: 'GET'
  })
}

/**
 * 获取会话历史
 * @param {number} conversationId 会话 ID
 * @returns {Promise<ChatHistoryItem[]>} 历史消息
 */
export const fetchChatHistoryApi = (conversationId: number): Promise<ChatHistoryItem[]> => {
  const qs = new URLSearchParams({ conversationId: String(conversationId) })
  return request<ChatHistoryItem[]>(`/chat/history?${qs.toString()}`, {
    method: 'GET'
  })
}

/**
 * 流式对话接口请求参数
 */
export interface ChatStreamParams {
  /**
   * 会话 ID
   */
  chatConversationId: number

  /**
   * 提问内容
   */
  prompt: string
}

/**
 * 发起 POST 流式对话请求（支持 SSE 的 data: 行，也支持纯文本流）
 * @param {ChatStreamParams} payload 请求参数
 * @param {(chunk: string) => void} onChunk 每次收到片段回调
 * @param {AbortSignal} signal 用于中止请求
 */
export const chatStreamApi = async (
  payload: ChatStreamParams,
  onChunk: (chunk: string) => void,
  signal?: AbortSignal
): Promise<void> => {
  const token = getStoredToken()

  const res = await fetch(`${API_BASE_URL}/chat/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: token } : {})
    },
    body: JSON.stringify(payload),
    signal
  })

  if (!res.ok) {
    throw new Error(`网络请求失败: ${res.status}`)
  }

  const reader = res.body?.getReader()
  if (!reader) {
    throw new Error('响应不支持流式读取')
  }

  const decoder = new TextDecoder('utf-8')
  let buffer = ''

  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    const text = decoder.decode(value, { stream: true })
    buffer += text

    // SSE：按双换行分割事件；兼容：纯文本则尽量直接输出
    const parts = buffer.split('\n\n')
    buffer = parts.pop() ?? ''

    for (const part of parts) {
      const lines = part.split('\n')
      const dataLines = lines
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.replace(/^data:\s?/, ''))

      if (dataLines.length > 0) {
        const joined = dataLines.join('\n')
        if (joined) onChunk(joined)
      } else {
        // 非标准 SSE：当作普通文本片段
        const plain = part.trim()
        if (plain) onChunk(plain)
      }
    }
  }

  // flush 尾部残留（既可能是最后一个 SSE event，也可能是纯文本）
  const tail = buffer.trim()
  if (tail) {
    const lines = tail.split('\n')
    const dataLines = lines
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.replace(/^data:\s?/, ''))
    if (dataLines.length > 0) {
      const joined = dataLines.join('\n')
      if (joined) onChunk(joined)
    } else {
      onChunk(tail)
    }
  }
}

