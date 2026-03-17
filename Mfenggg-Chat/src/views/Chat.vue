<script setup lang="ts">
import { ref, nextTick, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js'
import 'highlight.js/styles/github-dark.css'
import {
  chatStreamApi,
  createConversationApi,
  fetchChatHistoryApi,
  listConversationsApi,
  type ConversationListItem
} from '../utils/api'

interface ChatMessage {
  /**
   * 发送方角色
   */
  role: 'user' | 'assistant'

  /**
   * 消息文本内容
   */
  content: string
}

const messages = ref<ChatMessage[]>([
  {
    role: 'assistant',
    content: '你好，我是你的 AI 助手，有什么可以帮你的吗？'
  }
])

const router = useRouter()

/**
 * 当前会话 ID（来自创建会话接口）
 */
const conversationId = ref<number | null>(null)

/**
 * 会话列表（左侧）
 */
const conversations = ref<ConversationListItem[]>([])

/**
 * 当前选中的会话（'new' 代表新会话占位）
 */
const activeConversationKey = ref<string>('new')

/**
 * 重置为“新会话”（假的占位，不请求后端）
 */
const startNewConversation = (): void => {
  activeConversationKey.value = 'new'
  conversationId.value = null
  messages.value = [
    {
      role: 'assistant',
      content: '你好，我是你的 AI 助手，有什么可以帮你的吗？'
    }
  ]
}

/**
 * 加载会话列表
 */
const loadConversationList = async (): Promise<void> => {
  conversations.value = await listConversationsApi()
}

/**
 * 切换到历史会话并加载历史记录
 * @param {number} id 会话 ID
 */
const openHistoryConversation = async (id: number): Promise<void> => {
  activeConversationKey.value = String(id)
  conversationId.value = id
  loading.value = true
  try {
    const history = await fetchChatHistoryApi(id)
    const nextMessages: ChatMessage[] = [
      {
        role: 'assistant',
        content: '已为你加载历史会话。'
      }
    ]

    for (const item of history) {
      if (item.prompt) {
        nextMessages.push({ role: 'user', content: item.prompt })
      }
      if (item.content) {
        nextMessages.push({ role: 'assistant', content: item.content })
      }
    }

    messages.value = nextMessages
    streamingAssistantIndex.value = null
    await scrollToBottom()
  } finally {
    loading.value = false
  }
}

const inputValue = ref<string>('')
const loading = ref<boolean>(false)
const chatContainerRef = ref<HTMLDivElement | null>(null)
const editorRef = ref<HTMLDivElement | null>(null)
const editorContent = ref<string>('')
const streamingAssistantIndex = ref<number | null>(null)

/**
 * Markdown 渲染器（禁用 HTML，避免 XSS）
 * 启用表格等扩展语法
 */
const md = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
  highlight: (code: string, language: string): string => {
    try {
      if (language && hljs.getLanguage(language)) {
        return hljs.highlight(code, { language }).value
      }
      return hljs.highlightAuto(code).value
    } catch {
      return md.utils.escapeHtml(code)
    }
  }
})

// 显式启用常用扩展语法（表格、删除线等），确保服务端返回的 Markdown 能完整渲染
md.enable(['table', 'strikethrough'])

/**
 * 覆写代码块渲染：给每个代码块增加“复制”按钮
 */
md.renderer.rules.fence = (tokens, idx, options): string => {
  const token = tokens[idx]
  const rawInfo = token.info || ''
  const lang = rawInfo.trim().split(/\s+/g)[0]
  const code = token.content || ''

  const highlighted = options.highlight
    ? options.highlight(code, lang, '')
    : md.utils.escapeHtml(code)

  const langLabel = lang ? md.utils.escapeHtml(lang) : 'code'

  return [
    '<div class="md-code-block">',
    `<div class="md-code-topbar"><span class="md-code-lang">${langLabel}</span><button type="button" class="md-copy-btn" data-copy="code">复制</button></div>`,
    `<pre><code class="hljs${lang ? ` language-${md.utils.escapeHtml(lang)}` : ''}">${highlighted}</code></pre>`,
    '</div>'
  ].join('')
}

