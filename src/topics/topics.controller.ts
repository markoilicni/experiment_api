import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseArrayPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CreateTopicDto } from './dto/create-topic.dto.js';
import { UpdateTopicDto } from './dto/update-topic.dto.js';
import { TopicsService } from './topics.service.js';

@ApiTags('topics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller()
export class TopicsController {
  constructor(private readonly topicsService: TopicsService) {}

  @Post('topic-groups/:topicGroupId/topics')
  @Roles(Role.SUPER)
  @ApiCreatedResponse({ description: 'Topic created' })
  @ApiNotFoundResponse({ description: 'Topic group not found' })
  @ApiConflictResponse({
    description: 'Topic name already exists in this topic group',
  })
  create(
    @Param('topicGroupId') topicGroupId: string,
    @Body() dto: CreateTopicDto,
  ) {
    return this.topicsService.create(topicGroupId, dto);
  }

  @Post('topic-groups/:topicGroupId/topics/batch')
  @Roles(Role.SUPER)
  @ApiBody({ type: CreateTopicDto, isArray: true })
  @ApiCreatedResponse({
    description:
      'Topics created in one transaction. Rejects the whole batch with 409 if any name collides in the group or within the batch.',
  })
  @ApiNotFoundResponse({ description: 'Topic group not found' })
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
  ) {
    return this.topicsService.createBatch(topicGroupId, dtos);
  }

  @Get('topic-groups/:topicGroupId/topics')
  @ApiOkResponse({
    description:
      'List topics for a topic group. Sorted by isPdp desc, then createdAt desc.',
  })
  @ApiNotFoundResponse({ description: 'Topic group not found' })
  findAll(@Param('topicGroupId') topicGroupId: string) {
    return this.topicsService.findAll(topicGroupId);
  }

  @Get('topics/:id')
  @ApiOkResponse({ description: 'Get topic by id' })
  @ApiNotFoundResponse({ description: 'Topic not found' })
  findOne(@Param('id') id: string) {
    return this.topicsService.findOne(id);
  }

  @Patch('topics/:id')
  @Roles(Role.SUPER)
  @ApiOkResponse({ description: 'Topic updated' })
  @ApiNotFoundResponse({ description: 'Topic or topic group not found' })
  @ApiConflictResponse({
    description: 'Topic name already exists in this topic group',
  })
  update(@Param('id') id: string, @Body() dto: UpdateTopicDto) {
    return this.topicsService.update(id, dto);
  }

  @Delete('topics/:id')
  @Roles(Role.SUPER)
  @ApiOkResponse({ description: 'Topic deleted' })
  @ApiNotFoundResponse({ description: 'Topic not found' })
  remove(@Param('id') id: string) {
    return this.topicsService.remove(id);
  }
}
