
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, MeterType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';


export type AiScopeType = 'METER' | 'BUILDING' | 'DEPARTMENT';

export interface AiHistoryRequest {
  scopeType: AiScopeType;
  scopeId: string;
  organizationId: string;
  from: string;
  to: string;
  unit?: string;
}

export interface PreparedHistory {
  organizationId: string;
  scopeType: AiScopeType;
  scopeId: string;
  unit: string;
  history: Array<{
    timestamp: string;
    consumption: number;
  }>;
}

type MeterRecord = {
  id: string;
  meterType: MeterType;
  unit: string;
};

@Injectable()
export class HistoryDataService {
  constructor(private readonly prisma: PrismaService) {}

  async getHistory(
    request: AiHistoryRequest,
  ): Promise<PreparedHistory> {
    const {
      organizationId,
      scopeType,
      scopeId,
      from,
      to,
    } = request;

    const startDate = new Date(from);
    const endDate = new Date(to);

    if (
      !Number.isFinite(startDate.getTime()) ||
      !Number.isFinite(endDate.getTime()) ||
      startDate > endDate
    ) {
      throw new BadRequestException(
        'Provide a valid date range with start date before end date.',
      );
    }

    const meterFilter =
      await this.resolveMeterFilter(
        organizationId,
        scopeType,
        scopeId,
      );

    const meters = await this.prisma.electricityMeter.findMany({
      where: meterFilter,
      select: {
        id: true,
        meterType: true,
        unit: true,
      },
    });

    if (!meters.length) {
      throw new NotFoundException(
        'No meters were found in the selected scope.',
      );
    }

    const availableUnits = [
      ...new Set(meters.map((meter) => meter.unit)),
    ].sort();

    let selectedUnit = request.unit?.trim();

    if (selectedUnit) {
      if (!availableUnits.includes(selectedUnit)) {
        throw new BadRequestException(
          `The selected unit is not available in this scope. Available units: ${availableUnits.join(', ')}.`,
        );
      }
    } else if (availableUnits.length === 1) {
      selectedUnit = availableUnits[0];
    } else {
      throw new BadRequestException(
        `This scope contains multiple measurement units. Please specify one of: ${availableUnits.join(', ')}.`,
      );
    }

    const selectedMeters = meters.filter(
      (meter) => meter.unit === selectedUnit,
    );

    const selectedMeterIds = selectedMeters.map(
      (meter) => meter.id,
    );

    const readings = await this.prisma.meterReading.findMany({
      where: {
        organizationId,
        meterId: { in: selectedMeterIds },
        status: 'VALID',
        consumption: { not: null },
        readingAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      select: {
        readingAt: true,
        consumption: true,
        meterId: true,
      },
      orderBy: {
        readingAt: 'asc',
      },
    });

    if (!readings.length) {
      throw new BadRequestException(
        'No valid consumption history was found for the selected scope and date range.',
      );
    }

    const contributingMeterIds =
      this.selectContributingMeters(
        selectedMeters,
        scopeType,
      );

    const filteredReadings = readings.filter((reading) =>
      contributingMeterIds.has(reading.meterId),
    );

    // Aggregate readings by UTC calendar day. The Python service
    // expects one observation per timestamp and rejects duplicates.
    const dailyTotals = new Map<string, number>();

    for (const reading of filteredReadings) {
      if (reading.consumption === null) continue;

      const day = reading.readingAt
        .toISOString()
        .slice(0, 10);

      const value = Number(reading.consumption.toString());

      if (!Number.isFinite(value) || value < 0) {
        continue;
      }

      dailyTotals.set(
        day,
        (dailyTotals.get(day) ?? 0) + value,
      );
    }

    const history = [...dailyTotals.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, consumption]) => ({
        timestamp: `${day}T00:00:00.000Z`,
        consumption,
      }));

    if (history.length < 2) {
      throw new BadRequestException(
        'At least two days of valid consumption history are required.',
      );
    }

    return {
      organizationId,
      scopeType,
      scopeId,
      unit: selectedUnit,
      history,
    };
  }

  private async resolveMeterFilter(
    organizationId: string,
    scopeType: AiScopeType,
    scopeId: string,
  ): Promise<Prisma.ElectricityMeterWhereInput> {
    if (scopeType === 'METER') {
      const meter = await this.prisma.electricityMeter.findFirst({
        where: {
          id: scopeId,
          organizationId,
        },
        select: { id: true },
      });

      if (!meter) {
        throw new NotFoundException(
          'Meter not found in your organization.',
        );
      }

      return {
        organizationId,
        id: scopeId,
      };
    }

    if (scopeType === 'BUILDING') {
      const building = await this.prisma.building.findFirst({
        where: {
          id: scopeId,
          organizationId,
        },
        select: { id: true },
      });

      if (!building) {
        throw new NotFoundException(
          'Building not found in your organization.',
        );
      }

      return {
        organizationId,
        buildingId: scopeId,
      };
    }

    const department = await this.prisma.department.findFirst({
      where: {
        id: scopeId,
        organizationId,
      },
      select: { id: true },
    });

    if (!department) {
      throw new NotFoundException(
        'Department not found in your organization.',
      );
    }

    return {
      organizationId,
      departmentId: scopeId,
    };
  }

  private selectContributingMeters(
    meters: MeterRecord[],
    scopeType: AiScopeType,
  ): Set<string> {
    // An individual meter is always analyzed exactly as selected.
    if (scopeType === 'METER') {
      return new Set(meters.map((meter) => meter.id));
    }

    const hasSubmeters = meters.some(
      (meter) => meter.meterType === 'SUBMETER',
    );

    if (!hasSubmeters) {
      return new Set(meters.map((meter) => meter.id));
    }

    return new Set(
      meters
        .filter((meter) => meter.meterType === 'SUBMETER')
        .map((meter) => meter.id),
    );
  }
}
