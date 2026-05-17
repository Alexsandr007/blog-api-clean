/* eslint-disable @typescript-eslint/unbound-method */
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import { Post } from '../posts/entities/post.entity';
import { PostsRepository } from '../posts/posts.repository';
import { User } from '../users/entities/user.entity';
import { CommentsRepository } from './comments.repository';
import { CommentsService } from './comments.service';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { Comment } from './entities/comment.entity';

describe('CommentsService', () => {
  let service: CommentsService;
  let commentsRepo: jest.Mocked<CommentsRepository>;
  let postsRepo: jest.Mocked<PostsRepository>;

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

  const mockCommentsRepo = {
    create: jest.fn().mockReturnValue(mockComment),
    save: jest.fn().mockResolvedValue(mockComment),
    findOne: jest.fn().mockResolvedValue(mockComment),
    remove: jest.fn().mockResolvedValue(undefined),
    findAndCount: jest.fn().mockResolvedValue([[mockComment], 1]),
  } as unknown as jest.Mocked<CommentsRepository>;

  const mockPostsRepo = {
    findOne: jest.fn().mockResolvedValue(mockPost),
  } as unknown as jest.Mocked<PostsRepository>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommentsService,
        { provide: CommentsRepository, useValue: mockCommentsRepo },
        { provide: PostsRepository, useValue: mockPostsRepo },
      ],
    }).compile();

    service = module.get<CommentsService>(CommentsService);
    commentsRepo = module.get(CommentsRepository);
    postsRepo = module.get(PostsRepository);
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
      expect(postsRepo.findOne).toHaveBeenCalledWith('post-1');
    });

    it('should throw NotFoundException if post not found', async () => {
      mockPostsRepo.findOne.mockResolvedValue(null);
      const dto = { content: 'Test', postId: 'invalid' };
      await expect(() => service.create(dto, mockUser as User)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findByPost', () => {
    it('should return paginated comments for a post', async () => {
      mockPostsRepo.findOne.mockResolvedValue(mockPost as Post);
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
      expect(commentsRepo.findAndCount).toHaveBeenCalledWith({
        where: { postId: 'post-1' },
        relations: ['author'],
        order: { createdAt: 'DESC' },
        skip: 0,
        take: 10,
      });
      expect(postsRepo.findOne).toHaveBeenCalledWith('post-1');
    });
  });

  describe('update', () => {
    it('should update comment if user is author', async () => {
      const dto: UpdateCommentDto = { content: 'Updated' };
      const result = await service.update('comment-1', mockUser as User, dto);
      expect(result).toEqual(mockComment);
      expect(commentsRepo.findOne).toHaveBeenCalledWith('comment-1', [
        'author',
      ]);
      expect(commentsRepo.save).toHaveBeenCalled();
    });

    it('should throw ForbiddenException if not author', async () => {
      const anotherUser = { ...mockUser, id: 'user-2' } as User;
      await expect(() =>
        service.update('comment-1', anotherUser, { content: 'New' }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('remove', () => {
    it('should remove comment if user is author', async () => {
      await service.remove('comment-1', mockUser as User);
      expect(commentsRepo.remove).toHaveBeenCalled();
    });

    it('should throw ForbiddenException if not author', async () => {
      const anotherUser = { ...mockUser, id: 'user-2' } as User;
      await expect(() =>
        service.remove('comment-1', anotherUser),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
