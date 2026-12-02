import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import pick from '../../helpers/pick';
import AuthGuard from '../../middlewares/auth.guard';
import { AdminPermissionService } from '../admin-permission/admin-permission.service';
import {
  CreateWithdrawalDto,
  PayWithdrawalDto,
  RejectWithdrawalDto,
} from './wallet.dto';
import { WalletService } from './wallet.service';

@ApiTags('Wallet')
@ApiBearerAuth('access-token')
@Controller('wallet')
export class WalletController {
  constructor(
    private readonly walletService: WalletService,
    private readonly permissions: AdminPermissionService,
  ) {}

  @Get('balance')
  @UseGuards(AuthGuard('user'))
  async getBalance(@Req() req: Request) {
    return { data: await this.walletService.getBalance(req.user!.id) };
  }

  @Get('transactions')
  @UseGuards(AuthGuard('user'))
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getTransactions(@Req() req: Request) {
    const options = pick(req.query, ['page', 'limit']);
    return {
      data: await this.walletService.getTransactions(req.user!.id, options),
    };
  }

  @Post('withdrawals')
  @UseGuards(AuthGuard('user'))
  async requestWithdrawal(
    @Req() req: Request,
    @Body() dto: CreateWithdrawalDto,
  ) {
    const result = await this.walletService.requestWithdrawal(
      req.user!.id,
      dto,
    );
    return { message: 'Withdrawal requested successfully', data: result };
  }

  @Get('withdrawals/me')
  @UseGuards(AuthGuard('user'))
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['all', 'pending', 'paid', 'rejected'],
  })
  async getMyWithdrawals(@Req() req: Request) {
    const options = pick(req.query, ['page', 'limit']);
    const { status = 'all' } = pick(req.query, ['status']);
    return this.walletService.getWithdrawals(options, status, req.user!.id);
  }

  @Get('withdrawals')
  @UseGuards(AuthGuard('admin', 'superadmin'))
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['all', 'pending', 'paid', 'rejected'],
  })
  async getAllWithdrawals(@Req() req: Request) {
    await this.permissions.requirePermission(
      req.user!.id,
      'withdrawals.manage',
    );
    const options = pick(req.query, ['page', 'limit']);
    const { status = 'pending' } = pick(req.query, ['status']);
    return this.walletService.getWithdrawals(options, status);
  }

  @Patch('withdrawals/:id/paid')
  @UseGuards(AuthGuard('admin', 'superadmin'))
  async markPaid(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() dto: PayWithdrawalDto,
  ) {
    await this.permissions.requirePermission(
      req.user!.id,
      'withdrawals.manage',
    );
    return {
      data: await this.walletService.markPaid(
        id,
        req.user!.id,
        dto.paymentReference,
      ),
    };
  }

  @Patch('withdrawals/:id/reject')
  @UseGuards(AuthGuard('admin', 'superadmin'))
  async rejectWithdrawal(
    @Param('id') id: string,
    @Req() req: Request,
    @Body() dto?: RejectWithdrawalDto,
  ) {
    await this.permissions.requirePermission(
      req.user!.id,
      'withdrawals.manage',
    );
    return {
      data: await this.walletService.rejectWithdrawal(
        id,
        req.user!.id,
        dto?.note,
      ),
    };
  }
}
