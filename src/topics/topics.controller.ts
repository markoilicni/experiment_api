import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseArrayPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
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
}
