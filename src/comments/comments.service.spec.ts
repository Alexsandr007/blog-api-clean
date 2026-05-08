/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CommentsService } from './comments.service';
import { Comment } from './entities/comment.entity';
import { Post } from '../posts/entities/post.entity';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { User } from '../users/entities/user.entity';

describe('CommentsService', () => {
  let service: CommentsService;
  let commentRepository: Repository<Comment>;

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
    find: jest.fn().mockResolvedValue([mockComment]),
    findOne: jest.fn().mockResolvedValue(mockComment),
    remove: jest.fn().mockResolvedValue(undefined),
  };

  const mockPostRepository = {
    findOne: jest.fn().mockResolvedValue(mockPost),
  };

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
    commentRepository = module.get<Repository<Comment>>(
      getRepositoryToken(Comment),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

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
    it('should return comments for a post', async () => {
      mockPostRepository.findOne.mockResolvedValue(mockPost);
      const result = await service.findByPost('post-1');
      expect(result).toEqual([mockComment]);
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
