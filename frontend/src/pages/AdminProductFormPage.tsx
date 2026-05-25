import { FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { ArrowLeft, Upload, Save, Plus, Trash2, Star, ImagePlus, X } from 'lucide-react'
import { api } from '@/lib/api'
import type { AdminCategory, Product, ProductVariant } from '@/types/models'
import toast from 'react-hot-toast'

type VariantPayload = {
  sku?: string
  attributes: Record<string, string>
  price?: number
  comparePrice?: number
  stock: number
  isDefault?: boolean
}

type ProductPayload = {
  name: string
  slug: string
  category: string
  price: number
  comparePrice?: number
  stock: number
  description?: string
  imageUrl?: string
  images?: { url: string; isDefault?: boolean; sortOrder?: number }[]
  gender?: string
  isActive?: boolean
  variants?: VariantPayload[]
}

type VariantFormItem = {
  id: string
  color: string
  size: string
  comparePrice: string
  price: string
  stock: string
  isDefault: boolean
}

type ProductImageFormItem = {
  id: string
  url: string
  isDefault: boolean
}

const defaultForm: ProductPayload = {
  name: '',
  slug: '',
  category: 'Áo thun',
  price: 0,
  comparePrice: undefined,
  stock: 0,
  description: '',
  imageUrl: '',
  gender: 'unisex',
  isActive: true,
}

export default function AdminProductFormPage() {
  const { id } = useParams()
  const isEditing = Boolean(id)
  const navigate = useNavigate()
  
  const [form, setForm] = useState<ProductPayload>(defaultForm)
  const [variants, setVariants] = useState<VariantFormItem[]>([])
  const [gallery, setGallery] = useState<ProductImageFormItem[]>([])
  const [imageUrlInput, setImageUrlInput] = useState('')
  const [uploadingImages, setUploadingImages] = useState(false)
  const [categories, setCategories] = useState<AdminCategory[]>([])
  const [loading, setLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    void loadCategories()
    if (isEditing && id) {
      void loadProduct(id)
    }
  }, [id, isEditing])

  async function loadCategories() {
    try {
      const response = await api.get<AdminCategory[]>('/admin/categories')
      const active = response.data.filter((item) => item.isActive)
      setCategories(active)

      if (active.length > 0 && !active.some((item) => item.name === form.category)) {
        setForm((prev) => ({ ...prev, category: active[0].name }))
      }
    } catch {
      toast.error('Không tải được danh mục từ hệ thống')
    }
  }

  async function loadProduct(productId: string) {
    try {
      const response = await api.get<Product>(`/products/${productId}`)
      const item = response.data
      setForm({
        name: item.name,
        slug: item.slug,
        category: item.category,
        price: Number(item.price),
        comparePrice: item.comparePrice ? Number(item.comparePrice) : undefined,
        stock: item.stock,
        description: item.description ?? '',
        imageUrl: item.imageUrl ?? '',
        gender: item.gender,
        isActive: item.isActive,
      })

      const loadedVariants = (item.variants ?? []).map((variant) => mapVariantToForm(variant))
      setVariants(loadedVariants)

      const loadedGalleryFromImages = (item.images ?? [])
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((img) => ({
          id: img.id,
          url: img.url,
          isDefault: img.isDefault,
        }))

      if (loadedGalleryFromImages.length > 0) {
        setGallery(normalizeGallery(loadedGalleryFromImages))
      } else if (item.imageUrl) {
        setGallery([
          {
            id: crypto.randomUUID(),
            url: item.imageUrl,
            isDefault: true,
          },
        ])
      } else {
        setGallery([])
      }
    } catch {
      toast.error('Không tìm thấy sản phẩm')
      navigate('/admin/products')
    }
  }

  function normalizeGallery(images: ProductImageFormItem[]): ProductImageFormItem[] {
    if (images.length === 0) return images

    const hasDefault = images.some((img) => img.isDefault)
    if (!hasDefault) {
      return images.map((img, idx) => ({ ...img, isDefault: idx === 0 }))
    }

    let found = false
    return images.map((img) => {
      if (img.isDefault && !found) {
        found = true
        return img
      }
      if (img.isDefault && found) {
        return { ...img, isDefault: false }
      }
      return img
    })
  }

  function mapVariantToForm(variant: ProductVariant): VariantFormItem {
    const attrs = variant.attributes ?? {}
    return {
      id: variant.id,
      color: attrs['Màu sắc'] || attrs['Màu'] || attrs['Color'] || '',
      size: attrs['Kích cỡ'] || attrs['Size'] || '',
      comparePrice: variant.comparePrice ? String(Number(variant.comparePrice)) : '',
      price: variant.price ? String(Number(variant.price)) : '',
      stock: String(variant.stock ?? 0),
      isDefault: variant.isDefault ?? false,
    }
  }

  function bindField<K extends keyof ProductPayload>(key: K, value: ProductPayload[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function addImageByUrl() {
    const url = imageUrlInput.trim()
    if (!url) {
      toast.error('Vui lòng nhập URL ảnh hợp lệ.')
      return
    }

    if (!/^https?:\/\//i.test(url)) {
      toast.error('URL ảnh cần bắt đầu bằng http:// hoặc https://')
      return
    }

    if (gallery.some((img) => img.url === url)) {
      toast.error('Ảnh này đã có trong danh sách.')
      return
    }

    const next = normalizeGallery([
      ...gallery,
      {
        id: crypto.randomUUID(),
        url,
        isDefault: gallery.length === 0,
      },
    ])

    setGallery(next)
    setImageUrlInput('')
    toast.success('Đã thêm ảnh vào gallery')
  }

  function removeImage(imageId: string) {
    const next = normalizeGallery(gallery.filter((img) => img.id !== imageId))
    setGallery(next)
  }

  function setMainImage(imageId: string) {
    const next = gallery.map((img) => ({ ...img, isDefault: img.id === imageId }))
    setGallery(normalizeGallery(next))
  }

  async function handleUploadFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    if (files.length === 0) return

    const allowed = files.filter((file) => file.type.startsWith('image/')).slice(0, 10)
    if (allowed.length === 0) {
      toast.error('Chỉ hỗ trợ upload tệp ảnh.')
      return
    }

    const formData = new FormData()
    allowed.forEach((file) => formData.append('files', file))

    setUploadingImages(true)
    try {
      const response = await api.post<{ urls: string[] }>('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })

      const uploadedItems = (response.data.urls ?? [])
        .filter((url) => !!url)
        .map((url) => ({
          id: crypto.randomUUID(),
          url,
          isDefault: false,
        }))

      const merged = normalizeGallery([
        ...gallery,
        ...uploadedItems.filter((item) => !gallery.some((img) => img.url === item.url)),
      ])

      setGallery(merged)
      toast.success(`Đã upload ${uploadedItems.length} ảnh`)
    } catch {
      toast.error('Upload ảnh thất bại, vui lòng thử lại.')
    } finally {
      setUploadingImages(false)
      event.target.value = ''
    }
  }

  function addVariantRow() {
    setVariants((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        color: '',
        size: '',
        comparePrice: '',
        price: '',
        stock: '0',
        isDefault: prev.length === 0,
      },
    ])
  }

  function setDefaultVariant(index: number) {
    setVariants((prev) =>
      prev.map((item, i) => ({ ...item, isDefault: i === index }))
    )
  }

  function removeVariantRow(index: number) {
    setVariants((prev) => prev.filter((_, i) => i !== index))
  }

  function updateVariantRow(index: number, patch: Partial<VariantFormItem>) {
    setVariants((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  function buildVariantsPayload(): VariantPayload[] | null {
    if (variants.length === 0) return []

    const payload: VariantPayload[] = []

    for (const [idx, variant] of variants.entries()) {
      const color = variant.color.trim()
      const size = variant.size.trim()
      const comparePrice = variant.comparePrice.trim() ? Number(variant.comparePrice) : undefined
      const stock = Number(variant.stock)
      const price = variant.price.trim() ? Number(variant.price) : undefined

      if (!color || !size) {
        toast.error(`Biến thể #${idx + 1} cần nhập đủ Màu sắc và Kích cỡ.`)
        return null
      }

      if (!Number.isFinite(stock) || stock < 0) {
        toast.error(`Tồn kho của biến thể #${idx + 1} không hợp lệ.`)
        return null
      }

      if (comparePrice !== undefined && (!Number.isFinite(comparePrice) || comparePrice < 0)) {
        toast.error(`Giá gốc của biến thể #${idx + 1} không hợp lệ.`)
        return null
      }

      if (price !== undefined && (!Number.isFinite(price) || price < 0)) {
        toast.error(`Giá của biến thể #${idx + 1} không hợp lệ.`)
        return null
      }

      if (comparePrice !== undefined && price !== undefined && comparePrice < price) {
        toast.error(`Giá gốc của biến thể #${idx + 1} phải lớn hơn hoặc bằng giá bán biến thể.`)
        return null
      }

      payload.push({
        attributes: {
          'Màu sắc': color,
          'Kích cỡ': size,
        },
        price,
        comparePrice,
        stock,
        isDefault: variant.isDefault,
      })
    }

    if (payload.length > 0 && !payload.some((v) => v.isDefault)) {
      payload[0].isDefault = true
    }

    return payload
  }

  function resolveVariantDisplayPrice(variant: VariantPayload): number | null {
    if (variant.price !== undefined && Number.isFinite(variant.price) && variant.price > 0) {
      return variant.price
    }

    if (
      variant.comparePrice !== undefined &&
      Number.isFinite(variant.comparePrice) &&
      variant.comparePrice > 0
    ) {
      return variant.comparePrice
    }

    return null
  }

  const hasVariants = variants.length > 0
  const variantTotalStock = useMemo(
    () => variants.reduce((sum, item) => sum + Math.max(0, Number(item.stock) || 0), 0),
    [variants],
  )
  const defaultVariantDraft = useMemo(() => {
    if (variants.length === 0) return null
    return variants.find((variant) => variant.isDefault) ?? variants[0]
  }, [variants])

  const derivedBasePrice = useMemo(() => {
    if (!defaultVariantDraft) return form.price

    const variantPrice = defaultVariantDraft.price.trim() ? Number(defaultVariantDraft.price) : null
    const variantComparePrice = defaultVariantDraft.comparePrice.trim()
      ? Number(defaultVariantDraft.comparePrice)
      : null

    if (variantPrice !== null && Number.isFinite(variantPrice) && variantPrice > 0) return variantPrice
    if (variantComparePrice !== null && Number.isFinite(variantComparePrice) && variantComparePrice > 0)
      return variantComparePrice

    return form.price
  }, [defaultVariantDraft, form.price])

  const derivedBaseComparePrice = useMemo(() => {
    if (!defaultVariantDraft) return form.comparePrice

    const variantPrice = defaultVariantDraft.price.trim() ? Number(defaultVariantDraft.price) : null
    const variantComparePrice = defaultVariantDraft.comparePrice.trim()
      ? Number(defaultVariantDraft.comparePrice)
      : null

    if (
      variantPrice !== null &&
      variantComparePrice !== null &&
      Number.isFinite(variantPrice) &&
      Number.isFinite(variantComparePrice) &&
      variantComparePrice >= variantPrice
    ) {
      return variantComparePrice
    }

    return undefined
  }, [defaultVariantDraft, form.comparePrice])

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)

    try {
      const variantsPayload = buildVariantsPayload()
      if (variantsPayload === null) {
        setLoading(false)
        return
      }

      const totalStockFromVariants = variantsPayload.length
        ? variantsPayload.reduce((sum, item) => sum + item.stock, 0)
        : form.stock

      const normalizedGallery = normalizeGallery(gallery)
      const imagesPayload = normalizedGallery.map((img, index) => ({
        url: img.url,
        isDefault: img.isDefault,
        sortOrder: index,
      }))
      const mainImage = normalizedGallery.find((img) => img.isDefault)?.url ?? normalizedGallery[0]?.url ?? ''

      const payload: ProductPayload = {
        ...form,
        imageUrl: mainImage || form.imageUrl,
        images: imagesPayload,
        stock: totalStockFromVariants,
        variants: variantsPayload,
      }

      if (variantsPayload.length > 0) {
        const defaultVariant = variantsPayload.find((variant) => variant.isDefault) ?? variantsPayload[0]
        const defaultVariantDisplayPrice = resolveVariantDisplayPrice(defaultVariant)

        if (defaultVariantDisplayPrice === null) {
          toast.error('Biến thể mặc định cần có Giá bán hoặc Giá gốc để làm giá hiển thị.')
          setLoading(false)
          return
        }

        payload.price = defaultVariantDisplayPrice

        if (
          defaultVariant.price !== undefined &&
          defaultVariant.comparePrice !== undefined &&
          defaultVariant.comparePrice >= defaultVariant.price
        ) {
          payload.comparePrice = defaultVariant.comparePrice
        } else {
          payload.comparePrice = undefined
        }
      }

      if (isEditing) {
        await api.patch(`/products/${id}`, payload)
        toast.success('Cập nhật sản phẩm thành công!')
      } else {
        await api.post('/products', payload)
        toast.success('Đã tạo sản phẩm mới!')
      }
      navigate('/admin/products')
    } catch {
      toast.error('Lưu thất bại. Kiểm tra lại thông tin.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="mx-auto max-w-[1400px] space-y-6 pb-12">
      <div className="flex items-center gap-4">
         <Link to="/admin/products" className="text-gray-400 hover:text-[var(--brand)] transition p-2 bg-white rounded-full shadow-sm border border-gray-100">
           <ArrowLeft size={20} />
         </Link>
         <div>
           <h2 className="text-2xl font-bold text-gray-900">{isEditing ? 'Chỉnh sửa sản phẩm' : 'Đăng sản phẩm mới'}</h2>
           <p className="text-sm text-gray-500 mt-1">
             {isEditing ? `ID: ${id}` : 'Nhập đầy đủ thông tin để sản phẩm xuất hiện trên storefront'}
           </p>
         </div>
      </div>

      <form onSubmit={onSubmit} className="grid grid-cols-1 gap-6 md:grid-cols-12">
        
        {/* Left Column: Basic Info */}
        <div className="space-y-6 md:col-span-8">
          <div className="surface-card rounded-2xl p-6 shadow-sm border border-gray-100 space-y-5">
             <h3 className="text-lg font-semibold border-b border-gray-50 pb-3">Thông tin cơ bản</h3>
             
             <div>
               <label className="block text-sm font-medium text-gray-700 mb-1">Tên sản phẩm <span className="text-red-500">*</span></label>
               <input
                 value={form.name}
                 onChange={(e) => bindField('name', e.target.value)}
                 className="w-full rounded-xl border border-gray-300 px-4 py-2.5 focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] outline-none transition"
                 required
                 placeholder="VD: Áo Thun Polo Nam Basic"
               />
             </div>

             <div className="grid grid-cols-2 gap-4">
               <div>
                 <label className="block text-sm font-medium text-gray-700 mb-1">Slug URL <span className="text-red-500">*</span></label>
                 <input
                   value={form.slug}
                   onChange={(e) => bindField('slug', e.target.value)}
                   className="w-full rounded-xl border border-gray-300 px-4 py-2.5 focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] outline-none transition"
                   required
                   placeholder="ao-thun-polo-nam-basic"
                 />
               </div>
               <div>
                 <label className="block text-sm font-medium text-gray-700 mb-1">Danh mục <span className="text-red-500">*</span></label>
                 <select
                   value={form.category}
                   onChange={(e) => bindField('category', e.target.value)}
                   className="w-full rounded-xl border border-gray-300 px-4 py-2.5 focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] outline-none transition bg-white"
                   required
                 >
                    {categories.length === 0 ? (
                      <option value={form.category}>{form.category}</option>
                    ) : (
                      categories.map((category) => (
                        <option key={category.id} value={category.name}>
                          {category.name}
                        </option>
                      ))
                    )}
                 </select>
               </div>
             </div>

             <div>
               <label className="block text-sm font-medium text-gray-700 mb-1">Mô tả chi tiết</label>
               <textarea
                 value={form.description}
                 onChange={(e) => bindField('description', e.target.value)}
                 className="w-full rounded-xl border border-gray-300 px-4 py-3 focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] outline-none transition"
                 rows={6}
                 placeholder="Cung cấp thông tin chất liệu, form dáng, cách bảo quản..."
               />
             </div>

             <div className="border-t border-gray-100 pt-5 space-y-4">
               <div className="flex items-center justify-between">
                 <div>
                   <h4 className="text-sm font-semibold text-gray-800">Biến thể thuộc tính</h4>
                   <p className="text-xs text-gray-500 mt-1">Thêm các biến thể theo Màu sắc và Kích cỡ. Tồn kho tổng sẽ tự tính theo biến thể.</p>
                 </div>
                 <button
                   type="button"
                   onClick={addVariantRow}
                   className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:border-[var(--brand)] hover:text-[var(--brand)]"
                 >
                   <Plus size={14} /> Thêm biến thể
                 </button>
               </div>

               {variants.length === 0 ? (
                 <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-500">
                   Chưa có biến thể. Bạn có thể tạo sản phẩm đơn hoặc thêm biến thể ở nút bên trên.
                 </div>
               ) : (
                 <div className="space-y-3">
                   {variants.map((variant, index) => (
                     <div key={variant.id} className="rounded-xl border border-gray-200 bg-gray-50/60 p-3">
                       <div className="mb-3 flex items-center justify-between">
                         <div className="flex items-center gap-4">
                           <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Biến thể #{index + 1}</p>
                           <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer text-gray-700 hover:text-[var(--brand)]">
                             <input 
                               type="radio" 
                               name="defaultVariant" 
                               checked={variant.isDefault} 
                               onChange={() => setDefaultVariant(index)} 
                               className="accent-[var(--brand)]" 
                             />
                             Chọn làm mặc định
                           </label>
                         </div>
                         <button
                           type="button"
                           onClick={() => removeVariantRow(index)}
                           className="inline-flex items-center gap-1 text-xs font-medium text-red-500 hover:text-red-600"
                         >
                           <Trash2 size={12} /> Xóa
                         </button>
                       </div>
                       <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
                         <div>
                           <label className="mb-1 block text-xs font-medium text-gray-600">Màu sắc</label>
                           <input
                             value={variant.color}
                             onChange={(e) => updateVariantRow(index, { color: e.target.value })}
                             placeholder="Trắng kem"
                             className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[var(--brand)]"
                           />
                         </div>
                         <div>
                           <label className="mb-1 block text-xs font-medium text-gray-600">Kích cỡ</label>
                           <input
                             value={variant.size}
                             onChange={(e) => updateVariantRow(index, { size: e.target.value })}
                             placeholder="S / M / L"
                             className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[var(--brand)]"
                           />
                         </div>
                         <div>
                           <label className="mb-1 block text-xs font-medium text-gray-600">Giá gốc biến thể</label>
                           <input
                             type="number"
                             min={0}
                             value={variant.comparePrice}
                             onChange={(e) => updateVariantRow(index, { comparePrice: e.target.value })}
                             placeholder="Ví dụ: 709000"
                             className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[var(--brand)]"
                           />
                         </div>
                         <div>
                           <label className="mb-1 block text-xs font-medium text-gray-600">Giá bán biến thể</label>
                           <input
                             type="number"
                             min={0}
                             value={variant.price}
                             onChange={(e) => updateVariantRow(index, { price: e.target.value })}
                             placeholder="Để trống = giá bán chung"
                             className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[var(--brand)]"
                           />
                         </div>
                         <div>
                           <label className="mb-1 block text-xs font-medium text-gray-600">Số lượng kho</label>
                           <input
                             type="number"
                             min={0}
                             value={variant.stock}
                             onChange={(e) => updateVariantRow(index, { stock: e.target.value })}
                             placeholder="Kho"
                             className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[var(--brand)]"
                           />
                         </div>
                       </div>
                     </div>
                   ))}
                 </div>
               )}
             </div>
          </div>
        </div>

        {/* Right Column: Pricing, Media, Status */}
        <div className="space-y-6 md:col-span-4">
          <div className="surface-card rounded-2xl p-6 shadow-sm border border-gray-100 space-y-5">
             <h3 className="text-lg font-semibold border-b border-gray-50 pb-3">Giá & Tồn kho</h3>
             
             <div>
               <label className="block text-sm font-medium text-gray-700 mb-1">Giá gốc (VND)</label>
               <input
                 type="number"
                 min={0}
                 value={hasVariants ? (derivedBaseComparePrice ?? '') : (form.comparePrice ?? '')}
                 onChange={(e) => bindField('comparePrice', e.target.value ? Number(e.target.value) : undefined)}
                 disabled={hasVariants}
                 className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-right font-mono focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] outline-none transition"
                 placeholder="Ví dụ: 709000"
               />
               {hasVariants && (
                 <p className="mt-1 text-xs text-gray-500">Tự động lấy theo biến thể mặc định.</p>
               )}
             </div>

             <div>
               <label className="block text-sm font-medium text-gray-700 mb-1">
                 Giá bán (VND) {hasVariants ? '' : <span className="text-red-500">*</span>}
               </label>
               <input
                 type="number"
                 min={0}
                 value={hasVariants ? derivedBasePrice || '' : form.price || ''}
                 onChange={(e) => bindField('price', Number(e.target.value))}
                 disabled={hasVariants}
                 className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-right font-mono focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] outline-none transition"
                 required={!hasVariants}
               />
               {hasVariants && (
                 <p className="mt-1 text-xs text-gray-500">Tự động lấy theo biến thể mặc định.</p>
               )}
             </div>

             <div>
               <label className="block text-sm font-medium text-gray-700 mb-1">Số lượng kho <span className="text-red-500">*</span></label>
               <input
                 type="number"
                 value={hasVariants ? variantTotalStock : form.stock || ''}
                 onChange={(e) => bindField('stock', Number(e.target.value))}
                 disabled={hasVariants}
                 className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-right focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] outline-none transition disabled:bg-gray-100 disabled:text-gray-500"
                 required
               />
               {hasVariants && (
                 <p className="mt-1 text-xs text-gray-500">Tự tính theo tổng kho của các biến thể, không thể sửa trực tiếp.</p>
               )}
             </div>
          </div>

          <div className="surface-card rounded-2xl p-6 shadow-sm border border-gray-100 space-y-5">
             <h3 className="text-lg font-semibold border-b border-gray-50 pb-3">Hình ảnh & Thuộc tính</h3>
             
             <div>
               <label className="mb-1 block text-sm font-medium text-gray-700">Thêm ảnh bằng URL</label>
               <div className="mb-3 flex gap-2">
                 <input
                   value={imageUrlInput}
                   onChange={(e) => setImageUrlInput(e.target.value)}
                   className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none transition focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)]"
                   placeholder="https://..."
                 />
                 <button
                   type="button"
                   onClick={addImageByUrl}
                   className="rounded-xl border border-gray-300 px-3 text-sm font-semibold text-gray-700 transition hover:border-[var(--brand)] hover:text-[var(--brand)]"
                 >
                   Thêm
                 </button>
               </div>

               <div className="mb-3 flex items-center justify-between">
                 <p className="text-xs text-gray-500">Upload ảnh</p>
                 <button
                   type="button"
                   disabled={uploadingImages}
                   onClick={() => fileInputRef.current?.click()}
                   className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition hover:border-[var(--brand)] hover:text-[var(--brand)] disabled:opacity-60"
                 >
                   <ImagePlus size={14} /> {uploadingImages ? 'Đang upload...' : 'Upload'}
                 </button>
               </div>

               <input
                 ref={fileInputRef}
                 type="file"
                 accept="image/*"
                 multiple
                 onChange={handleUploadFiles}
                 className="hidden"
               />

               {gallery.length > 0 ? (
                 <div className="grid grid-cols-2 gap-3">
                   {gallery.map((img) => (
                     <div
                       key={img.id}
                       className={`relative overflow-hidden rounded-lg border ${img.isDefault ? 'border-[var(--brand)] ring-1 ring-[var(--brand)]/20' : 'border-gray-200'}`}
                     >
                       <img src={img.url} alt="Preview" className="h-28 w-full object-cover" />
                       <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/45 px-2 py-1">
                         <button
                           type="button"
                           onClick={() => setMainImage(img.id)}
                           className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${img.isDefault ? 'bg-orange-500 text-white' : 'bg-white/90 text-gray-700'}`}
                         >
                           <Star size={10} /> {img.isDefault ? 'Ảnh chính' : 'Chọn chính'}
                         </button>
                         <button
                           type="button"
                           onClick={() => removeImage(img.id)}
                           className="inline-flex rounded bg-white/90 p-1 text-gray-600 hover:text-red-500"
                           aria-label="Xóa ảnh"
                         >
                           <X size={12} />
                         </button>
                       </div>
                     </div>
                   ))}
                 </div>
               ) : (
                 <div className="flex aspect-[4/3] w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-200 bg-gray-50 text-gray-400">
                   <Upload size={24} className="mb-2" />
                   <span className="text-xs">Chưa có ảnh</span>
                 </div>
               )}
             </div>

             <div>
               <label className="block text-sm font-medium text-gray-700 mb-1">Phân loại Giới tính</label>
               <select
                 value={form.gender}
                 onChange={(e) => bindField('gender', e.target.value)}
                 className="w-full rounded-xl border border-gray-300 px-4 py-2.5 focus:border-[var(--brand)] focus:ring-1 focus:ring-[var(--brand)] outline-none transition bg-white"
               >
                  <option value="unisex">Unisex</option>
                  <option value="men">Nam</option>
                  <option value="women">Nữ</option>
               </select>
             </div>

             <label className="flex items-center gap-3 p-3 rounded-xl border border-gray-200 bg-gray-50 cursor-pointer hover:bg-orange-50 hover:border-orange-200 transition">
               <input
                 type="checkbox"
                 checked={!!form.isActive}
                 onChange={(e) => bindField('isActive', e.target.checked)}
                 className="w-5 h-5 accent-[var(--brand)]"
               />
               <span className="font-medium text-gray-800 text-sm">Cho phép hiển thị SP</span>
             </label>
          </div>
        </div>

        {/* Action Bar Bottom */}
        <div className="mt-4 flex justify-end gap-4 border-t border-gray-200 pt-6 md:col-span-12">
           <button
             type="button"
             onClick={() => navigate('/admin/products')}
             className="px-6 py-2.5 rounded-xl font-bold text-gray-700 hover:bg-gray-100 transition"
           >
             Hủy bỏ
           </button>
           <button
             type="submit"
             disabled={loading}
             className="flex items-center gap-2 px-8 py-2.5 rounded-xl bg-gray-900 text-white font-bold hover:bg-gray-800 transition shadow-md disabled:opacity-70"
           >
             <Save size={18} />
             {loading ? 'Đang lưu...' : 'LƯU SẢN PHẨM'}
           </button>
        </div>

      </form>
    </section>
  )
}
