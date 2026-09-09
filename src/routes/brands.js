import { Router } from 'express'
import { getBrands, getModels, getCategories } from '../controllers/brandController.js'

const router = Router()

router.get('/', getBrands)
router.get('/categories', getCategories)
router.get('/:brandId/models', getModels)

export default router
