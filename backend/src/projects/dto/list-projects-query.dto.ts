import { IsIn, IsOptional } from 'class-validator';

export class ListProjectsQueryDto {
  @IsOptional()
  @IsIn(['active', 'archived'])
  status?: 'active' | 'archived';
}
