import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';

import {
  BCRYPT_SALT_ROUNDS,
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
} from '../config/constants';
import { UpdateUserDto } from './dto/update-user.dto';
import { User } from './entities/user.entity';
import { UsersRepository } from './users.repository';

@Injectable()
export class UsersService {
  constructor(private readonly usersRepo: UsersRepository) {}

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepo.findByEmail(email);
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.usersRepo.findByUsername(username);
  }

  async findAll(page = DEFAULT_PAGE, limit = DEFAULT_LIMIT) {
    const [users, total] = await this.usersRepo.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
    });
    return {
      data: users.map((user) => this.sanitizeUser(user)),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findById(id: string): Promise<User> {
    const user = await this.usersRepo.findById(id);

    if (!user) {
      throw new NotFoundException(`Пользователь с ID "${id}" не найден`);
    }

    return user;
  }

  async create(userData: Partial<User>): Promise<User> {
    const [existingEmail, existingUsername] = await Promise.all([
      userData.email ? this.usersRepo.findByEmail(userData.email) : null,
      userData.username
        ? this.usersRepo.findByUsername(userData.username)
        : null,
    ]);

    if (existingEmail) {
      throw new ConflictException('Пользователь с таким email уже существует');
    }
    if (existingUsername) {
      throw new ConflictException('Пользователь с таким именем уже существует');
    }

    if (userData.password) {
      userData.password = await bcrypt.hash(
        userData.password,
        BCRYPT_SALT_ROUNDS,
      );
    }

    const user = this.usersRepo.create(userData);
    return this.usersRepo.save(user);
  }

  async update(id: string, dto: UpdateUserDto): Promise<User> {
    const user = await this.findById(id);
    if (dto.email && dto.email !== user.email) {
      const conflict = await this.usersRepo.findByEmail(dto.email);
      if (conflict) throw new ConflictException('Email уже используется');
    }
    if (dto.username && dto.username !== user.username) {
      const conflict = await this.usersRepo.findByUsername(dto.username);
      if (conflict) throw new ConflictException('Username уже используется');
    }
    Object.assign(user, dto);
    return this.usersRepo.save(user);
  }

  async remove(id: string): Promise<void> {
    const user = await this.findById(id);
    await this.usersRepo.remove(user);
  }

  async save(user: User): Promise<User> {
    return this.usersRepo.save(user);
  }

  private sanitizeUser = (user: User) => {
    const { ...rest } = user;
    return rest;
  };

  async validatePassword(user: User, password: string): Promise<boolean> {
    return bcrypt.compare(password, user.password);
  }
}
