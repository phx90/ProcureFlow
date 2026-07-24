import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { IsArray, IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SuppliersService } from './suppliers.service';

class SupplierDto {
  @IsString() @MinLength(2) name!: string;
  @IsString() @MinLength(3) taxId!: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() contactName?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) productIds?: string[];
}

@Controller('suppliers')
@UseGuards(JwtAuthGuard)
export class SuppliersController {
  constructor(private readonly service: SuppliersService) {}
  @Get()
  list(@Query('page') page = '1', @Query('limit') limit = '20', @Query('search') search = '') {
    return this.service.list(Number(page), Number(limit), search);
  }
  @Post()
  create(@Body() dto: SupplierDto) {
    return this.service.create(dto);
  }
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: SupplierDto) {
    return this.service.update(id, dto);
  }
}