/**
 * 规范化不严格的 Markdown 文本（让 markdown-it 更容易正确渲染）
 * - 自动补齐标题 # 后的空格：#你好 -> # 你好
 * - 自动补齐列表符号 -/+/* 后的空格：-解答 -> - 解答
 * - 自动补齐有序列表 "1." 后的空格：1.你好 -> 1. 你好
 * @param {string} text 原始文本
 * @returns {string} 规范化后的 Markdown 文本
 */
const normalizeMarkdown = (text: string): string => {
  return (text || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      // 标题：允许 "#你好" 这种不带空格的写法
      line = line.replace(/^(#{1,6})(\S)/, '$1 $2')

      // 无序列表：允许 "-你好" "*你好" "+你好"
      line = line.replace(/^(\s*[-*+])(\S)/, '$1 $2')

      // 有序列表：允许 "1.你好"
      line = line.replace(/^(\s*\d+\.)(\S)/, '$1 $2')

      return line
    })
    .join('\n')
}

/**
 * 渲染 Markdown 为 HTML（仅用于 AI 消息）
 * @param {string} text Markdown 文本
 * @returns {string} HTML 字符串
 */
const renderMarkdown = (text: string): string => {
  return md.render(normalizeMarkdown(text))
}

/**
 * 写入剪贴板（支持回退方案）
 * @param {string} text 需要复制的文本
 */
const writeClipboard = async (text: string): Promise<void> => {
  const value = text ?? ''
  if (!value) return

  try {
    await navigator.clipboard.writeText(value)
    return
  } catch {
    // fallback
  }

  const ta = document.createElement('textarea')
  ta.value = value
  ta.style.position = 'fixed'
  ta.style.left = '-9999px'
  ta.style.top = '0'
  document.body.appendChild(ta)
  ta.focus()
  ta.select()
  document.execCommand('copy')
  document.body.removeChild(ta)
}

/**
 * 复制整条 AI 输出（复制原始 Markdown 文本）
 * @param {string} content 内容
 */
const handleCopyMessage = async (content: string): Promise<void> => {
  await writeClipboard(content)
}

/**
 * 事件委托：处理 Markdown 内代码块复制按钮
 * @param {MouseEvent} event 点击事件
 */
const handleChatMainClick = async (event: MouseEvent): Promise<void> => {
  const target = event.target as HTMLElement | null
  if (!target) return

  const btn = target.closest<HTMLButtonElement>('button[data-copy="code"]')
  if (!btn) return

  const wrapper = btn.closest<HTMLElement>('.md-code-block')
  const codeEl = wrapper?.querySelector<HTMLElement>('pre code')
  const text = codeEl?.textContent ?? ''
  await writeClipboard(text)
}

/**
 * 是否可以发送消息
 */
const canSend = computed<boolean>(() => {
  if (loading.value) {
    return false
  }

  const text = editorContent.value || inputValue.value

  return !!text && text.trim().length > 0
})

/**
 * 当前流式请求的 AbortController（用于中止上一次对话）
 */
let currentAbort: AbortController | null = null

/**
 * 滚动到对话底部
 */
const scrollToBottom = async (): Promise<void> => {
  await nextTick()
  if (chatContainerRef.value) {
    chatContainerRef.value.scrollTop = chatContainerRef.value.scrollHeight
  }
}

  /**
   * 发送用户消息并通过 SSE 对接后端流式接口
   */
  const handleSend = async (): Promise<void> => {
  // 从自定义输入盒子同步内容
  if (editorRef.value) {
    editorContent.value = editorRef.value.innerText || ''
  }
  inputValue.value = editorContent.value

  if (!inputValue.value.trim() || loading.value) {
    return
  }

  const content = inputValue.value.trim()
  inputValue.value = ''
  if (editorRef.value) {
    editorRef.value.innerText = ''
  }
  editorContent.value = ''

  messages.value.push({
    role: 'user',
    content
  })

  await scrollToBottom()

  // 关闭上一次未完成的流
  if (currentAbort) {
    currentAbort.abort()
    currentAbort = null
  }

  loading.value = true

  // 若当前还没有会话，先创建会话并记录会话 ID
  if (!conversationId.value) {
    try {
      const created = await createConversationApi({ prompt: content })
      conversationId.value = created.chatConversationId
      activeConversationKey.value = String(created.chatConversationId)
      // 创建成功后刷新会话列表，便于左侧立刻出现
      await loadConversationList()
    } catch {
      loading.value = false
      streamingAssistantIndex.value = null
      messages.value.push({
        role: 'assistant',
        content: '创建会话失败，请稍后重试。'
      })
      messages.value = [...messages.value]
      await scrollToBottom()
      return
    }
  }

  // 先插入一个空的助手消息，用于实时追加内容
  const assistantMessage: ChatMessage = {
    role: 'assistant',
    content: ''
  }
  messages.value.push(assistantMessage)
  streamingAssistantIndex.value = messages.value.length - 1

  await scrollToBottom()

  // 使用 POST + fetch 读取流式输出（兼容后端只支持 POST 的场景）
  const controller = new AbortController()
  currentAbort = controller

  try {
    await chatStreamApi(
      {
        chatConversationId: conversationId.value as number,
        prompt: content
      },
      async (chunk: string) => {
        // 兼容两种返回格式：
        // 1. 纯文本片段
        // 2. JSON 片段：{"data":"内容片段"}
        let next = chunk
        try {
          const parsed = JSON.parse(chunk) as { data?: string }
          if (parsed && typeof parsed.data === 'string') {
            next = parsed.data
          }
        } catch {
          // 非 JSON，直接当文本处理
        }

        assistantMessage.content += next
        messages.value = [...messages.value]
        await scrollToBottom()
      },
      controller.signal
    )

    loading.value = false
    streamingAssistantIndex.value = null
    currentAbort = null
    await scrollToBottom()
  } catch (error) {
    // 被新的请求中止时，不提示错误
    if ((error as Error).name === 'AbortError') {
      return
    }

    loading.value = false
    streamingAssistantIndex.value = null

    if (!assistantMessage.content) {
      assistantMessage.content = (error as Error).message || '连接出错了，请稍后重试。'
      messages.value = [...messages.value]
    }

    currentAbort = null
    await scrollToBottom()
  }
}

/**
 * 监听自定义输入盒子的按键事件
 */
const handleEditorKeydown = (event: KeyboardEvent): void => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    handleSend()
  }
}

