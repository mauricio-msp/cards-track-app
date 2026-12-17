import { describe, expect, it, vi } from 'vitest'

import { MemberAlreadyExistsError } from '@/modules/members/domain/errors/members.errors'
import type { IMembersRepository } from '@/modules/members/domain/repositories/members.repository.interface'

import { CreateMemberUseCase } from './create-member.use-case'

const makeRepo = (overrides: Partial<IMembersRepository> = {}): IMembersRepository =>
  ({
    findById: vi.fn(),
    findByIdOnly: vi.fn(),
    findAll: vi.fn(),
    findByName: vi.fn().mockResolvedValue(null),
    create: vi.fn(),
    restore: vi.fn(),
    update: vi.fn(),
    softDelete: vi.fn(),
    findPurchasesGroupedByCard: vi.fn(),
    ...overrides,
  }) as IMembersRepository

const input = { name: 'Naftali', relationship: 'Amigo', phone: '11999999999' }

const fakeMember = {
  id: 'm-1',
  userId: 'user-1',
  name: 'Naftali',
  phone: '11999999999',
  relationship: 'Amigo',
  createdAt: new Date(),
  deletedAt: null,
}

describe('CreateMemberUseCase', () => {
  it('creates a new member when the name is not taken', async () => {
    const repo = makeRepo({ create: vi.fn().mockResolvedValue(fakeMember) })

    const result = await new CreateMemberUseCase(repo).execute('user-1', input)

    expect(repo.create).toHaveBeenCalledWith('user-1', input)
    expect(result).toBe(fakeMember)
  })

  it('throws MemberAlreadyExistsError when an active member has the same name', async () => {
    const repo = makeRepo({
      findByName: vi.fn().mockResolvedValue({ id: 'm-1', deletedAt: null }),
    })

    await expect(new CreateMemberUseCase(repo).execute('user-1', input)).rejects.toThrow(
      MemberAlreadyExistsError,
    )
    expect(repo.create).not.toHaveBeenCalled()
    expect(repo.restore).not.toHaveBeenCalled()
  })

  it('restores a soft-deleted member with the same name instead of failing', async () => {
    const repo = makeRepo({
      findByName: vi.fn().mockResolvedValue({ id: 'm-1', deletedAt: new Date(2026, 8, 23) }),
      restore: vi.fn().mockResolvedValue(fakeMember),
    })

    const result = await new CreateMemberUseCase(repo).execute('user-1', input)

    expect(repo.restore).toHaveBeenCalledWith('m-1', input)
    expect(repo.create).not.toHaveBeenCalled()
    expect(result).toBe(fakeMember)
  })

  it('looks up and restores by the trimmed name when the input has surrounding spaces', async () => {
    const findByName = vi
      .fn()
      .mockImplementation((_userId: string, name: string) =>
        Promise.resolve(
          name === 'Naftali' ? { id: 'm-1', deletedAt: new Date(2026, 8, 23) } : null,
        ),
      )
    const repo = makeRepo({ findByName, restore: vi.fn().mockResolvedValue(fakeMember) })

    await new CreateMemberUseCase(repo).execute('user-1', { ...input, name: ' Naftali ' })

    expect(findByName).toHaveBeenCalledWith('user-1', 'Naftali')
    expect(repo.restore).toHaveBeenCalledWith('m-1', input)
    expect(repo.create).not.toHaveBeenCalled()
  })
})
