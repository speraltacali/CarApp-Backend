export const errorHandler = (err, req, res, next) => {
  console.error('API Error:', err)

  if (err.name === 'ZodError') {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.errors.map(e => ({ field: e.path.join('.'), message: e.message }))
    })
  }

  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ error: 'Invalid token' })
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ error: 'Token expired' })
  }

  if (err.name === 'MulterError') {
    const message = err.code === 'LIMIT_FILE_SIZE'
      ? 'Each image must be smaller than 5 MB'
      : err.message
    return res.status(400).json({ error: message })
  }

  if (err.message === 'Only JPEG, PNG and WEBP images are allowed') {
    return res.status(400).json({ error: err.message })
  }

  res.status(err.status || 500).json({
    error: err.message || 'Internal server error'
  })
}

export const notFound = (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' })
}
