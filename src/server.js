import app from './app.js'

const PORT = process.env.PORT || 3001

app.listen(PORT, () => {
  console.log(`🚗 Carento API running on http://localhost:${PORT}`)
  console.log(`📚 API Documentation:`)
  console.log(`   GET  /health              - Health check`)
  console.log(`   POST /api/auth/register   - Disabled`)
  console.log(`   POST /api/auth/login      - Login`)
  console.log(`   GET  /api/auth/me         - Current user`)
  console.log(`   GET  /api/users           - Staff users (admin)`)
  console.log(`   GET  /api/listings        - List all cars`)
  console.log(`   GET  /api/listings/:id    - Car detail`)
  console.log(`   POST /api/listings        - Create listing (auth)`)
  console.log(`   GET  /api/brands          - All brands`)
  console.log(`   GET  /api/brands/:id/models - Models by brand`)
})
