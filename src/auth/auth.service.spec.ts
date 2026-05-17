/* eslint-disable @typescript-eslint/unbound-method */
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';

import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;
  let accessTokenService: JwtService;
  let refreshTokenService: JwtService;

  const mockUser: Partial<User> = {
    id: 'uuid-1',
    email: 'test@test.com',
    username: 'testuser',
    password: 'hashedPassword',
    firstName: 'John',
    lastName: 'Doe',
    refreshTokenHash: null,
  };

  const mockUsersService = {
    create: jest.fn(),
    findByEmail: jest.fn(),
    validatePassword: jest.fn(),
    findById: jest.fn(),
    save: jest.fn(),
  };

  const mockAccessTokenService = {
    sign: jest.fn().mockReturnValue('access-token'),
  } as unknown as jest.Mocked<JwtService>;

  const mockRefreshTokenService = {
    sign: jest.fn().mockReturnValue('refresh-token'),
    verify: jest.fn(),
  } as unknown as jest.Mocked<JwtService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockAccessTokenService },
        { provide: 'refreshTokenService', useValue: mockRefreshTokenService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    accessTokenService = module.get<JwtService>(JwtService);
    refreshTokenService = module.get<JwtService>('refreshTokenService');
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('register', () => {
    it('should register a new user and return access and refresh tokens', async () => {
      const registerDto = {
        email: 'new@test.com',
        username: 'newuser',
        password: 'password123',
        firstName: 'John',
        lastName: 'Doe',
      };
      mockUsersService.create.mockResolvedValue(mockUser);

      const result = await service.register(registerDto);
      expect(result.access_token).toBe('access-token');
      expect(result.refresh_token).toBe('refresh-token');
      expect(result.user).not.toHaveProperty('password');
      expect(mockUsersService.create).toHaveBeenCalledWith(registerDto);
      expect(accessTokenService.sign).toHaveBeenCalledWith({
        sub: mockUser.id,
        email: mockUser.email,
        username: mockUser.username,
      });
      expect(refreshTokenService.sign).toHaveBeenCalledWith({
        sub: mockUser.id,
      });
      expect(mockUsersService.save).toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('should return both tokens for valid credentials', async () => {
      const loginDto = { email: 'test@test.com', password: 'password123' };
      mockUsersService.findByEmail.mockResolvedValue(mockUser);
      mockUsersService.validatePassword.mockResolvedValue(true);

      const result = await service.login(loginDto);
      expect(result.access_token).toBe('access-token');
      expect(result.refresh_token).toBe('refresh-token');
      expect(result.user).not.toHaveProperty('password');
    });

    it('should throw UnauthorizedException for invalid email', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);
      await expect(() =>
        service.login({ email: 'wrong@test.com', password: 'pass' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException for invalid password', async () => {
      mockUsersService.findByEmail.mockResolvedValue(mockUser);
      mockUsersService.validatePassword.mockResolvedValue(false);
      await expect(() =>
        service.login({ email: 'test@test.com', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('validateUser', () => {
    it('should return user if credentials are valid', async () => {
      mockUsersService.findByEmail.mockResolvedValue(mockUser);
      mockUsersService.validatePassword.mockResolvedValue(true);
      const result = await service.validateUser('test@test.com', 'pass');
      expect(result).toEqual(mockUser);
    });

    it('should return null if user not found', async () => {
      mockUsersService.findByEmail.mockResolvedValue(null);
      const result = await service.validateUser('test@test.com', 'pass');
      expect(result).toBeNull();
    });
  });

  describe('refreshTokens', () => {
    it('should return new pair of tokens when refresh token is valid', async () => {
      const oldRefreshToken = 'valid-refresh-token';
      mockRefreshTokenService.verify.mockReturnValue({ sub: mockUser.id });
      mockUsersService.findById.mockResolvedValue({
        ...mockUser,
        refreshTokenHash: 'hashed-refresh-token',
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.refreshTokens(oldRefreshToken);
      expect(result.access_token).toBe('access-token');
      expect(result.refresh_token).toBe('refresh-token');
      expect(mockRefreshTokenService.verify).toHaveBeenCalledWith(
        oldRefreshToken,
      );
      expect(mockUsersService.save).toHaveBeenCalled();
    });

    it('should throw UnauthorizedException if refresh token is expired/invalid', async () => {
      mockRefreshTokenService.verify.mockImplementation(() => {
        throw new Error('invalid');
      });
      await expect(service.refreshTokens('bad-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException if user has no refresh token hash', async () => {
      mockRefreshTokenService.verify.mockReturnValue({ sub: mockUser.id });
      mockUsersService.findById.mockResolvedValue({
        ...mockUser,
        refreshTokenHash: null,
      });
      await expect(service.refreshTokens('any')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('logout', () => {
    it('should clear refreshTokenHash and save user', async () => {
      const user = { ...mockUser, refreshTokenHash: 'some-hash' } as User;
      await service.logout(user);
      expect(user.refreshTokenHash).toBeNull();
      expect(mockUsersService.save).toHaveBeenCalledWith(user);
    });
  });
});
