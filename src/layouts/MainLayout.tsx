import { Outlet, Link } from 'react-router-dom'

export default function MainLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b p-4">
        <nav className="flex gap-4">
          <Link to="/" className="font-medium hover:underline">
            Accueil
          </Link>
          <Link to="/about" className="font-medium hover:underline">
            À propos
          </Link>
        </nav>
      </header>

      <main className="flex-1 p-4">
        <Outlet />
      </main>

      <footer className="border-t p-4 text-sm text-muted-foreground">
        © 2026 Mon App
      </footer>
    </div>
  )
}