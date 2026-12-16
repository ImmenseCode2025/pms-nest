import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthId } from 'src/core/decorators/auth-id.decorator';
import { Admin } from 'src/core/guard/admin.decorator';
import { ResponseHelper } from 'src/core/helper/response.helper';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersDropdownDto } from './dto/users-dropdown.dto';
import { UpdateUserAccessDto } from './dto/update-user-access.dto';
import { UsersPaginatedDto } from './dto/users-paginated.dto';
import { UsersService } from './users.service';

@Controller('api/users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Admin()
  @Post('create')
  async create(@Body() dto: CreateUserDto, @Req() req: Request, @Res() res: Response) {
    try {
      const data = await this.usersService.create(dto);
      return ResponseHelper.success({ res, data, message: 'User created successfully' });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  // Paginated admin/employee list. Body: { search?, access? }, Query: { page, limit }
  @Post('paginated')
  async paginated(
    @Body() dto: UsersPaginatedDto,
    @Query() query: any,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.usersService.paginated({ dto, query, req });
      return ResponseHelper.success({ res, data, message: 'Users fetched successfully' });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  // Same body as /paginated: { search?, access? }
  @Post('export-pdf')
  async exportPdf(@Body() dto: UsersPaginatedDto, @Req() req: Request, @Res() res: Response) {
    try {
      const url = await this.usersService.exportPdf(dto);
      return ResponseHelper.success({ res, data: { url }, message: 'Users PDF generated successfully' });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  // Same body as /paginated: { search?, access? }
  @Post('export-excel')
  async exportExcel(@Body() dto: UsersPaginatedDto, @Req() req: Request, @Res() res: Response) {
    try {
      const url = await this.usersService.exportExcel(dto);
      return ResponseHelper.success({ res, data: { url }, message: 'Users Excel generated successfully' });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  // Soft delete (isDeleted = 1). Super admin only; deletes admin/employee users, not yourself.
  @Admin()
  @Delete('delete/:id')
  async delete(
    @Param('id', ParseIntPipe) id: number,
    @AuthId() authId: number,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.usersService.delete(id, authId);
      return ResponseHelper.success({ res, data, message: 'User deleted successfully' });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  // Super admin only. Body: { access: 'supervisor' | 'om_lead' | 'project_manager' | 'admin' | 'viewer' }
  @Admin()
  @Patch('access/:id')
  async updateAccess(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserAccessDto,
    @AuthId() authId: number,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.usersService.updateAccess(id, dto, authId);
      return ResponseHelper.success({ res, data, message: 'User access updated successfully' });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  // Assignable roles for the access select: [{ value, label }]
  @Admin()
  @Get('roles')
  async roles(@Req() req: Request, @Res() res: Response) {
    try {
      const data = this.usersService.roles();
      return ResponseHelper.success({ res, data, message: 'Roles fetched successfully' });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  // Dropdown list: [{ id, username, access }].
  // Query: { access? } e.g. ?access=supervisor | om_lead | project_manager | admin | viewer
  @Get('dropdown')
  async dropdown(@Query() dto: UsersDropdownDto, @Req() req: Request, @Res() res: Response) {
    try {
      const data = await this.usersService.dropdown(dto);
      return ResponseHelper.success({ res, data, message: 'Users dropdown fetched successfully' });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Get('profile')
  async getProfile(@Req() req: Request, @Res() res: Response) {
    try {
      const data = await this.usersService.getProfile(req['userId']);
      return ResponseHelper.success({ res, data, message: 'Profile fetched successfully' });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Patch('profile')
  async updateProfile(@Req() req: Request, @Res() res: Response, @Body() dto: UpdateProfileDto) {
    try {
      const data = await this.usersService.updateProfile(req['userId'], dto);
      return ResponseHelper.success({ res, data, message: 'Profile updated successfully' });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }
}
