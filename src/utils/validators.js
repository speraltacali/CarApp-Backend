import { z } from 'zod'

// Helper: convierte strings vacíos a undefined
const emptyToUndefined = (val) => val === '' || val === null || val === undefined ? undefined : val

export const loginSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(6, 'Password must be at least 6 characters')
})

export const registerSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  displayName: z.string().min(2, 'Name must be at least 2 characters').max(100)
})

export const createListingSchema = z.object({
  category_id: z.string().uuid(),
  brand_id: z.string().uuid().optional().nullable(),
  product_model_id: z.string().uuid().optional().nullable(),
  title: z.string().min(5).max(200),
  description: z.string().max(5000).optional().nullable(),
  price_amount: z.number().min(0),
  currency: z.string().default('USD'),
  is_negotiable: z.boolean().default(false),
  year: z.number().int().min(1900).max(2100).optional().nullable(),
  condition: z.enum(['new', 'used', 'certified']),
  transmission: z.enum(['automatic', 'manual', 'cvt', 'semi-automatic']).optional().nullable(),
  fuel_type: z.enum(['petrol', 'diesel', 'hybrid', 'electric', 'lpg']).optional().nullable(),
  engine_cc: z.number().int().positive().optional().nullable(),
  horsepower: z.number().int().positive().optional().nullable(),
  doors: z.number().int().min(2).max(5).optional().nullable(),
  color: z.string().max(50).optional().nullable(),
  mileage_km: z.number().int().min(0).optional().nullable(),
  vin: z.string().max(50).optional().nullable(),
  city: z.string().min(1).max(100),
  region: z.string().max(100).optional().nullable(),
  country: z.string().max(100).default('USA'),
  attributes: z.record(z.any()).default({})
})

export const updateListingSchema = createListingSchema.partial()

export const inquirySchema = z.object({
  listing_id: z.string().uuid(),
  sender_name: z.string().min(2).max(100),
  sender_email: z.string().email(),
  sender_phone: z.string().max(50).optional().nullable(),
  message: z.string().min(10).max(2000)
})

export const searchSchema = z.object({
  q: z.preprocess(emptyToUndefined, z.string().optional()),
  brand_id: z.preprocess(emptyToUndefined, z.string().uuid().optional()),
  model_id: z.preprocess(emptyToUndefined, z.string().uuid().optional()),
  min_price: z.preprocess(emptyToUndefined, z.coerce.number().optional()),
  max_price: z.preprocess(emptyToUndefined, z.coerce.number().optional()),
  year_from: z.preprocess(emptyToUndefined, z.coerce.number().optional()),
  year_to: z.preprocess(emptyToUndefined, z.coerce.number().optional()),
  transmission: z.preprocess(emptyToUndefined, z.string().optional()),
  fuel_type: z.preprocess(emptyToUndefined, z.string().optional()),
  condition: z.preprocess(emptyToUndefined, z.string().optional()),
  city: z.preprocess(emptyToUndefined, z.string().optional()),
  sort_by: z.enum(['published_at', 'price_amount', 'year', 'avg_rating']).default('published_at'),
  sort_order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(50).default(12)
})