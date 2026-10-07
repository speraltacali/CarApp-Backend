import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const currentFile = fileURLToPath(import.meta.url)
const currentDirectory = path.dirname(currentFile)

// Resolve the backend .env from this module so startup works from any cwd.
const envPath = path.resolve(currentDirectory, '../../.env')
const envResult = dotenv.config({ path: envPath })

// In development, use this project's Supabase credentials even if stale
// Supabase variables exist in the shell. Leave PORT and other env vars alone.
if (process.env.NODE_ENV !== 'production' && envResult.parsed) {
  for (const key of ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']) {
    if (envResult.parsed[key]) process.env[key] = envResult.parsed[key]
  }
}

const supabaseUrl = process.env.SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_KEY')
}

// Service role key - tiene acceso completo a la DB, ignora RLS
// NUNCA exponer al frontend
export const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
})

export default supabase
