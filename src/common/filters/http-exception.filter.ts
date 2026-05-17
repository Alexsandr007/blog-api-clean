import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

import { WinstonLoggerService } from '../logger/winston-logger.service';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: WinstonLoggerService) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const isUniqueViolation =
      exception instanceof QueryFailedError &&
      'code' in (exception.driverError ?? {}) &&
      (exception.driverError as { code: string }).code === '23505';

    let statusCode: number;
    let message: string | object;

    if (isUniqueViolation) {
      statusCode = HttpStatus.CONFLICT;
      message = 'Запись с такими данными уже существует';
    } else if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      message =
        typeof exceptionResponse === 'string'
          ? exceptionResponse
          : (exceptionResponse as Record<string, unknown>).message ||
            exceptionResponse;
    } else {
      statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
      message = 'Internal server error';
    }

    const errorMessage =
      typeof message === 'string' ? message : JSON.stringify(message);
    const stack = exception instanceof Error ? exception.stack : undefined;

    this.logger.error(
      `${request.method} ${request.url} ${statusCode} - ${errorMessage}`,
      stack,
      'ExceptionFilter',
    );

    response.status(statusCode).json({
      statusCode,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
