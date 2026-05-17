import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { DEFAULT_LIMIT, DEFAULT_PAGE } from '../config/constants';
import { User } from '../users/entities/user.entity';
import { CreatePostDto } from './dto/create-post.dto';
import { QueryPostsDto } from './dto/query-posts.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { Post } from './entities/post.entity';
import { Reaction, ReactionType } from './entities/reaction.entity';

export interface PostWithCounters extends Post {
  likes: number;
  dislikes: number;
}

@Injectable()
export class PostsService {
  constructor(
    @InjectRepository(Post)
    private postsRepository: Repository<Post>,
    @InjectRepository(Reaction)
    private reactionRepository: Repository<Reaction>,
  ) {}

  async create(
    createPostDto: CreatePostDto,
    user: User,
  ): Promise<PostWithCounters> {
    const post = this.postsRepository.create({
      ...createPostDto,
      author: user,
      authorId: user.id,
    });
    const savedPost = await this.postsRepository.save(post);
    return { ...savedPost, likes: 0, dislikes: 0 };
  }

  async findAll(query: QueryPostsDto) {
    const { page = DEFAULT_PAGE, limit = DEFAULT_LIMIT, search } = query;
    const skip = (page - 1) * limit;

    const queryBuilder = this.postsRepository
      .createQueryBuilder('post')
      .leftJoinAndSelect('post.author', 'author')
      .orderBy('post.createdAt', 'DESC')
      .skip(skip)
      .take(limit);

    if (search) {
      queryBuilder.andWhere(
        '(post.title ILIKE :search OR post.description ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    if (query.authorUsername) {
      queryBuilder.andWhere('author.username = :username', {
        username: query.authorUsername,
      });
    }

    if (query.dateFrom) {
      queryBuilder.andWhere('post.createdAt >= :dateFrom', {
        dateFrom: query.dateFrom,
      });
    }

    if (query.dateTo) {
      queryBuilder.andWhere('post.createdAt <= :dateTo', {
        dateTo: query.dateTo,
      });
    }

    const [posts, total] = await queryBuilder.getManyAndCount();

    const postsWithCounters = await Promise.all(
      posts.map(async (p) => {
        const [likes, dislikes] = await Promise.all([
          this.reactionRepository.count({
            where: { postId: p.id, type: ReactionType.LIKE },
          }),
          this.reactionRepository.count({
            where: { postId: p.id, type: ReactionType.DISLIKE },
          }),
        ]);
        return { ...p, likes, dislikes };
      }),
    );

    return {
      data: postsWithCounters,
      meta: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string): Promise<PostWithCounters> {
    const post = await this.postsRepository.findOne({
      where: { id },
      relations: ['author'],
    });

    if (!post) {
      throw new NotFoundException(`Пост с ID "${id}" не найден`);
    }

    const [likes, dislikes] = await Promise.all([
      this.reactionRepository.count({
        where: { postId: id, type: ReactionType.LIKE },
      }),
      this.reactionRepository.count({
        where: { postId: id, type: ReactionType.DISLIKE },
      }),
    ]);

    return { ...post, likes, dislikes };
  }

  async update(
    id: string,
    updatePostDto: UpdatePostDto,
    user: User,
  ): Promise<PostWithCounters> {
    const post = await this.findOne(id);

    if (post.authorId !== user.id) {
      throw new ForbiddenException('Вы можете редактировать только свои посты');
    }

    Object.assign(post, updatePostDto);
    await this.postsRepository.save(post);
    return this.findOne(id);
  }

  async remove(id: string, user: User): Promise<void> {
    const post = await this.findOne(id);

    if (post.authorId !== user.id) {
      throw new ForbiddenException('Вы можете удалять только свои посты');
    }

    await this.postsRepository.remove(post);
  }

  async changeReaction(
    postId: string,
    user: User,
    type: ReactionType,
  ): Promise<PostWithCounters> {
    const existing = await this.reactionRepository.findOne({
      where: { userId: user.id, postId },
    });

    if (existing) {
      if (existing.type === type) {
        await this.reactionRepository.remove(existing);
      } else {
        existing.type = type;
        await this.reactionRepository.save(existing);
      }
    } else {
      const reaction = this.reactionRepository.create({
        userId: user.id,
        postId,
        type,
      });
      await this.reactionRepository.save(reaction);
    }

    return this.findOne(postId);
  }
}
