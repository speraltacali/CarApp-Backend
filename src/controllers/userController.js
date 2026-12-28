import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { supabase } from '../config/supabase.js'
import { createStaffUserSchema, staffUserStatusSchema } from '../utils/validators.js'

const createTemporaryPassword = () => randomBytes(18).toString('base64url')
const userIdSchema = z.string().uuid()

const getStaffUser = async (id) => {
  const { data: user, error } = await supabase
    .from('users')
    .select('id, role, is_active, deleted_at')
    .eq('id', id)
    .in('role', ['admin', 'member'])
    .maybeSingle()

  if (error) throw error
  return user
}

const hasOtherActiveAdmin = async (excludedUserId) => {
  const { count, error } = await supabase
    .from('users')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'admin')
    .eq('is_active', true)
    .is('deleted_at', null)
    .neq('id', excludedUserId)

  if (error) throw error
  return count > 0
}

export const getStaffUsers = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('id, email, display_name, role, must_change_password, is_active, deleted_at')
      .in('role', ['admin', 'member'])
      .order('display_name')

    if (error) throw error
    res.json({ users: data || [] })
  } catch (err) {
    next(err)
  }
}

export const getStaffUserListings = async (req, res, next) => {
  try {
    const userId = userIdSchema.parse(req.params.id)
    const user = await getStaffUser(userId)
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' })

    const { data: listings, error } = await supabase
      .from('listings')
      .select('id, title, price_amount, city, status, inventory_status, deleted_at, published_at')
      .eq('owner_user_id', userId)
      .order('published_at', { ascending: false })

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

export const updateStaffUserStatus = async (req, res, next) => {
  try {
    const userId = userIdSchema.parse(req.params.id)
    const { is_active } = staffUserStatusSchema.parse(req.body)
    const user = await getStaffUser(userId)
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' })
    if (user.deleted_at) return res.status(409).json({ error: 'El usuario está archivado.' })
    if (!is_active && userId === req.user.id) {
      return res.status(409).json({ error: 'No podés deshabilitar tu propio acceso.' })
    }
    if (!is_active && user.is_active && user.role === 'admin' && !await hasOtherActiveAdmin(userId)) {
      return res.status(409).json({ error: 'Debe quedar al menos un administrador habilitado.' })
    }

    const { data: updatedUser, error } = await supabase
      .from('users')
      .update({ is_active })
      .eq('id', userId)
      .select('id, email, display_name, role, must_change_password, is_active, deleted_at')
      .single()

    if (error) throw error
    res.json({ user: updatedUser })
  } catch (err) {
    next(err)
  }
}

export const archiveStaffUser = async (req, res, next) => {
  try {
    const userId = userIdSchema.parse(req.params.id)
    const user = await getStaffUser(userId)
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' })
    if (userId === req.user.id) {
      return res.status(409).json({ error: 'No podés archivar tu propio acceso.' })
    }
    if (user.deleted_at) return res.json({ user })
    if (user.is_active && user.role === 'admin' && !await hasOtherActiveAdmin(userId)) {
      return res.status(409).json({ error: 'Debe quedar al menos un administrador habilitado.' })
    }

    const { data: archivedUser, error } = await supabase
      .from('users')
      .update({ is_active: false, deleted_at: new Date().toISOString() })
      .eq('id', userId)
      .select('id, email, display_name, role, must_change_password, is_active, deleted_at')
      .single()

    if (error) throw error
    res.json({ user: archivedUser })
  } catch (err) {
    next(err)
  }
}

export const restoreStaffUser = async (req, res, next) => {
  try {
    const userId = userIdSchema.parse(req.params.id)
    const user = await getStaffUser(userId)
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' })
    if (!user.deleted_at) return res.status(409).json({ error: 'El usuario no está archivado.' })

    const { data: restoredUser, error } = await supabase
      .from('users')
      .update({ deleted_at: null, is_active: false })
      .eq('id', userId)
      .select('id, email, display_name, role, must_change_password, is_active, deleted_at')
      .single()

    if (error) throw error
    res.json({ user: restoredUser })
  } catch (err) {
    next(err)
  }
}

export const createStaffUser = async (req, res, next) => {
  let authUserId

  try {
    const { email, displayName } = createStaffUserSchema.parse(req.body)
    const normalizedEmail = email.trim().toLowerCase()
    const { data: existing, error: lookupError } = await supabase
      .from('users')
      .select('id')
      .ilike('email', normalizedEmail)
      .maybeSingle()

    if (lookupError) throw lookupError
    if (existing) return res.status(409).json({ error: 'Ya existe una cuenta con ese email.' })

    const temporaryPassword = createTemporaryPassword()
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: normalizedEmail,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: { display_name: displayName }
    })

    if (authError) throw authError
    authUserId = authData.user.id

    const { data: user, error } = await supabase
      .from('users')
      .insert({
        id: authUserId,
        email: normalizedEmail,
        display_name: displayName,
        role: 'member',
        must_change_password: true
      })
      .select('id, email, display_name, role, must_change_password, is_active, deleted_at')
      .single()

    if (error) throw error
    res.status(201).json({ user, temporary_password: temporaryPassword })
  } catch (err) {
    if (authUserId) {
      const { error: rollbackError } = await supabase.auth.admin.deleteUser(authUserId)
      if (rollbackError) {
        console.error('Failed to remove auth user after account creation error:', rollbackError)
      }
    }
    next(err)
  }
}
