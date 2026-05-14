import { IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreatePostDto {
  @ApiProperty({
    example: 'Мой первый пост',
    description: 'Заголовок поста',
  })
  @IsString()
  @MinLength(3, { message: 'Заголовок должен быть минимум 3 символа' })
  @MaxLength(100, { message: 'Заголовок должен быть не более 100 символов' })
  title!: string;

  @ApiProperty({
    example: 'Это описание моего первого поста',
    description: 'Текст поста',
  })
  @IsString()
  @MinLength(10, { message: 'Описание должно быть минимум 10 символов' })
  description!: string;
}
