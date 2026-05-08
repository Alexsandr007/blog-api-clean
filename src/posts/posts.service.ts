import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Post } from './entities/post.entity';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { User } from '../users/entities/user.entity';
import { Reaction, ReactionType } from './entities/reaction.entity';

@Injectable()
export class PostsService {
  constructor(
    @InjectRepository(Post)
    private postsRepository: Repository<Post>,
    @InjectRepository(Reaction)
    private reactionRepository: Repository<Reaction>,
  ) {}

  async create(createPostDto: CreatePostDto, user: User): Promise<Post> {
    const post = this.postsRepository.create({
      ...createPostDto,
      author: user,
      authorId: user.id,
    });
    return this.postsRepository.save(post);
  }

  async findAll(query: { page?: number; limit?: number; search?: string }) {
    const { page = 1, limit = 10, search } = query;
    const skip = (page - 1) * limit;

    const queryBuilder = this.postsRepository
      .createQueryBuilder('post')
      .leftJoinAndSelect('post.author', 'author') // подгружаем автора
      .orderBy('post.createdAt', 'DESC')
      .skip(skip)
      .take(limit);

    if (search) {
      queryBuilder.where(
        'post.title ILIKE :search OR post.description ILIKE :search',
        { search: `%${search}%` },
      );
    }

    const [posts, total] = await queryBuilder.getManyAndCount();

    return {
      data: posts,
      meta: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string): Promise<Post> {
    const post = await this.postsRepository.findOne({
      where: { id },
      relations: ['author'], // подгружаем автора
    });

    if (!post) {
      throw new NotFoundException(`Пост с ID "${id}" не найден`);
    }

    return post;
  }

  async update(
    id: string,
    updatePostDto: UpdatePostDto,
    user: User,
  ): Promise<Post> {
    const post = await this.findOne(id);

    if (post.authorId !== user.id) {
      throw new ForbiddenException('Вы можете редактировать только свои посты');
    }

    Object.assign(post, updatePostDto);
    return this.postsRepository.save(post);
  }

  async remove(id: string, user: User): Promise<void> {
    const post = await this.findOne(id);

    if (post.authorId !== user.id) {
      throw new ForbiddenException('Вы можете удалять только свои посты');
    }

    await this.postsRepository.remove(post);
  }

  async likePost(id: string, user: User): Promise<Post> {
    const post = await this.findOne(id);
    const existing = await this.reactionRepository.findOne({
      where: { userId: user.id, postId: id },
    });

    if (existing) {
      if (existing.type === ReactionType.LIKE) {
        await this.reactionRepository.remove(existing);
      } else {
        existing.type = ReactionType.LIKE;
        await this.reactionRepository.save(existing);
      }
    } else {
      const reaction = this.reactionRepository.create({
        userId: user.id,
        postId: id,
        type: ReactionType.LIKE,
      });
      await this.reactionRepository.save(reaction);
    }

    return this.updateCountersAndReturn(post);
  }

  async dislikePost(id: string, user: User): Promise<Post> {
    const post = await this.findOne(id);
    const existing = await this.reactionRepository.findOne({
      where: { userId: user.id, postId: id },
    });

    if (existing) {
      if (existing.type === ReactionType.DISLIKE) {
        await this.reactionRepository.remove(existing);
      } else {
        existing.type = ReactionType.DISLIKE;
        await this.reactionRepository.save(existing);
      }
    } else {
      const reaction = this.reactionRepository.create({
        userId: user.id,
        postId: id,
        type: ReactionType.DISLIKE,
      });
      await this.reactionRepository.save(reaction);
    }

    return this.updateCountersAndReturn(post);
  }

  private async updateCountersAndReturn(post: Post): Promise<Post> {
    const [likesCount, dislikesCount] = await Promise.all([
      this.reactionRepository.count({
        where: { postId: post.id, type: ReactionType.LIKE },
      }),
      this.reactionRepository.count({
        where: { postId: post.id, type: ReactionType.DISLIKE },
      }),
    ]);

    post.likes = likesCount;
    post.dislikes = dislikesCount;
    await this.postsRepository.save(post);

    return this.findOne(post.id);
  }
}
