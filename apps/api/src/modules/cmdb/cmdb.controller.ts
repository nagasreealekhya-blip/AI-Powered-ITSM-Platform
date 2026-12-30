import { Controller, Get, Post, Body, Param, Put, Delete, UseGuards, UsePipes, ValidationPipe } from '@nestjs/common';
import { CmdbService } from './cmdb.service';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';

@Controller('cmdb')
export class CmdbController {
  constructor(private readonly cmdbService: CmdbService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  findAllAssets() {
    return this.cmdbService.findAssets();
  }

  @UseGuards(JwtAuthGuard)
  @Post('assets')
  createAsset(@Body() dto: { name: string; type: string; ownerId?: string }) {
    return this.cmdbService.createAsset(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Put('assets/:id')
  updateAsset(@Param('id') id: string, @Body() dto: Partial<{ name: string; type: string }>) {
    return this.cmdbService.updateAsset(id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('assets/:id')
  removeAsset(@Param('id') id: string) {
    return this.cmdbService.removeAsset(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('config-items')
  findAllConfigurationItems() {
    return this.cmdbService.findConfigurationItems();
  }

  @UseGuards(JwtAuthGuard)
  @Post('config-items')
  createConfigurationItem(@Body() dto: { assetId: string; status: string; location?: string }) {
    return this.cmdbService.createConfigurationItem(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('relationships')
  createRelationship(@Body() dto: { sourceId: string; targetId: string; kind: string }) {
    return this.cmdbService.createRelationship(dto);
  }
}
