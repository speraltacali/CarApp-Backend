import { z } from 'zod'
import { supabase } from '../config/supabase.js'
import { inquirySchema, inquiryStatusSchema } from '../utils/validators.js'

export const createInquiry = async (req, res, next) => {
  try {
    const inquiryData = inquirySchema.parse(req.body)

    // Validación: no puedes contactarte a ti mismo
    const { data: listing } = await supabase
      .from('listings')
      .select('owner_user_id')
      .eq('id', inquiryData.listing_id)
      .single()

    if (listing?.owner_user_id === req.user?.id) {
      return res.status(400).json({ error: 'You cannot inquire about your own listing' })
    }

    const { data, error } = await supabase
      .from('inquiries')
      .insert({
        ...inquiryData,
        sender_user_id: req.user?.id || null
      })
      .select()
      .single()

    if (error) throw error

    res.status(201).json({ message: 'Inquiry sent successfully', inquiry: data })
  } catch (err) {
    next(err)
  }
}

export const getMyInquiries = async (req, res, next) => {
  try {
    // Inquiries recibidos (para mis listings)
    let query = supabase
      .from('inquiries')
      .select(`
        *,
        listings!inner(title, price_amount, owner_user_id)
      `)
      .order('created_at', { ascending: false })

    if (req.user.role !== 'admin') query = query.eq('listings.owner_user_id', req.user.id)

    const { data: received, error: err1 } = await query

    if (err1) throw err1

    res.json({ received: received || [] })
  } catch (err) {
    next(err)
  }
}

export const updateInquiryStatus = async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id)
    const { status } = inquiryStatusSchema.parse(req.body)
    const { data: inquiry, error: lookupError } = await supabase
      .from('inquiries')
      .select('id, listing_id')
      .eq('id', id)
      .maybeSingle()

    if (lookupError) throw lookupError
    if (!inquiry) return res.status(404).json({ error: 'Inquiry not found' })

    const { data: listing, error: listingError } = await supabase
      .from('listings')
      .select('owner_user_id')
      .eq('id', inquiry.listing_id)
      .maybeSingle()

    if (listingError) throw listingError
    if (!listing) return res.status(404).json({ error: 'Listing not found' })
    if (req.user.role !== 'admin' && listing.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'No tienes permiso para modificar esta consulta.' })
    }

    const { data, error } = await supabase
      .from('inquiries')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    res.json({ message: 'Status updated', inquiry: data })
  } catch (err) {
    next(err)
  }
}
