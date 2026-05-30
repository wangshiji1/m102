import { v4 as uuidv4 } from 'uuid';
import { dataStore } from '../data/store';
import { ComplianceRule, ComplianceResult, ConfigType } from '../models';

export class ComplianceService {
  getAllRules(type?: ConfigType): ComplianceRule[] {
    let rules = Array.from(dataStore.complianceRules.values());
    if (type) {
      rules = rules.filter(r => r.type === type);
    }
    return rules;
  }

  getRuleById(id: string): ComplianceRule | undefined {
    return dataStore.complianceRules.get(id);
  }

  createRule(data: Omit<ComplianceRule, 'id'>): ComplianceRule {
    const rule: ComplianceRule = {
      ...data,
      id: uuidv4()
    };
    dataStore.complianceRules.set(rule.id, rule);
    return rule;
  }

  updateRule(id: string, data: Partial<ComplianceRule>): ComplianceRule | undefined {
    const rule = dataStore.complianceRules.get(id);
    if (!rule) return undefined;

    const updated: ComplianceRule = {
      ...rule,
      ...data
    };
    dataStore.complianceRules.set(id, updated);
    return updated;
  }

  deleteRule(id: string): boolean {
    return dataStore.complianceRules.delete(id);
  }

  validateConfig(type: ConfigType, content: Record<string, any>): ComplianceResult {
    const rules = this.getAllRules(type).filter(r => r.enabled);
    const violations: ComplianceResult['violations'] = [];

    for (const rule of rules) {
      const fieldValue = this.getNestedValue(content, rule.field);
      if (fieldValue === undefined) continue;

      const isViolation = this.checkRule(fieldValue, rule.operator, rule.value);
      if (isViolation) {
        violations.push({
          ruleId: rule.id,
          ruleName: rule.name,
          severity: rule.severity,
          message: rule.message,
          field: rule.field,
          actualValue: fieldValue
        });
      }
    }

    const hasErrors = violations.some(v => v.severity === 'error');

    return {
      valid: !hasErrors,
      violations
    };
  }

  private getNestedValue(obj: Record<string, any>, path: string): any {
    return path.split('.').reduce((acc, key) => acc?.[key], obj);
  }

  private checkRule(fieldValue: any, operator: ComplianceRule['operator'], ruleValue: any): boolean {
    switch (operator) {
      case 'gt':
        return fieldValue > ruleValue;
      case 'lt':
        return fieldValue < ruleValue;
      case 'eq':
        return fieldValue === ruleValue;
      case 'ne':
        return fieldValue !== ruleValue;
      case 'contains':
        return String(fieldValue).includes(String(ruleValue));
      case 'not_contains':
        return !String(fieldValue).includes(String(ruleValue));
      case 'range':
        if (!Array.isArray(ruleValue) || ruleValue.length !== 2) return false;
        return fieldValue < ruleValue[0] || fieldValue > ruleValue[1];
      default:
        return false;
    }
  }

  compareConfigs(
    oldContent: Record<string, any>,
    newContent: Record<string, any>
  ): {
    added: string[];
    removed: string[];
    modified: {
      field: string;
      oldValue: any;
      newValue: any;
    }[];
    allChanges: {
      field: string;
      type: 'added' | 'removed' | 'modified';
      oldValue?: any;
      newValue?: any;
    }[];
  } {
    const added: string[] = [];
    const removed: string[] = [];
    const modified: { field: string; oldValue: any; newValue: any }[] = [];
    const allChanges: {
      field: string;
      type: 'added' | 'removed' | 'modified';
      oldValue?: any;
      newValue?: any;
    }[] = [];

    const allKeys = new Set([
      ...Object.keys(oldContent),
      ...Object.keys(newContent)
    ]);

    for (const key of allKeys) {
      const inOld = key in oldContent;
      const inNew = key in newContent;

      if (inOld && !inNew) {
        removed.push(key);
        allChanges.push({
          field: key,
          type: 'removed',
          oldValue: oldContent[key]
        });
      } else if (!inOld && inNew) {
        added.push(key);
        allChanges.push({
          field: key,
          type: 'added',
          newValue: newContent[key]
        });
      } else if (JSON.stringify(oldContent[key]) !== JSON.stringify(newContent[key])) {
        if (typeof oldContent[key] === 'object' && typeof newContent[key] === 'object' && oldContent[key] && newContent[key]) {
          const nested = this.compareConfigs(oldContent[key], newContent[key]);
          nested.added.forEach(k => added.push(`${key}.${k}`));
          nested.removed.forEach(k => removed.push(`${key}.${k}`));
          nested.modified.forEach(m => modified.push({
            field: `${key}.${m.field}`,
            oldValue: m.oldValue,
            newValue: m.newValue
          }));
          allChanges.push(...nested.allChanges.map(c => ({
            ...c,
            field: `${key}.${c.field}`
          })));
        } else {
          modified.push({
            field: key,
            oldValue: oldContent[key],
            newValue: newContent[key]
          });
          allChanges.push({
            field: key,
            type: 'modified',
            oldValue: oldContent[key],
            newValue: newContent[key]
          });
        }
      }
    }

    return { added, removed, modified, allChanges };
  }

  generateChangeSummary(
    oldContent: Record<string, any>,
    newContent: Record<string, any>
  ): string {
    const diff = this.compareConfigs(oldContent, newContent);
    const parts: string[] = [];

    if (diff.added.length > 0) {
      parts.push(`新增 ${diff.added.length} 项: ${diff.added.join(', ')}`);
    }
    if (diff.removed.length > 0) {
      parts.push(`删除 ${diff.removed.length} 项: ${diff.removed.join(', ')}`);
    }
    if (diff.modified.length > 0) {
      parts.push(`修改 ${diff.modified.length} 项: ${diff.modified.map(m => m.field).join(', ')}`);
    }

    return parts.length > 0 ? parts.join('; ') : '无变更';
  }
}

export const complianceService = new ComplianceService();
