import { useRouteContext } from '@tanstack/react-router'
import { User } from 'lucide-react'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getInitialLetters } from '@/lib/utils'

export function ProfileCard() {
  const { user } = useRouteContext({ from: '/_app' })

  return (
    <Card>
      <CardHeader className="justify-items-start">
        <CardTitle className="flex items-center gap-2">
          <User className="size-4 text-primary" />
          Perfil
        </CardTitle>
        <CardDescription>Informações da sua conta</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-4 rounded-lg border bg-muted/20 p-5">
          <Avatar className="size-16">
            <AvatarImage src={user.image ?? ''} alt={user.name} />
            <AvatarFallback className="icon-tile text-lg text-primary">
              {getInitialLetters(user.name)}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col gap-1">
            <p className="text-base font-medium">{user.name ?? '—'}</p>
            <p className="text-sm text-muted-foreground">{user.email ?? '—'}</p>
            <Badge variant="secondary" className="mt-1 w-fit">
              Conta pessoal
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
