// path: backend/src/modules/cases/dto/case.dto.ts
import { IsUUID, IsString, MinLength, MaxLength, IsEnum } from 'class-validator';
import { CaseStatus } from '@prisma/client';

export class CreateCaseDto {
  @IsUUID()
  caseTypeId: string;

  @IsUUID()
  templateId: string;

  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title: string;
}

export class ChangeCaseStatusDto {
  @IsEnum(CaseStatus)
  status: CaseStatus;
}
