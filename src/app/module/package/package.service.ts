import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isObjectIdOrHexString, Model, mongo } from 'mongoose';
import { User } from '../user/entities/user.entity';
import { CreatePackageDto } from './dto/create-package.dto';
import { CreatePackagePurchaseDto } from './dto/create-package-purchase.dto';
import { UpdatePackageDto } from './dto/update-package.dto';
import { Package } from './entities/package.entity';
import { PackagePurchase } from './entities/package-purchase.entity';
import { IFilterParams } from 'src/app/helpers/pick';
import paginationHelper, { IOptions } from 'src/app/helpers/pagenation';
import buildWhereConditions from 'src/app/helpers/buildWhereConditions';

@Injectable()
export class PackageService {
  constructor(
    @InjectModel(Package.name)
    private readonly packageModel: Model<Package>,

    @InjectModel(PackagePurchase.name)
    private readonly purchases: Model<PackagePurchase>,

    @InjectModel(User.name)
    private readonly users: Model<User>,
  ) {}

  async createPackage(userId: string, dto: CreatePackageDto) {
    const result = await this.packageModel.create({ ...dto, createBy: userId });
    return result;
  }

  async getAllPackages(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);
    const whereCondition = buildWhereConditions(params, [
      'name',
      'description',
      'status',
    ]);
    const result = await this.packageModel
      .find(whereCondition)
      .skip(skip)
      .limit(limit)
      .sort({ [sortBy]: sortOrder });

    const count = await this.packageModel.countDocuments(whereCondition);
    return { data: result, meta: { limit, page, count } };
  }

  async getAvailablePackages(params: IFilterParams, options: IOptions) {
    const { limit, page, skip, sortBy, sortOrder } = paginationHelper(options);
    const whereCondition = buildWhereConditions(
      params,
      ['name', 'description', 'status'],
      { status: 'active' },
    );
    const result = await this.packageModel
      .find(whereCondition)
      .skip(skip)
      .limit(limit)
      .sort({ [sortBy]: sortOrder });

    const count = await this.packageModel.countDocuments(whereCondition);
    return { data: result, meta: { limit, page, count } };
  }

  async createPurchase(userId: string, dto: CreatePackagePurchaseDto) {
    const user = await this.users.exists({
      _id: userId,
      role: 'user',
      status: 'active',
    });
    if (!user) {
      throw new ForbiddenException('Active user account required');
    }

    const selectedPackage = await this.packageModel.findOne({
      _id: dto.packageId,
      status: 'active',
    });
    if (!selectedPackage) {
      throw new NotFoundException('Active package not found');
    }

    await this.purchases.init();

    try {
      return await this.purchases.create({
        userId,
        packageId: selectedPackage._id,
        packageName: selectedPackage.name,
        amount: selectedPackage.price,
        generationCount: selectedPackage.generationCount,
        perGeneration: selectedPackage.perGeneration,
        paymentMethod: dto.paymentMethod,
        senderPhone: dto.senderPhone.trim(),
        transactionId: dto.transactionId.trim().toUpperCase(),
      });
    } catch (error) {
      if (error instanceof mongo.MongoServerError && error.code === 11000) {
        throw new ConflictException(
          'Transaction ID already used for a package',
        );
      }
      throw error;
    }
  }

  getMyPurchases(userId: string) {
    return this.purchases.find({ userId }).sort({ createdAt: -1 }).exec();
  }

  getAllPurchases(status: unknown) {
    if (
      status !== 'pending' &&
      status !== 'active' &&
      status !== 'rejected' &&
      status !== 'all'
    ) {
      throw new BadRequestException('Invalid package purchase status');
    }

    const filter = status === 'all' ? {} : { status };

    return this.purchases
      .find(filter)
      .populate('userId', 'fullName email')
      .sort({ createdAt: -1 })
      .exec();
  }

  async approvePurchase(id: string, adminId: string) {
    if (!isObjectIdOrHexString(id)) {
      throw new BadRequestException('Invalid package purchase ID');
    }

    const purchase = await this.purchases.findOneAndUpdate(
      { _id: id, status: 'pending' },
      {
        $set: {
          status: 'active',
          approvedBy: adminId,
          activatedAt: new Date(),
        },
      },
      { new: true },
    );
    if (purchase) return purchase;

    const exists = await this.purchases.exists({ _id: id });
    if (!exists) {
      throw new NotFoundException('Package purchase not found');
    }

    throw new ConflictException('Package purchase is not pending');
  }

  async updatePackage(id: string, dto: UpdatePackageDto) {
    const result = await this.packageModel.findByIdAndUpdate(
      id,
      { $set: dto },
      { new: true, runValidators: true },
    );
    if (!result) throw new NotFoundException('Package not found');
    return result;
  }

  async rejectPurchase(id: string, adminId: string, note?: string) {
    const result = await this.purchases.findOneAndUpdate(
      { _id: id, status: 'pending' },
      {
        $set: {
          status: 'rejected',
          rejectedBy: adminId,
          rejectionNote: note?.trim() || undefined,
        },
      },
      { new: true },
    );
    if (!result) throw new ConflictException('Package purchase is not pending');
    return result;
  }
}
