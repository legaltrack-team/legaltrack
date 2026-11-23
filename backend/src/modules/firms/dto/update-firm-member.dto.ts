// path: backend/src/modules/firms/dto/update-firm-member.dto.ts
import {
  IsOptional,
  IsString,
  IsArray,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

function parseStringArray(value: unknown) {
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

export class UpdateFirmMemberDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  fullName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  legalConsultationName?: string | null;

  @IsOptional()
  @Transform(({ value }) => parseStringArray(value))
  @IsArray()
  @IsUUID('all', { each: true })
  practiceAreaIds?: string[];
}
