import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Comment } from './entities/comment.entity';

@Injectable()
export class CommentsRepository {
  constructor(
    @InjectRepository(Comment)
    private readonly repo: Repository<Comment>,
  ) {}

  create(data: Partial<Comment>) {
    return this.repo.create(data);
  }
  async save(comment: Comment) {
    return this.repo.save(comment);
  }
  async findOne(id: string, relations?: string[]) {
    return this.repo.findOne({ where: { id }, relations });
  }
  remove(comment: Comment) {
    return this.repo.remove(comment);
  }
  async findAndCount(options: {
    where: any;
    relations?: string[];
    order?: any;
    skip: number;
    take: number;
  }) {
    return this.repo.findAndCount(options);
  }
}
