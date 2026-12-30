import { Controller, Post, Body } from '@nestjs/common';
import { getProvider } from './factory';

@Controller('ai')
export class AiController {
  @Post('classify')
  async classify(@Body('text') text: string) {
    const provider = getProvider() as import('./provider').AiProvider;
    return provider.classify(text);
  }
}
