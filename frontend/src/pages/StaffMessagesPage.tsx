import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { fetchStaffCustomerMessages, fetchStaffMessageThreads, replyStaffCustomerMessage } from '../api/auth'
import { errorMessage } from '../api/client'
import { Field } from '../components/Layout'
import { BusyOverlay, ButtonBusy, PageSpinner } from '../components/Spinner'
import { mediaUrl, when } from '../lib/format'
import { socket } from '../lib/socket'
import { useAppSelector } from '../store/hooks'
import { staffCan } from '../lib/privileges'
import { roleLabelKey, useI18n } from '../i18n/LanguageContext'
import type { Customer, GuestMessage, GuestMessageThread } from '../types'
import { alert, btn, chatBox, chatBubble, chatMeta, chatScroll, empty, kicker, muted, panel, stack, title } from '../ui'

function GuestFace({ name, url }: { name?: string; url?: string }) {
  const photo = mediaUrl(url)
  if (!photo) {
    return (
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-linear-to-br from-[#efe2d0] to-[#d7c3a6] font-serif">
        {(name || 'G').slice(0, 1)}
      </span>
    )
  }
  return <img className="size-10 shrink-0 rounded-full object-cover" src={photo} alt="" />
}

export function StaffMessagesPage() {
  const { t } = useI18n()
  const staff = useAppSelector((state) => state.auth.staff)
  const canReply = staffCan(staff, 'messages', 'create')
  const [params] = useSearchParams()
  const requestedGuest = params.get('guest')
  const [threads, setThreads] = useState<GuestMessageThread[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(requestedGuest)
  const [guest, setGuest] = useState<Customer | null>(null)
  const [messages, setMessages] = useState<GuestMessage[]>([])
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(true)
  const [threadLoading, setThreadLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const chatRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = chatRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [messages, threadLoading, selectedId])

  async function loadThreads(keepSelection = true) {
    const list = await fetchStaffMessageThreads()
    setThreads(list)
    if (!keepSelection) return list
    setSelectedId((current) => current ?? requestedGuest ?? list[0]?.customerId ?? null)
    return list
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void loadThreads()
      .catch((reason: unknown) => {
        if (!cancelled) setError(errorMessage(reason))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [requestedGuest])

  useEffect(() => {
    if (!selectedId) {
      setGuest(null)
      setMessages([])
      return
    }
    let cancelled = false
    setThreadLoading(true)
    setError(null)
    void fetchStaffCustomerMessages(selectedId)
      .then((profile) => {
        if (cancelled) return
        setGuest(profile.customer)
        setMessages(profile.messages)
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(errorMessage(reason))
      })
      .finally(() => {
        if (!cancelled) setThreadLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedId])

  useEffect(() => {
    const onMessage = (message: GuestMessage) => {
      if (!message?._id) return
      const customerId = typeof message.customer === 'string' ? message.customer : String(message.customer)
      setThreads((current) => {
        const existing = current.find((thread) => thread.customerId === customerId)
        const nextThread: GuestMessageThread = {
          customerId,
          name: existing?.name,
          email: existing?.email,
          phone: existing?.phone,
          image: existing?.image,
          lastMessage: message.body,
          lastFrom: message.from,
          lastAt: message.createdAt,
          count: (existing?.count ?? 0) + 1,
        }
        return [nextThread, ...current.filter((thread) => thread.customerId !== customerId)]
      })
      if (selectedId === customerId) {
        setMessages((current) => (current.some((item) => item._id === message._id) ? current : [...current, message]))
      }
      if (!selectedId) setSelectedId(customerId)
      void loadThreads()
    }
    socket.on('message:created', onMessage)
    return () => {
      socket.off('message:created', onMessage)
    }
  }, [selectedId])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!selectedId || !canReply) return
    setSaving(true)
    setError(null)
    try {
      const message = await replyStaffCustomerMessage(selectedId, body)
      setMessages((current) => (current.some((item) => item._id === message._id) ? current : [...current, message]))
      setBody('')
      await loadThreads()
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={stack}>
      <div>
        <p className={kicker}>{t('house')}</p>
        <h2 className={title}>{t('message')}</h2>
        <p className={`${muted} mt-1`}>{t('staffMessageLead')}</p>
      </div>
      {error && <p className={alert}>{error}</p>}
      {loading ? (
        <PageSpinner label={t('loadingMessages')} />
      ) : threads.length === 0 ? (
        <p className={empty}>{t('noGuestMessages')}</p>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(16rem,0.75fr)_minmax(0,1.5fr)]">
          <div className={`${stack} max-h-[min(32rem,62vh)] overflow-y-auto pe-1`}>
            {threads.map((thread) => (
              <button
                type="button"
                key={thread.customerId}
                className={`${panel} flex w-full items-start gap-3 text-start ${
                  selectedId === thread.customerId ? 'border-ink' : ''
                }`}
                onClick={() => setSelectedId(thread.customerId)}
              >
                <GuestFace name={thread.name} url={thread.image?.url} />
                <span className="min-w-0 flex-1">
                  <strong>{thread.name || t('guest')}</strong>
                  <span className={`${muted} mt-1 block truncate`}>{thread.lastMessage}</span>
                  <span className={`${muted} mt-1 block text-sm`}>{when(thread.lastAt)}</span>
                </span>
              </button>
            ))}
          </div>
          <section className={chatBox}>
            {threadLoading ? (
              <div className={chatScroll}>
                <PageSpinner label={t('openingThread')} />
              </div>
            ) : !guest ? (
              <div className={chatScroll}>
                <p className={empty}>{t('chooseGuestThread')}</p>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3 border-b border-line px-4 py-3">
                  <GuestFace name={guest.name} url={guest.image?.url} />
                  <div>
                    <strong>{guest.name}</strong>
                    <p className={muted}>{guest.email || guest.phone}</p>
                  </div>
                </div>
                <div className={chatScroll} ref={chatRef}>
                  <div className={stack}>
                    {messages.map((message) => {
                      const mine = message.from === 'house'
                      return (
                        <article className={chatBubble(mine)} key={message._id}>
                          <p className={chatMeta(mine)}>
                            {mine
                              ? `${message.staffName || t('you')}${message.staffRole ? ` · ${t(roleLabelKey(message.staffRole))}` : ''}`
                              : guest.name}
                            {' · '}
                            {when(message.createdAt)}
                          </p>
                          <p className="mt-1">{message.body}</p>
                        </article>
                      )
                    })}
                  </div>
                </div>
                {canReply ? (
                  <form className={`${stack} border-t border-line p-4`} onSubmit={onSubmit}>
                    <Field label={t('reply')}>
                      <textarea
                        value={body}
                        onChange={(event) => setBody(event.target.value)}
                        required
                        placeholder={t('replyPlaceholder')}
                      />
                    </Field>
                    <button className={`${btn} w-fit`} disabled={saving}>
                      <ButtonBusy busy={saving} idle={t('sendReply')} busyLabel={t('sending')} />
                    </button>
                  </form>
                ) : (
                  <p className={`${muted} border-t border-line p-4`}>{t('adminManagerOnly')}</p>
                )}
              </>
            )}
          </section>
        </div>
      )}
      <BusyOverlay show={saving} label={t('sendingReply')} />
    </div>
  )
}
