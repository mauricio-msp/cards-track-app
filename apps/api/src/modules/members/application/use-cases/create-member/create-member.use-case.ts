import { MemberAlreadyExistsError } from '@/modules/members/domain/errors/members.errors'
import type { IMembersRepository } from '@/modules/members/domain/repositories/members.repository.interface'
import type { CreateMemberInput, Member } from '@/modules/members/http/dto/members.dto'

export class CreateMemberUseCase {
  constructor(private readonly repo: IMembersRepository) {}

  async execute(userId: string, input: CreateMemberInput): Promise<Member> {
    // Same normalized name for lookup and insert, or a soft-deleted match is missed
    // and the insert hits the (user_id, name) unique constraint
    const data = { ...input, name: input.name.trim() }
    const existing = await this.repo.findByName(userId, data.name)

    if (existing?.deletedAt) return this.repo.restore(existing.id, data)
    if (existing) throw new MemberAlreadyExistsError()

    return this.repo.create(userId, data)
  }
}
