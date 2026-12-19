import { Router } from 'express'
import { uploadImages, deleteImage } from '../controllers/uploadController.js'
import { authenticate, requirePasswordChangeComplete, requireStaff } from '../middleware/auth.js'
import { uploadMultiple } from '../middleware/upload.js'

const router = Router()

router.post('/', authenticate, requirePasswordChangeComplete, requireStaff, uploadMultiple, uploadImages)
router.delete('/:mediaId', authenticate, requirePasswordChangeComplete, requireStaff, deleteImage)

export default router
