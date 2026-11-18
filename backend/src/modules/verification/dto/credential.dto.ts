// path: backend/src/modules/verification/dto/credential.dto.ts
import { IsString, IsOptional, Matches, IsEnum, IsNotEmpty } from 'class-validator';

export enum CredentialType {
  ADVOCATE_LICENSE = 'ADVOCATE_LICENSE',
  LEGAL_SERVICES_LICENSE = 'LEGAL_SERVICES_LICENSE',
  ATTESTATION_CERTIFICATE = 'ATTESTATION_CERTIFICATE',
}

export class UploadCredentialDto {
  @IsEnum(CredentialType, { message: 'Недопустимый тип документа' })
  type!: CredentialType;

  @IsString()
  @IsNotEmpty()
  number!: string;

  @IsOptional()
  @Matches(/^\d{14}$/, { message: 'Номер в ЕРЛ должен содержать ровно 14 цифр' })
  registryNumber?: string;

  @IsString()
  @IsNotEmpty()
  issuedBy!: string;

  @IsString()
  @IsNotEmpty()
  issuedAt!: string;
}

export class ReviewCredentialDto {
  @IsEnum(['APPROVED', 'REJECTED', 'SUSPENDED'])
  action!: 'APPROVED' | 'REJECTED' | 'SUSPENDED';

  @IsOptional()
  @IsString()
  reason?: string;
}
