import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { UpdateUserDto } from './dto/update-user.dto';
import * as bcrypt from 'bcrypt';
import {
  BCRYPT_SALT_ROUNDS,
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
} from 'src/config/constants';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
  ) {}

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { email },
    });
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { username },
    });
  }

  async findAll(page = DEFAULT_PAGE, limit = DEFAULT_LIMIT) {
    const [users, total] = await this.usersRepository.findAndCount({
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: 'DESC' },
    });
    return {
      data: users.map(this.sanitizeUser),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findById(id: string): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException(`Пользователь с ID "${id}" не найден`);
    }

    return user;
  }

  async create(userData: Partial<User>): Promise<User> {
    const existingUser = await this.usersRepository.findOne({
      where: [{ email: userData.email }, { username: userData.username }],
    });

    if (existingUser) {
      if (existingUser.email === userData.email) {
        throw new ConflictException(
          'Пользователь с таким email уже существует',
        );
      }
      if (existingUser.username === userData.username) {
        throw new ConflictException(
          'Пользователь с таким именем уже существует',
        );
      }
    }

    if (userData.password) {
      userData.password = await bcrypt.hash(
        userData.password,
        BCRYPT_SALT_ROUNDS,
      );
    }

    const user = this.usersRepository.create(userData);
    return this.usersRepository.save(user);
  }

  async update(id: string, dto: UpdateUserDto): Promise<User> {
    const user = await this.findById(id);
    if (dto.email && dto.email !== user.email) {
      const conflict = await this.findByEmail(dto.email);
      if (conflict) throw new ConflictException('Email уже используется');
    }
    if (dto.username && dto.username !== user.username) {
      const conflict = await this.findByUsername(dto.username);
      if (conflict) throw new ConflictException('Username уже используется');
    }
    Object.assign(user, dto);
    return this.usersRepository.save(user);
  }

  async remove(id: string): Promise<void> {
    const user = await this.findById(id);
    await this.usersRepository.remove(user);
  }

  async save(user: User): Promise<User> {
    return this.usersRepository.save(user);
  }

  private sanitizeUser = (user: User) => {
    const { ...rest } = user;
    return rest;
  };

  async validatePassword(user: User, password: string): Promise<boolean> {
    return bcrypt.compare(password, user.password);
  }
}
