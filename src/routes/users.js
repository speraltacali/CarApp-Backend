import { Router } from 'express'
import { createStaffUser, getStaffUsers } from '../controllers/userController.js'
import { authenticate, requireAdmin, requirePasswordChangeComplete } from '../middleware/auth.js'

const router = Router()
router.use(authenticate, requirePasswordChangeComplete, requireAdmin)

router.get('/', getStaffUsers)
router.post('/', createStaffUser)

export default router
