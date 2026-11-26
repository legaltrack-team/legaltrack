// path: backend/src/modules/cases/dto/case-query.dto.ts
import { Type, Transform } from 'class-transformer';
import {
  IsOptional,
  IsInt,
  Min,
  Max,
  IsEnum,
  IsUUID,
  IsString,
  IsBoolean,
  IsIn,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { CaseStatus } from '@prisma/client';

const toBoolean = ({ value }: { value: unknown }) => {
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return value;
};

export class GetCasesQueryDto {
  @ApiPropertyOptional({ description: 'Номер страницы (1-based)', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ description: 'Элементов на странице (макс. 100)', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  @ApiPropertyOptional({
    description: 'Фильтр по статусу дела',
    enum: CaseStatus,
  })
  @IsOptional()
  @IsEnum(CaseStatus)
  status?: CaseStatus;

  @ApiPropertyOptional({ description: 'Фильтр по типу дела (UUID)' })
  @IsOptional()
  @IsUUID()
  caseTypeId?: string;

  @ApiPropertyOptional({
    description: 'Фильтр по клиенту (UUID, для юриста/конторы/админа)',
  })
  @IsOptional()
  @IsUUID()
  clientId?: string;

  @ApiPropertyOptional({
    description: 'Фильтр по работнику конторы (UUID, для конторы)',
  })
  @IsOptional()
  @IsUUID()
  lawyerId?: string;

  @ApiPropertyOptional({
    description: 'Только дела без назначенного юриста (для конторы)',
    default: false,
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  unassigned?: boolean;

  @ApiPropertyOptional({
    description:
      'Только дела без обновлений > 14 дней (по Case.lastUpdatedAt)',
    default: false,
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  staleOnly?: boolean;

  @ApiPropertyOptional({
    description:
      'Поиск по номеру дела, названию или email клиента (ILIKE + trigram)',
  })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({
    description:
      'Область видимости: active — активные дела, archived — завершённые/отменённые',
    enum: ['active', 'archived'],
    default: 'active',
  })
  @IsOptional()
  @IsIn(['active', 'archived'])
  scope?: 'active' | 'archived';
}
