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
  Query,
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
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CommentsService } from './comments.service.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';
import { ListCommentsQueryDto } from './dto/list-comments-query.dto.js';
import { UpdateCommentDto } from './dto/update-comment.dto.js';

type AuthRequest = {
  user: { id: string; username: string; role: Role };
};

@ApiTags('comments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get()
  @ApiOkResponse({
    description:
      'List comments for an entity (flat with parentCommentId). Soft-deleted author leaves are hidden; SUPER/MANAGER soft-deletes hide the node and its descendants.',
  })
  @ApiNotFoundResponse({ description: 'Target entity not found' })
  findAll(@Query() query: ListCommentsQueryDto) {
    return this.commentsService.findAll(query.entityType, query.entityId);
  }

  @Post()
  @ApiCreatedResponse({ description: 'Comment created' })
  @ApiNotFoundResponse({
    description: 'Target entity or parent comment not found',
  })
  @ApiConflictResponse({ description: 'Parent comment is soft-deleted' })
  create(@Body() dto: CreateCommentDto, @Req() req: AuthRequest) {
    return this.commentsService.create(dto, req.user);
  }

  @Patch(':id')
  @ApiOkResponse({ description: 'Comment body updated (author only)' })
  @ApiNotFoundResponse({
    description: 'Comment missing or already soft-deleted',
  })
  @ApiForbiddenResponse({ description: 'Caller is not the author' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCommentDto,
    @Req() req: AuthRequest,
  ) {
    return this.commentsService.update(id, dto, req.user);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Comment soft-deleted' })
  @ApiNotFoundResponse({
    description: 'Comment missing or already soft-deleted',
  })
  @ApiForbiddenResponse({ description: 'Caller may not delete this comment' })
  @ApiConflictResponse({
    description: 'Author tried to delete a comment that still has replies',
  })
  async remove(@Param('id') id: string, @Req() req: AuthRequest) {
    await this.commentsService.remove(id, req.user);
  }
}
