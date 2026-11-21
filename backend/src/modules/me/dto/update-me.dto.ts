// path: backend/src/modules/me/dto/update-me.dto.ts
import {
  IsOptional,
  IsString,
  IsInt,
  Min,
  Max,
  IsArray,
  IsUUID,
  IsObject,
} from 'class-validator';

export class UpdateMeDto {
  @IsOptional()
  @IsString()
  fullName?: string;

  @IsOptional()
  @IsString()
  phone?: string | null;

  @IsOptional()
  @IsString()
  photoKey?: string | null;

  // Частный юрист (PRIVATE_LAWYER)
  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsObject()
  contacts?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  legalConsultationName?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1950)
  @Max(2026)
  practiceSince?: number | null;

  // Контора (FIRM)
  @IsOptional()
  @IsString()
  firmName?: string;

  @IsOptional()
  @IsString()
  logoKey?: string | null;

  // Сферы права для PRIVATE_LAWYER и FIRM
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  practiceAreaIds?: string[];
}
