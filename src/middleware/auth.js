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
      .select('id, email, display_name, avatar_url, role, must_change_password, is_active, deleted_at')
      .eq('id', decoded.userId)
      .single()

    if (error || !user || !user.is_active || user.deleted_at) {
      return res.status(401).json({ error: 'Invalid token' })
    }

    req.user = user
    next()
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token', message: err.message })
  }
}

export const requirePasswordChangeComplete = (req, res, next) => {
  if (req.user.must_change_password) {
    return res.status(403).json({
      error: 'You must change your temporary password before continuing',
      code: 'PASSWORD_CHANGE_REQUIRED'
    })
  }
  next()
}

export const requireStaff = (req, res, next) => {
  if (!['admin', 'member'].includes(req.user?.role)) {
    return res.status(403).json({ error: 'Staff access required' })
  }
  next()
}

export const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator access required' })
  }
  next()
}

export const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1]
      const decoded = verifyToken(token)
      const { data: user } = await supabase
        .from('users')
        .select('id, email, display_name, avatar_url, role, must_change_password, is_active, deleted_at')
        .eq('id', decoded.userId)
        .single()
      req.user = user?.is_active && !user.deleted_at ? user : null
    }
    next()
  } catch {
    req.user = null
    next()
  }
}