/**
 * 监听自定义输入盒子的内容变化
 */
const handleEditorInput = (): void => {
  if (editorRef.value) {
    editorContent.value = editorRef.value.innerText || ''
  }
}

onMounted(async () => {
  // 进入对话页先创建一个假的新会话占位
  startNewConversation()

  // 若未登录（没有 token），路由守卫会跳转；这里兜底避免直进页面异常
  try {
    await loadConversationList()
  } catch {
    // 可能是 token 失效或被后端拒绝，直接跳到登录
    await router.push('/login')
  }
})
</script>

<template>
  <div class="chat-page">
    <div class="layout">
      <aside class="sidebar">
        <div class="sidebar-top">
          <div class="sidebar-title">聊天记录</div>
          <button type="button" class="new-chat" @click="startNewConversation">新对话</button>
        </div>

        <div class="sidebar-list">
          <button
            type="button"
            class="chat-item-row"
            :class="{ 'is-active': activeConversationKey === 'new' }"
            @click="startNewConversation"
          >
            <div class="chat-item-name">新对话</div>
            <div class="chat-item-sub">未开始</div>
          </button>

          <button
            v-for="c in conversations"
            :key="c.id"
            type="button"
            class="chat-item-row"
            :class="{ 'is-active': activeConversationKey === String(c.id) }"
            @click="openHistoryConversation(c.id)"
          >
            <div class="chat-item-name">{{ c.title || '未命名会话' }}</div>
            <div class="chat-item-sub">{{ c.updateTime || '' }}</div>
          </button>
        </div>
      </aside>

      <section class="main">
        <div class="chat-panel">
          <main ref="chatContainerRef" class="chat-main" @click="handleChatMainClick">
            <div
              v-for="(item, index) in messages"
              :key="index"
              class="chat-item"
              :class="item.role === 'user' ? 'chat-item--user' : 'chat-item--assistant'"
            >
              <div class="chat-avatar">
                <span v-if="item.role === 'user'">我</span>
                <span v-else>AI</span>
              </div>
              <div class="chat-bubble">
                <div
                  v-if="item.role === 'assistant'"
                  class="chat-text chat-markdown"
                  :class="{ 'is-streaming': index === streamingAssistantIndex }"
                  v-html="renderMarkdown(item.content)"
                ></div>
                <p v-else class="chat-text">
                  {{ item.content }}
                </p>

                <div
                  v-if="item.role === 'assistant' && index !== 0 && index !== streamingAssistantIndex"
                  class="chat-actions"
                >
                  <button type="button" class="chat-copy-btn" @click="handleCopyMessage(item.content)">
                    复制
                  </button>
                </div>
              </div>
            </div>

            <div v-if="loading" class="chat-loading">
              <span class="dot"></span>
              <span class="dot"></span>
              <span class="dot"></span>
            </div>
          </main>

          <footer class="chat-footer">
            <div class="input-wrapper">
              <div
                ref="editorRef"
                class="chat-editor"
                contenteditable="true"
                :data-placeholder="'输入你的问题，按 Enter 发送，Shift + Enter 换行'"
                @keydown="handleEditorKeydown"
                @input="handleEditorInput"
              ></div>
              <button class="send-button" :disabled="!canSend" @click="handleSend">发送</button>
            </div>
          </footer>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
