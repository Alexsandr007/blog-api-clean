import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';

import { User } from './entities/user.entity';
import { UsersRepository } from './users.repository';
import { UsersService } from './users.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

describe('UsersService', () => {
  let service: UsersService;

  const mockUser: User = {
    id: 'uuid-1',
    email: 'test@test.com',
    username: 'testuser',
    password: 'hashedPassword',
    firstName: 'John',
    lastName: 'Doe',
    createdAt: new Date(),
    updatedAt: new Date(),
    posts: [],
    comments: [],
    reactions: [],
  };

  const mockUsersRepo = {
    findByEmail: jest.fn(),
    findByUsername: jest.fn(),
    findById: jest.fn(),
    create: jest.fn().mockReturnValue(mockUser),
    save: jest.fn().mockResolvedValue(mockUser),
    remove: jest.fn().mockResolvedValue(undefined),
    findAndCount: jest.fn().mockResolvedValue([[mockUser], 1]),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: UsersRepository, useValue: mockUsersRepo },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findByEmail', () => {
    it('should return user if found', async () => {
      mockUsersRepo.findByEmail.mockResolvedValue(mockUser);
      const result = await service.findByEmail('test@test.com');
      expect(result).toEqual(mockUser);
    });

    it('should return null if not found', async () => {
      mockUsersRepo.findByEmail.mockResolvedValue(null);
      const result = await service.findByEmail('notfound@test.com');
      expect(result).toBeNull();
    });
  });

  describe('findById', () => {
    it('should return user', async () => {
      mockUsersRepo.findById.mockResolvedValue(mockUser);
      const result = await service.findById('uuid-1');
      expect(result).toEqual(mockUser);
    });

    it('should throw NotFoundException if user not found', async () => {
      mockUsersRepo.findById.mockResolvedValue(null);
      await expect(service.findById('uuid-2')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('should create a new user', async () => {
      const userData = {
        email: 'new@test.com',
        username: 'newuser',
        password: 'plainpass',
      };
      mockUsersRepo.findByEmail.mockResolvedValue(null);
      mockUsersRepo.findByUsername.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedPassword');

      const result = await service.create(userData);
      expect(result).toEqual(mockUser);
      expect(mockUsersRepo.create).toHaveBeenCalledWith({
        ...userData,
        password: 'hashedPassword',
      });
      expect(bcrypt.hash).toHaveBeenCalledWith('plainpass', expect.any(Number));
    });

    it('should throw ConflictException if email exists', async () => {
      const userData = {
        email: 'test@test.com',
        username: 'newuser',
        password: 'pass',
      };
      mockUsersRepo.findByEmail.mockResolvedValue(mockUser);
      await expect(service.create(userData)).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException if username exists', async () => {
      const userData = {
        email: 'new@test.com',
        username: 'testuser',
        password: 'pass',
      };
      mockUsersRepo.findByEmail.mockResolvedValue(null);
      mockUsersRepo.findByUsername.mockResolvedValue(mockUser);
      await expect(service.create(userData)).rejects.toThrow(ConflictException);
    });
  });

  describe('validatePassword', () => {
    it('should return true for valid password', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      const result = await service.validatePassword(mockUser, 'plainpass');
      expect(result).toBe(true);
    });

    it('should return false for invalid password', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);
      const result = await service.validatePassword(mockUser, 'wrongpass');
      expect(result).toBe(false);
    });
  });
});
