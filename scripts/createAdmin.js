import { randomBytes } from 'node:crypto'
import { supabase } from '../src/config/supabase.js'

const [emailInput, displayNameInput] = process.argv.slice(2)
const email = emailInput?.trim().toLowerCase()
const displayName = displayNameInput?.trim()

if (!email || !displayName || displayName.length < 2 || displayName.length > 100) {
  console.error('Uso: npm run bootstrap-admin -- <email> "<nombre>"')
  process.exit(1)
}

const run = async () => {
  const { data: existing, error: lookupError } = await supabase
    .from('users')
    .select('id')
    .ilike('email', email)
    .maybeSingle()

  const temporaryPassword = randomBytes(18).toString('base64url')
  if (lookupError) throw lookupError

  if (existing) {
    const { error: authError } = await supabase.auth.admin.updateUserById(existing.id, {
      password: temporaryPassword,
      user_metadata: { display_name: displayName }
    })
    if (authError) throw authError

    const { error } = await supabase
      .from('users')
      .update({ display_name: displayName, role: 'admin', must_change_password: true })
      .eq('id', existing.id)
    if (error) throw error
  } else {
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: { display_name: displayName }
    })

    if (authError) throw authError

    const { error: insertError } = await supabase
      .from('users')
      .insert({
        id: authData.user.id,
        email,
        display_name: displayName,
        role: 'admin',
        must_change_password: true
      })

    if (insertError) {
      const { error: rollbackError } = await supabase.auth.admin.deleteUser(authData.user.id)
      if (rollbackError) console.error('No se pudo revertir la cuenta de autenticación:', rollbackError)
      throw insertError
    }
  }

  console.log(`Administrador preparado: ${email}`)
  console.log(`Clave temporal (se muestra una sola vez): ${temporaryPassword}`)
}

run().catch((error) => {
  console.error('No se pudo crear el administrador:', error.message)
  process.exitCode = 1
})
