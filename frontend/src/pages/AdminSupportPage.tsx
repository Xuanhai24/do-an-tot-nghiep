import { FormEvent, useEffect, useMemo, useState } from 'react'
import { ImagePlus, MessageCircle, RefreshCw, Send, X } from 'lucide-react'

import { api } from '@/lib/api'
import type {
  SupportConversationDetailResponse,
  SupportConversationItem,
  SupportConversationsResponse,
  SupportMessage,
  SupportMessageAttachment,
} from '@/types/models'

type PendingAttachment = {
  id: string
  type: 'image' | 'video'
  name: string
  previewUrl: string
  file: File
}

function formatConversationTime(ts: string): string {
  return new Date(ts).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function AdminSupportPage() {
  const [conversations, setConversations] = useState<SupportConversationItem[]>([])
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<SupportMessage[]>([])
  const [loadingList, setLoadingList] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [reply, setReply] = useState('')
  const [message, setMessage] = useState('')
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([])

  const selectedConversation = useMemo(
    () => conversations.find((item) => item.id === selectedConversationId) ?? null,
    [conversations, selectedConversationId],
  )

  function clearPendingAttachments() {
    setPendingAttachments((prev) => {
      prev.forEach((item) => {
        URL.revokeObjectURL(item.previewUrl)
      })
      return []
    })
  }

  async function loadConversations(showSpinner = true) {
    try {
      if (showSpinner) setLoadingList(true)
      const response = await api.get<SupportConversationsResponse>('/chatbot/support/conversations', {
        params: {
          page: 1,
          pageSize: 25,
        },
      })

      const items = response.data.items
      setConversations(items)

      if (items.length === 0) {
        setSelectedConversationId(null)
        setMessages([])
        return
      }

      if (!selectedConversationId || !items.some((item) => item.id === selectedConversationId)) {
        setSelectedConversationId(items[0].id)
      }
    } catch {
      setMessage('Không thể tải danh sách hội thoại hỗ trợ.')
    } finally {
      if (showSpinner) setLoadingList(false)
    }
  }

  async function loadMessages(conversationId: string, showSpinner = true) {
    try {
      if (showSpinner) setLoadingMessages(true)
      const response = await api.get<SupportConversationDetailResponse>(
        `/chatbot/support/conversations/${conversationId}/messages`,
      )
      setMessages(response.data.items)
    } catch {
      setMessage('Không thể tải lịch sử hội thoại.')
    } finally {
      if (showSpinner) setLoadingMessages(false)
    }
  }

  useEffect(() => {
    void loadConversations()
  }, [])

  useEffect(() => {
    if (!selectedConversationId) return
    clearPendingAttachments()
    void loadMessages(selectedConversationId)
  }, [selectedConversationId])

  useEffect(() => {
    const id = window.setInterval(() => {
      void loadConversations(false)
      if (selectedConversationId) {
        void loadMessages(selectedConversationId, false)
      }
    }, 8000)

    return () => {
      window.clearInterval(id)
      clearPendingAttachments()
    }
  }, [selectedConversationId])

  function handlePickFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    if (files.length === 0) return

    const currentCount = pendingAttachments.length
    const availableSlots = Math.max(0, 4 - currentCount)
    const next = files
      .filter((file) => file.type.startsWith('image/') || file.type.startsWith('video/'))
      .slice(0, availableSlots)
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
      if (target) {
        URL.revokeObjectURL(target.previewUrl)
      }
      return prev.filter((item) => item.id !== id)
    })
  }

  async function uploadPendingAttachments(): Promise<SupportMessageAttachment[]> {
    if (pendingAttachments.length === 0) return []

    const formData = new FormData()
    pendingAttachments.forEach((item) => {
      formData.append('files', item.file)
    })

    const response = await api.post<{ urls: string[] }>('/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })

    return response.data.urls.map((url, index) => ({
      type: pendingAttachments[index]?.type ?? 'image',
      name: pendingAttachments[index]?.name,
      url,
    }))
  }

  async function handleSendReply(event: FormEvent) {
    event.preventDefault()
    if (!selectedConversationId || sending) return

    const normalizedText = reply.trim()
    if (!normalizedText && pendingAttachments.length === 0) return

    try {
      setSending(true)
      const attachments = await uploadPendingAttachments()

      await api.post(`/chatbot/support/conversations/${selectedConversationId}/messages`, {
        message: normalizedText,
        attachments,
      })

      setReply('')
      clearPendingAttachments()
      await loadMessages(selectedConversationId, false)
      await loadConversations(false)
    } catch {
      setMessage('Không thể gửi phản hồi cho khách hàng.')
    } finally {
      setSending(false)
    }
  }

  function renderAttachments(attachments?: SupportMessageAttachment[]) {
    if (!attachments || attachments.length === 0) return null

    return (
      <div className="mt-2 grid gap-2">
        {attachments.map((attachment, index) => (
          <div key={`${attachment.url}-${index}`} className="overflow-hidden rounded-lg border border-orange-100 bg-white/80">
            {attachment.type === 'image' ? (
              <img src={attachment.url} alt={attachment.name ?? 'attachment'} className="h-44 w-full object-cover" />
            ) : (
              <video src={attachment.url} controls className="h-44 w-full object-cover" />
            )}
          </div>
        ))}
      </div>
    )
  }

  return (
    <section className="h-[calc(100vh-8rem)] min-h-[620px]">
      <div className="grid h-full gap-4 xl:grid-cols-[360px_1fr]">
        <aside className="surface-card flex h-full flex-col rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Hội thoại hỗ trợ</h3>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--muted)]">{conversations.length} cuộc chat</span>
              <button
                onClick={() => {
                  void loadConversations()
                  if (selectedConversationId) void loadMessages(selectedConversationId)
                }}
                className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                title="Làm mới hội thoại"
              >
                <RefreshCw size={14} />
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loadingList && <p className="px-4 py-5 text-sm text-slate-500">Đang tải hội thoại...</p>}

            {!loadingList && conversations.length === 0 && (
              <p className="px-4 py-6 text-sm text-slate-500">Chưa có hội thoại hỗ trợ nào.</p>
            )}

            {!loadingList &&
              conversations.map((conversation) => {
                const active = selectedConversationId === conversation.id
                return (
                  <button
                    key={conversation.id}
                    type="button"
                    onClick={() => setSelectedConversationId(conversation.id)}
                    className={`w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                      active ? 'bg-orange-50/70' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {conversation.customer?.fullName ?? 'Khách vãng lai'}
                      </p>
                      {conversation.pendingReply && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                          Chờ phản hồi
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-500">{conversation.customer?.email ?? conversation.sessionId}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                      {conversation.latestMessage?.message ||
                        (conversation.latestMessage?.attachments?.length ? '[Đã gửi tệp đính kèm]' : 'Chưa có tin nhắn')}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {formatConversationTime(conversation.latestMessage?.createdAt ?? conversation.updatedAt)}
                    </p>
                  </button>
                )
              })}
          </div>
        </aside>

        <div className="surface-card flex h-full min-h-0 flex-col rounded-2xl border border-gray-100 shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            {selectedConversation ? (
              <>
                <p className="text-sm font-semibold text-slate-900">
                  {selectedConversation.customer?.fullName ?? 'Khách vãng lai'}
                </p>
                <p className="text-xs text-slate-500">
                  {selectedConversation.customer?.email ?? selectedConversation.sessionId}
                </p>
              </>
            ) : (
              <p className="text-sm text-slate-500">Chọn một hội thoại để bắt đầu hỗ trợ.</p>
            )}
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#fffaf7] p-4">
            {loadingMessages && selectedConversation && (
              <p className="text-sm text-slate-500">Đang tải tin nhắn...</p>
            )}

            {!loadingMessages && selectedConversation && messages.length === 0 && (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Chưa có tin nhắn nào trong hội thoại này.
              </div>
            )}

            {messages.map((item) => (
              <article
                key={item.id}
                className={`flex ${item.sender === 'assistant' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[78%] rounded-2xl px-3 py-2 text-sm ${
                    item.sender === 'assistant'
                      ? 'rounded-br-md bg-[var(--brand)] text-white'
                      : 'rounded-bl-md border border-orange-100 bg-white text-slate-700'
                  }`}
                >
                  {item.message && <p className="whitespace-pre-wrap">{item.message}</p>}
                  {renderAttachments(item.attachments)}
                  <p className={`mt-1 text-[10px] ${item.sender === 'assistant' ? 'text-orange-100' : 'text-slate-400'}`}>
                    {formatConversationTime(item.createdAt)}
                  </p>
                </div>
              </article>
            ))}

            {!selectedConversation && (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
                <MessageCircle size={26} />
                <p className="text-sm">Chưa chọn hội thoại</p>
              </div>
            )}
          </div>

          {selectedConversation && pendingAttachments.length > 0 && (
            <div className="border-t border-slate-100 bg-white px-4 py-3">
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

          <form onSubmit={handleSendReply} className="border-t border-slate-100 p-4">
            <div className="flex items-center gap-2">
              <label
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-orange-200 text-[var(--brand)] hover:bg-orange-50"
                title="Gửi ảnh/video"
              >
                <ImagePlus size={16} />
                <input
                  type="file"
                  multiple
                  accept="image/*,video/*"
                  onChange={handlePickFiles}
                  className="hidden"
                  disabled={!selectedConversation || sending || pendingAttachments.length >= 4}
                />
              </label>
              <input
                value={reply}
                onChange={(event) => setReply(event.target.value)}
                disabled={!selectedConversation || sending}
                placeholder="Nhập nội dung hỗ trợ khách hàng..."
                className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 disabled:cursor-not-allowed disabled:bg-slate-100"
              />
              <button
                type="submit"
                disabled={!selectedConversation || sending || (!reply.trim() && pendingAttachments.length === 0)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand)] text-white transition hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                title="Gửi phản hồi"
              >
                <Send size={16} />
              </button>
            </div>
          </form>
        </div>
      </div>

      {message && <p className="text-sm text-[var(--brand-strong)]">{message}</p>}
    </section>
  )
}
