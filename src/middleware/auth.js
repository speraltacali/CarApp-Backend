import { verifyToken } from '../utils/helpers.js'
import { supabase } from '../config/supabase.js'

export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' })
    }

    const token = authHeader.split(' ')[1]
    const decoded = verifyToken(token)

    // Verificar que el usuario existe en la DB
    const { data: user, error } = await supabase
      .from('users')
      .select('id, email, display_name, avatar_url')
      .eq('id', decoded.userId)
      .single()

    if (error || !user) {
      return res.status(401).json({ error: 'Invalid token' })
    }

    req.user = user
    next()
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token', message: err.message })
  }
}

export const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1]
      const decoded = verifyToken(token)
      const { data: user } = await supabase
        .from('users')
        .select('id, email, display_name, avatar_url')
        .eq('id', decoded.userId)
        .single()
      req.user = user || null
    }
    next()
  } catch {
    req.user = null
    next()
  }
}
