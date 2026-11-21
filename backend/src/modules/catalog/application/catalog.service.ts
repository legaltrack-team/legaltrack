// path: backend/src/modules/catalog/application/catalog.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { GetCatalogQueryDto } from '../dto/catalog-query.dto';
import {
  resolveLicenseBadge,
  RATING_EXPLANATION,
  CATALOG_DISCLAIMER,
} from '../domain/catalog-badge.helper';

export interface CatalogItemDto {
  id: string;
  kind: 'PRIVATE_LAWYER' | 'FIRM';
  displayName: string;
  photoKey: string | null;
  practiceAreas: { id: string; code: string; title: string }[];
  ratingAvg: number | null;
  reviewsCount: number;
  ratingExplanation: string;
  completedCasesCount: number;
  licenseBadge: ReturnType<typeof resolveLicenseBadge>;
  practiceSince?: number | null;
  practiceSinceLabel?: string | null;
  createdAt: Date;
}

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async search(query: GetCatalogQueryDto) {
    const q = query.q?.trim() || '';
    const type = query.type ?? 'all';
    const sort = query.sort ?? 'rating';
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const areaFilter = query.practiceAreas?.length ? query.practiceAreas : null;

    const items: CatalogItemDto[] = [];

    // 1. Частные юристы (APPROVED, ACTIVE, не скрыты)
    if (type === 'all' || type === 'lawyer') {
      let matchingUserIds: string[] | null = null;

      if (q) {
        const pattern = `%${q}%`;
        const rows = await this.prisma.$queryRaw<{ id: string }[]>`
          SELECT u.id
          FROM users u
          WHERE u.role = 'PRIVATE_LAWYER'
            AND u.status = 'ACTIVE'
            AND (
              u.full_name ILIKE ${pattern}
              OR similarity(u.full_name, ${q}) >= 0.2
            )
        `;
        matchingUserIds = rows.map((r) => r.id);
      }

      if (!q || (matchingUserIds && matchingUserIds.length > 0)) {
        const lawyers = await this.prisma.lawyerProfile.findMany({
          where: {
            verificationStatus: 'APPROVED',
            isHiddenByAdmin: false,
            ...(matchingUserIds ? { userId: { in: matchingUserIds } } : {}),
            user: {
              status: 'ACTIVE',
              role: 'PRIVATE_LAWYER',
            },
            ...(areaFilter
              ? {
                  practiceAreas: {
                    some: { practiceAreaId: { in: areaFilter } },
                  },
                }
              : {}),
          },
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                photoKey: true,
                createdAt: true,
              },
            },
            practiceAreas: {
              include: {
                practiceArea: {
                  select: { id: true, code: true, title: true },
                },
              },
            },
          },
        });

        const lawyerIds = lawyers.map((l) => l.userId);
        const approvedCreds = lawyerIds.length
          ? await this.prisma.credential.findMany({
              where: {
                ownerType: 'USER',
                ownerId: { in: lawyerIds },
                status: 'APPROVED',
              },
              select: { ownerId: true, type: true },
            })
          : [];

        const credsByLawyer = new Map<string, typeof approvedCreds>();
        for (const c of approvedCreds) {
          const list = credsByLawyer.get(c.ownerId) ?? [];
          list.push(c);
          credsByLawyer.set(c.ownerId, list);
        }

        for (const l of lawyers) {
          const types = (credsByLawyer.get(l.userId) ?? []).map((c) => c.type);
          const badge = resolveLicenseBadge(types);
          const rating =
            l.reviewsCount > 0 && l.ratingAvg !== null
              ? Math.round(Number(l.ratingAvg) * 10) / 10
              : null;

          items.push({
            id: l.userId,
            kind: 'PRIVATE_LAWYER',
            displayName: l.user.fullName,
            photoKey: l.user.photoKey,
            practiceAreas: l.practiceAreas.map((pa) => pa.practiceArea),
            ratingAvg: rating,
            reviewsCount: l.reviewsCount,
            ratingExplanation: RATING_EXPLANATION,
            completedCasesCount: l.completedCasesCount,
            licenseBadge: badge,
            practiceSince: l.practiceSince ?? null,
            practiceSinceLabel: l.practiceSince
              ? `Практикует с ${l.practiceSince}`
              : null,
            createdAt: l.user.createdAt,
          });
        }
      }
    }

    // 2. Конторы (APPROVED, владелец ACTIVE, не скрыты)
    if (type === 'all' || type === 'firm') {
      let matchingFirmIds: string[] | null = null;

      if (q) {
        const pattern = `%${q}%`;
        const rows = await this.prisma.$queryRaw<{ id: string }[]>`
          SELECT f.id
          FROM firms f
          WHERE f.verification_status = 'APPROVED'
            AND f.is_hidden_by_admin = false
            AND (
              f.name ILIKE ${pattern}
              OR similarity(f.name, ${q}) >= 0.2
            )
        `;
        matchingFirmIds = rows.map((r) => r.id);
      }

      if (!q || (matchingFirmIds && matchingFirmIds.length > 0)) {
        const firms = await this.prisma.firm.findMany({
          where: {
            verificationStatus: 'APPROVED',
            isHiddenByAdmin: false,
            ...(matchingFirmIds ? { id: { in: matchingFirmIds } } : {}),
            owner: {
              status: 'ACTIVE',
            },
            ...(areaFilter
              ? {
                  practiceAreas: {
                    some: { practiceAreaId: { in: areaFilter } },
                  },
                }
              : {}),
          },
          include: {
            practiceAreas: {
              include: {
                practiceArea: {
                  select: { id: true, code: true, title: true },
                },
              },
            },
            owner: {
              select: { id: true, status: true },
            },
          },
        });

        const firmIds = firms.map((f) => f.id);
        const approvedCreds = firmIds.length
          ? await this.prisma.credential.findMany({
              where: {
                ownerType: 'FIRM',
                ownerId: { in: firmIds },
                status: 'APPROVED',
              },
              select: { ownerId: true, type: true },
            })
          : [];

        const credsByFirm = new Map<string, typeof approvedCreds>();
        for (const c of approvedCreds) {
          const list = credsByFirm.get(c.ownerId) ?? [];
          list.push(c);
          credsByFirm.set(c.ownerId, list);
        }

        for (const f of firms) {
          const types = (credsByFirm.get(f.id) ?? []).map((c) => c.type);
          const badge = resolveLicenseBadge(types);
          const rating =
            f.reviewsCount > 0 && f.ratingAvg !== null
              ? Math.round(Number(f.ratingAvg) * 10) / 10
              : null;

          items.push({
            id: f.id,
            kind: 'FIRM',
            displayName: f.name,
            photoKey: f.logoKey,
            practiceAreas: f.practiceAreas.map((pa) => pa.practiceArea),
            ratingAvg: rating,
            reviewsCount: f.reviewsCount,
            ratingExplanation: RATING_EXPLANATION,
            completedCasesCount: f.completedCasesCount,
            licenseBadge: badge,
            createdAt: f.createdAt,
          });
        }
      }
    }

    // 3. Сортировка
    items.sort((a, b) => {
      if (sort === 'completedCases') {
        if (b.completedCasesCount !== a.completedCasesCount) {
          return b.completedCasesCount - a.completedCasesCount;
        }
        return b.createdAt.getTime() - a.createdAt.getTime();
      }
      if (sort === 'newest') {
        return b.createdAt.getTime() - a.createdAt.getTime();
      }
      // По умолчанию — по рейтингу (элементы без рейтинга в конец)
      const ra = a.ratingAvg ?? -1;
      const rb = b.ratingAvg ?? -1;
      if (rb !== ra) return rb - ra;
      if (b.completedCasesCount !== a.completedCasesCount) {
        return b.completedCasesCount - a.completedCasesCount;
      }
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

    const total = items.length;
    const start = (page - 1) * limit;
    const paginated = items.slice(start, start + limit);

    return {
      disclaimer: CATALOG_DISCLAIMER,
      items: paginated,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getLawyerProfile(lawyerId: string) {
    const profile = await this.prisma.lawyerProfile.findFirst({
      where: {
        userId: lawyerId,
        verificationStatus: 'APPROVED',
        isHiddenByAdmin: false,
        user: {
          status: 'ACTIVE',
          role: 'PRIVATE_LAWYER',
        },
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            photoKey: true,
            createdAt: true,
          },
        },
        practiceAreas: {
          include: {
            practiceArea: {
              select: { id: true, code: true, title: true },
            },
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Профиль юриста не найден');
    }

    const creds = await this.prisma.credential.findMany({
      where: {
        ownerType: 'USER',
        ownerId: lawyerId,
        status: 'APPROVED',
      },
      select: { type: true },
    });

    const badge = resolveLicenseBadge(creds.map((c) => c.type));
    const rating =
      profile.reviewsCount > 0 && profile.ratingAvg !== null
        ? Math.round(Number(profile.ratingAvg) * 10) / 10
        : null;

    return {
      id: profile.user.id,
      kind: 'PRIVATE_LAWYER' as const,
      fullName: profile.user.fullName,
      photoKey: profile.user.photoKey,
      description: profile.description,
      contacts: profile.contacts,
      legalConsultationName: profile.legalConsultationName,
      practiceSince: profile.practiceSince,
      practiceSinceLabel: profile.practiceSince
        ? `Практикует с ${profile.practiceSince}`
        : null,
      practiceAreas: profile.practiceAreas.map((pa) => pa.practiceArea),
      ratingAvg: rating,
      reviewsCount: profile.reviewsCount,
      ratingExplanation: RATING_EXPLANATION,
      completedCasesCount: profile.completedCasesCount,
      licenseBadge: badge,
      createdAt: profile.user.createdAt,
    };
  }

  async getFirmProfile(firmId: string) {
    const firm = await this.prisma.firm.findFirst({
      where: {
        id: firmId,
        verificationStatus: 'APPROVED',
        isHiddenByAdmin: false,
        owner: {
          status: 'ACTIVE',
        },
      },
      include: {
        practiceAreas: {
          include: {
            practiceArea: {
              select: { id: true, code: true, title: true },
            },
          },
        },
      },
    });

    if (!firm) {
      throw new NotFoundException('Профиль конторы не найден');
    }

    const creds = await this.prisma.credential.findMany({
      where: {
        ownerType: 'FIRM',
        ownerId: firmId,
        status: 'APPROVED',
      },
      select: { type: true },
    });

    const badge = resolveLicenseBadge(creds.map((c) => c.type));
    const rating =
      firm.reviewsCount > 0 && firm.ratingAvg !== null
        ? Math.round(Number(firm.ratingAvg) * 10) / 10
        : null;

    // По FR-22 для конторы в публичном профиле список работников не отдаётся
    return {
      id: firm.id,
      kind: 'FIRM' as const,
      name: firm.name,
      unp: firm.unp,
      logoKey: firm.logoKey,
      description: firm.description,
      contacts: firm.contacts,
      practiceAreas: firm.practiceAreas.map((pa) => pa.practiceArea),
      ratingAvg: rating,
      reviewsCount: firm.reviewsCount,
      ratingExplanation: RATING_EXPLANATION,
      completedCasesCount: firm.completedCasesCount,
      licenseBadge: badge,
      createdAt: firm.createdAt,
    };
  }
}
