/* eslint-disable @typescript-eslint/unbound-method */
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Post } from '../posts/entities/post.entity';
import { User } from '../users/entities/user.entity';
import { CommentsService } from './comments.service';
import { Comment } from './entities/comment.entity';

describe('CommentsService', () => {
  let service: CommentsService;
  let commentRepository: jest.Mocked<Repository<Comment>>;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  let postRepository: jest.Mocked<Repository<Post>>;

  const mockUser: Partial<User> = {
    id: 'user-1',
    email: 'test@test.com',
    username: 'testuser',
  };
  const mockPost: Partial<Post> = {
    id: 'post-1',
    title: 'Post',
    description: 'Desc',
  };
  const mockComment: Comment = {
    id: 'comment-1',
    content: 'Nice!',
    author: mockUser as User,
    authorId: 'user-1',
    postId: 'post-1',
    post: mockPost as Post,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockCommentRepository = {
    create: jest.fn().mockReturnValue(mockComment),
    save: jest.fn().mockResolvedValue(mockComment),
    findOne: jest.fn().mockResolvedValue(mockComment),
    remove: jest.fn().mockResolvedValue(undefined),
    findAndCount: jest.fn().mockResolvedValue([[mockComment], 1]),
  } as unknown as jest.Mocked<Repository<Comment>>;

  const mockPostRepository = {
    findOne: jest.fn().mockResolvedValue(mockPost),
  } as unknown as jest.Mocked<Repository<Post>>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommentsService,
        {
          provide: getRepositoryToken(Comment),
          useValue: mockCommentRepository,
        },
        { provide: getRepositoryToken(Post), useValue: mockPostRepository },
      ],
    }).compile();

    service = module.get<CommentsService>(CommentsService);
    commentRepository = module.get(getRepositoryToken(Comment));
    postRepository = module.get(getRepositoryToken(Post));
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a comment', async () => {
      const dto = { content: 'Test', postId: 'post-1' };
      const result = await service.create(dto, mockUser as User);
      expect(result).toEqual(mockComment);
    });

    it('should throw NotFoundException if post not found', async () => {
      mockPostRepository.findOne.mockResolvedValue(null);
      const dto = { content: 'Test', postId: 'invalid' };
      await expect(() => service.create(dto, mockUser as User)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findByPost', () => {
    it('should return paginated comments for a post', async () => {
      mockPostRepository.findOne.mockResolvedValue(mockPost as Post);
      const pagination = { page: 1, limit: 10 };
      const result = await service.findByPost('post-1', pagination);
      expect(result).toEqual({
        data: [mockComment],
        meta: {
          page: 1,
          limit: 10,
          total: 1,
          totalPages: 1,
        },
      });
      expect(mockCommentRepository.findAndCount).toHaveBeenCalledWith({
        where: { postId: 'post-1' },
        relations: ['author'],
        order: { createdAt: 'DESC' },
        skip: 0,
        take: 10,
      });
    });
  });

  describe('remove', () => {
    it('should remove comment if user is author', async () => {
      await service.remove('comment-1', mockUser as User);
      expect(commentRepository.remove).toHaveBeenCalled();
    });

    it('should throw ForbiddenException if not author', async () => {
      const anotherUser = { ...mockUser, id: 'user-2' } as User;
      await expect(() =>
        service.remove('comment-1', anotherUser),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
