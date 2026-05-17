import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Reaction, ReactionType } from './entities/reaction.entity';

@Injectable()
export class ReactionRepository {
  constructor(
    @InjectRepository(Reaction)
    private readonly repo: Repository<Reaction>,
  ) {}

  async findOne(userId: string, postId: string) {
    return this.repo.findOne({ where: { userId, postId } });
  }

  create(data: Partial<Reaction>) {
    return this.repo.create(data);
  }
  async save(reaction: Reaction) {
    return this.repo.save(reaction);
  }
  async remove(reaction: Reaction) {
    return this.repo.remove(reaction);
  }
  async count(postId: string, type: ReactionType) {
    return this.repo.count({ where: { postId, type } });
  }
}
