import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { User } from './entities/user.entity';

@Injectable()
export class UsersRepository {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
  ) {}

  async findByEmail(email: string) {
    return this.repo.findOne({ where: { email } });
  }

  async findByUsername(username: string) {
    return this.repo.findOne({ where: { username } });
  }

  async findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  create(data: Partial<User>) {
    return this.repo.create(data);
  }
  save(user: User) {
    return this.repo.save(user);
  }
  remove(user: User) {
    return this.repo.remove(user);
  }
  async findAndCount(options: { skip: number; take: number }) {
    return this.repo.findAndCount({
      ...options,
      order: { createdAt: 'DESC' },
    });
  }
}
