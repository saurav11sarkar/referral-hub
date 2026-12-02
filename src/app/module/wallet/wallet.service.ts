import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model, Types, mongo } from 'mongoose';
import paginationHelper, { IOptions } from '../../helpers/pagenation';
import { WalletTransaction } from '../task/entities/wallet-transaction.entity';
import { User } from '../user/entities/user.entity';
import { CreateWithdrawalDto } from './wallet.dto';
import { GenerationCommission, Withdrawal } from './wallet.entity';

const taskAmount = { $ifNull: ['$amount', { $divide: ['$amountMinor', 100] }] };
const toMinor = (amount: string | object) => ({
  $round: [{ $multiply: [amount, 100] }, 0],
});

@Injectable()
export class WalletService {
  constructor(
    @InjectModel(WalletTransaction.name)
    private readonly tasks: Model<WalletTransaction>,
    @InjectModel(GenerationCommission.name)
    private readonly commissions: Model<GenerationCommission>,
    @InjectModel(Withdrawal.name)
    private readonly withdrawals: Model<Withdrawal>,
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  async getBalance(userId?: string, session?: ClientSession) {
    const filter = userId ? { userId: new Types.ObjectId(userId) } : {};
    const taskQuery = this.tasks.aggregate<{ total: number }>([
      { $match: { ...filter, type: 'task_reward' } },
      { $group: { _id: null, total: { $sum: toMinor(taskAmount) } } },
    ]);
    const commissionQuery = this.commissions.aggregate<{ total: number }>([
      { $match: filter },
      { $group: { _id: null, total: { $sum: toMinor('$amount') } } },
    ]);
    const withdrawalQuery = this.withdrawals.aggregate<{
      _id: string;
      total: number;
    }>([
      { $match: { ...filter, status: { $in: ['pending', 'paid'] } } },
      { $group: { _id: '$status', total: { $sum: toMinor('$amount') } } },
    ]);
    if (session) {
      taskQuery.session(session);
      commissionQuery.session(session);
      withdrawalQuery.session(session);
    }
    const [task] = await taskQuery;
    const [commission] = await commissionQuery;
    const withdrawalTotals = await withdrawalQuery;
    const taskTotal = task?.total ?? 0;
    const commissionTotal = commission?.total ?? 0;
    const pending =
      withdrawalTotals.find((row) => row._id === 'pending')?.total ?? 0;
    const paid = withdrawalTotals.find((row) => row._id === 'paid')?.total ?? 0;
    return {
      balance: (taskTotal + commissionTotal - pending - paid) / 100,
      taskRewards: taskTotal / 100,
      generationCommission: commissionTotal / 100,
      pendingWithdrawals: pending / 100,
      paidWithdrawals: paid / 100,
      currency: 'BDT',
    };
  }

  getTransactions(userId: string, options: IOptions) {
    const filter = { userId: new Types.ObjectId(userId) };
    const { skip, limit } = this.getPagination(options);
    return this.tasks.aggregate([
      { $match: { ...filter, type: 'task_reward' } },
      { $project: { type: 1, createdAt: 1, amount: taskAmount } },
      {
        $unionWith: {
          coll: this.commissions.collection.name,
          pipeline: [
            { $match: filter },
            {
              $project: {
                type: { $literal: 'generation_commission' },
                createdAt: 1,
                amount: 1,
              },
            },
          ],
        },
      },
      {
        $unionWith: {
          coll: this.withdrawals.collection.name,
          pipeline: [
            { $match: filter },
            {
              $project: {
                type: { $literal: 'withdrawal' },
                createdAt: 1,
                amount: 1,
                status: 1,
              },
            },
          ],
        },
      },
      { $sort: { createdAt: -1, _id: -1 } },
      { $skip: skip },
      { $limit: limit },
    ]);
  }

  async requestWithdrawal(userId: string, dto: CreateWithdrawalDto) {
    return this.connection.transaction(async (session) => {
      // Serialize withdrawal requests for the same user.
      const user = await this.users.updateOne(
        { _id: userId, role: 'user', status: 'active' },
        { $inc: { walletRevision: 1 } },
        { session, timestamps: false },
      );
      if (!user.matchedCount)
        throw new ForbiddenException('Active user account required');

      const wallet = await this.getBalance(userId, session);
      if (wallet.balance < dto.amount)
        throw new ConflictException('Insufficient wallet balance');

      const [request] = await this.withdrawals.create([{ ...dto, userId }], {
        session,
      });
      return request;
    });
  }

  async getWithdrawals(options: IOptions, status: unknown, userId?: string) {
    if (
      status !== 'all' &&
      status !== 'pending' &&
      status !== 'paid' &&
      status !== 'rejected'
    ) {
      throw new BadRequestException('Invalid withdrawal status');
    }
    const filter = {
      ...(status === 'all' ? {} : { status }),
      ...(userId ? { userId } : {}),
    };
    const { skip, limit, page } = this.getPagination(options);
    const data = await this.withdrawals
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit);
    const total = await this.withdrawals.countDocuments(filter);
    return { data, meta: { total, page, limit } };
  }

  async markPaid(id: string, adminId: string, reference: string) {
    await this.withdrawals.init();
    try {
      return await this.reviewWithdrawal(id, adminId, {
        status: 'paid',
        paymentReference: reference.trim().toUpperCase(),
      });
    } catch (error) {
      if (error instanceof mongo.MongoServerError && error.code === 11000) {
        throw new ConflictException('Payment reference already used');
      }
      throw error;
    }
  }

  rejectWithdrawal(id: string, adminId: string, note?: string) {
    return this.reviewWithdrawal(id, adminId, {
      status: 'rejected',
      note: note?.trim(),
    });
  }

  private async reviewWithdrawal(
    id: string,
    adminId: string,
    update: Partial<Withdrawal>,
  ) {
    const result = await this.withdrawals.findOneAndUpdate(
      { _id: id, status: 'pending' },
      { $set: { ...update, reviewedBy: adminId, reviewedAt: new Date() } },
      { new: true },
    );
    if (!result) throw new ConflictException('Withdrawal is not pending');
    return result;
  }

  private getPagination(options: IOptions) {
    const pagination = paginationHelper(options);
    const { skip, limit } = pagination;
    if (
      !Number.isSafeInteger(skip) ||
      skip < 0 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      throw new BadRequestException('Invalid pagination');
    }
    return pagination;
  }
}
