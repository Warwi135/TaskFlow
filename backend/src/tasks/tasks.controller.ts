import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { ListTasksQueryDto } from './dto/list-tasks-query.dto';
import { TasksService } from './tasks.service';

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  create(@Body() dto: CreateTaskDto): Promise<unknown> {
    return this.tasksService.create(dto);
  }

  @Get()
  findAll(@Query() query: ListTasksQueryDto): Promise<unknown> {
    return this.tasksService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseObjectIdPipe) id: string): Promise<unknown> {
    return this.tasksService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateTaskDto,
  ): Promise<unknown> {
    return this.tasksService.update(id, dto);
  }

  @Patch(':id/restore')
  restore(@Param('id', ParseObjectIdPipe) id: string): Promise<{ message: string }> {
    return this.tasksService.restore(id);
  }

  @Delete(':id/permanent')
  permanentDelete(@Param('id', ParseObjectIdPipe) id: string): Promise<{ message: string }> {
    return this.tasksService.permanentDelete(id);
  }

  @Delete(':id')
  softDelete(@Param('id', ParseObjectIdPipe) id: string): Promise<{ message: string }> {
    return this.tasksService.softDelete(id);
  }
}
