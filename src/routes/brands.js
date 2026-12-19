import { Router } from 'express'
import { createBrand, createModel, getBrands, getModels, getCategories } from '../controllers/brandController.js'
import { authenticate, requireAdmin, requirePasswordChangeComplete } from '../middleware/auth.js'

const router = Router()

// Estos catálogos deben reflejar siempre el estado actual de Supabase.
// Express puede responder 304 a una petición condicional por su ETag por defecto;
// Axios no entrega ese status como una respuesta exitosa con el JSON anterior.
router.use((req, res, next) => {
  delete req.headers['if-none-match']
  delete req.headers['if-modified-since']
  res.set('Cache-Control', 'no-store')
  next()
})

router.get('/', getBrands)
router.get('/categories', getCategories)
router.get('/:brandId/models', getModels)
router.post('/', authenticate, requirePasswordChangeComplete, requireAdmin, createBrand)
router.post('/:brandId/models', authenticate, requirePasswordChangeComplete, requireAdmin, createModel)

export default router
