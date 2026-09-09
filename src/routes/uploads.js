import { Router } from 'express'
import { uploadImages, deleteImage } from '../controllers/uploadController.js'
import { authenticate } from '../middleware/auth.js'
import { uploadMultiple } from '../middleware/upload.js'

const router = Router()

router.post('/', authenticate, uploadMultiple, uploadImages)
router.delete('/:mediaId', authenticate, deleteImage)

export default router
