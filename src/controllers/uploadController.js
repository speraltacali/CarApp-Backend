import { supabase } from '../config/supabase.js'
import { v4 as uuidv4 } from 'uuid'

const STORAGE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'listings'

const ensureStorageBucket = async () => {
  const { data: bucket, error: getBucketError } = await supabase.storage.getBucket(STORAGE_BUCKET)
  if (bucket) return
  if (getBucketError && !getBucketError.message?.toLowerCase().includes('not found')) throw getBucketError

  const { error: createBucketError } = await supabase.storage.createBucket(STORAGE_BUCKET, {
    public: true,
    fileSizeLimit: '5MB',
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp']
  })
  if (createBucketError && !createBucketError.message?.toLowerCase().includes('already exists')) throw createBucketError
}

export const uploadImages = async (req, res, next) => {
  try {
    const files = req.files
    const { listingId } = req.body

    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' })
    }

    if (listingId) {
      const { data: listing } = await supabase
        .from('listings')
        .select('owner_user_id')
        .eq('id', listingId)
        .single()

      if (!listing) return res.status(404).json({ error: 'Listing not found' })
      if (listing.owner_user_id !== req.user.id) {
        return res.status(403).json({ error: 'You can only upload images to your own listings' })
      }

      const { count: existingMediaCount } = await supabase
        .from('listing_media')
        .select('*', { count: 'exact', head: true })
        .eq('listing_id', listingId)

      if ((existingMediaCount || 0) + files.length > 10) {
        return res.status(400).json({ error: 'A listing can have a maximum of 10 images' })
      }
    }

    await ensureStorageBucket()

    const uploadedUrls = []

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const fileExt = file.originalname.split('.').pop()
      const fileName = `${uuidv4()}.${fileExt}`
      const filePath = `listings/${listingId || 'temp'}/${fileName}`

      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(filePath, file.buffer, {
          contentType: file.mimetype,
          upsert: false
        })

      if (uploadError) throw uploadError

      const { data: { publicUrl } } = supabase.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(filePath)

      uploadedUrls.push({
        url: publicUrl,
        path: filePath,
        sort_order: i,
        is_primary: i === 0
      })
    }

    // Si hay listingId, guardar en listing_media
    if (listingId) {
      const { count: existingMediaCount } = await supabase
        .from('listing_media')
        .select('*', { count: 'exact', head: true })
        .eq('listing_id', listingId)

      const mediaInserts = uploadedUrls.map(img => ({
        listing_id: listingId,
        url: img.url,
        sort_order: (existingMediaCount || 0) + img.sort_order,
        is_primary: (existingMediaCount || 0) === 0 && img.sort_order === 0
      }))

      const { error } = await supabase
        .from('listing_media')
        .insert(mediaInserts)

      if (error) throw error
    }

    res.json({
      message: 'Images uploaded successfully',
      images: uploadedUrls
    })
  } catch (err) {
    next(err)
  }
}

export const deleteImage = async (req, res, next) => {
  try {
    const { mediaId } = req.params

    const { data: media } = await supabase
      .from('listing_media')
      .select('url, listing_id')
      .eq('id', mediaId)
      .single()

    if (!media) return res.status(404).json({ error: 'Image not found' })

    // Verificar ownership del listing
    const { data: listing } = await supabase
      .from('listings')
      .select('owner_user_id')
      .eq('id', media.listing_id)
      .single()

    if (listing?.owner_user_id !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' })
    }

    // Extraer path de la URL
    const path = media.url.split('/listings/')[1]
    if (path) {
      await supabase.storage.from(STORAGE_BUCKET).remove([`listings/${path}`])
    }

    await supabase.from('listing_media').delete().eq('id', mediaId)

    res.json({ message: 'Image deleted' })
  } catch (err) {
    next(err)
  }
}
