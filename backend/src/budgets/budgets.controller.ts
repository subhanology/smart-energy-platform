import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ParseDatabaseUuidPipe } from '../common/validation/database-uuid.pipe';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { BudgetsService } from './budgets.service';
import { CreateBudgetDto } from './dto/create-budget.dto';
import { UpdateBudgetDto } from './dto/update-budget.dto';

@Controller('budgets')
export class BudgetsController {
  constructor(private readonly budgets: BudgetsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query('from') from?: string, @Query('to') to?: string, @Query('departmentId') departmentId?: string) {
    return this.budgets.list(user.organizationId, { from, to, departmentId });
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBudgetDto) {
    return this.budgets.create(user.organizationId, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string, @Body() dto: UpdateBudgetDto) {
    return this.budgets.update(user.organizationId, id, dto);
  }

  @Get(':id/revisions')
  revisions(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) {
    return this.budgets.revisions(user.organizationId, id);
  }
}
