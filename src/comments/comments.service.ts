import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Comment } from './entities/comment.entity';
import { CreateCommentDto } from './dto/create-comment.dto';
import { User } from '../users/entities/user.entity';
import { Post } from '../posts/entities/post.entity';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { DEFAULT_LIMIT, DEFAULT_PAGE } from 'src/config/constants';

@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(Comment)
    private commentsRepository: Repository<Comment>,
    @InjectRepository(Post)
    private postsRepository: Repository<Post>,
  ) {}

  async create(
    createCommentDto: CreateCommentDto,
    user: User,
  ): Promise<Comment> {
    const post = await this.postsRepository.findOne({
      where: { id: createCommentDto.postId },
    });

    if (!post) {
      throw new NotFoundException('Пост не найден');
    }

    const comment = this.commentsRepository.create({
      content: createCommentDto.content,
      author: user,
      authorId: user.id,
      post,
      postId: createCommentDto.postId,
    });

    return this.commentsRepository.save(comment);
  }

  async findByPost(
    postId: string,
    pagination: { page: number; limit: number },
  ): Promise<{
    data: Comment[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const post = await this.postsRepository.findOne({ where: { id: postId } });
    if (!post) {
      throw new NotFoundException('Пост не найден');
    }

    const page = pagination.page ?? DEFAULT_PAGE;
    const limit = pagination.limit ?? DEFAULT_LIMIT;
    const skip = (page - 1) * limit;

    const [comments, total] = await this.commentsRepository.findAndCount({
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
    const comment = await this.commentsRepository.findOne({
      where: { id },
      relations: ['author'],
    });
    if (!comment) {
      throw new NotFoundException('Комментарий не найден');
    }
    if (comment.authorId !== user.id) {
      throw new ForbiddenException(
        'Вы можете редактировать только свои комментарии',
      );
    }
    Object.assign(comment, dto);
    return this.commentsRepository.save(comment);
  }

  async remove(id: string, user: User): Promise<void> {
    const comment = await this.commentsRepository.findOne({
      where: { id },
      relations: ['author'],
    });

    if (!comment) {
      throw new NotFoundException('Комментарий не найден');
    }

    if (comment.authorId !== user.id) {
      throw new ForbiddenException('Вы можете удалять только свои комментарии');
    }

    await this.commentsRepository.remove(comment);
  }
}
