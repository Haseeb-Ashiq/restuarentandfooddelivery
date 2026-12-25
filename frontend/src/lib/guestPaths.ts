export function guestPaths(signedIn: boolean) {
  return {
    home: signedIn ? '/guest' : '/',
    orders: signedIn ? '/guest/orders' : '/orders',
    order: (id: string) => (signedIn ? `/guest/orders/${id}` : `/orders/${id}`),
    cart: signedIn ? '/guest/cart' : '/cart',
    checkout: signedIn ? '/guest/checkout' : '/checkout',
    profile: signedIn ? '/guest/profile' : '/account',
  }
}
