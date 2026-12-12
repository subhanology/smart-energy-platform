import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ParseDatabaseUuidPipe } from '../common/validation/database-uuid.pipe';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { CreateBuildingDto } from './dto/create-building.dto';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateBuildingDto } from './dto/update-building.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';
import { OrganizationStructureService } from './organization-structure.service';

/** All authenticated users can manage structure within their own organization. */
@Controller()
export class OrganizationStructureController {
  constructor(private readonly structure: OrganizationStructureService) {}

  @Get('buildings')
  buildings(@CurrentUser() u: AuthenticatedUser) {
    return this.structure.listBuildings(u.organizationId);
  }

  @Post('buildings')
  createBuilding(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateBuildingDto) {
    return this.structure.createBuilding(u.organizationId, dto);
  }

  @Patch('buildings/:id')
  updateBuilding(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string, @Body() dto: UpdateBuildingDto) {
    return this.structure.updateBuilding(u.organizationId, id, dto);
  }

  @HttpCode(200) @Delete('buildings/:id')
  deleteBuilding(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) {
    return this.structure.deleteBuilding(u.organizationId, id);
  }

  @HttpCode(200) @Patch('buildings/:id/deactivate')
  deactivateBuilding(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) {
    return this.structure.setBuildingStatus(u.organizationId, id, 'INACTIVE');
  }

  @HttpCode(200) @Patch('buildings/:id/activate')
  activateBuilding(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) {
    return this.structure.setBuildingStatus(u.organizationId, id, 'ACTIVE');
  }

  @Get('departments')
  departments(@CurrentUser() u: AuthenticatedUser) {
    return this.structure.listDepartments(u.organizationId);
  }

  @Post('departments')
  createDepartment(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateDepartmentDto) {
    return this.structure.createDepartment(u.organizationId, dto);
  }

  @Patch('departments/:id')
  updateDepartment(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string, @Body() dto: UpdateDepartmentDto) {
    return this.structure.updateDepartment(u.organizationId, id, dto);
  }

  @HttpCode(200) @Delete('departments/:id')
  deleteDepartment(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) {
    return this.structure.deleteDepartment(u.organizationId, id);
  }

  @HttpCode(200) @Patch('departments/:id/deactivate')
  deactivateDepartment(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) {
    return this.structure.setDepartmentStatus(u.organizationId, id, 'INACTIVE');
  }

  @HttpCode(200) @Patch('departments/:id/activate')
  activateDepartment(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) {
    return this.structure.setDepartmentStatus(u.organizationId, id, 'ACTIVE');
  }

}
