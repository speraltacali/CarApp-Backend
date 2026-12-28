import { supabase } from '../config/supabase.js'
import { v4 as uuidv4 } from 'uuid'
import { z } from 'zod'
import { uploadListingSchema } from '../utils/validators.js'
import { sanitizeImage } from '../utils/sanitizeImage.js'

const STORAGE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'listings'
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const canManageListing = (user, ownerUserId) =>
  user.role === 'admin' || ownerUserId === user.id

const configureStorageBucket = async (bucket) => {
  const fileSizeLimit = bucket.file_size_limit == null
    ? MAX_UPLOAD_BYTES
    : Math.min(bucket.file_size_limit, MAX_UPLOAD_BYTES)
  const currentMimeTypes = [...(bucket.allowed_mime_types || [])].sort()
  const allowedMimeTypes = [...ALLOWED_IMAGE_MIME_TYPES].sort()
  const mimeTypesMatch = currentMimeTypes.length === allowedMimeTypes.length &&
    currentMimeTypes.every((mimeType, index) => mimeType === allowedMimeTypes[index])

  if (bucket.file_size_limit !== fileSizeLimit || !mimeTypesMatch) {
    const { error } = await supabase.storage.updateBucket(STORAGE_BUCKET, {
      public: bucket.public,
      fileSizeLimit,
      allowedMimeTypes: ALLOWED_IMAGE_MIME_TYPES
    })
    if (error) throw error
  }
}

const ensureStorageBucket = async () => {
  const { data: bucket, error: getBucketError } = await supabase.storage.getBucket(STORAGE_BUCKET)
  if (bucket) return configureStorageBucket(bucket)
  if (getBucketError && !getBucketError.message?.toLowerCase().includes('not found')) throw getBucketError

  const { error: createBucketError } = await supabase.storage.createBucket(STORAGE_BUCKET, {
    public: true,
    fileSizeLimit: MAX_UPLOAD_BYTES,
    allowedMimeTypes: ALLOWED_IMAGE_MIME_TYPES
  })
  if (!createBucketError) return
  if (!createBucketError.message?.toLowerCase().includes('already exists')) throw createBucketError

  const { data: existingBucket, error: refreshError } = await supabase.storage.getBucket(STORAGE_BUCKET)
  if (refreshError) throw refreshError
  if (!existingBucket) throw new Error('No se pudo verificar la configuración del almacenamiento.')
  await configureStorageBucket(existingBucket)
}

export const uploadImages = async (req, res, next) => {
  try {
    const files = req.files
    const { listingId } = uploadListingSchema.parse(req.body)

    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' })
    }

    if (listingId) {
      const { data: listing, error: listingError } = await supabase
        .from('listings')
        .select('id, owner_user_id')
        .eq('id', listingId)
        .maybeSingle()

      if (listingError) throw listingError
      if (!listing) return res.status(404).json({ error: 'Listing not found' })
      if (!canManageListing(req.user, listing.owner_user_id)) {
        return res.status(403).json({ error: 'No tienes permiso para modificar las imágenes de esta publicación.' })
      }

      const { count: existingMediaCount, error: mediaCountError } = await supabase
        .from('listing_media')
        .select('*', { count: 'exact', head: true })
        .eq('listing_id', listingId)

      if (mediaCountError) throw mediaCountError
      if ((existingMediaCount || 0) + files.length > 10) {
        return res.status(400).json({ error: 'A listing can have a maximum of 10 images' })
      }
    }

    const sanitizedFiles = []
    for (const file of files) sanitizedFiles.push(await sanitizeImage(file.buffer))

    await ensureStorageBucket()

    const uploadedUrls = []

    for (let i = 0; i < sanitizedFiles.length; i++) {
      const file = sanitizedFiles[i]
      const fileName = `${uuidv4()}.${file.extension}`
      const filePath = `listings/${listingId || 'temp'}/${fileName}`

      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(filePath, file.buffer, {
          contentType: file.contentType,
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
      const { count: existingMediaCount, error: mediaCountError } = await supabase
        .from('listing_media')
        .select('*', { count: 'exact', head: true })
        .eq('listing_id', listingId)

      if (mediaCountError) throw mediaCountError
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
    const mediaId = z.string().uuid().parse(req.params.mediaId)

    const { data: media, error: mediaError } = await supabase
      .from('listing_media')
      .select('url, listing_id')
      .eq('id', mediaId)
      .maybeSingle()

    if (mediaError) throw mediaError
    if (!media) return res.status(404).json({ error: 'Image not found' })

    const { data: listing, error: listingError } = await supabase
      .from('listings')
      .select('owner_user_id')
      .eq('id', media.listing_id)
      .maybeSingle()

    if (listingError) throw listingError
    if (!listing) return res.status(404).json({ error: 'Listing not found' })
    if (!canManageListing(req.user, listing.owner_user_id)) {
      return res.status(403).json({ error: 'No tienes permiso para eliminar esta imagen.' })
    }

    // Extraer path de la URL
    const path = media.url.split('/listings/')[1]
    if (path) {
      const { error: storageError } = await supabase.storage.from(STORAGE_BUCKET).remove([`listings/${path}`])
      if (storageError) throw storageError
    }

    const { error: deleteError } = await supabase.from('listing_media').delete().eq('id', mediaId)
    if (deleteError) throw deleteError

    res.json({ message: 'Image deleted' })
  } catch (err) {
    next(err)
  }
}
