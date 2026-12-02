import { apiRequest } from '@/lib/api-client'

type RevertAnticipationParams = {
  purchaseMemberId: string
}

export type RevertAnticipationResponse = {
  message: string
  installmentsReverted: number
  revertedAmount: number
}

export async function revertAnticipation({ purchaseMemberId }: RevertAnticipationParams) {
  return apiRequest<RevertAnticipationResponse>(`/api/purchases/${purchaseMemberId}/anticipate`, {
    method: 'DELETE',
  })
}
