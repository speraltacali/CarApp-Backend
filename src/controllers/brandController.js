import { supabase } from '../config/supabase.js'
import { brandIdSchema, categoryIdSchema, createBrandSchema, createModelSchema } from '../utils/validators.js'

const createSlug = (value) => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '')

export const createBrand = async (req, res, next) => {
  try {
    const { name, category_id: categoryId } = createBrandSchema.parse(req.body)
    const { data: category, error: categoryError } = await supabase
      .from('categories')
      .select('id')
      .eq('id', categoryId)
      .is('deleted_at', null)
      .maybeSingle()

    if (categoryError) throw categoryError
    if (!category) return res.status(404).json({ error: 'No se encontró la categoría seleccionada.' })

    const { data, error } = await supabase
      .from('brands')
      .insert({ name, slug: createSlug(name), category_id: categoryId })
      .select()
      .single()

    if (error?.code === '23505') {
      return res.status(409).json({ error: 'Ya existe una marca con ese nombre.' })
    }
    if (error) throw error

    res.status(201).json({ brand: data })
  } catch (err) {
    next(err)
  }
}

export const createModel = async (req, res, next) => {
  try {
    const brandId = brandIdSchema.parse(req.params.brandId)
    const { name } = createModelSchema.parse(req.body)
    const { data: brand, error: brandError } = await supabase
      .from('brands')
      .select('id')
      .eq('id', brandId)
      .is('deleted_at', null)
      .maybeSingle()

    if (brandError) throw brandError
    if (!brand) return res.status(404).json({ error: 'No se encontró la marca seleccionada.' })

    const { data, error } = await supabase
      .from('product_models')
      .insert({ name, slug: createSlug(name), brand_id: brandId })
      .select()
      .single()

    if (error?.code === '23505') {
      return res.status(409).json({ error: 'Ya existe un modelo con ese nombre para esta marca.' })
    }
    if (error) throw error

    res.status(201).json({ model: data })
  } catch (err) {
    next(err)
  }
}

export const getBrands = async (req, res, next) => {
  try {
    const categoryId = req.query.category_id
      ? categoryIdSchema.parse(req.query.category_id)
      : null
    let query = supabase
      .from('brands')
      .select('*')
      .is('deleted_at', null)

    if (categoryId) query = query.eq('category_id', categoryId)

    const { data, error } = await query.order('name')

    if (error) throw error
    res.json({ brands: data || [] })
  } catch (err) {
    next(err)
  }
}

export const getModels = async (req, res, next) => {
  try {
    const { brandId } = req.params
    const { data, error } = await supabase
      .from('product_models')
      .select('*')
      .eq('brand_id', brandId)
      .is('deleted_at', null)
      .order('name')

    if (error) throw error
    res.json({ models: data || [] })
  } catch (err) {
    next(err)
  }
}

export const getCategories = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .is('deleted_at', null)
      .order('sort_order')

    if (error) throw error
    res.json({ categories: data || [] })
  } catch (err) {
    next(err)
  }
}
