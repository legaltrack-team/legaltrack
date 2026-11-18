// path: backend/src/modules/auth/dto/totp.dto.ts
import { IsString, IsNotEmpty, Length } from 'class-validator';

export class Setup2FaDto {
  @IsString()
  @IsNotEmpty({ message: 'Временный токен обязателен' })
  tempToken!: string;
}

export class Verify2FaDto {
  @IsString()
  @IsNotEmpty({ message: 'Временный токен обязателен' })
  tempToken!: string;

  @IsString()
  @Length(6, 6, { message: 'Код TOTP должен состоять из 6 цифр' })
  code!: string;
}
