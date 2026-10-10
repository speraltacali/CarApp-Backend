import { supabase } from '../config/supabase.js'
import { createListingSchema, updateListingSchema, searchSchema } from '../utils/validators.js'

const ITEMS_PER_PAGE = 12
const MAX_PUBLISHED_LISTINGS = 10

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

    res.json({
      listings: data || [],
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
      .select('category_id, brand_id, product_model_id')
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

    // Verificar ownership
    const { data: existing } = await supabase
      .from('listings')
      .select('owner_user_id')
      .eq('id', id)
      .single()

    if (!existing) return res.status(404).json({ error: 'Listing not found' })
    if (existing.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only edit your own listings' })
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

    const { data: existing } = await supabase
      .from('listings')
      .select('owner_user_id')
      .eq('id', id)
      .single()

    if (!existing) return res.status(404).json({ error: 'Listing not found' })
    if (existing.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own listings' })
    }

    // Soft delete
    const { error } = await supabase
      .from('listings')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id)

    if (error) throw error

    res.json({ message: 'Listing deleted' })
  } catch (err) {
    next(err)
  }
}

export const getMyListings = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('vw_listings_published')
      .select('*')
      .eq('owner_user_id', req.user.id)
      .order('published_at', { ascending: false })

    if (error) throw error

    res.json({ listings: data || [] })
  } catch (err) {
    next(err)
  }
}

export const getMyListingViews = async (req, res, next) => {
  try {
    const { data: listings, error: listingsError } = await supabase
      .from('listings')
      .select('id, title')
      .eq('owner_user_id', req.user.id)
      .eq('status', 'published')
      .is('deleted_at', null)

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
