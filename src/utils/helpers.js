import jwt from 'jsonwebtoken'

export const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  })
}

export const verifyToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET)
}

export const buildListingQuery = (filters) => {
  let query = supabase
    .from('vw_listings_published')
    .select('*', { count: 'exact' })

  if (filters.brand_id) query = query.eq('brand_id', filters.brand_id)
  if (filters.model_id) query = query.eq('product_model_id', filters.model_id)
  if (filters.min_price) query = query.gte('price_amount', filters.min_price)
  if (filters.max_price) query = query.lte('price_amount', filters.max_price)
  if (filters.year_from) query = query.gte('year', filters.year_from)
  if (filters.year_to) query = query.lte('year', filters.year_to)
  if (filters.transmission) query = query.eq('transmission', filters.transmission)
  if (filters.fuel_type) query = query.eq('fuel_type', filters.fuel_type)
  if (filters.condition) query = query.eq('condition', filters.condition)
  if (filters.city) query = query.ilike('city', `%${filters.city}%`)
  if (filters.q) {
    query = query.or(`title.ilike.%${filters.q}%,brand_name.ilike.%${filters.q}%,model_name.ilike.%${filters.q}%`)
  }

  return query
}
