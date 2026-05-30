import { v4 as uuidv4 } from 'uuid';
import { dataStore } from '../data/store';
import { ConfigTemplate, ConfigType } from '../models';

export class TemplateService {
  getAllTemplates(type?: ConfigType): ConfigTemplate[] {
    let templates = Array.from(dataStore.configTemplates.values());
    if (type) {
      templates = templates.filter(t => t.type === type);
    }
    return templates.sort((a, b) => {
      if (a.isSystem !== b.isSystem) return a.isSystem ? -1 : 1;
      return b.updatedAt.getTime() - a.updatedAt.getTime();
    });
  }

  getTemplateById(id: string): ConfigTemplate | undefined {
    return dataStore.configTemplates.get(id);
  }

  createTemplate(data: {
    name: string;
    type: ConfigType;
    description: string;
    content: Record<string, any>;
    tags: string[];
  }, createdBy: string): ConfigTemplate {
    const now = new Date();
    const template: ConfigTemplate = {
      id: uuidv4(),
      name: data.name,
      type: data.type,
      description: data.description,
      content: { ...data.content },
      tags: data.tags || [],
      isSystem: false,
      createdBy,
      createdAt: now,
      updatedAt: now
    };
    dataStore.configTemplates.set(template.id, template);
    return template;
  }

  updateTemplate(id: string, data: Partial<ConfigTemplate>): ConfigTemplate | undefined {
    const template = dataStore.configTemplates.get(id);
    if (!template || template.isSystem) return undefined;

    const updated: ConfigTemplate = {
      ...template,
      ...data,
      updatedAt: new Date()
    };
    dataStore.configTemplates.set(id, updated);
    return updated;
  }

  deleteTemplate(id: string): boolean {
    const template = dataStore.configTemplates.get(id);
    if (!template || template.isSystem) return false;
    return dataStore.configTemplates.delete(id);
  }

  createConfigFromTemplate(
    templateId: string,
    configData: {
      clusterId: string;
      name: string;
      contentOverrides?: Record<string, any>;
    },
    createdBy: string
  ): { template: ConfigTemplate; config: any } | undefined {
    const template = dataStore.configTemplates.get(templateId);
    if (!template) return undefined;

    const mergedContent = {
      ...template.content,
      ...(configData.contentOverrides || {})
    };

    const { configService } = require('./config.service');
    const config = configService.createConfig({
      clusterId: configData.clusterId,
      type: template.type,
      name: configData.name,
      content: mergedContent
    }, createdBy);

    return { template, config };
  }

  searchTemplates(keyword: string, type?: ConfigType): ConfigTemplate[] {
    let templates = this.getAllTemplates(type);
    if (keyword) {
      const lower = keyword.toLowerCase();
      templates = templates.filter(t =>
        t.name.toLowerCase().includes(lower) ||
        t.description.toLowerCase().includes(lower) ||
        t.tags.some(tag => tag.toLowerCase().includes(lower))
      );
    }
    return templates;
  }
}

export const templateService = new TemplateService();
