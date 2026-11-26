// path: backend/src/modules/clients/dto/list-clients-query.dto.ts
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ListClientsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
