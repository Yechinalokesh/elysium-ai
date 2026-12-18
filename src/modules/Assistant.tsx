import { useEffect, useRef, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import {
  SUGGESTED_PROMPTS,
  helpReply,
  respond,
  type AssistantContext,
  type AssistantReply,
  type Block,
} from '../lib/assistant'
import { DemoBadge, IconAlert, IconSend, IconTrash, Pill } from '../components/ui'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text?: string
  reply?: AssistantReply
}

export function welcomeMessage(): ChatMessage {
  return { id: 'welcome', role: 'assistant', reply: helpReply() }
}

let counter = 0
const nextId = () => `m${Date.now().toString(36)}${(counter++).toString(36)}`

interface Props {
  messages: ChatMessage[]
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>
  ctx: AssistantContext
}

export function Assistant({ messages, setMessages, ctx }: Props) {
  const [draft, setDraft] = useState('')
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages])

  function send(raw: string) {
    const q = raw.trim()
    if (!q) return
    let answer: AssistantReply
    try {
      answer = respond(q, ctx)
    } catch {
      answer = {
        blocks: [{ kind: 'warn', text: 'Something went wrong while answering. No value was guessed. Please rephrase the question.' }],
        sources: [],
      }
    }
    setMessages((m) => [
      ...m,
      { id: nextId(), role: 'user', text: q },
      { id: nextId(), role: 'assistant', reply: answer },
    ])
    setDraft('')
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    send(draft)
  }

  const onlyWelcome = messages.length <= 1

  return (
    <div className="card flex h-[calc(100dvh-10rem)] min-h-[26rem] flex-col overflow-hidden lg:h-[calc(100dvh-5rem)]">
      {/* header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900">AI Research Assistant</h1>
          <p className="text-xs text-slate-500">Answers only from the demo database and the calculator engine.</p>
        </div>
        <div className="flex items-center gap-2">
          <Pill tone="teal">Rule-based · offline</Pill>
          <DemoBadge />
          {!onlyWelcome && (
            <button
              className="btn-ghost px-2.5"
              onClick={() => setMessages([welcomeMessage()])}
              aria-label="Clear conversation"
              title="Clear conversation"
            >
              <IconTrash className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* messages */}
      <div
        ref={listRef}
        className="flex-1 space-y-4 overflow-y-auto bg-slate-50 px-3 py-4 sm:px-5"
        role="log"
        aria-live="polite"
        aria-label="Conversation"
      >
        {messages.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className="flex justify-end">
              <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-navy-800 px-4 py-2.5 text-sm text-white">
                {m.text}
              </p>
            </div>
          ) : (
            <div key={m.id} className="flex justify-start">
              <div className="max-w-full rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-4 py-3 shadow-sm sm:max-w-[92%]">
                {m.reply && <ReplyView reply={m.reply} />}
              </div>
            </div>
          ),
        )}
      </div>

      {/* composer */}
      <div className="border-t border-slate-200 bg-white px-3 py-3 sm:px-4">
        {onlyWelcome && (
          <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Suggested questions">
            {SUGGESTED_PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => send(p)}
                className="shrink-0 rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 transition hover:border-teal-400 hover:bg-teal-100"
              >
                {p}
              </button>
            ))}
          </div>
        )}
        <form onSubmit={onSubmit} className="flex items-center gap-2">
          <label htmlFor="chat-input" className="sr-only">
            Ask a question
          </label>
          <input
            id="chat-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ask about a chemical, a formulation or a calculation…"
            className="field-input"
            autoComplete="off"
            enterKeyHint="send"
          />
          <button type="submit" className="btn-primary px-3.5" disabled={!draft.trim()} aria-label="Send">
            <IconSend className="h-5 w-5" />
          </button>
        </form>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Rendering of structured replies
// ---------------------------------------------------------------------------

function ReplyView({ reply }: { reply: AssistantReply }) {
  return (
    <div className="space-y-3 text-sm text-slate-800">
      {reply.blocks.map((b, i) => (
        <BlockView key={i} block={b} />
      ))}
      {reply.sources.length > 0 && (
        <p className="border-t border-slate-100 pt-2 text-[11px] leading-snug text-slate-400">
          Source: {reply.sources.join(' · ')}
        </p>
      )}
    </div>
  )
}

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case 'text':
      return <p className="leading-relaxed">{block.text}</p>

    case 'warn':
      return (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">{block.text}</p>
        </div>
      )

    case 'list':
      return (
        <div>
          {block.title && <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{block.title}</p>}
          <ul className="list-disc space-y-1 pl-5 leading-relaxed">
            {block.items.map((it, i) => (
              <li key={i}>{it}</li>
            ))}
          </ul>
        </div>
      )

    case 'kv':
      return (
        <div>
          {block.title && <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{block.title}</p>}
          <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {block.rows.map(([k, v]) => (
              <div key={k} className="grid grid-cols-3 gap-2 px-3 py-2">
                <dt className="text-slate-500">{k}</dt>
                <dd className="num col-span-2 font-medium break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      )

    case 'table':
      return (
        <div>
          {block.title && <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">{block.title}</p>}
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="num w-full min-w-[18rem] text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  {block.header.map((h) => (
                    <th key={h} className="px-3 py-2 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {block.rows.map((r, i) => (
                  <tr key={i}>
                    {r.map((cell, j) => (
                      <td key={j} className={`px-3 py-2 ${j === 0 ? 'font-medium text-slate-700' : ''}`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )

    case 'steps':
      return (
        <ol className="space-y-2.5">
          {block.steps.map((s, i) => (
            <li key={i} className="flex gap-2.5">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[11px] font-bold text-white">
                {i + 1}
              </span>
              <div className="min-w-0">
                <p className="font-medium">{s.label}</p>
                <p className="break-words font-mono text-xs text-slate-500">{s.formula}</p>
                <p className="num break-words font-mono text-xs text-slate-700">{s.substitution}</p>
                <p className="num font-mono text-sm font-semibold text-teal-700">= {s.result}</p>
              </div>
            </li>
          ))}
        </ol>
      )
  }
}
