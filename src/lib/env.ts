import { z } from 'zod'

const envSchema = z.object({
  VITE_API_BASE_URL: z.url(),
})

/** Validates the build-time configuration once, so a missing value fails loudly at startup. */
function readEnv() {
  const parsed = envSchema.safeParse(import.meta.env)

  if (!parsed.success) {
    throw new Error(
      'Configuration invalide : VITE_API_BASE_URL est manquante ou incorrecte (voir .env.example).'
    )
  }

  return {
    apiBaseUrl: parsed.data.VITE_API_BASE_URL.replace(/\/+$/, ''),
  }
}

export const env = readEnv()
