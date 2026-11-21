// path: backend/src/modules/auth/dto/register.dto.ts
import { IsEmail, IsString, MinLength, IsBoolean, IsOptional, Equals, IsNotEmpty, IsArray, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';

export class RegisterBaseDto {
  @IsEmail({}, { message: "Некорректный формат электронной почты" })
  email: string;

  @IsString()
  @MinLength(8, { message: 'Пароль должен содержать минимум 8 символов' })
  password: string;

  @IsBoolean()
  @Equals(true, { message: "Согласие на обработку ПДн обязательно" })
  consent: boolean;

  @IsString()
  @Equals('1.0', { message: "Ожидается версия согласия 1.0" })
  consentVersion: string;
}

export class RegisterClientDto extends RegisterBaseDto {
  @IsString()
  @IsNotEmpty({ message: "Имя обязательно" })
  firstName: string;

  @IsString()
  @IsNotEmpty({ message: "Фамили обязательна"})
  lastName: string;

  @IsString()
  @IsOptional()
  phone?: string;
}

export class RegisterLawyerDto extends RegisterBaseDto {
  @IsString()
  @IsNotEmpty({ message: "ФИО обязательно" })
  fullName: string;

  @IsString()
  @IsOptional()
  firmId?: string;  // Необязательное поле привязки к конторе

  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  practiceAreaIds?: string[];
}

export class RegisterFirmDto extends RegisterBaseDto {
  @IsString()
  @IsNotEmpty({ message: "Название конторы обязательно" })
  companyName: string;

  @IsString()
  @IsNotEmpty({ message: "УнП обязателен "})
  unp: string;

  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  practiceAreaIds?: string[];
}

