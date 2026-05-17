import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DEFAULT_LIMIT, DEFAULT_PAGE } from '../config/constants';
import { PostsRepository } from '../posts/posts.repository';
import { User } from '../users/entities/user.entity';
import { CommentsRepository } from './comments.repository';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { Comment } from './entities/comment.entity';

@Injectable()
export class CommentsService {
  constructor(
    private readonly commentsRepo: CommentsRepository,
    private readonly postsRepo: PostsRepository,
  ) {}

  async create(
    createCommentDto: CreateCommentDto,
    user: User,
  ): Promise<Comment> {
    const post = await this.postsRepo.findOne(createCommentDto.postId);

    if (!post) {
      throw new NotFoundException('Пост не найден');
    }

    const comment = this.commentsRepo.create({
      content: createCommentDto.content,
      author: user,
      authorId: user.id,
      post,
      postId: createCommentDto.postId,
    });

    return this.commentsRepo.save(comment);
  }

  async findByPost(
    postId: string,
    pagination: { page: number; limit: number },
  ): Promise<{
    data: Comment[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const post = await this.postsRepo.findOne(postId);
    if (!post) {
      throw new NotFoundException('Пост не найден');
    }

    const page = pagination.page ?? DEFAULT_PAGE;
    const limit = pagination.limit ?? DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const [comments, total] = await this.commentsRepo.findAndCount({
      where: { postId },
      relations: ['author'],
      order: { createdAt: 'DESC' },
      skip,
      take: limit,
    });

    return {
      data: comments,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async update(
    id: string,
    user: User,
    dto: UpdateCommentDto,
  ): Promise<Comment> {
    const comment = await this.commentsRepo.findOne(id, ['author']);
    if (!comment) {
      throw new NotFoundException('Комментарий не найден');
    }
    if (comment.authorId !== user.id) {
      throw new ForbiddenException(
        'Вы можете редактировать только свои комментарии',
      );
    }
    Object.assign(comment, dto);
    return this.commentsRepo.save(comment);
  }

  async remove(id: string, user: User): Promise<void> {
    const comment = await this.commentsRepo.findOne(id, ['author']);

    if (!comment) {
      throw new NotFoundException('Комментарий не найден');
    }

    if (comment.authorId !== user.id) {
      throw new ForbiddenException('Вы можете удалять только свои комментарии');
    }

    await this.commentsRepo.remove(comment);
  }
}
