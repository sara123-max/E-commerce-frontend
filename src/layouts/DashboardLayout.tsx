import { Link, Outlet } from 'react-router'
import { ShieldAlert } from 'lucide-react'
import { useSession } from '@/features/auth/session/use-session'
import { SignOutButton } from '@/features/auth/components/SignOutButton'
import { roleLabels } from '@/features/auth/api/types'

/**
 * Merchant back-office layout. Temporary top bar only: the Figma sidebar, KPIs and pages
 * arrive with the dashboard phases.
 */
export function DashboardLayout() {
  const session = useSession()
  if (session.status !== 'authenticated' || !session.session.store) {
    return null // RequireAuth guarantees it; kept for type safety.
  }
  const { user, store } = session.session

  return (
    <div className="bg-muted/40 flex min-h-screen flex-col">
      {store.isPlatformAccess ? (
        <div
          role="status"
          className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-2 text-sm text-amber-900"
        >
          <ShieldAlert className="size-4" aria-hidden />
          Accès support : vous agissez dans cette boutique en tant
          qu'administrateur de la plateforme. Chaque action est enregistrée.
        </div>
      ) : null}
      <header className="bg-background border-b">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/dashboard"
              className="text-primary text-xl font-semibold tracking-tight"
            >
              TUNishop
            </Link>
            <span className="text-muted-foreground truncate text-sm">
              {store.name}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right text-sm sm:block">
              <p className="font-medium">{user.fullName}</p>
              <p className="text-muted-foreground">
                {store.role ? roleLabels[store.role] : ''}
              </p>
            </div>
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}
