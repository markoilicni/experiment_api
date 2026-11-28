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
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { AssignDisciplineDto } from './dto/assign-discipline.dto.js';
import { UpdateUserDisciplineDto } from './dto/update-user-discipline.dto.js';
import { UserDisciplinesService } from './user-disciplines.service.js';

type AuthRequest = {
  user: { id: string; username: string; role: Role };
};

@ApiTags('user-disciplines')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users/:userId/disciplines')
export class UserDisciplinesController {
  constructor(
    private readonly userDisciplinesService: UserDisciplinesService,
  ) {}

  @Get()
  @ApiOkResponse({
    description:
      'List disciplines assigned to the user, including isMain and locked. The signed-in user may read their own list. SUPER and MANAGER may read any user list.',
  })
  @ApiNotFoundResponse({ description: 'User not found' })
  @ApiForbiddenResponse({
    description: 'Caller is not the user, SUPER, or MANAGER',
  })
  findAll(@Param('userId') userId: string, @Req() req: AuthRequest) {
    return this.userDisciplinesService.findAll(userId, req.user);
  }

  @Post()
  @Roles(Role.SUPER, Role.MANAGER)
  @ApiCreatedResponse({
    description:
      'Discipline assigned to the user. The first assignment becomes main. New assignments start locked.',
  })
  @ApiNotFoundResponse({ description: 'User or discipline not found' })
  @ApiConflictResponse({
    description: 'Discipline already assigned to this user',
  })
  assign(
    @Param('userId') userId: string,
    @Body() dto: AssignDisciplineDto,
    @Req() req: AuthRequest,
  ) {
    return this.userDisciplinesService.assign(userId, dto, req.user);
  }

  @Patch(':disciplineId')
  @Roles(Role.SUPER, Role.MANAGER)
  @ApiOkResponse({
    description:
      'Update the assignment. Send isMain true to mark this discipline as main (clears the previous main). Send locked true/false to lock or unlock topic skill checks for this discipline. At least one field is required.',
  })
  @ApiNotFoundResponse({
    description: 'User, discipline, or assignment not found',
  })
  update(
    @Param('userId') userId: string,
    @Param('disciplineId') disciplineId: string,
    @Body() dto: UpdateUserDisciplineDto,
    @Req() req: AuthRequest,
  ) {
    return this.userDisciplinesService.update(
      userId,
      disciplineId,
      dto,
      req.user,
    );
  }

  @Delete(':disciplineId')
  @Roles(Role.SUPER, Role.MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Discipline assignment removed' })
  @ApiNotFoundResponse({
    description: 'User, discipline, or assignment not found',
  })
  @ApiConflictResponse({
    description:
      'Cannot remove the main discipline until another is marked main',
  })
  remove(
    @Param('userId') userId: string,
    @Param('disciplineId') disciplineId: string,
    @Req() req: AuthRequest,
  ) {
    return this.userDisciplinesService.remove(userId, disciplineId, req.user);
  }
}
