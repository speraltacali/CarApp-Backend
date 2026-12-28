import { Router } from 'express'
import {
  archiveStaffUser,
  createStaffUser,
  getStaffUserListings,
  getStaffUsers,
  restoreStaffUser,
  updateStaffUserStatus
} from '../controllers/userController.js'
import { authenticate, requireAdmin, requirePasswordChangeComplete } from '../middleware/auth.js'

const router = Router()
router.use(authenticate, requirePasswordChangeComplete, requireAdmin)

router.get('/', getStaffUsers)
router.post('/', createStaffUser)
router.get('/:id/listings', getStaffUserListings)
router.patch('/:id/status', updateStaffUserStatus)
router.patch('/:id/restore', restoreStaffUser)
router.delete('/:id', archiveStaffUser)

export default router
