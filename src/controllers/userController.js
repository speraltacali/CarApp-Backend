import { randomBytes } from 'node:crypto'
import { supabase } from '../config/supabase.js'
import { createStaffUserSchema } from '../utils/validators.js'

const createTemporaryPassword = () => randomBytes(18).toString('base64url')

export const getStaffUsers = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('id, email, display_name, role, must_change_password')
      .in('role', ['admin', 'member'])
      .order('display_name')

    if (error) throw error
    res.json({ users: data || [] })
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
      .select('id, email, display_name, role, must_change_password')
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
