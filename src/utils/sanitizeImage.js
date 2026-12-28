import sharp from 'sharp'

const MAX_IMAGE_PIXELS = 20_000_000
const MAX_IMAGE_EDGE = 2560
const MAX_OUTPUT_BYTES = 5 * 1024 * 1024

const IMAGE_FORMATS = {
  jpeg: {
    extension: 'jpg',
    contentType: 'image/jpeg',
    encode: (image) => image.jpeg({ quality: 88, mozjpeg: true })
  },
  png: {
    extension: 'png',
    contentType: 'image/png',
    encode: (image) => image.png({ compressionLevel: 9 })
  },
  webp: {
    extension: 'webp',
    contentType: 'image/webp',
    encode: (image) => image.webp({ quality: 88, effort: 4 })
  }
}

const invalidImage = (message = 'El archivo no es una imagen JPG, PNG o WEBP válida.') =>
  Object.assign(new Error(message), { status: 400 })

export const sanitizeImage = async (input) => {
  if (!Buffer.isBuffer(input)) throw invalidImage()

  const options = { failOn: 'warning', limitInputPixels: MAX_IMAGE_PIXELS }
  let metadata
  try {
    metadata = await sharp(input, options).metadata()
  } catch {
    throw invalidImage()
  }

  const format = IMAGE_FORMATS[metadata.format]
  if (
    !format ||
    !metadata.width ||
    !metadata.height ||
    metadata.width * metadata.height > MAX_IMAGE_PIXELS ||
    (metadata.pages || 1) > 1
  ) {
    throw invalidImage()
  }

  let output
  try {
    output = await format.encode(
      sharp(input, options)
        .rotate()
        .resize({
          width: MAX_IMAGE_EDGE,
          height: MAX_IMAGE_EDGE,
          fit: 'inside',
          withoutEnlargement: true
        })
    ).toBuffer()
  } catch {
    throw invalidImage()
  }

  if (output.length > MAX_OUTPUT_BYTES) {
    throw invalidImage('La imagen procesada excede el límite de 5 MB.')
  }

  return {
    buffer: output,
    extension: format.extension,
    contentType: format.contentType
  }
}
