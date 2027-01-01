import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { loadStripe, type Stripe } from '@stripe/stripe-js'
import { createPaymentIntent } from '../api/payment'
import { errorMessage } from '../api/client'
import { useI18n } from '../i18n/LanguageContext'
import { Spinner } from './Spinner'
import { alert, muted } from '../ui'

export type StripePaymentHandle = {
  confirm: () => Promise<string>
}

type PayItem = { menuItem: string; quantity: number }

const stripeCache = new Map<string, Promise<Stripe | null>>()

function stripePromiseFor(key: string) {
  if (!stripeCache.has(key)) stripeCache.set(key, loadStripe(key))
  return stripeCache.get(key)!
}

const ConfirmBridge = forwardRef<StripePaymentHandle>(function ConfirmBridge(_, ref) {
  const stripe = useStripe()
  const elements = useElements()
  const { t } = useI18n()

  useImperativeHandle(ref, () => ({
    async confirm() {
      if (!stripe || !elements) throw new Error(t('couldNotStartPayment'))
      const result = await stripe.confirmPayment({
        elements,
        redirect: 'if_required',
      })
      if (result.error) throw new Error(result.error.message || t('paymentFailed'))
      if (result.paymentIntent?.status !== 'succeeded' || !result.paymentIntent.id) {
        throw new Error(t('paymentFailed'))
      }
      return result.paymentIntent.id
    },
  }))

  return (
    <div className="grid gap-2">
      <p className={`${muted} text-sm`}>{t('cardDetails')}</p>
      <PaymentElement />
    </div>
  )
})

export const StripePaymentPanel = forwardRef<StripePaymentHandle, { items: PayItem[]; orderType?: string }>(
  function StripePaymentPanel({ items, orderType }, ref) {
    const { t } = useI18n()
    const [clientSecret, setClientSecret] = useState('')
    const [publishableKey, setPublishableKey] = useState(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || '')
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(true)
    const itemKey = useMemo(
      () => items.map((item) => `${item.menuItem}:${item.quantity}`).join('|'),
      [items],
    )

    useEffect(() => {
      let cancelled = false
      setLoading(true)
      setError(null)
      setClientSecret('')
      void createPaymentIntent(items.map((item) => ({ menuItem: item.menuItem, quantity: item.quantity })), orderType)
        .then((payment) => {
          if (cancelled) return
          setClientSecret(payment.clientSecret)
          if (payment.publishableKey) setPublishableKey(payment.publishableKey)
        })
        .catch((caught) => {
          if (!cancelled) setError(errorMessage(caught) || t('couldNotStartPayment'))
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
      return () => {
        cancelled = true
      }
    }, [itemKey, orderType, t])

    const stripePromise = publishableKey ? stripePromiseFor(publishableKey) : null

    if (loading) {
      return (
        <p className={`${muted} flex items-center gap-2 text-sm`}>
          <Spinner size="sm" />
          {t('loadingCardForm')}
        </p>
      )
    }

    if (error || !clientSecret || !stripePromise) {
      return <p className={alert}>{error || t('couldNotStartPayment')}</p>
    }

    return (
      <Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: 'stripe' } }}>
        <ConfirmBridge ref={ref} />
      </Elements>
    )
  },
)
