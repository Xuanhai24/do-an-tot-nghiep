import { FormEvent, useEffect, useMemo, useRef, useState } from 'react'

import { api } from '@/lib/api'

type ChatLine = {
  sender: 'user' | 'assistant'
  message: string
}

const sessionId = crypto.randomUUID()

const SUGGESTIONS = [
  '🎨 Gợi ý outfit đi chơi cuối tuần',
  '👔 Phối đồ đi làm thanh lịch',
  '📏 Tư vấn size áo cho người 65kg',
  '🛒 Sản phẩm bán chạy nhất Crazybone',
]

export default function ChatbotPage() {
  const [lines, setLines] = useState<ChatLine[]>([])
  const [loading, setLoading] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const title = useMemo(() => 'AI Stylist', [])

  // Auto-scroll to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [lines])

  async function sendMessage(message: string) {
    if (!message.trim()) return
    setLines((prev) => [...prev, { sender: 'user', message: message.trim() }])
    setLoading(true)

    try {
      const response = await api.post<{ reply: string }>('/chatbot/message', {
        sessionId,
        message: message.trim(),
      })
      setLines((prev) => [...prev, { sender: 'assistant', message: response.data.reply }])
    } catch {
      setLines((prev) => [
        ...prev,
        {
          sender: 'assistant',
          message: 'Xin lỗi, AI đang bận. Vui lòng thử lại sau nhé! 🙏',
        },
      ])
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const message = String(formData.get('message') ?? '').trim()
    if (!message) return
    event.currentTarget.reset()
    await sendMessage(message)
  }

  function handleSuggestion(text: string) {
    void sendMessage(text)
  }

  return (
    <section className="mx-auto max-w-5xl py-2">
      {/* Header */}
      <div className="mb-4 flex items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--brand)] to-orange-400 shadow-lg">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
          </svg>
        </div>
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">{title}</h2>
          <p className="text-sm text-[var(--muted)]">
            Trợ lý thời trang AI — Hỏi về phối đồ, size và sản phẩm Crazybone
          </p>
        </div>
      </div>

      {/* Chat Container */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Chat Messages */}
        <div className="h-[450px] overflow-y-auto p-5" style={{ scrollbarWidth: 'thin' }}>
          {lines.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-6 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-orange-100 to-orange-50">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-[var(--brand)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <div>
                <p className="text-lg font-bold text-slate-700">Xin chào! 👋</p>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Tôi là AI Stylist của Crazybone. Hãy hỏi bất kỳ điều gì về thời trang!
                </p>
              </div>
              <div className="grid w-full max-w-md grid-cols-2 gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => handleSuggestion(s)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs font-medium text-slate-600 transition hover:border-[var(--brand)] hover:bg-orange-50 hover:text-[var(--brand)]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {lines.map((line, idx) => (
                <div
                  key={`${line.sender}-${idx}`}
                  className={`flex ${line.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {line.sender === 'assistant' && (
                    <div className="mr-2 mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[var(--brand)] to-orange-400">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                      </svg>
                    </div>
                  )}
                  <div
                    className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      line.sender === 'user'
                        ? 'rounded-br-md bg-[var(--brand)] text-white'
                        : 'rounded-bl-md border border-slate-100 bg-slate-50 text-slate-800'
                    }`}
                    style={{ whiteSpace: 'pre-wrap' }}
                  >
                    {line.message}
                  </div>
                </div>
              ))}

              {/* Typing Indicator */}
              {loading && (
                <div className="flex justify-start">
                  <div className="mr-2 mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[var(--brand)] to-orange-400">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-slate-100 bg-slate-50 px-5 py-3">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: '0ms' }} />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: '150ms' }} />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>
          )}
        </div>

        {/* Input Bar */}
        <form
          className="flex items-center gap-3 border-t border-slate-100 bg-slate-50 px-4 py-3"
          onSubmit={onSubmit}
        >
          <input
            ref={inputRef}
            name="message"
            placeholder="Nhập câu hỏi cho AI stylist..."
            autoComplete="off"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm transition focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/20"
          />
          <button
            disabled={loading}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--brand)] text-white shadow-md transition-all hover:shadow-lg active:scale-95 disabled:opacity-60"
          >
            {loading ? (
              <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
              </svg>
            )}
          </button>
        </form>
      </div>
    </section>
  )
}
