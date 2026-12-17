import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { LogOut } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { endSession } from '../session/session'

/** Logout: closes the session on the server, forgets cached data, back to the login page (by the guard). */
export function SignOutButton() {
  const queryClient = useQueryClient()
  const [pending, setPending] = useState(false)

  async function signOut() {
    setPending(true)
    await endSession()
    // Data of this account must not be shown to the next person using the browser.
    queryClient.clear()
    toast.success('Vous êtes déconnecté.')
  }

  return (
    <Button variant="outline" size="lg" onClick={signOut} disabled={pending}>
      <LogOut aria-hidden />
      Se déconnecter
    </Button>
  )
}
