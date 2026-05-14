import { IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateCommentDto {
  @ApiProperty({
    description: 'Текст комментария',
    example: 'Отличный пост!',
    minLength: 1,
    maxLength: 1000,
  })
  @IsString()
  @MinLength(1, { message: 'Комментарий не может быть пустым' })
  @MaxLength(1000, { message: 'Комментарий не должен превышать 1000 символов' })
  content!: string;

  @ApiProperty({
    description: 'ID поста, к которому оставляется комментарий',
    example: '4d5fbe1d-31c7-45db-aecb-347e311b4cfa',
  })
  @IsString()
  postId!: string;
}
