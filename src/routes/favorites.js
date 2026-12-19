import { Router } from 'express'
import { getFavorites, toggleFavorite } from '../controllers/favoriteController.js'
import { authenticate, requirePasswordChangeComplete } from '../middleware/auth.js'

const router = Router()

router.get('/', authenticate, requirePasswordChangeComplete, getFavorites)
router.post('/:listingId', authenticate, requirePasswordChangeComplete, toggleFavorite)

export default router
