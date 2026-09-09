import bcrypt from 'bcryptjs'
import { supabase } from '../config/supabase.js'
import { generateToken } from '../utils/helpers.js'
import { loginSchema, registerSchema } from '../utils/validators.js'

export const register = async (req, res, next) => {
  try {
    const { email, password, displayName } = registerSchema.parse(req.body)

    // Verificar si el email ya existe
    const { data: existing } = await supabase
      .from('users')
      .select('id')
      .eq('email', email)
      .single()

    if (existing) {
      return res.status(409).json({ error: 'Email already registered' })
    }

    // Hashear password
    const hashedPassword = await bcrypt.hash(password, 12)

    // Crear usuario en Supabase Auth (para que pueda hacer login después)
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName }
    })

    if (authError) throw authError

    // Insertar en nuestra tabla users
    const { data: user, error } = await supabase
      .from('users')
      .insert({
        id: authData.user.id,
        email,
        display_name: displayName
      })
      .select()
      .single()

    if (error) throw error

    const token = generateToken(user.id)

    res.status(201).json({
      message: 'User created successfully',
      token,
      user: {
        id: user.id,
        email: user.email,
        display_name: user.display_name,
        avatar_url: user.avatar_url
      }
    })
  } catch (err) {
    next(err)
  }
}

export const login = async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body)

    // Buscar usuario
    const { data: user, error } = await supabase
      .from('users')
      .select('id, email, display_name, avatar_url')
      .eq('email', email)
      .single()

    if (error || !user) {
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
        avatar_url: user.avatar_url
      }
    })
  } catch (err) {
    next(err)
  }
}

export const getMe = async (req, res) => {
  res.json({ user: req.user })
}
