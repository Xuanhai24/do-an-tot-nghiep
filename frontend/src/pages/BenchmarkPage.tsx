import { useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

import { api } from '@/lib/api'

const targets = ['Routine', 'Coolmate', 'Yody', 'Canifa']
const aiSessionId = crypto.randomUUID()

export default function BenchmarkPage() {
  const [prompt, setPrompt] = useState('')
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)

  const presetQuestions = useMemo(
    () => [
      'So sánh Crazybone với Coolmate về giá trung bình, chất liệu và tệp khách hàng.',
      'So sánh Crazybone với Routine về phong cách thiết kế và chất liệu chủ đạo.',
      'Đưa ra bảng tóm tắt nhanh 4 đối thủ theo giá, chất liệu, phong cách.',
    ],
    [],
  )

  async function askAi(nextPrompt?: string) {
    const message = (nextPrompt ?? prompt).trim()
    if (!message || loading) return

    setLoading(true)
    setAnswer('')
    try {
      const response = await api.post<{ reply: string }>('/chatbot/message', {
        sessionId: aiSessionId,
        message: `${message}\n\nBối cảnh: so sánh thương hiệu thời trang Crazybone với các đối thủ ${targets.join(', ')}. Trình bày ngắn gọn, có tiêu chí rõ ràng.`,
      })
      setAnswer(response.data.reply)
    } catch {
      setAnswer('AI đang bận một chút, bạn thử lại sau vài giây nhé.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="space-y-4">
      <div className="surface-card animate-rise rounded-3xl p-6">
        <h2 className="text-2xl font-bold">So sánh Crazybone với đối thủ</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Tập trung 4 thương hiệu mục tiêu: {targets.join(', ')}.
        </p>
      </div>

      <div className="surface-card animate-rise rounded-2xl p-5 [animation-delay:90ms]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold">AI so sánh thương hiệu</h3>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Nhập câu hỏi hoặc chọn gợi ý để AI phân tích nhanh theo tiêu chí giá, chất liệu, phong cách.
            </p>
          </div>
          <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-[var(--brand)]">
            Trợ lý AI theo bối cảnh so sánh
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {presetQuestions.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => void askAi(question)}
              className="rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-[var(--brand)] transition hover:bg-orange-100"
            >
              {question}
            </button>
          ))}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            void askAi()
          }}
          className="mt-4 flex flex-col gap-3 md:flex-row"
        >
          <input
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Nhập câu hỏi so sánh thương hiệu..."
            className="h-11 flex-1 rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20"
          />
          <button
            type="submit"
            disabled={!prompt.trim() || loading}
            className="h-11 rounded-xl bg-[var(--brand)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Đang phân tích...' : 'Hỏi AI'}
          </button>
        </form>

        {answer && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--brand)]">Kết quả so sánh</p>
            <div className="text-sm leading-7 text-slate-700">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  p: ({ children }) => <p className="mb-3 whitespace-pre-wrap last:mb-0">{children}</p>,
                  ul: ({ children }) => <ul className="mb-3 ml-5 list-disc space-y-1 last:mb-0">{children}</ul>,
                  ol: ({ children }) => <ol className="mb-3 ml-5 list-decimal space-y-1 last:mb-0">{children}</ol>,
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
                      <pre className="mb-3 overflow-x-auto rounded-lg bg-slate-900 p-2 text-xs text-slate-100 last:mb-0">
                        <code>{children}</code>
                      </pre>
                    )
                  },
                  a: ({ href, children }) => (
                    <a href={href} target="_blank" rel="noreferrer" className="text-[var(--brand)] underline">
                      {children}
                    </a>
                  ),
                  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                }}
              >
                {answer}
              </ReactMarkdown>
            </div>
          </div>
        )}

        <p className="mt-3 text-xs text-[var(--muted)]">
          Lưu ý: Kết quả AI mang tính tham khảo và nên được đối chiếu với dữ liệu thị trường thực tế.
        </p>
      </div>
    </section>
  )
}
