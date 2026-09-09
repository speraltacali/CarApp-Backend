import { Router } from 'express'
import { createInquiry, getMyInquiries, updateInquiryStatus } from '../controllers/inquiryController.js'
import { authenticate, optionalAuth } from '../middleware/auth.js'

const router = Router()

router.post('/', optionalAuth, createInquiry)
router.get('/my-inquiries', authenticate, getMyInquiries)
router.patch('/:id/status', authenticate, updateInquiryStatus)

export default router
