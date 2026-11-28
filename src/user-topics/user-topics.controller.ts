import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { ListUserTopicsQueryDto } from './dto/list-user-topics-query.dto.js';
import { SetUserTopicDto } from './dto/set-user-topic.dto.js';
import { UserTopicsService } from './user-topics.service.js';

type AuthRequest = {
  user: { id: string; username: string; role: Role };
};

@ApiTags('user-topics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users/:userId/topics')
export class UserTopicsController {
  constructor(private readonly userTopicsService: UserTopicsService) {}

  @Get()
  @ApiQuery({
    name: 'disciplineId',
    required: false,
    type: String,
    description:
      'Return only checked skills whose topic belongs to this discipline.',
  })
  @ApiOkResponse({
    description:
      'Checked topic skills for the user. The signed-in user may read their own list. SUPER and MANAGER may read any user list.',
  })
  @ApiNotFoundResponse({ description: 'User not found' })
  @ApiForbiddenResponse({
    description: 'Caller is not the user, SUPER, or MANAGER',
  })
  findAll(
    @Param('userId') userId: string,
    @Query() query: ListUserTopicsQueryDto,
    @Req() req: AuthRequest,
  ) {
    return this.userTopicsService.findAll(userId, query, req.user);
  }

  @Put(':topicId')
  @ApiOkResponse({
    description:
      'Sets the skill. checked true creates the row; checked false deletes it. The subject user may change skills only while that discipline assignment is unlocked. SUPER and MANAGER may change skills even when locked.',
  })
  @ApiNotFoundResponse({ description: 'User or topic not found' })
  @ApiConflictResponse({
    description: 'Topic is not in a discipline assigned to this user',
  })
  @ApiForbiddenResponse({
    description:
      'Caller cannot change this user, or the subject user tried while locked',
  })
  set(
    @Param('userId') userId: string,
    @Param('topicId') topicId: string,
    @Body() dto: SetUserTopicDto,
    @Req() req: AuthRequest,
  ) {
    return this.userTopicsService.set(userId, topicId, dto, req.user);
  }
}
