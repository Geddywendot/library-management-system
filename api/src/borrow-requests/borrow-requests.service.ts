import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BorrowStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBorrowRequestDto } from './dto/create-borrow-request.dto';
import { UpdateBorrowRequestDto } from './dto/update-borrow-request.dto';
import { calculateFine } from './fine-calculator';

const DEFAULT_LOAN_DAYS = 14;
const DEFAULT_RATE_PER_DAY = 1;
const MS_PER_DAY = 1000 * 60 * 60 * 24;
const REQUEST_WITH_RELATIONS = {
  book: true,
  user: { select: { id: true, email: true, role: true } },
} as const;

@Injectable()
export class BorrowRequestsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: number, dto: CreateBorrowRequestDto) {
    const rawIds = dto.bookIds?.length
      ? dto.bookIds
      : dto.bookId !== undefined
        ? [dto.bookId]
        : [];

    if (rawIds.length === 0) {
      throw new BadRequestException('Provide bookId or a non-empty bookIds array');
    }

    const uniqueBookIds = Array.from(new Set(rawIds));

    return this.prisma.$transaction(async (tx) => {
      const books = await tx.book.findMany({
        where: { id: { in: uniqueBookIds } },
      });

      if (books.length !== uniqueBookIds.length) {
        const foundIds = new Set(books.map((b) => b.id));
        const missing = uniqueBookIds.filter((id) => !foundIds.has(id));
        throw new NotFoundException(`Book(s) not found: ${missing.join(', ')}`);
      }

      for (const book of books) {
        if (book.availableCopies < 1) {
          throw new ConflictException(`Book "${book.title}" has no available copies`);
        }
      }

      const created = await Promise.all(
        uniqueBookIds.map((bookId) =>
          tx.borrowRequest.create({
            data: {
              userId,
              bookId,
              status: BorrowStatus.PENDING,
            },
            include: { book: true },
          }),
        ),
      );

      return dto.bookIds ? created : created[0];
    });
  }

  findAll(status?: BorrowStatus) {
    return this.prisma.borrowRequest.findMany({
      where: status ? { status } : undefined,
      include: REQUEST_WITH_RELATIONS,
      orderBy: { createdAt: 'desc' },
    });
  }

  findByUser(userId: number) {
    return this.prisma.borrowRequest.findMany({
      where: { userId },
      include: { book: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateStatus(id: number, dto: UpdateBorrowRequestDto) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.borrowRequest.findUnique({
        where: { id },
        include: { book: true },
      });

      if (!existing) {
        throw new NotFoundException(`BorrowRequest ${id} not found`);
      }

      if (dto.status === BorrowStatus.APPROVED) {
        if (existing.status !== BorrowStatus.PENDING) {
          throw new BadRequestException('Only PENDING requests can be approved');
        }

        const updated = await tx.book.updateMany({
          where: { id: existing.bookId, availableCopies: { gt: 0 } },
          data: { availableCopies: { decrement: 1 } },
        });

        if (updated.count === 0) {
          throw new ConflictException('No available copies left for this book');
        }

        const dueDate = dto.dueDate
          ? new Date(dto.dueDate)
          : new Date(Date.now() + DEFAULT_LOAN_DAYS * MS_PER_DAY);

        return tx.borrowRequest.update({
          where: { id },
          data: { status: BorrowStatus.APPROVED, dueDate },
          include: REQUEST_WITH_RELATIONS,
        });
      }

      if (dto.status === BorrowStatus.REJECTED) {
        if (existing.status !== BorrowStatus.PENDING) {
          throw new BadRequestException('Only PENDING requests can be rejected');
        }

        return tx.borrowRequest.update({
          where: { id },
          data: { status: BorrowStatus.REJECTED },
          include: REQUEST_WITH_RELATIONS,
        });
      }

      if (dto.status === BorrowStatus.RETURNED) {
        if (existing.status !== BorrowStatus.APPROVED) {
          throw new BadRequestException('Only APPROVED requests can be marked as returned');
        }

        await tx.book.update({
          where: { id: existing.bookId },
          data: { availableCopies: { increment: 1 } },
        });

        const returnDate = dto.returnDate ? new Date(dto.returnDate) : new Date();
        const dueDate = existing.dueDate ?? returnDate;
        const fineAmount = calculateFine(
          dueDate,
          returnDate,
          dto.ratePerDay ?? DEFAULT_RATE_PER_DAY,
        );

        return tx.borrowRequest.update({
          where: { id },
          data: {
            status: BorrowStatus.RETURNED,
            returnDate,
            fineAmount,
          },
          include: REQUEST_WITH_RELATIONS,
        });
      }

      throw new BadRequestException('Cannot transition borrow request back to PENDING');
    });
  }
}
