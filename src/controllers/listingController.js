import { supabase } from '../config/supabase.js'
import { createListingSchema, listingStatusSchema, updateListingSchema, searchSchema } from '../utils/validators.js'

const ITEMS_PER_PAGE = 12
const MAX_PUBLISHED_LISTINGS = 10
const FILTER_OPTIONS_PAGE_SIZE = 1000
const canManageListing = (user, ownerUserId) =>
  user.role === 'admin' || ownerUserId === user.id

const brandMatchesCategory = async (brandId, categoryId) => {
  if (!brandId) return true

  const { data: brand, error } = await supabase
    .from('brands')
    .select('category_id')
    .eq('id', brandId)
    .is('deleted_at', null)
    .maybeSingle()

  if (error) throw error
  return brand?.category_id === categoryId
}

export const getListings = async (req, res, next) => {
  try {
    const filters = searchSchema.parse(req.query)
    const offset = (filters.page - 1) * filters.limit

    let query = supabase
      .from('vw_listings_published')
      .select('*', { count: 'exact' })

    // Aplicar filtros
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

    // Sorting
    const sortField = filters.sort_by
    const ascending = filters.sort_order === 'asc'
    query = query.order(sortField, { ascending })

    // Pagination
    query = query.range(offset, offset + filters.limit - 1)

    const { data, error, count } = await query

    if (error) throw error

    const listings = data || []
    let listingsWithPromotion = listings
    if (listings.length > 0) {
      const { data: listingDetails, error: detailsError } = await supabase
        .from('listings')
        .select('id, currency, payment_type, is_promotion')
        .in('id', listings.map((listing) => listing.id))

      if (detailsError) throw detailsError
      const detailsById = new Map(listingDetails.map((details) => [details.id, details]))
      listingsWithPromotion = listings.map((listing) => ({
        ...listing,
        ...detailsById.get(listing.id)
      }))
    }

    res.json({
      listings: listingsWithPromotion,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / filters.limit)
      }
    })
  } catch (err) {
    next(err)
  }
}

export const getListingFilterOptions = async (req, res, next) => {
  try {
    const publishedListings = []

    for (let offset = 0; ; offset += FILTER_OPTIONS_PAGE_SIZE) {
      const { data, error } = await supabase
        .from('vw_listings_published')
        .select('brand_id, brand_name, product_model_id, model_name, transmission, fuel_type, condition')
        .order('id', { ascending: true })
        .range(offset, offset + FILTER_OPTIONS_PAGE_SIZE - 1)

      if (error) throw error
      publishedListings.push(...(data || []))
      if (!data || data.length < FILTER_OPTIONS_PAGE_SIZE) break
    }

    const brandsById = new Map()
    const modelsById = new Map()
    for (const listing of publishedListings) {
      if (listing.brand_id && listing.brand_name) {
        brandsById.set(listing.brand_id, { id: listing.brand_id, name: listing.brand_name })
      }
      if (listing.product_model_id && listing.model_name) {
        modelsById.set(listing.product_model_id, {
          id: listing.product_model_id,
          name: listing.model_name,
          brand_id: listing.brand_id
        })
      }
    }

    const uniqueValues = (field) => [...new Set(
      publishedListings
        .map((listing) => listing[field])
        .filter((value) => typeof value === 'string' && value.trim())
    )].sort((a, b) => a.localeCompare(b))

    res.json({
      brands: [...brandsById.values()].sort((a, b) => a.name.localeCompare(b.name)),
      models: [...modelsById.values()].sort((a, b) => a.name.localeCompare(b.name)),
      transmissions: uniqueValues('transmission'),
      fuelTypes: uniqueValues('fuel_type'),
      conditions: uniqueValues('condition')
    })
  } catch (err) {
    next(err)
  }
}

export const getListingById = async (req, res, next) => {
  try {
    const { id } = req.params

    const { data, error } = await supabase
      .from('vw_listings_published')
      .select('*')
      .eq('id', id)
      .single()

    if (error) throw error
    if (!data) return res.status(404).json({ error: 'Listing not found' })

    const { data: listingIds, error: idsError } = await supabase
      .from('listings')
      .select('category_id, brand_id, product_model_id, currency, payment_type, is_promotion')
      .eq('id', id)
      .single()

    if (idsError) throw idsError

    const { data: media, error: mediaError } = await supabase
      .from('listing_media')
      .select('id, url, sort_order, is_primary')
      .eq('listing_id', id)
      .order('sort_order', { ascending: true })

    if (mediaError) throw mediaError

    const listingWithIds = { ...data, ...listingIds, media: media || [] }

    // Registrar vista
    await supabase.rpc('track_listing_view', {
      p_listing_id: id,
      p_viewer_user_id: req.user?.id || null,
      p_viewer_ip: req.ip,
      p_user_agent: req.headers['user-agent'],
      p_source: 'api'
    })

    res.json(listingWithIds)
  } catch (err) {
    next(err)
  }
}

