import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  getHealth(): { status: 'ok'; service: 'taskflow-api' } {
    return { status: 'ok', service: 'taskflow-api' };
  }
}
