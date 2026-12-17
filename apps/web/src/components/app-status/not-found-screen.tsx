import { Link } from '@tanstack/react-router'
import { House, MapPinOff } from 'lucide-react'

import { StatusScreen } from '@/components/app-status/status-screen'
import { Button } from '@/components/ui/button'

export function NotFoundScreen() {
  return (
    <StatusScreen
      icon={<MapPinOff aria-hidden />}
      eyebrow="Erro 404"
      title="Página não encontrada"
      description="O endereço que você tentou abrir não existe ou foi movido."
    >
      <Button
        render={<Link to="/" />}
        className="bg-brand-gradient bg-clip-border shadow-lg shadow-primary/25"
      >
        <House />
        Ir para o início
      </Button>
    </StatusScreen>
  )
}
