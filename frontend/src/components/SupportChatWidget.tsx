import { FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { Bot, ImagePlus, MessageCircleMore, Send, Store, X } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

import { api, getStoredUser } from '@/lib/api'

type TabType = 'chatbot' | 'shop'

type ChatAttachment = {
  id: string
  type: 'image' | 'video'
  name: string
  url: string
}

type PendingAttachment = {
  id: string
  type: 'image' | 'video'
  name: string
  previewUrl: string
  file: File
}

type ChatMessage = {
  id: string
  sender: 'user' | 'assistant' | 'shop'
  text: string
  createdAt: string
  attachments?: ChatAttachment[]
}

const aiSessionId = crypto.randomUUID()
const supportSessionStorageKey = 'crazybone_support_session_id'

function getOrCreateSupportSessionId(): string {
  const existing = localStorage.getItem(supportSessionStorageKey)
  if (existing && existing.startsWith('support-')) {
    return existing
  }

  const nextId = `support-${crypto.randomUUID()}`
  localStorage.setItem(supportSessionStorageKey, nextId)
  return nextId
}

function formatTime(ts: string) {
  return new Date(ts).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function SupportChatWidget() {
  const user = getStoredUser()
  const isAuthenticated = Boolean(user)
  const supportSessionId = useMemo(() => getOrCreateSupportSessionId(), [])
  const [open, setOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<TabType>('chatbot')

  const [botInput, setBotInput] = useState('')
  const [botLoading, setBotLoading] = useState(false)
  const [botMessages, setBotMessages] = useState<ChatMessage[]>([
    {
      id: crypto.randomUUID(),
      sender: 'assistant',
      text: 'Xin chào! Tôi là AI Stylist của Crazybone. Bạn cần tư vấn kiểu đồ, chất liệu hay size nào?',
      createdAt: new Date().toISOString(),
    },
  ])

  const [shopInput, setShopInput] = useState('')
  const [shopLoading, setShopLoading] = useState(false)
  const [shopMessages, setShopMessages] = useState<ChatMessage[]>([
    {
      id: crypto.randomUUID(),
      sender: 'shop',
      text: 'Xin chào bạn! Shop hỗ trợ 24/7. Bạn có thể nhắn tin hoặc gửi ảnh/video để được tư vấn nhanh nhé.',
      createdAt: new Date().toISOString(),
    },
  ])
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([])

  const listRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const visibleMessages = useMemo(() => {
    return activeTab === 'chatbot' ? botMessages : shopMessages
  }, [activeTab, botMessages, shopMessages])

  function clearPendingAttachments() {
    setPendingAttachments((prev) => {
      prev.forEach((item) => {
        URL.revokeObjectURL(item.previewUrl)
      })
      return []
    })
  }

  useEffect(() => {
    if (!open) return
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: 'smooth',
    })
  }, [open, visibleMessages.length, activeTab])

  function parseSupportMessagePayload(input: {
    id: string
    sender: 'user' | 'assistant'
    message: string
    attachments?: Array<{ type: 'image' | 'video'; name?: string; url: string }>
    createdAt: string
  }): ChatMessage {
    const attachments = (input.attachments ?? []).map((item, index) => ({
      id: `${input.id}-att-${index}`,
      type: item.type,
      name: item.name ?? `${item.type}-${index + 1}`,
      url: item.url,
    }))

    return {
      id: input.id,
      sender: input.sender === 'assistant' ? 'shop' : 'user',
      text: input.message,
      createdAt: input.createdAt,
      attachments,
    }
  }

  async function loadSupportHistory(showLoading = true) {
    try {
      if (showLoading) setShopLoading(true)
      const response = await api.get<{
        items: Array<{
          id: string
          sender: 'user' | 'assistant'
          message: string
          attachments?: Array<{ type: 'image' | 'video'; name?: string; url: string }>
          createdAt: string
        }>
      }>(
        `/chatbot/support/history/${supportSessionId}`,
      )

      const rows = response.data.items
      if (rows.length === 0) {
        if (shopMessages.length === 0) {
          setShopMessages([
            {
              id: crypto.randomUUID(),
              sender: 'shop',
              text: 'Xin chào bạn! Shop hỗ trợ 24/7. Bạn có thể nhắn tin hoặc gửi ảnh/video để được tư vấn nhanh nhé.',
              createdAt: new Date().toISOString(),
            },
          ])
        }
        return
      }

      setShopMessages(
        rows.map((item) => parseSupportMessagePayload(item)),
      )
    } catch {
      // Keep current local messages when fetch fails.
    } finally {
      if (showLoading) setShopLoading(false)
    }
  }

  useEffect(() => {
    if (!isAuthenticated && activeTab === 'shop') {
      setActiveTab('chatbot')
    }
  }, [activeTab, isAuthenticated])

  useEffect(() => {
    if (!open || activeTab !== 'shop') return
    void loadSupportHistory()
  }, [open, activeTab, isAuthenticated])

  useEffect(() => {
    if (!open || activeTab !== 'shop') return

    const intervalId = window.setInterval(() => {
      void loadSupportHistory(false)
    }, 6000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [open, activeTab, supportSessionId])

  useEffect(() => {
    if (!open || activeTab !== 'shop') {
      clearPendingAttachments()
    }
  }, [open, activeTab])

  async function handleSendBotMessage(event: FormEvent) {
    event.preventDefault()
    const message = botInput.trim()
    if (!message || botLoading) return

    const userLine: ChatMessage = {
      id: crypto.randomUUID(),
      sender: 'user',
      text: message,
      createdAt: new Date().toISOString(),
    }

    setBotMessages((prev) => [...prev, userLine])
    setBotInput('')
    setBotLoading(true)

    try {
      const response = await api.post<{ reply: string }>('/chatbot/message', {
        sessionId: aiSessionId,
        message,
      })

      const assistantLine: ChatMessage = {
        id: crypto.randomUUID(),
        sender: 'assistant',
        text: response.data.reply,
        createdAt: new Date().toISOString(),
      }
      setBotMessages((prev) => [...prev, assistantLine])
    } catch {
      const fallback: ChatMessage = {
        id: crypto.randomUUID(),
        sender: 'assistant',
        text: 'AI đang bận một chút, bạn thử lại sau vài giây nhé.',
        createdAt: new Date().toISOString(),
      }
      setBotMessages((prev) => [...prev, fallback])
    } finally {
      setBotLoading(false)
    }
  }

  function handlePickFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    if (files.length === 0) return

    const next = files
      .filter((file) => file.type.startsWith('image/') || file.type.startsWith('video/'))
      .slice(0, 4)
      .map((file) => ({
        id: crypto.randomUUID(),
        name: file.name,
        type: file.type.startsWith('video/') ? 'video' : 'image',
        previewUrl: URL.createObjectURL(file),
        file,
      } as PendingAttachment))

    setPendingAttachments((prev) => [...prev, ...next].slice(0, 4))
    event.target.value = ''
  }

  function removePendingAttachment(id: string) {
    setPendingAttachments((prev) => {
      const target = prev.find((item) => item.id === id)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((item) => item.id !== id)
    })
  }

  async function handleSendShopMessage(event: FormEvent) {
    event.preventDefault()
    if (!isAuthenticated) return

    const text = shopInput.trim()
    if (!text && pendingAttachments.length === 0) return

    const fallbackAttachmentText =
      pendingAttachments.length > 0 ? `[Đã gửi ${pendingAttachments.length} tệp đính kèm]` : ''
    const outgoingText = text || fallbackAttachmentText

    const newMessage: ChatMessage = {
      id: crypto.randomUUID(),
      sender: 'user',
      text: outgoingText,
      attachments:
        pendingAttachments.length > 0
          ? pendingAttachments.map((item) => ({
              id: item.id,
              type: item.type,
              name: item.name,
              url: item.previewUrl,
            }))
          : undefined,
      createdAt: new Date().toISOString(),
    }

    setShopMessages((prev) => [...prev, newMessage])
    setShopInput('')
    const filesToUpload = pendingAttachments
    setPendingAttachments([])

    try {
      let uploadedAttachments: Array<{ type: 'image' | 'video'; name: string; url: string }> = []

      if (filesToUpload.length > 0) {
        const formData = new FormData()
        filesToUpload.forEach((item) => {
          formData.append('files', item.file)
        })

        const uploadResponse = await api.post<{ urls: string[] }>('/upload', formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        })

        uploadedAttachments = uploadResponse.data.urls.map((url, index) => ({
          type: filesToUpload[index]?.type ?? 'image',
          name: filesToUpload[index]?.name ?? `file-${index + 1}`,
          url,
        }))
      }

      await api.post('/chatbot/support/message', {
        sessionId: supportSessionId,
        userId: user?.id,
        message: outgoingText,
        attachments: uploadedAttachments,
      })
    } catch {
      const failedReply: ChatMessage = {
        id: crypto.randomUUID(),
        sender: 'shop',
        text: 'Không gửi được tin nhắn tới tư vấn viên. Bạn thử lại sau ít phút nhé.',
        createdAt: new Date().toISOString(),
      }
      setShopMessages((prev) => [...prev, failedReply])
    } finally {
      filesToUpload.forEach((item) => {
        URL.revokeObjectURL(item.previewUrl)
      })
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen((prev) => !prev)}
        className="fixed bottom-6 right-6 z-[70] flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand)] text-white shadow-xl shadow-orange-200 transition hover:bg-[var(--brand-hover)]"
        aria-label="Mở hỗ trợ chat"
      >
        {open ? <X size={22} /> : <MessageCircleMore size={24} />}
      </button>

      {open && (
        <section className="fixed bottom-24 right-6 z-[70] flex h-[560px] w-[360px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-orange-100 bg-white shadow-2xl">
          <header className="bg-gradient-to-r from-[var(--brand)] to-orange-400 px-4 py-3 text-white">
            <p className="text-sm font-semibold">Hỗ trợ Crazybone</p>
            <p className="text-xs opacity-90">Chatbot AI và tư vấn viên shop</p>
          </header>

          <div className="grid grid-cols-2 border-b border-gray-100">
            <button
              onClick={() => setActiveTab('chatbot')}
              className={`flex items-center justify-center gap-2 py-2.5 text-sm font-semibold transition ${
                activeTab === 'chatbot'
                  ? 'bg-orange-50 text-[var(--brand)]'
                  : 'bg-white text-gray-500 hover:bg-gray-50'
              }`}
            >
              <Bot size={16} /> Chatbot AI
            </button>
            <button
              onClick={() => setActiveTab('shop')}
              disabled={!isAuthenticated}
              className={`flex items-center justify-center gap-2 py-2.5 text-sm font-semibold transition ${
                activeTab === 'shop'
                  ? 'bg-orange-50 text-[var(--brand)]'
                  : 'bg-white text-gray-500 hover:bg-gray-50'
              }`}
              title={isAuthenticated ? 'Chat với shop' : 'Đăng nhập để chat với shop'}
            >
              <Store size={16} /> Chat với shop
            </button>
          </div>

          {!isAuthenticated && (
            <div className="border-b border-gray-100 bg-amber-50 px-3 py-2 text-xs text-amber-700">
              Đăng nhập để sử dụng tính năng chat với shop.
            </div>
          )}

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-[#fffaf7] p-3">
            {visibleMessages.map((line) => (
              <article key={line.id} className={`flex ${line.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                  line.sender === 'user'
                    ? 'rounded-br-md bg-[var(--brand)] text-white'
                    : 'rounded-bl-md border border-orange-100 bg-white text-gray-700'
                }`}>
                  {line.text ? (
                    line.sender === 'user' ? (
                      <p className="whitespace-pre-wrap">{line.text}</p>
                    ) : (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          p: ({ children }) => <p className="whitespace-pre-wrap leading-6">{children}</p>,
                          ul: ({ children }) => <ul className="ml-5 list-disc space-y-1">{children}</ul>,
                          ol: ({ children }) => <ol className="ml-5 list-decimal space-y-1">{children}</ol>,
                          li: ({ children }) => <li>{children}</li>,
                          code: ({ children, ...props }) => {
                            const inline = !String(props.className ?? '').includes('language-')
                            if (inline) {
                              return (
                                <code className="rounded bg-orange-50 px-1 py-0.5 font-mono text-xs text-orange-700">
                                  {children}
                                </code>
                              )
                            }

                            return (
                              <pre className="overflow-x-auto rounded-lg bg-slate-900 p-2 text-xs text-slate-100">
                                <code>{children}</code>
                              </pre>
                            )
                          },
                          a: ({ href, children }) => (
                            <a
                              href={href}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[var(--brand)] underline"
                            >
                              {children}
                            </a>
                          ),
                          strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                        }}
                      >
                        {line.text}
                      </ReactMarkdown>
                    )
                  ) : null}
                  {line.attachments && line.attachments.length > 0 && (
                    <div className="mt-2 grid gap-2">
                      {line.attachments.map((item) => (
                        <div key={item.id} className="overflow-hidden rounded-lg border border-orange-100 bg-white/80">
                          {item.type === 'image' ? (
                            <img src={item.url} alt={item.name} className="h-40 w-full object-cover" />
                          ) : (
                            <video src={item.url} controls className="h-40 w-full object-cover" />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  <p className={`mt-1 text-[10px] ${line.sender === 'user' ? 'text-orange-100' : 'text-gray-400'}`}>
                    {formatTime(line.createdAt)}
                  </p>
                </div>
              </article>
            ))}
            {activeTab === 'chatbot' && botLoading && (
              <article className="flex justify-start">
                <div className="rounded-2xl rounded-bl-md border border-orange-100 bg-white px-3 py-2 text-xs text-gray-500">
                  AI đang trả lời...
                </div>
              </article>
            )}
            {activeTab === 'shop' && shopLoading && (
              <article className="flex justify-start">
                <div className="rounded-2xl rounded-bl-md border border-orange-100 bg-white px-3 py-2 text-xs text-gray-500">
                  Đang tải cuộc trò chuyện với tư vấn viên...
                </div>
              </article>
            )}
          </div>

          {activeTab === 'shop' && pendingAttachments.length > 0 && (
            <div className="border-t border-gray-100 bg-white px-3 py-2">
              <div className="grid grid-cols-4 gap-2">
                {pendingAttachments.map((item) => (
                  <div key={item.id} className="relative overflow-hidden rounded-lg border border-orange-100">
                    {item.type === 'image' ? (
                      <img src={item.previewUrl} alt={item.name} className="h-16 w-full object-cover" />
                    ) : (
                      <video src={item.previewUrl} className="h-16 w-full object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => removePendingAttachment(item.id)}
                      className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white"
                      aria-label="Xóa tệp"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'chatbot' ? (
            <form onSubmit={handleSendBotMessage} className="flex items-center gap-2 border-t border-gray-100 bg-white p-3">
              <input
                value={botInput}
                onChange={(e) => setBotInput(e.target.value)}
                placeholder="Nhập câu hỏi cho AI stylist..."
                className="h-10 flex-1 rounded-xl border border-gray-200 px-3 text-sm outline-none transition focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20"
              />
              <button
                type="submit"
                disabled={botLoading || !botInput.trim()}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand)] text-white transition hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send size={16} />
              </button>
            </form>
          ) : (
            <form onSubmit={handleSendShopMessage} className="border-t border-gray-100 bg-white p-3">
              <p className="mb-2 text-xs text-gray-400">Tối đa 4 tệp ảnh/video</p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-orange-200 text-[var(--brand)] hover:bg-orange-50"
                  title="Gửi ảnh hoặc video"
                >
                  <ImagePlus size={16} />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*,video/*"
                  onChange={handlePickFiles}
                  className="hidden"
                  disabled={!isAuthenticated}
                />
                <input
                  value={shopInput}
                  onChange={(e) => setShopInput(e.target.value)}
                  placeholder="Nhắn tin cho shop..."
                  disabled={!isAuthenticated}
                  className="h-10 flex-1 rounded-xl border border-gray-200 px-3 text-sm outline-none transition focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20"
                />
                <button
                  type="submit"
                  disabled={!isAuthenticated || (!shopInput.trim() && pendingAttachments.length === 0)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand)] text-white transition hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send size={16} />
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </>
  )
}
