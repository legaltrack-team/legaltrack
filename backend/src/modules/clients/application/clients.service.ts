// path: backend/src/modules/clients/application/clients.service.ts
import { ForbiddenException, Injectable } from '@nestjs/common';
import { CaseStatus, ClientLinkStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { ListClientsQueryDto } from '../dto/list-clients-query.dto';

export interface ActiveClientCaseItem {
  id: string;
  number: string;
  title: string;
  status: CaseStatus;
  clientLinkStatus: ClientLinkStatus;
  chatUrl: string;
}

export interface LawyerClientItem {
  clientId: string | null;
  fullName: string;
  email: string | null;
  phone: string | null;
  clientLinkStatus: ClientLinkStatus;
  isRegistered: boolean;
  activeCasesCount: number;
  activeCases: ActiveClientCaseItem[];
  primaryChatUrl: string;
}

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  async listLawyerClients(
    lawyerId: string,
    role: UserRole,
    query: ListClientsQueryDto,
  ): Promise<LawyerClientItem[]> {
    if (role !== UserRole.PRIVATE_LAWYER && role !== UserRole.FIRM_LAWYER) {
      throw new ForbiddenException('Раздел «Клиенты» доступен только юристам');
    }

    const activeCases = await this.prisma.case.findMany({
      where: {
        lawyerId,
        deletedAt: null,
        status: {
          notIn: [CaseStatus.COMPLETED, CaseStatus.CANCELLED],
        },
      },
      orderBy: {
        lastUpdatedAt: 'desc',
      },
      select: {
        id: true,
        number: true,
        title: true,
        status: true,
        clientId: true,
        clientLinkStatus: true,
        client: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
          },
        },
        linkRequests: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 1,
          select: {
            email: true,
          },
        },
      },
    });

    const grouped = new Map<string, LawyerClientItem>();

    for (const c of activeCases) {
      const inviteEmail = c.linkRequests[0]?.email ?? null;
      const fullName = c.client?.fullName ?? inviteEmail ?? 'Клиент не привязан';
      const email = c.client?.email ?? inviteEmail;
      const phone = c.client?.phone ?? null;

      const groupKey = c.clientId
        ? `user:${c.clientId}`
        : email
          ? `invite:${email.toLowerCase()}`
          : `case:${c.id}`;

      const caseItem: ActiveClientCaseItem = {
        id: c.id,
        number: c.number,
        title: c.title,
        status: c.status,
        clientLinkStatus: c.clientLinkStatus,
        chatUrl: `/cases/${c.id}/chat`,
      };

      const existing = grouped.get(groupKey);
      if (existing) {
        existing.activeCases.push(caseItem);
        existing.activeCasesCount = existing.activeCases.length;
        if (c.clientLinkStatus === ClientLinkStatus.CONFIRMED) {
          existing.clientLinkStatus = ClientLinkStatus.CONFIRMED;
        }
      } else {
        grouped.set(groupKey, {
          clientId: c.clientId ?? null,
          fullName,
          email,
          phone,
          clientLinkStatus: c.clientLinkStatus,
          isRegistered: Boolean(c.clientId),
          activeCasesCount: 1,
          activeCases: [caseItem],
          primaryChatUrl: caseItem.chatUrl,
        });
      }
    }

    let result = Array.from(grouped.values());

    if (query.search?.trim()) {
      const needle = query.search.trim().toLowerCase();
      result = result.filter(
        (item) =>
          item.fullName.toLowerCase().includes(needle) ||
          (item.email && item.email.toLowerCase().includes(needle)) ||
          (item.phone && item.phone.toLowerCase().includes(needle)) ||
          item.activeCases.some(
            (ac) =>
              ac.number.toLowerCase().includes(needle) ||
              ac.title.toLowerCase().includes(needle),
          ),
      );
    }

    return result;
  }
}
