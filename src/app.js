import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import dotenv from 'dotenv'

import { createListingLimiter } from './middleware/rateLimiter.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'

import authRoutes from './routes/auth.js'
import listingRoutes from './routes/listings.js'
import brandRoutes from './routes/brands.js'
import favoriteRoutes from './routes/favorites.js'
import inquiryRoutes from './routes/inquiries.js'
import uploadRoutes from './routes/uploads.js'
import userRoutes from './routes/users.js'

dotenv.config()

const app = express()

const allowedOrigins = [...new Set([
  ...(process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  'https://jc-automotoresweb.nutrinex-platform.workers.dev'
])]

// Security middleware
app.use(helmet())
app.use(cors({
  origin: allowedOrigins,
  credentials: true
}))

// Logging
app.use(morgan('dev'))

// Body parsing
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true }))

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// API Routes
// Auth: rate limit estricto (10 intentos por 15 min)
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)

// Listings: create tiene rate limit, el resto no
app.use('/api/listings', listingRoutes)

// El resto sin rate limit general (solo protección por auth)
app.use('/api/brands', brandRoutes)
app.use('/api/favorites', favoriteRoutes)
app.use('/api/inquiries', inquiryRoutes)
app.use('/api/uploads', uploadRoutes)

// Error handling
app.use(notFound)
app.use(errorHandler)

export default app
