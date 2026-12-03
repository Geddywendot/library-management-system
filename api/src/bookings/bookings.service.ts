import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';

function parseDateTime(timeValue: string, dateValue?: string): Date {
  const combined =
    dateValue && !timeValue.includes('T') ? `${dateValue}T${timeValue}` : timeValue;
  const parsed = new Date(combined);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`Invalid date/time value: ${combined}`);
  }
  return parsed;
}

@Injectable()
export class BookingsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: number, dto: CreateBookingDto) {
    const startTime = parseDateTime(dto.startTime, dto.date);
    const endTime = parseDateTime(dto.endTime, dto.date);

    if (endTime <= startTime) {
      throw new BadRequestException('endTime must be after startTime');
    }

    const space = await this.prisma.space.findUnique({
      where: { id: dto.spaceId },
    });
    if (!space) {
      throw new NotFoundException(`Space ${dto.spaceId} not found`);
    }

    const conflict = await this.prisma.booking.findFirst({
      where: {
        spaceId: dto.spaceId,
        status: { not: BookingStatus.CANCELLED },
        AND: [
          { startTime: { lt: endTime } },
          { endTime: { gt: startTime } },
        ],
      },
    });

    if (conflict) {
      throw new ConflictException('Space is already booked for the requested time slot');
    }

    return this.prisma.booking.create({
      data: {
        userId,
        spaceId: dto.spaceId,
        startTime,
        endTime,
        status: BookingStatus.CONFIRMED,
      },
      include: { space: true },
    });
  }

  findAll(spaceId?: number, status?: BookingStatus) {
    return this.prisma.booking.findMany({
      where: {
        ...(spaceId !== undefined && { spaceId }),
        ...(status && { status }),
      },
      include: {
        space: true,
        user: { select: { id: true, email: true, role: true } },
      },
      orderBy: { startTime: 'asc' },
    });
  }

  findByUser(userId: number) {
    return this.prisma.booking.findMany({
      where: { userId },
      include: { space: true },
      orderBy: { startTime: 'asc' },
    });
  }

  findSpaces() {
    return this.prisma.space.findMany({
      orderBy: { id: 'asc' },
    });
  }
}
