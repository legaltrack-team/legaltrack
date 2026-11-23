// path: backend/src/modules/stages/dto/stage.dto.ts
import {
  IsString,
  IsOptional,
  MaxLength,
  MinLength,
  IsDateString,
  IsInt,
  Min,
  IsEnum,
  IsArray,
  IsUUID,
  ArrayMinSize,
} from 'class-validator';
import { CaseStageStatus } from '@prisma/client';

export class CreateCaseStageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000, { message: 'Пояснение для клиента не должно превышать 2000 символов' })
  clientNote?: string;

  @IsOptional()
  @IsDateString({}, { message: 'plannedEnd должна быть корректной датой в формате ISO' })
  plannedEnd?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  order?: number;
}

export class UpdateCaseStageDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000, { message: 'Пояснение для клиента не должно превышать 2000 символов' })
  clientNote?: string;

  @IsOptional()
  @IsDateString({}, { message: 'plannedEnd должна быть корректной датой в формате ISO' })
  plannedEnd?: string | null;

  @IsOptional()
  @IsEnum(CaseStageStatus)
  status?: CaseStageStatus;
}

export class ReorderCaseStagesDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  stageIds!: string[];
}