export const createListing = async (req, res, next) => {
  try {
    const listingData = createListingSchema.parse(req.body)

    if (!await brandMatchesCategory(listingData.brand_id, listingData.category_id)) {
      return res.status(400).json({ error: 'La marca seleccionada no pertenece a la categoría elegida.' })
    }

    // Validación de negocio: máximo 3 autos publicados por usuario
    const { count: userListings } = await supabase
      .from('listings')
      .select('*', { count: 'exact', head: true })
      .eq('owner_user_id', req.user.id)
      .eq('status', 'published')
      .is('deleted_at', null)

    if (userListings >= MAX_PUBLISHED_LISTINGS) {
      return res.status(403).json({ error: 'You can only have 10 published listings' })
    }

    const { data, error } = await supabase
      .from('listings')
      .insert({
        ...listingData,
        owner_user_id: req.user.id,
        status: 'published',
        inventory_status: 'available',
        published_at: new Date().toISOString()
      })
      .select()
      .single()

    if (error) throw error

    res.status(201).json({ message: 'Listing created', listing: data })
  } catch (err) {
    next(err)
  }
}

export const updateListing = async (req, res, next) => {
  try {
    const { id } = req.params
    const updates = updateListingSchema.parse(req.body)

    const { data: existing, error: lookupError } = await supabase
      .from('listings')
      .select('owner_user_id, category_id, brand_id')
      .eq('id', id)
      .maybeSingle()

    if (lookupError) throw lookupError
    if (!existing) return res.status(404).json({ error: 'Listing not found' })
    if (!canManageListing(req.user, existing.owner_user_id)) {
      return res.status(403).json({ error: 'No tienes permiso para modificar esta publicación.' })
    }
    if (updates.category_id || Object.hasOwn(updates, 'brand_id')) {
      const categoryId = updates.category_id || existing.category_id
      const brandId = Object.hasOwn(updates, 'brand_id') ? updates.brand_id : existing.brand_id
      if (!await brandMatchesCategory(brandId, categoryId)) {
        return res.status(400).json({ error: 'La marca seleccionada no pertenece a la categoría elegida.' })
      }
    }

    const { data, error } = await supabase
      .from('listings')
      .update(updates)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    res.json({ message: 'Listing updated', listing: data })
  } catch (err) {
    next(err)
  }
}

export const deleteListing = async (req, res, next) => {
  try {
    const { id } = req.params

    const { data: existing, error: lookupError } = await supabase
      .from('listings')
      .select('id, owner_user_id, status, deleted_at, deleted_previous_status')
      .eq('id', id)
      .maybeSingle()

    if (lookupError) throw lookupError
    if (!existing) return res.status(404).json({ error: 'Listing not found' })
    if (!canManageListing(req.user, existing.owner_user_id)) {
      return res.status(403).json({ error: 'No tienes permiso para eliminar esta publicación.' })
    }

    const previousStatus = existing.status === 'deleted'
      ? existing.deleted_previous_status || 'draft'
      : existing.status
    const { data: deletedListing, error } = await supabase
      .from('listings')
      .update({
        status: 'deleted',
        deleted_previous_status: previousStatus,
        deleted_at: existing.deleted_at || new Date().toISOString()
      })
      .eq('id', id)
      .select('id, status, inventory_status, deleted_at')
      .maybeSingle()

    if (error) throw error
    if (!deletedListing) return res.status(404).json({ error: 'Listing not found' })

    res.json({ message: 'Listing deleted', listing: deletedListing })
  } catch (err) {
    next(err)
  }
}

export const updateListingStatus = async (req, res, next) => {
  try {
    const { id } = req.params
    const { status } = listingStatusSchema.parse(req.body)
    const { data: existing, error: lookupError } = await supabase
      .from('listings')
      .select('id, owner_user_id, status, inventory_status, deleted_at')
      .eq('id', id)
      .maybeSingle()

    if (lookupError) throw lookupError
    if (!existing) return res.status(404).json({ error: 'Listing not found' })
    if (!canManageListing(req.user, existing.owner_user_id)) {
      return res.status(403).json({ error: 'No tienes permiso para modificar esta publicación.' })
    }
    if (existing.deleted_at) {
      return res.status(409).json({ error: 'Restore this listing before changing its status.' })
    }

    if (status === 'published' && (existing.status !== 'published' || existing.inventory_status !== 'available')) {
      const { count, error } = await supabase
        .from('listings')
        .select('id', { count: 'exact', head: true })
        .eq('owner_user_id', existing.owner_user_id)
        .eq('status', 'published')
        .eq('inventory_status', 'available')
        .is('deleted_at', null)

      if (error) throw error
      if (count >= MAX_PUBLISHED_LISTINGS) {
        return res.status(403).json({ error: 'You can only have 10 published listings' })
      }
    }

    const updates = status === 'published'
      ? { status: 'published', inventory_status: 'available' }
      : { status: 'draft', inventory_status: status }
    const { data: listing, error } = await supabase
      .from('listings')
      .update(updates)
      .eq('id', id)
      .select('id, status, inventory_status, deleted_at')
      .maybeSingle()

    if (error) throw error
    if (!listing) return res.status(404).json({ error: 'Listing not found' })
    res.json({ listing })
  } catch (err) {
    next(err)
  }
}

