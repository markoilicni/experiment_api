import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  MaxFileSizeValidator,
  Param,
  ParseArrayPipe,
  ParseFilePipe,
  Patch,
  Post,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CreateTopicDto } from './dto/create-topic.dto.js';
import { UpdateTopicDto } from './dto/update-topic.dto.js';
import { TOPIC_IMAGE_MAX_BYTES } from './topic-image-storage.js';
import { TopicsService } from './topics.service.js';

type AuthRequest = {
  user: { id: string; username: string; role: Role };
};

@ApiTags('topics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller()
export class TopicsController {
  constructor(private readonly topicsService: TopicsService) {}

  @Post('topic-groups/:topicGroupId/topics')
  @Roles(Role.SUPER, Role.PDP)
  @ApiCreatedResponse({ description: 'Topic created' })
  @ApiNotFoundResponse({ description: 'Topic group not found' })
  @ApiForbiddenResponse({
    description: 'PDP writing outside their assigned disciplines',
  })
  @ApiConflictResponse({
    description: 'Topic name already exists in this topic group',
  })
  create(
    @Param('topicGroupId') topicGroupId: string,
    @Body() dto: CreateTopicDto,
    @Req() req: AuthRequest,
  ) {
    return this.topicsService.create(topicGroupId, dto, req.user);
  }

  @Post('topic-groups/:topicGroupId/topics/batch')
  @Roles(Role.SUPER, Role.PDP)
  @ApiBody({ type: CreateTopicDto, isArray: true })
  @ApiCreatedResponse({
    description:
      'Topics created in one transaction. Rejects the whole batch with 409 if any name collides in the group or within the batch.',
  })
  @ApiNotFoundResponse({ description: 'Topic group not found' })
  @ApiForbiddenResponse({
    description: 'PDP writing outside their assigned disciplines',
  })
  @ApiConflictResponse({
    description: 'Topic name already exists in this topic group',
  })
  createBatch(
    @Param('topicGroupId') topicGroupId: string,
    @Body(
      new ParseArrayPipe({
        items: CreateTopicDto,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    )
    dtos: CreateTopicDto[],
    @Req() req: AuthRequest,
  ) {
    return this.topicsService.createBatch(topicGroupId, dtos, req.user);
  }

  @Public()
  @Get('topic-groups/:topicGroupId/topics')
  @ApiOkResponse({
    description:
      'List topics for a topic group (public). Sorted by isPdp desc, then createdAt desc. Full topic fields including content JSON.',
  })
  @ApiNotFoundResponse({ description: 'Topic group not found' })
  findAll(@Param('topicGroupId') topicGroupId: string) {
    return this.topicsService.findAll(topicGroupId);
  }

  @Public()
  @Get('topics/by-slug/:slug')
  @ApiOkResponse({
    description:
      'Get topic by slug (public). Same fields as get-by-id, including content.',
  })
  @ApiNotFoundResponse({ description: 'Topic not found' })
  findBySlug(@Param('slug') slug: string) {
    return this.topicsService.findBySlug(slug);
  }

  @Public()
  @Get('topics/:id')
  @ApiOkResponse({
    description:
      'Get topic by id (public). Same fields as get-by-slug, including content.',
  })
  @ApiNotFoundResponse({ description: 'Topic not found' })
  findOne(@Param('id') id: string) {
    return this.topicsService.findOne(id);
  }

  @Patch('topics/:id')
  @Roles(Role.SUPER, Role.PDP, Role.MANAGER)
  @ApiOkResponse({
    description:
      'Topic updated. SUPER/PDP may change catalog fields (PDP: own disciplines). SUPER/MANAGER may set needsContentUpdate and contentUpdateNote. MANAGER may only change those two flags.',
  })
  @ApiNotFoundResponse({ description: 'Topic or topic group not found' })
  @ApiForbiddenResponse({
    description:
      'PDP writing outside their assigned disciplines, or role not allowed for the fields in the body',
  })
  @ApiConflictResponse({
    description: 'Topic name already exists in this topic group',
  })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateTopicDto,
    @Req() req: AuthRequest,
  ) {
    return this.topicsService.update(id, dto, req.user);
  }

  @Delete('topics/:id')
  @Roles(Role.SUPER, Role.PDP)
  @ApiOkResponse({ description: 'Topic deleted' })
  @ApiNotFoundResponse({ description: 'Topic not found' })
  @ApiForbiddenResponse({
    description: 'PDP writing outside their assigned disciplines',
  })
  remove(@Param('id') id: string, @Req() req: AuthRequest) {
    return this.topicsService.remove(id, req.user);
  }

  @Post('topics/:topicId/images')
  @Roles(Role.SUPER, Role.PDP)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: TOPIC_IMAGE_MAX_BYTES },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiCreatedResponse({
    description:
      'Stores an SVG/PNG/JPEG under assets/topics as {slug}-{n}.{ext}. Does not mutate Topic.content; returns { name, url, contentType, size }.',
  })
  @ApiNotFoundResponse({ description: 'Topic not found' })
  @ApiForbiddenResponse({
    description: 'PDP writing outside their assigned disciplines',
  })
  uploadImage(
    @Param('topicId') topicId: string,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: TOPIC_IMAGE_MAX_BYTES }),
        ],
      }),
    )
    file: Express.Multer.File,
    @Req() req: AuthRequest,
  ) {
    return this.topicsService.uploadImage(topicId, file, req.user);
  }

  @Public()
  @Get('assets/topics/:fileName')
  @ApiOkResponse({
    description:
      'Serves a topic image with long Cache-Control and ETag. No JWT. Returns 304 when If-None-Match matches. SVG responses include CSP and nosniff.',
  })
  @ApiNotFoundResponse({ description: 'Image file not found' })
  async getImage(
    @Param('fileName') fileName: string,
    @Headers('if-none-match') ifNoneMatch: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.topicsService.getImage(fileName, ifNoneMatch);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('ETag', result.etag);
    for (const [name, value] of Object.entries(result.headers)) {
      res.setHeader(name, value);
    }
    if (result.notModified) {
      res.status(304);
      return;
    }
    return new StreamableFile(result.stream, { type: result.contentType });
  }
}
