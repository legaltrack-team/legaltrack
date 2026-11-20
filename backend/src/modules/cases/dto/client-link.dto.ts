// path: backend/src/modules/cases/dto/client-link.dto.ts
import { IsString, IsOptional, ValidateIf, IsEmail } from 'class-validator';

export class CreateClientLinkRequestDto {
  @IsOptional()
  @IsString()
  @ValidateIf((o) => !o.email)
  clientCode?: string;

  @IsOptional()
  @IsEmail()
  @ValidateIf((o) => !o.clientCode)
  email?: string;
}
