import { Button } from '@/components/ui/button'
import './Hero.css'

export default function Hero() {
  return (
    <div className="hero-section">
      <h1 className="hero-title">Bienvenue</h1>
      <p className="hero-subtitle">
        Page d'accueil — test des composants shadcn.
      </p>
      <Button className="hero-cta">Commencer</Button>
    </div>
  )
}