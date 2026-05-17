import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class RefreshDto {
  @ApiProperty({
    description: 'Refresh-токен, полученный при аутентификации',
    example: 'eyJhbGciOiJIUzI1NiIs...',
  })
  @IsString()
  refreshToken!: string;
}
