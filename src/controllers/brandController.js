import { supabase } from '../config/supabase.js'

export const getBrands = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('brands')
      .select('*')
      .is('deleted_at', null)
      .order('name')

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
