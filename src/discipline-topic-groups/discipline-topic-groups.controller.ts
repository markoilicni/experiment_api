import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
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
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CreateTopicExclusionDto } from './dto/create-topic-exclusion.dto.js';
import { DisciplineTopicGroupsService } from './discipline-topic-groups.service.js';
import { LinkTopicGroupDto } from './dto/link-topic-group.dto.js';
import { UpdateDisciplineTopicGroupDto } from './dto/update-discipline-topic-group.dto.js';

type AuthRequest = {
  user: { id: string; username: string; role: Role };
};

@ApiTags('discipline-topic-groups')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('disciplines/:disciplineId')
export class DisciplineTopicGroupsController {
  constructor(
    private readonly disciplineTopicGroupsService: DisciplineTopicGroupsService,
  ) {}

  @Post('topic-groups')
  @Roles(Role.SUPER, Role.PDP)
  @ApiCreatedResponse({ description: 'Topic group linked to discipline' })
  @ApiNotFoundResponse({ description: 'Discipline or topic group not found' })
  @ApiForbiddenResponse({
    description: 'PDP writing outside their assigned disciplines',
  })
  @ApiConflictResponse({
    description: 'Topic group already linked to this discipline',
  })
  link(
    @Param('disciplineId') disciplineId: string,
    @Body() dto: LinkTopicGroupDto,
    @Req() req: AuthRequest,
  ) {
    return this.disciplineTopicGroupsService.link(
      disciplineId,
      dto,
      req.user,
    );
  }

  @Get('topic-groups')
  @ApiOkResponse({
    description:
      'List curriculum links for a discipline (PDP links first). Includes nested topicGroup.',
  })
  @ApiNotFoundResponse({ description: 'Discipline not found' })
  findAll(@Param('disciplineId') disciplineId: string) {
    return this.disciplineTopicGroupsService.findAll(disciplineId);
  }

  @Patch('topic-groups/:topicGroupId')
  @Roles(Role.SUPER, Role.PDP)
  @ApiOkResponse({ description: 'Curriculum link updated' })
  @ApiNotFoundResponse({ description: 'Discipline or link not found' })
  @ApiForbiddenResponse({
    description: 'PDP writing outside their assigned disciplines',
  })
  update(
    @Param('disciplineId') disciplineId: string,
    @Param('topicGroupId') topicGroupId: string,
    @Body() dto: UpdateDisciplineTopicGroupDto,
    @Req() req: AuthRequest,
  ) {
    return this.disciplineTopicGroupsService.update(
      disciplineId,
      topicGroupId,
      dto,
      req.user,
    );
  }

  @Delete('topic-groups/:topicGroupId')
  @Roles(Role.SUPER, Role.PDP)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Topic group unlinked' })
  @ApiNotFoundResponse({ description: 'Discipline or link not found' })
  @ApiForbiddenResponse({
    description: 'PDP writing outside their assigned disciplines',
  })
  unlink(
    @Param('disciplineId') disciplineId: string,
    @Param('topicGroupId') topicGroupId: string,
    @Req() req: AuthRequest,
  ) {
    return this.disciplineTopicGroupsService.unlink(
      disciplineId,
      topicGroupId,
      req.user,
    );
  }

  @Post('topic-exclusions')
  @Roles(Role.SUPER, Role.PDP)
  @ApiCreatedResponse({ description: 'Topic excluded from discipline' })
  @ApiNotFoundResponse({ description: 'Discipline or topic not found' })
  @ApiForbiddenResponse({
    description: 'PDP writing outside their assigned disciplines',
  })
  @ApiConflictResponse({
    description: 'Group not linked, or topic already excluded',
  })
  addExclusion(
    @Param('disciplineId') disciplineId: string,
    @Body() dto: CreateTopicExclusionDto,
    @Req() req: AuthRequest,
  ) {
    return this.disciplineTopicGroupsService.addExclusion(
      disciplineId,
      dto,
      req.user,
    );
  }

  @Get('topic-exclusions')
  @ApiOkResponse({ description: 'List topic exclusions for a discipline' })
  @ApiNotFoundResponse({ description: 'Discipline not found' })
  listExclusions(@Param('disciplineId') disciplineId: string) {
    return this.disciplineTopicGroupsService.listExclusions(disciplineId);
  }

  @Delete('topic-exclusions/:topicId')
  @Roles(Role.SUPER, Role.PDP)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Exclusion removed' })
  @ApiNotFoundResponse({ description: 'Discipline or exclusion not found' })
  @ApiForbiddenResponse({
    description: 'PDP writing outside their assigned disciplines',
  })
  removeExclusion(
    @Param('disciplineId') disciplineId: string,
    @Param('topicId') topicId: string,
    @Req() req: AuthRequest,
  ) {
    return this.disciplineTopicGroupsService.removeExclusion(
      disciplineId,
      topicId,
      req.user,
    );
  }
}