export const restoreListing = async (req, res, next) => {
  try {
    const { id } = req.params
    const { data: existing, error: lookupError } = await supabase
      .from('listings')
      .select('id, owner_user_id, status, deleted_previous_status')
      .eq('id', id)
      .maybeSingle()

    if (lookupError) throw lookupError
    if (!existing) return res.status(404).json({ error: 'Listing not found' })
    if (!canManageListing(req.user, existing.owner_user_id)) {
      return res.status(403).json({ error: 'No tienes permiso para recuperar esta publicación.' })
    }

    const restoredStatus = existing.status === 'deleted'
      ? existing.deleted_previous_status || 'draft'
      : existing.status
    const { data: listing, error } = await supabase
      .from('listings')
      .update({
        status: restoredStatus,
        deleted_previous_status: null,
        deleted_at: null
      })
      .eq('id', id)
      .select('id, status, inventory_status, deleted_at')
      .maybeSingle()

    if (error) throw error
    if (!listing) return res.status(404).json({ error: 'Listing not found' })
    res.json({ listing })
  } catch (err) {
    next(err)
  }
}

export const getMyListings = async (req, res, next) => {
  try {
    let query = supabase
      .from('listings')
      .select('id, title, price_amount, city, status, inventory_status, deleted_at, published_at')
      .order('published_at', { ascending: false })

    if (req.user.role !== 'admin') query = query.eq('owner_user_id', req.user.id)

    const { data: listings, error } = await query

    if (error) throw error

    if (!listings?.length) return res.json({ listings: [] })

    const { data: media, error: mediaError } = await supabase
      .from('listing_media')
      .select('listing_id, url, is_primary, sort_order')
      .in('listing_id', listings.map((listing) => listing.id))
      .order('sort_order', { ascending: true })

    if (mediaError) throw mediaError

    const mediaByListing = new Map()
    for (const image of media || []) {
      const listingImages = mediaByListing.get(image.listing_id) || []
      listingImages.push(image)
      mediaByListing.set(image.listing_id, listingImages)
    }

    res.json({
      listings: listings.map((listing) => {
        const images = mediaByListing.get(listing.id) || []
        return {
          ...listing,
          primary_image: images.find((image) => image.is_primary)?.url || images[0]?.url || null
        }
      })
    })
  } catch (err) {
    next(err)
  }
}

export const getMyListingViews = async (req, res, next) => {
  try {
    let query = supabase
      .from('listings')
      .select('id, title')
      .eq('status', 'published')
      .is('deleted_at', null)

    if (req.user.role !== 'admin') query = query.eq('owner_user_id', req.user.id)

    const { data: listings, error: listingsError } = await query

    if (listingsError) throw listingsError

    if (!listings?.length) {
      return res.json({ totalViews: 0, viewsByListing: [], listingLimit: MAX_PUBLISHED_LISTINGS })
    }

    const viewsByListing = await Promise.all(listings.map(async (listing) => {
      const { count, error } = await supabase
        .from('listing_views')
        .select('*', { count: 'exact', head: true })
        .eq('listing_id', listing.id)

      if (error) throw error
      return { ...listing, views: count || 0 }
    }))

    viewsByListing.sort((a, b) => b.views - a.views)
    const totalViews = viewsByListing.reduce((total, listing) => total + listing.views, 0)

    res.json({
      totalViews,
      viewsByListing,
      listingLimit: MAX_PUBLISHED_LISTINGS
    })
  } catch (err) {
    next(err)
  }
}

export const searchListings = async (req, res, next) => {
  try {
    const { q, limit = 10 } = req.query
    if (!q || q.length < 2) {
      return res.json({ results: [] })
    }

    const { data, error } = await supabase
      .rpc('search_listings', { p_query: q, p_limit: parseInt(limit) })

    if (error) throw error

    res.json({ results: data || [] })
  } catch (err) {
    next(err)
  }
}
