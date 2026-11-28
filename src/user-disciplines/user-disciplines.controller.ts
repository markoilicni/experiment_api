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
      'List disciplines assigned to the user, including isMain and locked. Readable by the subject user, SUPER (any user), MANAGER (self and manager tree), and PDP (self and users with pdpId set to that PDP).',
  })
  @ApiNotFoundResponse({ description: 'User not found' })
  @ApiForbiddenResponse({
    description: 'Caller is outside the allowed view scope',
  })
  findAll(@Param('userId') userId: string, @Req() req: AuthRequest) {
    return this.userDisciplinesService.findAll(userId, req.user);
  }

  @Post()
  @Roles(Role.SUPER, Role.MANAGER, Role.PDP)
  @ApiCreatedResponse({
    description:
      'Discipline assigned to the user. The first assignment becomes main. New assignments start locked. SUPER any user; MANAGER self and tree; PDP self and assigned users. USER cannot assign.',
  })
  @ApiNotFoundResponse({ description: 'User or discipline not found' })
  @ApiConflictResponse({
    description: 'Discipline already assigned to this user',
  })
  @ApiForbiddenResponse({
    description: 'Caller is outside the allowed manage scope',
  })
  assign(
    @Param('userId') userId: string,
    @Body() dto: AssignDisciplineDto,
    @Req() req: AuthRequest,
  ) {
    return this.userDisciplinesService.assign(userId, dto, req.user);
  }

  @Patch(':disciplineId')
  @Roles(Role.SUPER, Role.MANAGER, Role.PDP)
  @ApiOkResponse({
    description:
      'Update the assignment. Send isMain true to mark this discipline as main (clears the previous main). Send locked true/false to lock or unlock topic skill checks for this discipline. At least one field is required. Same manage scope as assign.',
  })
  @ApiNotFoundResponse({
    description: 'User, discipline, or assignment not found',
  })
  @ApiForbiddenResponse({
    description: 'Caller is outside the allowed manage scope',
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
  @Roles(Role.SUPER, Role.MANAGER, Role.PDP)
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Discipline assignment removed' })
  @ApiNotFoundResponse({
    description: 'User, discipline, or assignment not found',
  })
  @ApiConflictResponse({
    description:
      'Cannot remove the main discipline until another is marked main',
  })
  @ApiForbiddenResponse({
    description: 'Caller is outside the allowed manage scope',
  })
  remove(
    @Param('userId') userId: string,
    @Param('disciplineId') disciplineId: string,
    @Req() req: AuthRequest,
  ) {
    return this.userDisciplinesService.remove(userId, disciplineId, req.user);
  }
}
