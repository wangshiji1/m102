import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Tag,
  Space,
  message,
  Popconfirm,
  Card,
  Tabs,
  Row,
  Col,
  InputNumber,
  Switch,
  Alert,
  Typography
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CopyOutlined,
  FileTextOutlined,
  SearchOutlined
} from '@ant-design/icons';
import { templateApi, configApi, clusterApi } from '../services/api';
import { ConfigTemplate, ConfigType } from '../types';
import dayjs from 'dayjs';

const { Option } = Select;
const { TextArea } = Input;
const { Title, Paragraph } = Typography;

const Templates: React.FC = () => {
  const [templates, setTemplates] = useState<ConfigTemplate[]>([]);
  const [clusters, setClusters] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [applyModalVisible, setApplyModalVisible] = useState(false);
  const [diffModalVisible, setDiffModalVisible] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);

  const [editingTemplate, setEditingTemplate] = useState<ConfigTemplate | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<ConfigTemplate | null>(null);
  const [templateType, setTemplateType] = useState<ConfigType | undefined>(undefined);
  const [searchKeyword, setSearchKeyword] = useState('');

  const [form] = Form.useForm();
  const [applyForm] = Form.useForm();

  useEffect(() => {
    loadTemplates();
    loadClusters();
  }, [templateType, searchKeyword]);

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const response = await templateApi.getAll({ type: templateType, keyword: searchKeyword || undefined });
      setTemplates(response.data);
    } catch (error) {
      message.error('加载模板列表失败');
    } finally {
      setLoading(false);
    }
  };

  const loadClusters = async () => {
    try {
      const response = await clusterApi.getAll();
      setClusters(response.data);
    } catch (error) {
      console.error('加载集群列表失败', error);
    }
  };

  const handleCreate = () => {
    setEditingTemplate(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (template: ConfigTemplate) => {
    setEditingTemplate(template);
    form.setFieldsValue({
      ...template,
      content: JSON.stringify(template.content, null, 2)
    });
    setModalVisible(true);
  };

  const handlePreview = (template: ConfigTemplate) => {
    setSelectedTemplate(template);
    setPreviewVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await templateApi.delete(id);
      message.success('删除成功');
      loadTemplates();
    } catch (error) {
        message.error('删除失败');
      }
  };

  const handleSubmit = async (values: any) => {
    try {
      let content;
      try {
        content = JSON.parse(values.content);
      } catch {
        message.error('配置内容必须是有效的JSON格式');
        return;
      }

      if (editingTemplate) {
        await templateApi.update(editingTemplate.id, { ...values, content });
        message.success('更新成功');
      } else {
        await templateApi.create({ ...values, content });
        message.success('创建成功');
      }
      setModalVisible(false);
      loadTemplates();
    } catch (error) {
      message.error(editingTemplate ? '更新失败' : '创建失败');
    }
  };

  const handleApply = (template: ConfigTemplate) => {
    setSelectedTemplate(template);
    applyForm.resetFields();
    applyForm.setFieldsValue({
      type: template.type,
      content: JSON.stringify(template.content, null, 2)
    });
    setApplyModalVisible(true);
  };

  const handleApplySubmit = async (values: any) => {
    if (!selectedTemplate) return;

    try {
      let contentOverrides;
      try {
        contentOverrides = JSON.parse(values.content);
      } catch {
        message.error('配置内容必须是有效的JSON格式');
        return;
      }

      await templateApi.apply(selectedTemplate.id, {
        clusterId: values.clusterId,
        name: values.name,
        contentOverrides
      });
      message.success('应用模板成功');
      setApplyModalVisible(false);
    } catch (error) {
      message.error('应用模板失败');
    }
  };

  const getTypeColor = (type: ConfigType) => {
    const colorMap: Record<ConfigType, string> = {
      broker: 'blue',
      topic: 'green',
      consumer: 'purple',
      acl: 'orange'
    };
    return colorMap[type];
  };

  const getTypeLabel = (type: ConfigType) => {
    const labelMap: Record<ConfigType, string> = {
      broker: 'Broker',
      topic: 'Topic',
      consumer: '消费组',
      acl: '权限'
    };
    return labelMap[type];
  };

  const columns = [
    {
      title: '模板名称',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: ConfigTemplate) => (
        <Space direction="vertical" size="small">
          <span style={{ fontWeight: 500 }}>{name}</span>
          {record.isSystem && (
            <Tag color="gold" style={{ fontSize: '10px', padding: '0 4px' }}>系统模板</Tag>
          )}
        </Space>
      )
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (type: ConfigType) => (
        <Tag color={getTypeColor(type)}>{getTypeLabel(type)}</Tag>
      )
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true
    },
    {
      title: '标签',
      dataIndex: 'tags',
      key: 'tags',
      render: (tags: string[]) => (
        <Space wrap>
          {tags?.map((tag, idx) => (
            <Tag key={idx} color="cyan">{tag}</Tag>
          ))}
        </Space>
      )
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      width: 160,
      render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm')
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_: any, record: ConfigTemplate) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            icon={<FileTextOutlined />}
            onClick={() => handlePreview(record)}
          >
            预览
          </Button>
          <Button
            type="link"
            size="small"
            icon={<CopyOutlined />}
            onClick={() => handleApply(record)}
          >
            应用
          </Button>
          {!record.isSystem && (
            <Button
              type="link"
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            >
              编辑
            </Button>
          )}
          {!record.isSystem && (
            <Popconfirm
              title="确定要删除这个模板吗？"
              onConfirm={() => handleDelete(record.id)}
              okText="确定"
              cancelText="取消"
            >
              <Button type="link" size="small" danger icon={<DeleteOutlined />}>
                删除
              </Button>
            </Popconfirm>
          )}
        </Space>
      )
    }
  ];

  const filteredTemplates = templateType
    ? templates.filter(t => t.type === templateType)
    : templates;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2>配置模板</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
          新建模板
        </Button>
      </div>

      <Card>
        <Space style={{ marginBottom: 16 }}>
          <Select
          placeholder="模板类型"
          style={{ width: 150 }}
          allowClear
          value={templateType}
          onChange={setTemplateType}
        >
          <Option value="topic">Topic模板</Option>
          <Option value="consumer">消费组模板</Option>
          <Option value="broker">Broker模板</Option>
          <Option value="acl">权限模板</Option>
        </Select>
        <Input.Search
          placeholder="搜索模板"
          style={{ width: 250 }}
          allowClear
          prefix={<SearchOutlined />}
          value={searchKeyword}
          onChange={(e) => setSearchKeyword(e.target.value)}
        />
      </Space>

      <Table
        columns={columns}
        dataSource={filteredTemplates}
        rowKey="id"
        loading={loading}
      />
    </Card>

    <Modal
      title={editingTemplate ? '编辑模板' : '新建模板'}
      open={modalVisible}
      onCancel={() => setModalVisible(false)}
      footer={null}
      width={600}
    >
      <Form form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item name="name" label="模板名称" rules={[{ required: true, message: '请输入模板名称' }>
          <Input placeholder="请输入模板名称" />
        </Form.Item>

        <Form.Item name="type" label="模板类型" rules={[{ required: true, message: '请选择模板类型' }>
          <Select placeholder="请选择模板类型">
            <Option value="topic">Topic配置</Option>
            <Option value="consumer">消费组配置</Option>
            <Option value="broker">Broker配置</Option>
            <Option value="acl">权限配置</Option>
          </Select>
        </Form.Item>

        <Form.Item name="description" label="模板描述">
          <TextArea rows={2} placeholder="请输入模板描述" />
        </Form.Item>

        <Form.Item name="tags" label="标签">
          <Select mode="tags" placeholder="输入标签后按回车" />
        </Form.Item>

        <Form.Item name="content" label="配置内容 (JSON)" rules={[{ required: true, message: '请输入配置内容' }>
          <TextArea rows={8} placeholder='{"key": "value"}' />
        </Form.Item>

        <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
          <Space>
            <Button onClick={() => setModalVisible(false)}>取消</Button>
            <Button type="primary" htmlType="submit">
              {editingTemplate ? '更新' : '创建'}
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>

    <Modal
      title="应用模板"
      open={applyModalVisible}
      onCancel={() => setApplyModalVisible(false)}
      footer={null}
      width={600}
    >
      {selectedTemplate && (
        <div>
          <Alert
            message={`应用模板: ${selectedTemplate.name}`}
            description={selectedTemplate.description}
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
          />
          <Form form={applyForm} layout="vertical" onFinish={handleApplySubmit}>
            <Form.Item name="clusterId" label="目标集群" rules={[{ required: true, message: '请选择集群' }>
              <Select placeholder="请选择要创建配置的集群">
                {clusters.map((c) => (
                  <Option key={c.id} value={c.id}>{c.name}</Option>
                ))}
              </Select>
            </Form.Item>

            <Form.Item name="name" label="配置名称" rules={[{ required: true, message: '请输入配置名称' }>
              <Input placeholder="请输入新配置的名称" />
            </Form.Item>

            <Form.Item name="content" label="配置内容 (可编辑)" rules={[{ required: true, message: '请输入配置内容' }>
              <TextArea rows={8} />
            </Form.Item>

            <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
              <Space>
                <Button onClick={() => setApplyModalVisible(false)}>取消</Button>
                <Button type="primary" htmlType="submit">
                  创建配置
                </Button>
              </Space>
            </Form.Item>
          </Form>
        </div>
      )}
    </Modal>

    <Modal
      title="模板预览"
      open={previewVisible}
      onCancel={() => setPreviewVisible(false)}
      footer={null}
      width={600}
    >
      {selectedTemplate && (
        <div>
          <Title level={4}>{selectedTemplate.name}</Title>
          <Paragraph type="secondary">{selectedTemplate.description}</Paragraph>
          <Space wrap style={{ marginBottom: 16 }}>
            <Tag color={getTypeColor(selectedTemplate.type)}>{getTypeLabel(selectedTemplate.type)}</Tag>
            {selectedTemplate.tags?.map((tag, idx) => (
              <Tag key={idx}>{tag}</Tag>
            ))}
          </Space>
          <div>
            <h4 style={{ marginBottom: 8 }}>配置内容:</h4>
            <pre style={{
              background: '#f5f5f5',
              padding: 16,
              borderRadius: 4,
              maxHeight: 400,
              overflow: 'auto'
            }}>
              {JSON.stringify(selectedTemplate.content, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </Modal>
  );
};

export default Templates;
