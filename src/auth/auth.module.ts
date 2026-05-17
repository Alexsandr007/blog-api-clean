import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';

import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    UsersModule,
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow('JWT_SECRET'),
        signOptions: { expiresIn: config.get('JWT_EXPIRES_IN', '15m') },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    {
      provide: 'refreshTokenService',
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        return new JwtService({
          secret: config.getOrThrow('JWT_REFRESH_SECRET'),
          signOptions: {
            expiresIn: config.get('JWT_REFRESH_EXPIRES_IN', '15d'),
          },
        });
      },
    },
  ],
  exports: [AuthService],
})
export class AuthModule {}
