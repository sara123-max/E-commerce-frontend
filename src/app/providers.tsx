import { useState, type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { createQueryClient } from '@/app/query-client'
import { SessionBootstrap } from '@/features/auth/session/SessionBootstrap'

/** Global providers shared by every area of the app (platform, dashboard, storefront). */
export function AppProviders({ children }: { children: ReactNode }) {
  // One QueryClient per app instance (kept stable across re-renders).
  const [queryClient] = useState(createQueryClient)

  return (
    <QueryClientProvider client={queryClient}>
      <SessionBootstrap />
      {children}
      <Toaster position="top-center" richColors closeButton />
    </QueryClientProvider>
  )
}
