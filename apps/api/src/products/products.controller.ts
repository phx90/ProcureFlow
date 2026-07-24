import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ProductsService } from './products.service';

class ProductDto {
  @IsString() @IsNotEmpty() sku!: string;
  @IsString() @IsNotEmpty() name!: string;
  @IsOptional() @IsString() description?: string;
  @IsString() @IsNotEmpty() unit!: string;
  @IsNumber() @Min(0) minimumStock!: number;
  @IsNumber() @Min(0) unitCost!: number;
}
class StockDto {
  @IsNumber() @Min(0.001) quantity!: number;
  @IsIn(['INBOUND', 'OUTBOUND', 'ADJUSTMENT']) type!: 'INBOUND' | 'OUTBOUND' | 'ADJUSTMENT';
  @IsString() @IsNotEmpty() reason!: string;
}

@Controller('products')
@UseGuards(JwtAuthGuard)
export class ProductsController {
  constructor(private readonly service: ProductsService) {}
  @Get()
  list(@Query('page') page = '1', @Query('limit') limit = '20', @Query('search') search = '') {
    return this.service.list(Number(page), Number(limit), search);
  }
  @Get(':id/movements')
  movements(@Param('id') id: string, @Query('page') page = '1', @Query('limit') limit = '20') {
    return this.service.movements(id, Number(page), Number(limit));
  }
  @Post()
  create(@Body() dto: ProductDto, @Req() request: AuthenticatedRequest) {
    return this.service.create(dto, request.user.sub);
  }
  @Patch(':id/stock')
  adjust(@Param('id') id: string, @Body() dto: StockDto, @Req() request: AuthenticatedRequest) {
    return this.service.adjustStock(id, dto, request.user.sub);
  }
}
