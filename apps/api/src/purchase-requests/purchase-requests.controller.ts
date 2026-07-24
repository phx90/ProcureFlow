import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PurchaseRequestsService } from './purchase-requests.service';

class RequestItemDto {
  @IsString() productId!: string;
  @IsNumber() @Min(0.001) quantity!: number;
  @IsNumber() @Min(0) unitPrice!: number;
}
class CreateRequestDto {
  @IsString() @IsNotEmpty() title!: string;
  @IsString() @IsNotEmpty() justification!: string;
  @IsString() @IsNotEmpty() department!: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => RequestItemDto) items!: RequestItemDto[];
}
class DecisionDto {
  @IsBoolean() approved!: boolean;
  @IsOptional() @IsString() reason?: string;
}

@Controller('purchase-requests')
@UseGuards(JwtAuthGuard)
export class PurchaseRequestsController {
  constructor(private readonly service: PurchaseRequestsService) {}
  @Get()
  list(
    @Query('page') page = '1',
    @Query('limit') limit = '20',
    @Query('search') search = '',
    @Query('status') status = '',
  ) {
    return this.service.list(Number(page), Number(limit), search, status);
  }
  @Get(':id')
  get(@Param('id') id: string) {
    return this.service.getDetail(id);
  }
  @Post()
  create(@Body() dto: CreateRequestDto, @Req() request: AuthenticatedRequest) {
    return this.service.create(dto, request.user.sub);
  }
  @Patch(':id/submit')
  submit(@Param('id') id: string, @Req() request: AuthenticatedRequest) {
    return this.service.submit(id, request.user.sub);
  }
  @Patch(':id/decision')
  decide(@Param('id') id: string, @Body() dto: DecisionDto, @Req() request: AuthenticatedRequest) {
    return this.service.decide(id, request.user.sub, dto.approved, dto.reason);
  }
}
