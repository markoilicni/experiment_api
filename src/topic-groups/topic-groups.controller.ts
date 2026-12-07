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
@Controller()
export class TopicGroupsController {
  constructor(private readonly topicGroupsService: TopicGroupsService) {}

  @Post('disciplines/:disciplineId/topic-groups')
  @Roles(Role.SUPER, Role.PDP)
  @ApiCreatedResponse({ description: 'Topic group created' })
  @ApiNotFoundResponse({ description: 'Discipline not found' })
  @ApiForbiddenResponse({
    description: 'PDP writing outside their assigned disciplines',
  })
  @ApiConflictResponse({
    description: 'Topic group name already exists in this discipline',
  })
  create(
    @Param('disciplineId') disciplineId: string,
    @Body() dto: CreateTopicGroupDto,
    @Req() req: AuthRequest,
  ) {
    return this.topicGroupsService.create(disciplineId, dto, req.user);
  }

  @Get('disciplines/:disciplineId/topic-groups')
  @ApiOkResponse({ description: 'List topic groups for a discipline' })
  @ApiNotFoundResponse({ description: 'Discipline not found' })
  findAll(@Param('disciplineId') disciplineId: string) {
    return this.topicGroupsService.findAll(disciplineId);
  }

  @Get('topic-groups/:id')
  @ApiOkResponse({ description: 'Get topic group by id' })
  @ApiNotFoundResponse({ description: 'Topic group not found' })
  findOne(@Param('id') id: string) {
    return this.topicGroupsService.findOne(id);
  }

  @Patch('topic-groups/:id')
  @Roles(Role.SUPER, Role.PDP)
  @ApiOkResponse({ description: 'Topic group updated' })
  @ApiNotFoundResponse({ description: 'Topic group or discipline not found' })
  @ApiForbiddenResponse({
    description: 'PDP writing outside their assigned disciplines',
  })
  @ApiConflictResponse({
    description: 'Topic group name already exists in this discipline',
  })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateTopicGroupDto,
    @Req() req: AuthRequest,
  ) {
    return this.topicGroupsService.update(id, dto, req.user);
  }

  @Delete('topic-groups/:id')
  @Roles(Role.SUPER, Role.PDP)
  @ApiOkResponse({ description: 'Topic group deleted' })
  @ApiNotFoundResponse({ description: 'Topic group not found' })
  @ApiForbiddenResponse({
    description: 'PDP writing outside their assigned disciplines',
  })
  @ApiConflictResponse({
    description: 'Cannot delete topic group with existing topics',
  })
  remove(@Param('id') id: string, @Req() req: AuthRequest) {
    return this.topicGroupsService.remove(id, req.user);
  }
}
