import { Router } from 'express'
import { register, login, getMe, changePassword } from '../controllers/authController.js'
import { authenticate } from '../middleware/auth.js'
import { authLimiter } from '../middleware/rateLimiter.js'

const router = Router()

router.post('/register', authLimiter, register)
router.post('/login', authLimiter, login)
router.get('/me', authenticate, getMe)
router.put('/password', authenticate, changePassword)

export default router
