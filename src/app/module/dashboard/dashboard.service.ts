import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order } from '../order/entities/order.entity';
import { PackagePurchase } from '../package/entities/package-purchase.entity';
import { TaskSubmission } from '../task/entities/task-submission.entity';
import { User } from '../user/entities/user.entity';
import { Withdrawal } from '../wallet/wallet.entity';
import { WalletService } from '../wallet/wallet.service';

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectModel(TaskSubmission.name)
    private readonly submissions: Model<TaskSubmission>,
    @InjectModel(PackagePurchase.name)
    private readonly purchases: Model<PackagePurchase>,
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Withdrawal.name)
    private readonly withdrawals: Model<Withdrawal>,
    private readonly walletService: WalletService,
  ) {}

  async getOverview() {
    const [
      totalUsers,
      pendingSubmissions,
      pendingPackagePurchases,
      pendingOrders,
      pendingWithdrawals,
    ] = await Promise.all([
      this.users.countDocuments({ role: 'user' }),
      this.submissions.countDocuments({ status: 'pending' }),
      this.purchases.countDocuments({ status: 'pending' }),
      this.orders.countDocuments({ orderStatus: 'pending' }),
      this.withdrawals.countDocuments({ status: 'pending' }),
    ]);
    return {
      totalUsers,
      pendingSubmissions,
      pendingPackagePurchases,
      pendingOrders,
      pendingWithdrawals,
    };
  }

  async getReport() {
    const [
      wallet,
      approvedSubmissions,
      paidWithdrawals,
      orderPayments,
      packagePayments,
    ] = await Promise.all([
      this.walletService.getBalance(),
      this.submissions.countDocuments({ status: 'approved' }),
      this.withdrawals.countDocuments({ status: 'paid' }),
      this.orders.aggregate<{ total: number }>([
        {
          $match: {
            paymentStatus: 'verified',
            orderStatus: { $ne: 'cancelled' },
            paymentMethod: { $ne: 'token' },
          },
        },
        { $group: { _id: null, total: { $sum: '$totalPrice' } } },
      ]),
      this.purchases.aggregate<{ total: number }>([
        { $match: { status: 'active' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
    ]);
    return {
      ...wallet,
      approvedSubmissions,
      paidWithdrawalCount: paidWithdrawals,
      verifiedOrderPayments: orderPayments[0]?.total ?? 0,
      verifiedPackagePayments: packagePayments[0]?.total ?? 0,
    };
  }
}
