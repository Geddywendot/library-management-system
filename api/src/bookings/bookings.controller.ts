import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';

interface AuthenticatedRequest extends Request {
  user: { userId: number; role: string };
}

@Controller('bookings')
@UseGuards(JwtAuthGuard)
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateBookingDto) {
    return this.bookingsService.create(req.user.userId, dto);
  }

  @Get('my')
  findMine(@Req() req: AuthenticatedRequest) {
    return this.bookingsService.findByUser(req.user.userId);
  }

  @Get()
  @UseGuards(RolesGuard)
  @Roles('LIBRARIAN')
  findAll(
    @Query('spaceId') spaceId?: string,
    @Query('status') status?: BookingStatus,
  ) {
    const parsedSpaceId = spaceId ? Number(spaceId) : undefined;
    return this.bookingsService.findAll(
      parsedSpaceId && !Number.isNaN(parsedSpaceId) ? parsedSpaceId : undefined,
      status,
    );
  }
}
