import { supabase } from '../config/supabase.js'

export const getFavorites = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('favorites')
      .select('listing_id, listings(*)')
      .eq('user_id', req.user.id)

    if (error) throw error
    res.json({ favorites: data?.map(f => f.listings) || [] })
  } catch (err) {
    next(err)
  }
}

export const toggleFavorite = async (req, res, next) => {
  try {
    const { listingId } = req.params

    const { data: existing } = await supabase
      .from('favorites')
      .select('id')
      .eq('user_id', req.user.id)
      .eq('listing_id', listingId)
      .single()

    if (existing) {
      await supabase
        .from('favorites')
        .delete()
        .eq('user_id', req.user.id)
        .eq('listing_id', listingId)
      res.json({ message: 'Removed from favorites', isFavorite: false })
    } else {
      await supabase
        .from('favorites')
        .insert({ user_id: req.user.id, listing_id: listingId })
      res.json({ message: 'Added to favorites', isFavorite: true })
    }
  } catch (err) {
    next(err)
  }
}
