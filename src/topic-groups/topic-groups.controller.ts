import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CreateTopicGroupDto } from './dto/create-topic-group.dto.js';
import { UpdateTopicGroupDto } from './dto/update-topic-group.dto.js';
import { TopicGroupsService } from './topic-groups.service.js';

type AuthRequest = {
  user: { id: string; username: string; role: Role };
};

@ApiTags('topic-groups')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('topic-groups')
export class TopicGroupsController {
  constructor(private readonly topicGroupsService: TopicGroupsService) {}

  @Post()
  @Roles(Role.SUPER)
  @ApiCreatedResponse({ description: 'Shared topic group created' })
  @ApiConflictResponse({ description: 'Topic group name already exists' })
  create(@Body() dto: CreateTopicGroupDto, @Req() req: AuthRequest) {
    return this.topicGroupsService.create(dto, req.user);
  }

  @Public()
  @Get()
  @ApiOkResponse({
    description:
      'List all shared topic groups (public). Returns full group fields: id, name, slug, description, timestamps.',
  })
  findAll() {
    return this.topicGroupsService.findAll();
  }

  @Public()
  @Get('by-slug/:slug')
  @ApiOkResponse({
    description:
      'Get topic group by slug (public). Same fields as get-by-id.',
  })
  @ApiNotFoundResponse({ description: 'Topic group not found' })
  findBySlug(@Param('slug') slug: string) {
    return this.topicGroupsService.findBySlug(slug);
  }

  @Public()
  @Get(':id')
  @ApiOkResponse({
    description:
      'Get topic group by id (public). Same fields as get-by-slug.',
  })
  @ApiNotFoundResponse({ description: 'Topic group not found' })
  findOne(@Param('id') id: string) {
    return this.topicGroupsService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.SUPER, Role.PDP)
  @ApiOkResponse({ description: 'Topic group updated' })
  @ApiNotFoundResponse({ description: 'Topic group not found' })
  @ApiForbiddenResponse({
    description: 'PDP writing a group not linked to their disciplines',
  })
  @ApiConflictResponse({ description: 'Topic group name already exists' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateTopicGroupDto,
    @Req() req: AuthRequest,
  ) {
    return this.topicGroupsService.update(id, dto, req.user);
  }

  @Delete(':id')
  @Roles(Role.SUPER, Role.PDP)
  @ApiOkResponse({ description: 'Topic group deleted' })
  @ApiNotFoundResponse({ description: 'Topic group not found' })
  @ApiForbiddenResponse({
    description: 'PDP writing a group not linked to their disciplines',
  })
  @ApiConflictResponse({
    description: 'Cannot delete topic group with topics or discipline links',
  })
  remove(@Param('id') id: string, @Req() req: AuthRequest) {
    return this.topicGroupsService.remove(id, req.user);
  }
}
