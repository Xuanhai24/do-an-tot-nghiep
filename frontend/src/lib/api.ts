import axios from 'axios'
import type { UserProfile } from '@/types/models'

const tokenKey = 'crazybone_token'
const userKey = 'crazybone_user'
const guestCartKey = 'crazybone_guest_cart'
export const guestCartUpdatedEvent = 'crazybone:guest-cart-updated'
export const serverCartUpdatedEvent = 'crazybone:server-cart-updated'
export const wishlistUpdatedEvent = 'crazybone:wishlist-updated'

type GuestCartItem = {
  productId: string
  variantId?: string | null
  quantity: number
}

function getCartItemId(productId: string, variantId?: string | null): string {
  return `${productId}:${variantId ?? ''}`
}

export const api = axios.create({
  baseURL: '/api/v1',
})

function emitWindowEvent(eventName: string): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(eventName))
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(tokenKey)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => {
    const method = response.config.method?.toLowerCase()
    const url = response.config.url ?? ''
    const touchedServerCart =
      url.includes('/cart') && (method === 'post' || method === 'patch' || method === 'delete')

    if (touchedServerCart) {
      emitWindowEvent(serverCartUpdatedEvent)
    }

    const touchedWishlist =
      url.includes('/wishlist') && (method === 'post' || method === 'patch' || method === 'delete')
    if (touchedWishlist) {
      emitWindowEvent(wishlistUpdatedEvent)
    }

    return response
  },
  async (error) => Promise.reject(error),
)

export function persistToken(token: string): void {
  localStorage.setItem(tokenKey, token)
}

export function clearToken(): void {
  localStorage.removeItem(tokenKey)
}

export function persistUser(user: UserProfile): void {
  localStorage.setItem(userKey, JSON.stringify(user))
}

export function getStoredUser(): UserProfile | null {
  const raw = localStorage.getItem(userKey)
  if (!raw) return null
  try {
    return JSON.parse(raw) as UserProfile
  } catch {
    return null
  }
}

export function clearStoredUser(): void {
  localStorage.removeItem(userKey)
}

export function logout(): void {
  clearToken()
  clearStoredUser()
}

function setGuestCartItems(items: GuestCartItem[]): void {
  localStorage.setItem(guestCartKey, JSON.stringify(items))
  emitWindowEvent(guestCartUpdatedEvent)
}

export function getGuestCartItems(): GuestCartItem[] {
  const raw = localStorage.getItem(guestCartKey)
  if (!raw) return []

  try {
    const parsed = JSON.parse(raw) as GuestCartItem[]
    return parsed
      .filter((item) => !!item.productId && Number(item.quantity) > 0)
      .map((item) => ({
        productId: item.productId,
        variantId: item.variantId ?? null,
        quantity: Math.max(1, Math.floor(Number(item.quantity))),
      }))
  } catch {
    return []
  }
}

export function clearGuestCart(): void {
  localStorage.removeItem(guestCartKey)
  emitWindowEvent(guestCartUpdatedEvent)
}

export function getGuestCartCount(): number {
  return getGuestCartItems().reduce((sum, item) => sum + item.quantity, 0)
}

export function addGuestCartItem(productId: string, quantity = 1, variantId?: string | null): void {
  const normalizedQty = Math.max(1, Math.floor(quantity))
  const items = getGuestCartItems()
  const targetId = getCartItemId(productId, variantId)
  const existing = items.find((item) => getCartItemId(item.productId, item.variantId) === targetId)

  if (existing) {
    existing.quantity += normalizedQty
  } else {
    items.push({ productId, variantId, quantity: normalizedQty })
  }

  setGuestCartItems(items)
}

export function updateGuestCartItemQuantity(productId: string, quantity: number, variantId?: string | null): void {
  const normalizedQty = Math.max(1, Math.floor(quantity))
  const targetId = getCartItemId(productId, variantId)
  
  const items = getGuestCartItems().map((item) =>
    getCartItemId(item.productId, item.variantId) === targetId ? { ...item, quantity: normalizedQty } : item,
  )

  setGuestCartItems(items)
}

export function removeGuestCartItem(productId: string, variantId?: string | null): void {
  const targetId = getCartItemId(productId, variantId)
  const items = getGuestCartItems().filter((item) => getCartItemId(item.productId, item.variantId) !== targetId)
  setGuestCartItems(items)
}

export async function mergeGuestCartToServer(): Promise<number> {
  const items = getGuestCartItems()
  if (items.length === 0) return 0

  const results = await Promise.allSettled(
    items.map((item) =>
      api.post('/cart/items', {
        productId: item.productId,
        variantId: item.variantId ?? undefined,
        quantity: item.quantity,
      }),
    ),
  )

  let mergedCount = 0
  const failedItems: GuestCartItem[] = []

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      mergedCount += 1
      return
    }

    failedItems.push(items[index])
  })

  if (failedItems.length === 0) {
    clearGuestCart()
  } else {
    setGuestCartItems(failedItems)
  }

  return mergedCount
}
