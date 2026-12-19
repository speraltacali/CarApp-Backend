import { Router } from 'express'
import {
  getListings, getListingById, createListing,
  updateListing, deleteListing, updateListingStatus, restoreListing,
  getMyListings, getMyListingViews, searchListings, getListingFilterOptions
} from '../controllers/listingController.js'
import { authenticate, requirePasswordChangeComplete, requireStaff } from '../middleware/auth.js'
import { createListingLimiter } from '../middleware/rateLimiter.js'

const router = Router()

router.get('/', getListings)
router.get('/search', searchListings)
router.get('/filters', getListingFilterOptions)
router.get('/my-listings', authenticate, requirePasswordChangeComplete, requireStaff, getMyListings)
router.get('/my-listings/views', authenticate, requirePasswordChangeComplete, requireStaff, getMyListingViews)
router.get('/:id', getListingById)
router.post('/', authenticate, requirePasswordChangeComplete, requireStaff, createListingLimiter, createListing)
router.patch('/:id/status', authenticate, requirePasswordChangeComplete, requireStaff, updateListingStatus)
router.patch('/:id/restore', authenticate, requirePasswordChangeComplete, requireStaff, restoreListing)
router.patch('/:id', authenticate, requirePasswordChangeComplete, requireStaff, updateListing)
router.delete('/:id', authenticate, requirePasswordChangeComplete, requireStaff, deleteListing)

export default router
