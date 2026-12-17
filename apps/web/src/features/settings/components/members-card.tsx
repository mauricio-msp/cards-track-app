import { Pencil, Plus, Star, Trash2, Users } from 'lucide-react'
import React, { useMemo, useState } from 'react'

import { ActionAlertDialog } from '@/components/action-alert-dialog'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { CreateMemberForm } from '@/features/member/components/create-member-form'
import { UpdateMemberForm } from '@/features/member/components/update-member-form'
import { useMembers } from '@/features/member/hooks'
import { useDeleteMember } from '@/features/member/hooks/use-delete-member'
import { getInitialLetters } from '@/lib/utils'

export function MembersCard() {
  const {
    data: { members },
  } = useMembers()
  const { mutateAsync: deleteMemberFn } = useDeleteMember()
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null)

  const sortedMembers = useMemo(() => {
    const titular = members.find(m => m.relationship === 'Titular')
    const others = members
      .filter(m => m.relationship !== 'Titular')
      .sort((a, b) => a.name.localeCompare(b.name))
    return titular ? [titular, ...others] : others
  }, [members])

  return (
    <Card>
      <CardHeader className="justify-items-start">
        <CardTitle className="flex items-center gap-2">
          <Users className="size-4 text-primary" />
          Membros
        </CardTitle>
        <CardDescription>Gerencie os membros cadastrados para divisão de despesas.</CardDescription>
        <CreateMemberForm>
          <Button variant="outline" size="sm" className="shrink-0">
            <Plus className="size-3.5" />
            Adicionar
          </Button>
        </CreateMemberForm>
      </CardHeader>
      <CardContent className="flex flex-col gap-0">
        {sortedMembers.map((member, index) => (
          <React.Fragment key={member.id}>
            {index > 0 && <Separator />}
            <div className="flex items-center gap-3 py-3">
              <Avatar className="size-9">
                <AvatarFallback className="icon-tile text-sm text-primary">
                  {getInitialLetters(member.name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="inline-flex items-center gap-1 truncate text-sm font-medium">
                  {member.name}{' '}
                  {member.relationship === 'Titular' && <Star className="size-3 text-amber-400" />}
                </span>
                <span className="inline-flex items-center text-xs text-muted-foreground lowercase">
                  {member.relationship}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <UpdateMemberForm member={member}>
                  <Button variant="outline" size="sm" className="min-w-20">
                    <Pencil className="size-3.5" />
                    Editar
                  </Button>
                </UpdateMemberForm>
                {member.relationship !== 'Titular' && (
                  <Button
                    variant="destructive"
                    size="sm"
                    className="min-w-20"
                    onClick={() => setDeleteTarget({ id: member.id, name: member.name })}
                  >
                    <Trash2 className="size-3.5" />
                    Excluir
                  </Button>
                )}
              </div>
            </div>
          </React.Fragment>
        ))}

        {sortedMembers.length === 0 && (
          <p className="py-4 text-center text-sm text-muted-foreground">
            Nenhum membro cadastrado.
          </p>
        )}
      </CardContent>

      <ActionAlertDialog
        open={deleteTarget !== null}
        icon={<Trash2 />}
        title="Excluir membro"
        intent="destructive"
        content={
          <>
            Tem certeza que deseja excluir <strong>{deleteTarget?.name}</strong>? Esta ação não pode
            ser desfeita.
          </>
        }
        isLoading={false}
        actionLabel="Excluir"
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteMemberFn(deleteTarget.id)
            setDeleteTarget(null)
          }
        }}
        onOpenChange={open => !open && setDeleteTarget(null)}
      />
    </Card>
  )
}
