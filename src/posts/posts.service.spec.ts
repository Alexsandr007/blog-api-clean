/* eslint-disable @typescript-eslint/unbound-method, @typescript-eslint/no-unsafe-return */
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { User } from '../users/entities/user.entity';
import { Post } from './entities/post.entity';
import { Reaction, ReactionType } from './entities/reaction.entity';
import { PostsService, PostWithCounters } from './posts.service';

describe('PostsService', () => {
  let service: PostsService;
  let postRepository: Repository<Post>;

  const mockUser: User = {
    id: 'user-1',
    email: 'test@test.com',
    username: 'testuser',
    password: 'pass',
    firstName: '',
    lastName: '',
    posts: [],
    comments: [],
    reactions: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockPost: Post = {
    id: 'post-1',
    title: 'Test Post',
    description: 'Test Description',
    author: mockUser,
    authorId: 'user-1',
    reactions: [],
    comments: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockPostWithCounters: PostWithCounters = {
    ...mockPost,
    likes: 0,
    dislikes: 0,
  };

  const mockPostRepository = {
    create: jest.fn().mockReturnValue(mockPost),
    save: jest.fn().mockResolvedValue(mockPost),
    findOne: jest.fn().mockResolvedValue(mockPost),
    createQueryBuilder: jest.fn().mockReturnValue({
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[mockPost], 1]),
    } as any),
    remove: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<Repository<Post>>;

  const mockReactionRepository = {
    findOne: jest.fn(),
    save: jest.fn(),
    create: jest.fn().mockImplementation((r) => r),
    remove: jest.fn().mockResolvedValue(undefined),
    count: jest.fn().mockResolvedValue(0),
  } as unknown as jest.Mocked<Repository<Reaction>>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PostsService,
        { provide: getRepositoryToken(Post), useValue: mockPostRepository },
        {
          provide: getRepositoryToken(Reaction),
          useValue: mockReactionRepository,
        },
      ],
    }).compile();

    service = module.get<PostsService>(PostsService);
    postRepository = module.get<Repository<Post>>(getRepositoryToken(Post));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a post and return it with zero counters', async () => {
      const dto = { title: 'New', description: 'Desc' };
      const result = await service.create(dto, mockUser);
      expect(result).toEqual(mockPostWithCounters);
      expect(postRepository.create).toHaveBeenCalledWith({
        ...dto,
        author: mockUser,
        authorId: 'user-1',
      });
    });
  });

  describe('findOne', () => {
    it('should return post with counters if found', async () => {
      mockPostRepository.findOne.mockResolvedValue(mockPost);
      const result = await service.findOne('post-1');
      expect(result).toEqual(mockPostWithCounters);
      expect(mockReactionRepository.count).toHaveBeenCalledTimes(2);
    });

    it('should throw NotFoundException if not found', async () => {
      mockPostRepository.findOne.mockResolvedValue(null);
      await expect(() => service.findOne('post-2')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should update post if user is author', async () => {
      const dto = { title: 'Updated' };
      mockPostRepository.findOne.mockResolvedValue(mockPostWithCounters);
      await service.update('post-1', dto, mockUser);
      expect(postRepository.save).toHaveBeenCalled();
    });

    it('should throw ForbiddenException if user is not author', async () => {
      const anotherUser = { ...mockUser, id: 'user-2' };
      mockPostRepository.findOne.mockResolvedValue(mockPostWithCounters);
      await expect(() =>
        service.update('post-1', {}, anotherUser),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('remove', () => {
    it('should remove post if user is author', async () => {
      mockPostRepository.findOne.mockResolvedValue(mockPostWithCounters);
      await service.remove('post-1', mockUser);
      expect(postRepository.remove).toHaveBeenCalledWith(mockPostWithCounters);
    });

    it('should throw ForbiddenException if user is not author', async () => {
      const anotherUser = { ...mockUser, id: 'user-2' };
      mockPostRepository.findOne.mockResolvedValue(mockPostWithCounters);
      await expect(() => service.remove('post-1', anotherUser)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('changeReaction', () => {
    it('should add a reaction and return post with updated counters', async () => {
      mockPostRepository.findOne.mockResolvedValue(mockPostWithCounters);
      mockReactionRepository.findOne.mockResolvedValue(null);
      const result = await service.changeReaction(
        'post-1',
        mockUser,
        ReactionType.LIKE,
      );
      expect(result).toEqual(mockPostWithCounters);
      expect(mockReactionRepository.create).toHaveBeenCalled();
      expect(mockReactionRepository.save).toHaveBeenCalled();
    });
  });
});
