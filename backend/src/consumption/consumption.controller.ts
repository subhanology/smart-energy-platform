import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { ConsumptionQueryDto } from './dto/consumption-query.dto';
import { ConsumptionService } from './consumption.service';

@Controller('consumption')
export class ConsumptionController {
  constructor(private readonly consumption: ConsumptionService) {}

  @Get('overview')
  overview(@CurrentUser() user: AuthenticatedUser, @Query() query: ConsumptionQueryDto) {
    return this.consumption.overview(user.organizationId, query);
  }
}
