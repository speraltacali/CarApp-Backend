import { Router } from 'express'
import { createInquiry, getMyInquiries, updateInquiryStatus } from '../controllers/inquiryController.js'
import { authenticate, optionalAuth, requirePasswordChangeComplete, requireStaff } from '../middleware/auth.js'

const router = Router()

router.post('/', optionalAuth, createInquiry)
router.get('/my-inquiries', authenticate, requirePasswordChangeComplete, requireStaff, getMyInquiries)
router.patch('/:id/status', authenticate, requirePasswordChangeComplete, requireStaff, updateInquiryStatus)

export default router
