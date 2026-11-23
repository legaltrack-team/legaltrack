// path: backend/src/modules/firms/dto/create-firm-member.dto.ts
import {
  IsEmail,
  IsString,
  IsOptional,
  IsArray,
  IsUUID,
  IsEnum,
  IsDateString,
  MaxLength,
  Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { CredentialType } from '@prisma/client';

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

export class CreateFirmMemberDto {
  @IsEmail({}, { message: 'Некорректный email' })
  email!: string;

  @IsString()
  @MaxLength(200)
  fullName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @IsOptional()
  @Transform(({ value }) => parseStringArray(value))
  @IsArray()
  @IsUUID('all', { each: true })
  practiceAreaIds?: string[];

  // Документ о квалификации работника (FR-10, FR-92)
  @IsEnum(CredentialType)
  credentialType!: CredentialType;

  @IsString()
  @MaxLength(64)
  credentialNumber!: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{14}$/, { message: 'Номер в ЕРЛ должен состоять из 14 цифр' })
  registryNumber?: string;

  @IsString()
  @MaxLength(255)
  issuedBy!: string;

  @IsDateString()
  issuedAt!: string;
}