:global(html, body) {
  margin: 0;
  padding: 0;
  height: 100%;
  overflow: hidden; /* 隐藏外层页面滚动条 */
  background:
    radial-gradient(900px circle at 12% 10%, rgba(59, 130, 246, 0.22), transparent 55%),
    radial-gradient(900px circle at 88% 22%, rgba(236, 72, 153, 0.22), transparent 55%),
    radial-gradient(900px circle at 42% 92%, rgba(34, 197, 94, 0.18), transparent 55%),
    linear-gradient(180deg, #f8fafc 0%, #eef2ff 40%, #fdf2f8 100%);
}

:global(#app) {
  height: 100%;
}

.chat-page {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 90px);
  padding: 0;
  box-sizing: border-box;
  background:
    radial-gradient(900px circle at 12% 10%, rgba(59, 130, 246, 0.22), transparent 55%),
    radial-gradient(900px circle at 88% 22%, rgba(236, 72, 153, 0.22), transparent 55%),
    radial-gradient(900px circle at 42% 92%, rgba(34, 197, 94, 0.18), transparent 55%),
    linear-gradient(180deg, #f8fafc 0%, #eef2ff 40%, #fdf2f8 100%);
}

.layout {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 16px;
  height: 100%;
  padding: 16px 18px;
  box-sizing: border-box;
}

.sidebar {
  height: calc(100vh - 120px);
  background: rgba(255, 255, 255, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 18px;
  box-shadow: 0 18px 46px rgba(15, 23, 42, 0.10);
  backdrop-filter: blur(16px) saturate(140%);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.sidebar-top {
  padding: 14px 14px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.sidebar-title {
  font-size: 13px;
  font-weight: 700;
  color: #111827;
}

.new-chat {
  border: 0;
  border-radius: 12px;
  padding: 8px 10px;
  background: rgba(37, 99, 235, 0.12);
  color: #1d4ed8;
  font-weight: 700;
  font-size: 12px;
}

.sidebar-list {
  padding: 0 10px 10px;
  overflow: auto;
}

.chat-item-row {
  width: 100%;
  text-align: left;
  border: 1px solid rgba(229, 231, 235, 0.9);
  background: rgba(255, 255, 255, 0.78);
  border-radius: 14px;
  padding: 10px 10px;
  margin-bottom: 10px;
}

.chat-item-row.is-active {
  border-color: rgba(37, 99, 235, 0.35);
  box-shadow: 0 12px 26px rgba(37, 99, 235, 0.12);
}

.chat-item-name {
  font-size: 13px;
  font-weight: 700;
  color: #111827;
}

.chat-item-sub {
  margin-top: 2px;
  font-size: 12px;
  color: #6b7280;
}

.main {
  min-width: 0;
  display: flex;
}

.chat-header {
  padding: 4px 8px 8px;
  text-align: center;
}

.chat-panel {
  height: calc(100vh - 120px);
  flex: 1;
  background: #ffffff;
  border-radius: 18px;
  box-shadow:
    0 20px 56px rgba(15, 23, 42, 0.18),
    0 8px 18px rgba(15, 23, 42, 0.12),
    0 0 0 1px rgba(229, 231, 235, 0.95);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.chat-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #111827;
}

.chat-subtitle {
  margin: 4px 0 0;
  font-size: 13px;
  color: #6b7280;
}

.chat-main {
  flex: 1;
  overflow-y: auto;
  padding: 16px 16px 12px;
}

.chat-item {
  display: flex;
  align-items: flex-start;
  padding: 6px 0;
}

.chat-item--user {
  justify-content: flex-end;
}

.chat-item--assistant {
  justify-content: flex-start;
}

.chat-avatar {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 999px;
  background: #4b5563;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  margin-right: 8px;
  margin-left: 0;
  order: 0;
}

.chat-item--assistant .chat-avatar {
  background: #0f766e;
}

.chat-item--user .chat-avatar {
  margin-right: 0;
  margin-left: 8px;
  order: 1;
}

.chat-bubble {
  max-width: 70%;
  width: auto;
  padding: 14px 24px;
  border-radius: 18px;
  font-size: 14px;
  line-height: 1.6;
  white-space: pre-wrap;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  box-shadow: 0 8px 18px rgba(15, 23, 42, 0.04);
}

.chat-text {
  margin: 0;
}

.chat-markdown :global(p) {
  margin: 0.5em 0;
}

.chat-markdown :global(p:first-child) {
  margin-top: 0;
}

.chat-markdown :global(p:last-child) {
  margin-bottom: 0;
}

.chat-markdown :global(h1),
.chat-markdown :global(h2),
.chat-markdown :global(h3) {
  margin: 0.8em 0 0.4em;
  line-height: 1.25;
}

.chat-markdown :global(table) {
  width: 100%;
  border-collapse: collapse;
  margin: 0.75em 0;
  font-size: 0.95em;
}

.chat-markdown :global(thead) {
  background: #f3f4f6;
}

.chat-markdown :global(th),
.chat-markdown :global(td) {
  border: 1px solid #e5e7eb;
  padding: 6px 10px;
  text-align: left;
}

.chat-markdown :global(ul),
.chat-markdown :global(ol) {
  margin: 0.5em 0;
  padding-left: 1.25em;
}

.chat-markdown :global(code) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New',
    monospace;
  font-size: 0.92em;
  background: rgba(15, 23, 42, 0.06);
  padding: 0.12em 0.35em;
  border-radius: 6px;
}

.chat-markdown :global(pre) {
  margin: 0.8em 0;
  padding: 12px 14px;
  background: #0b1020;
  color: #e5e7eb;
  border-radius: 12px;
  overflow: auto;
}

.chat-markdown :global(pre code) {
  background: transparent;
  padding: 0;
  color: inherit;
  font-size: 0.92em;
}

.chat-markdown :global(pre code.hljs) {
  display: block;
  padding: 0;
}

.chat-actions {
  margin-top: 10px;
  display: flex;
  justify-content: flex-end;
}

.chat-copy-btn {
  border: 1px solid #e5e7eb;
  background: #ffffff;
  color: #374151;
  border-radius: 10px;
  padding: 6px 10px;
  font-size: 12px;
  cursor: pointer;
}

.chat-copy-btn:hover {
  border-color: #cbd5e1;
  background: #f8fafc;
}

.chat-copy-btn:active {
  background: #f1f5f9;
}

.chat-item--user .chat-copy-btn {
  display: none;
}

.chat-markdown :global(.md-code-block) {
  margin: 0.8em 0;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid rgba(148, 163, 184, 0.25);
}

.chat-markdown :global(.md-code-topbar) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  background: rgba(2, 6, 23, 0.92);
  color: #e5e7eb;
}

.chat-markdown :global(.md-code-lang) {
  font-size: 12px;
  opacity: 0.9;
}

.chat-markdown :global(.md-copy-btn) {
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(15, 23, 42, 0.9);
  color: #e5e7eb;
  border-radius: 10px;
  padding: 6px 10px;
  font-size: 12px;
  cursor: pointer;
}

.chat-markdown :global(.md-copy-btn:hover) {
  background: rgba(30, 41, 59, 0.9);
}

.chat-markdown :global(.md-copy-btn:active) {
  background: rgba(51, 65, 85, 0.9);
}

.chat-markdown.is-streaming :global(.md-copy-btn) {
  display: none;
}

.chat-markdown :global(.md-code-block pre) {
  margin: 0;
  border-radius: 0;
}
.chat-item--assistant .chat-bubble {
  order: 1;
}

.chat-item--user .chat-bubble {
  order: 0;
}

.chat-item--user .chat-bubble {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}

.chat-item--assistant .chat-bubble {
  background: #ffffff;
  color: #111827;
}

.chat-loading {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-radius: 999px;
  background: #e5e7eb;
  margin: 4px 0 0 42px;
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #6b7280;
  animation: blink 1.4s infinite both;
}

.dot:nth-child(2) {
  animation-delay: 0.2s;
}

.dot:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes blink {
  0%,
  80%,
  100% {
    opacity: 0;
  }
  40% {
    opacity: 1;
  }
}

.chat-footer {
  border-top: 1px solid #e5e7eb;
  padding: 10px 16px 10px;
  background: #ffffff;
}

.input-wrapper {
  display: flex;
  gap: 8px;
  align-items: flex-end;
}

.chat-editor {
  flex: 1;
  min-height: 64px;
  max-height: 180px;
  padding: 10px 12px;
  resize: vertical;
  border-radius: 12px;
  border: 1px solid #d1d5db;
  font-size: 14px;
  line-height: 1.5;
  box-sizing: border-box;
  background: #ffffff;
  overflow-y: auto;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.chat-editor:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 1px rgba(37, 99, 235, 0.25);
}

.chat-editor:empty::before {
  content: attr(data-placeholder);
  color: #9ca3af;
  pointer-events: none;
}

.send-button {
  padding: 10px 18px;
  border-radius: 999px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition:
    background-color 0.12s ease,
    transform 0.12s ease,
    opacity 0.12s ease;
}

.send-button:hover:not(:disabled) {
  background: #1d4ed8;
  transform: translateY(-1px);
}

.send-button:active:not(:disabled) {
  transform: translateY(0);
}

.send-button:disabled {
  background: #9ca3af;
  cursor: not-allowed;
  opacity: 0.85;
}

.input-tip {
  margin-top: 4px;
  max-width: 880px;
  margin-left: auto;
  margin-right: auto;
  font-size: 11px;
  color: #9ca3af;
  text-align: right;
}
</style>

