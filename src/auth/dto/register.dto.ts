import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({
    example: 'user@example.com',
    description: 'Email пользователя',
  })
  @IsEmail({}, { message: 'Некорректный email адрес' })
  email!: string;

  @ApiProperty({
    example: 'johndoe',
    description: 'Имя пользователя (от 3 до 30 символов)',
  })
  @IsString()
  @MinLength(3, { message: 'Имя пользователя должно быть минимум 3 символа' })
  @MaxLength(30, {
    message: 'Имя пользователя должно быть максимум 30 символов',
  })
  username!: string;

  @ApiProperty({
    example: 'password123',
    description: 'Пароль (минимум 6 символов)',
  })
  @IsString()
  @MinLength(6, { message: 'Пароль должен быть минимум 6 символов' })
  password!: string;

  @ApiProperty({
    example: 'John',
    required: false,
    description: 'Имя',
  })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiProperty({
    example: 'Doe',
    required: false,
    description: 'Фамилия',
  })
  @IsOptional()
  @IsString()
  lastName?: string;
}
