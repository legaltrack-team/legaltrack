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
  MinLength,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

function parseJsonIfString(value: unknown) {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
}

function parseStringArrayIfString(value: unknown) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return [trimmed];
      }
    }
    return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return value;
}

export class UpdateMeDto {
  @IsOptional()
  @IsString()
  fullName?: string;

  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'Пароль должен содержать минимум 8 символов' })
  password?: string;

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
  @Transform(({ value }) => parseJsonIfString(value))
  @IsObject()
  contacts?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  legalConsultationName?: string | null;

  @IsOptional()
  @Type(() => Number)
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
  @Transform(({ value }) => parseStringArrayIfString(value))
  @IsArray()
  @IsUUID('all', { each: true })
  practiceAreaIds?: string[];
}
