import { supabase } from '../config/supabase.js'
import { generateToken } from '../utils/helpers.js'
import { changePasswordSchema, loginSchema } from '../utils/validators.js'

export const register = (req, res) => {
  res.status(403).json({ error: 'Public registration is disabled. Ask an administrator for access.' })
}

export const login = async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body)

    // Buscar usuario
    const { data: user, error } = await supabase
      .from('users')
      .select('id, email, display_name, avatar_url, role, must_change_password, is_active, deleted_at')
      .eq('email', email)
      .single()

    if (error || !user || !user.is_active || user.deleted_at) {
      return res.status(401).json({ error: 'Invalid email or password' })
    }

    // Para login simple con email/password, validamos contra Supabase Auth
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password
    })

    if (signInError) {
      return res.status(401).json({ error: 'Invalid email or password' })
    }

    const token = generateToken(user.id)

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        display_name: user.display_name,
        avatar_url: user.avatar_url,
        role: user.role,
        must_change_password: user.must_change_password
      }
    })
  } catch (err) {
    next(err)
  }
}

export const getMe = async (req, res) => {
  res.json({ user: req.user })
}

export const changePassword = async (req, res, next) => {
  try {
    const { password } = changePasswordSchema.parse(req.body)
    const { error: authError } = await supabase.auth.admin.updateUserById(req.user.id, { password })
    if (authError) throw authError

    const { data: user, error } = await supabase
      .from('users')
      .update({ must_change_password: false })
      .eq('id', req.user.id)
      .select('id, email, display_name, avatar_url, role, must_change_password')
      .single()

    if (error) throw error
    res.json({ user })
  } catch (err) {
    next(err)
  }
}
