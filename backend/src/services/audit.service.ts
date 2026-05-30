import { dataStore } from '../data/store';
import { OperationLog } from '../models';

export class AuditService {
  logOperation(
    userId: string,
    username: string,
    operation: string,
    resourceType: string,
    resourceId: string,
    ipAddress: string,
    beforeData?: Record<string, any>,
    afterData?: Record<string, any>
  ): void {
    dataStore.addLog({
      userId,
      username,
      operation,
      resourceType,
      resourceId,
      ipAddress,
      beforeData,
      afterData
    });
  }

  getLogs(
    page: number = 1,
    pageSize: number = 20,
    filters?: {
      userId?: string;
      operation?: string;
      resourceType?: string;
      startDate?: Date;
      endDate?: Date;
    }
  ): { logs: OperationLog[]; total: number; page: number; pageSize: number } {
    let logs = [...dataStore.operationLogs];

    if (filters) {
      if (filters.userId) {
        logs = logs.filter(l => l.userId === filters.userId);
      }
      if (filters.operation) {
        logs = logs.filter(l => l.operation === filters.operation);
      }
      if (filters.resourceType) {
        logs = logs.filter(l => l.resourceType === filters.resourceType);
      }
      if (filters.startDate) {
        logs = logs.filter(l => l.createdAt >= filters.startDate!);
      }
      if (filters.endDate) {
        logs = logs.filter(l => l.createdAt <= filters.endDate!);
      }
    }

    const total = logs.length;
    const start = (page - 1) * pageSize;
    logs = logs.slice(start, start + pageSize);

    return { logs, total, page, pageSize };
  }

  getLogById(id: string): OperationLog | undefined {
    return dataStore.operationLogs.find(l => l.id === id);
  }
}

export const auditService = new AuditService();
