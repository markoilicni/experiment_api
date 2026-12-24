import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { ContentJobsService } from './content-jobs.service.js';

@ApiTags('topics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SUPER)
@Controller('topics/content-jobs')
export class ContentJobsController {
  constructor(private readonly contentJobsService: ContentJobsService) {}

  @Get('current')
  @ApiOkResponse({
    description: 'Current or last experimental content job status. SUPER only.',
  })
  current() {
    return this.contentJobsService.current();
  }

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOkResponse({
    description:
      'Starts the content job when idle. Returns 202 with running status. SUPER only.',
  })
  @ApiConflictResponse({
    description:
      'A content job is already running. Body is the current status.',
  })
  start() {
    return this.contentJobsService.start();
  }
}
