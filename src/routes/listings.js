import { Router } from 'express'
import {
  getListings, getListingById, createListing,
  updateListing, deleteListing, getMyListings, searchListings
} from '../controllers/listingController.js'
import { authenticate } from '../middleware/auth.js'
import { createListingLimiter } from '../middleware/rateLimiter.js'

const router = Router()

router.get('/', getListings)
router.get('/search', searchListings)
router.get('/my-listings', authenticate, getMyListings)
router.get('/:id', getListingById)
router.post('/', authenticate, createListingLimiter, createListing)
router.patch('/:id', authenticate, updateListing)
router.delete('/:id', authenticate, deleteListing)

export default router
