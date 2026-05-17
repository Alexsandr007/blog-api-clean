import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Post } from './entities/post.entity';

@Injectable()
export class PostsRepository {
  constructor(
    @InjectRepository(Post)
    private readonly repo: Repository<Post>,
  ) {}

  create(data: Partial<Post>) {
    return this.repo.create(data);
  }
  save(post: Post) {
    return this.repo.save(post);
  }
  async findOne(id: string, relations?: string[]) {
    return this.repo.findOne({ where: { id }, relations });
  }
  remove(post: Post) {
    return this.repo.remove(post);
  }
  createQueryBuilder(alias: string) {
    return this.repo.createQueryBuilder(alias);
  }
}
