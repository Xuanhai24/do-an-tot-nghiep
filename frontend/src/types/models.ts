export type UserRole = 'admin' | 'customer'
export type Gender = 'male' | 'female' | 'other' | 'undisclosed'

export type UserProfile = {
  id: string
  fullName: string
  email: string
  phone?: string | null
  role: UserRole
  avatar?: string | null
  emailVerified: boolean
  address?: string | null
  gender: Gender
  bio?: string | null
  birthDate?: string | null
}

export type ProductImage = {
  id: string
  url: string
  isDefault: boolean
  sortOrder: number
}

export type ProductVariant = {
  id: string
  productId: string
  sku: string
  attributes: Record<string, string>
  price?: string | null
  comparePrice?: string | null
  stock: number
  isDefault: boolean
}

export type Product = {
  id: string
  name: string
  slug: string
  description?: string | null
  category: string
  gender: string
  price: string
  comparePrice?: string | null
  stock: number
  imageUrl?: string | null
  isActive: boolean
  images?: ProductImage[]
  variants?: ProductVariant[]
  averageRating?: number
  reviewsCount?: number
}

export type ProductListResponse = {
  items: Product[]
  total: number
  page: number
  pageSize: number
}

export type WishlistItem = {
  productId: string
  name: string
  slug: string
  category: string
  price: string
  comparePrice?: string | null
  imageUrl?: string | null
  stock: number
  addedAt: string
}

export type WishlistResponse = {
  items: WishlistItem[]
  total: number
}

export type CategorySummary = {
  name: string
  slug: string
  count: number
}

export type AdminCategory = {
  id: string
  name: string
  slug: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export type CompetitorSnapshot = {
  id: string
  competitorName: string
  metricKey: string
  metricValue: string
  capturedAt: string
}

export type CompetitorCompareItem = {
  brand: string
  price: number | null
  material: string
  priceSource: 'snapshot' | 'estimated'
  materialSource: 'snapshot' | 'estimated'
  capturedAt: string | null
}

export type CompetitorCompareResponse = {
  product: {
    id: string
    name: string
    category: string
    price: string
    material: string
  }
  items: CompetitorCompareItem[]
}

export type AuthResponse = {
  token: string
  user: UserProfile
}

export type ForgotPasswordResponse = {
  message: string
  resetToken?: string
  expiresAt?: number
}

export type ResetPasswordResponse = {
  message: string
}

export type CartItem = {
  id: string
  cartId: string
  productId: string
  variantId?: string | null
  quantity: number
  product: Product
  variant?: ProductVariant | null
}

export type Cart = {
  id: string
  userId: string
  items: CartItem[]
}

export type OrderItem = {
  id: string
  orderId: string
  productId: string
  variantId?: string | null
  quantity: number
  unitPrice: string
  product: Product
  variant?: ProductVariant | null
}

export type Order = {
  id: string
  userId: string
  totalAmount: string
  status: 'pending' | 'paid' | 'shipping' | 'completed' | 'cancelled'
  paymentMethod: 'cod' | 'vnpay'
  paymentStatus: 'unpaid' | 'paid' | 'failed'
  shippingAddress: string
  createdAt: string
  items: OrderItem[]
}

export type AdminOverviewMetrics = {
  usersCount: number
  productsCount: number
  activeProductsCount: number
  ordersCount: number
  paidOrdersCount: number
  revenuePaid: string
}

export type AdminLatestOrder = {
  id: string
  userId: string
  totalAmount: string
  status: Order['status']
  paymentMethod: Order['paymentMethod']
  paymentStatus: Order['paymentStatus']
  shippingAddress: string
  createdAt: string
  user: {
    id: string
    fullName: string
    email: string
  }
}

export type AdminOverviewResponse = {
  metrics: AdminOverviewMetrics
  latestOrders: AdminLatestOrder[]
}

export type AdminOrder = Order & {
  user: {
    id: string
    fullName: string
    email: string
  }
}

export type AdminOrdersResponse = {
  items: AdminOrder[]
  total: number
  page: number
  pageSize: number
}

export type ShippingFeeConfig = {
  id: string
  flatFee: string
  freeShippingThreshold: string | null
  codExtraFee: string
  isActive: boolean
  note: string | null
  createdAt: string
  updatedAt: string
}

export type ShippingFeePreview = {
  subtotal: number
  paymentMethod: 'cod' | 'vnpay'
  shippingFee: number
  codExtraFee: number
  totalFee: number
  isFreeShipping: boolean
  totalAmount: number
  config: {
    flatFee: number
    freeShippingThreshold: number | null
    codExtraFee: number
    isActive: boolean
  }
}

export type SupportMessage = {
  id: string
  conversationId: string
  sender: 'user' | 'assistant'
  message: string
  attachments?: SupportMessageAttachment[]
  createdAt: string
}

export type SupportMessageAttachment = {
  type: 'image' | 'video'
  name?: string
  url: string
}

export type SupportConversationItem = {
  id: string
  sessionId: string
  customer: {
    id: string
    fullName: string
    email: string
  } | null
  updatedAt: string
  createdAt: string
  messagesCount: number
  latestMessage: SupportMessage | null
  pendingReply: boolean
}

export type SupportConversationsResponse = {
  items: SupportConversationItem[]
  total: number
  page: number
  pageSize: number
}

export type SupportConversationDetailResponse = {
  id: string
  sessionId: string
  customer: {
    id: string
    fullName: string
    email: string
  } | null
  updatedAt: string
  createdAt: string
  items: SupportMessage[]
}

export type SupportCenterRequestStatus = 'open' | 'in_progress' | 'resolved' | 'closed'

export type SupportCenterRequest = {
  id: string
  ticketCode: string
  fullName: string
  email: string
  phone: string
  topic: string
  orderCode: string | null
  message: string
  status: SupportCenterRequestStatus
  adminNote: string | null
  createdAt: string
  updatedAt: string
}

export type SupportCenterListResponse = {
  items: SupportCenterRequest[]
  total: number
  page: number
  pageSize: number
}

export type CreateSupportCenterRequestResponse = {
  id: string
  ticketCode: string
  status: SupportCenterRequestStatus
  createdAt: string
}

export type AdminRating = {
  id: string
  rating: number
  comment?: string | null
  createdAt: string
  moderationStatus?: 'pending' | 'approved' | 'rejected'
  moderationNote?: string | null
  moderatedAt?: string | null
  moderatorName?: string | null
  adminReply?: string | null
  adminRepliedAt?: string | null
  adminResponder?: string | null
  user: {
    id: string
    fullName: string
    email: string
  }
  product: {
    id: string
    name: string
    slug: string
    imageUrl?: string | null
  }
  images: Array<{
    id: string
    url: string
  }>
}

export type AdminRatingsResponse = {
  items: AdminRating[]
  total: number
  page: number
  pageSize: number
}
