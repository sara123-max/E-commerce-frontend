import { useState, type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { createQueryClient } from '@/app/query-client'

/** Global providers shared by every area of the app (platform, dashboard, storefront). */
export function AppProviders({ children }: { children: ReactNode }) {
  // One QueryClient per app instance (kept stable across re-renders).
  const [queryClient] = useState(createQueryClient)

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}
