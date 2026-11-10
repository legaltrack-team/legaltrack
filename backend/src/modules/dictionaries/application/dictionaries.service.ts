//path: backend/src/modules/dictionaries/application/dictionaries.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';

@Injectable()
export class DictionariesService {
  constructor(private readonly prisma: PrismaService) {}

  async getActivePraciceAreas() {
    return this.prisma.practiceArea.findMany({
      where: { isActive: true },
      orderBy: { title: 'asc' },
    });
  }

  async getActiveCaseTypes() {
    return this.prisma.caseType.findMany({
      where: { isActive: true },
      orderBy: { title: 'asc' },
    });
  }
}
