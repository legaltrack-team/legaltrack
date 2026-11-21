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
import { CaseStatus } from '@prisma/client';

const toBoolean = ({ value }: { value: unknown }) => {
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return value;
};

export class GetCasesQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  @IsOptional()
  @IsEnum(CaseStatus)
  status?: CaseStatus;

  @IsOptional()
  @IsUUID()
  caseTypeId?: string;

  // Для юриста/конторы: фильтр по клиенту
  @IsOptional()
  @IsUUID()
  clientId?: string;

  // Для конторы: фильтр по работнику
  @IsOptional()
  @IsUUID()
  lawyerId?: string;

  // Для конторы: дела без назначенного юриста
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  unassigned?: boolean;

  // FR-36: без обновлений > 14 дней (по Case.lastUpdatedAt)
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  staleOnly?: boolean;

  // FR-36: поиск по номеру и названию
  @IsOptional()
  @IsString()
  q?: string;

  // FR-35: для клиента — активные или архивные (по умолчанию активные: не COMPLETED и не CANCELLED)
  @IsOptional()
  @IsIn(['active', 'archived'])
  scope?: 'active' | 'archived';
}
