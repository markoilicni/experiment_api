import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class AssignDisciplineDto {
  @ApiProperty({ example: 'clxyzdiscipline' })
  @IsString()
  @MinLength(1)
  disciplineId: string;
}
