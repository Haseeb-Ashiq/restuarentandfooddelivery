import { api } from './client'

export async function createPaymentIntent(
  items: { menuItem: string; quantity: number }[],
  orderType?: string,
) {
  const { data } = await api.post('/api/v1/payment/create-intent', { items, orderType })
  return data.data as {
    clientSecret: string
    paymentIntentId: string
    publishableKey: string
    amount: number
    currency: string
  }
}
