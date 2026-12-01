import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import AuthGuard from '../../middlewares/auth.guard';
import { AdminPermissionService } from '../admin-permission/admin-permission.service';
import { CreatePackageDto } from './dto/create-package.dto';
import { PackageService } from './package.service';

@ApiTags('Packages')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('admin', 'superadmin'))
@Controller('package')
export class PackageController {
  constructor(
    private readonly packageService: PackageService,
    private readonly permissions: AdminPermissionService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a package' })
  async createPackage(@Req() req: Request, @Body() dto: CreatePackageDto) {
    const userId = req.user!.id;
    await this.permissions.requirePermission(userId, 'packages.manage');
    const result = await this.packageService.createPackage(userId, dto);
    return { message: 'Package created successfully', data: result };
  }

  @Get()
  @ApiOperation({ summary: 'Get all packages' })
  async getAllPackages(@Req() req: Request) {
    await this.permissions.requirePermission(req.user!.id, 'packages.manage');
    const result = await this.packageService.getAllPackages();
    return { message: 'Packages retrieved successfully', data: result };
  }
}
