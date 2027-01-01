import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@resolveiq/shared';
import { UsersService } from './users.service';
import { UpsertUserDto } from './dto/user.dto';
import { RequirePermissions } from '../common/decorators';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  // Any authenticated user may read the directory (needed for assignment/pickers).
  @Get()
  list(
    @Query('q') q?: string,
    @Query('role') role?: string,
    @Query('teamId') teamId?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.users.list({ q, role, teamId, departmentId });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.users.findOne(id);
  }

  @Post()
  @RequirePermissions(Permissions.USER_MANAGE)
  create(@Body() dto: UpsertUserDto) {
    return this.users.create(dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.USER_MANAGE)
  update(@Param('id') id: string, @Body() dto: UpsertUserDto) {
    return this.users.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.USER_MANAGE)
  remove(@Param('id') id: string) {
    return this.users.remove(id);
  }
}
