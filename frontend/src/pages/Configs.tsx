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
  Progress,
  Timeline,
  Checkbox,
  Row,
  Col,
  Descriptions,
  Tooltip
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  HistoryOutlined,
  RocketOutlined,
  RollbackOutlined,
  ReloadOutlined,
  SyncOutlined,
  LinkOutlined
} from '@ant-design/icons';
import { configApi, clusterApi } from '../services/api';
import { Config, ConfigType, ConfigVersion, DeployRecord, NodeDeployDetail, ConfigRelation } from '../types';
import dayjs from 'dayjs';

const { Option } = Select;
const { TextArea } = Input;

const Configs: React.FC = () => {
  const [configs, setConfigs] = useState<Config[]>([]);
  const [clusters, setClusters] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [versionModalVisible, setVersionModalVisible] = useState(false);
  const [deployModalVisible, setDeployModalVisible] = useState(false);
  const [deployProgressVisible, setDeployProgressVisible] = useState(false);
  const [syncModalVisible, setSyncModalVisible] = useState(false);
  const [relationModalVisible, setRelationModalVisible] = useState(false);

  const [editingConfig, setEditingConfig] = useState<Config | null>(null);
  const [selectedConfig, setSelectedConfig] = useState<Config | null>(null);
  const [versions, setVersions] = useState<ConfigVersion[]>([]);
  const [deployRecords, setDeployRecords] = useState<DeployRecord[]>([]);
  const [relations, setRelations] = useState<ConfigRelation[]>([]);
  const [currentDeployRecord, setCurrentDeployRecord] = useState<DeployRecord | null>(null);
  const [deployProgress, setDeployProgress] = useState(0);

  const [configType, setConfigType] = useState<ConfigType>('topic');
  const [form] = Form.useForm();
  const [deployForm] = Form.useForm();
  const [syncForm] = Form.useForm();
  const [relationForm] = Form.useForm();

  const [progressInterval, setProgressInterval] = useState<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadConfigs();
    loadClusters();
  }, []);

  useEffect(() => {
    return () => {
      if (progressInterval) {
        clearInterval(progressInterval);
      }
    };
  }, [progressInterval]);

  const loadConfigs = async () => {
    setLoading(true);
    try {
      const response = await configApi.getAll();
      setConfigs(response.data);
    } catch (error) {
      message.error('加载配置列表失败');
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
    setEditingConfig(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (config: Config) => {
    setEditingConfig(config);
    form.setFieldsValue({
      ...config,
      content: JSON.stringify(config.content, null, 2)
    });
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await configApi.delete(id);
      message.success('删除成功');
      loadConfigs();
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

      if (editingConfig) {
        await configApi.update(editingConfig.id, { content, description: '更新配置' });
        message.success('更新成功');
      } else {
        await configApi.create({ ...values, content });
        message.success('创建成功');
      }
      setModalVisible(false);
      loadConfigs();
    } catch (error) {
      message.error(editingConfig ? '更新失败' : '创建失败');
    }
  };

  const handleShowVersions = async (config: Config) => {
    setSelectedConfig(config);
    try {
      const response = await configApi.getVersions(config.id);
      setVersions(response.data);
      setVersionModalVisible(true);
    } catch (error) {
      message.error('加载版本历史失败');
    }
  };

  const handleRollback = async (configId: string, version: number, includeRelated: boolean) => {
    try {
      await configApi.rollback(configId, version, includeRelated);
      message.success(includeRelated ? '回滚成功（含关联配置）' : '回滚成功');
      loadConfigs();
      setVersionModalVisible(false);
    } catch (error) {
      message.error('回滚失败');
    }
  };

  const handleShowDeploy = async (config: Config) => {
    setSelectedConfig(config);
    deployForm.resetFields();
    deployForm.setFieldsValue({ clusterId: config.clusterId, batch: true });
    
    try {
      const response = await configApi.getDeployRecords(config.id);
      setDeployRecords(response.data);
    } catch (error) {
      console.error('加载下发记录失败', error);
    }
    
    setDeployModalVisible(true);
  };

  const handleDeploy = async (values: any) => {
    if (!selectedConfig) return;
    
    try {
      const response = await configApi.deploy(selectedConfig.id, values);
      message.success('下发任务已创建');
      setDeployModalVisible(false);
      
      setCurrentDeployRecord(response.data);
      setDeployProgress(0);
      setDeployProgressVisible(true);
      
      startProgressPolling(response.data.id);
    } catch (error) {
      message.error('下发失败');
    }
  };

  const startProgressPolling = (recordId: string) => {
    if (progressInterval) {
      clearInterval(progressInterval);
    }
    
    const interval = setInterval(async () => {
      try {
        const response = await configApi.getDeployStatus(recordId);
        const { record, progress } = response.data;
        
        setCurrentDeployRecord(record);
        setDeployProgress(progress);
        
        if (record && (record.status === 'success' || record.status === 'failed')) {
          clearInterval(interval);
          setProgressInterval(null);
        }
      } catch (error) {
        console.error('获取进度失败', error);
      }
    }, 1000);
    
    setProgressInterval(interval);
  };

  const handleRetryDeploy = async (recordId: string) => {
    try {
      const response = await configApi.retryDeploy(recordId);
      message.success('重试任务已创建');
      setCurrentDeployRecord(response.data);
      setDeployProgress(0);
      startProgressPolling(response.data.id);
    } catch (error) {
      message.error('重试失败');
    }
  };

  const handleShowSync = (config: Config) => {
    setSelectedConfig(config);
    syncForm.resetFields();
    setSyncModalVisible(true);
  };

  const handleSyncClusters = async (values: any) => {
    if (!selectedConfig) return;
    
    try {
      const response = await configApi.syncClusters(selectedConfig.id, values.targetClusterIds);
      message.success(`同步完成：成功 ${response.data.success.length} 个，失败 ${response.data.failed.length} 个`);
      setSyncModalVisible(false);
      loadConfigs();
    } catch (error) {
      message.error('同步失败');
    }
  };

  const handleShowRelations = async (config: Config) => {
    setSelectedConfig(config);
    try {
      const response = await configApi.getRelations(config.id);
      setRelations(response.data);
      setRelationModalVisible(true);
    } catch (error) {
      message.error('加载关联配置失败');
    }
  };

  const handleAddRelation = async (values: any) => {
    if (!selectedConfig) return;
    
    try {
      await configApi.addRelation(selectedConfig.id, values);
      message.success('关联添加成功');
      const response = await configApi.getRelations(selectedConfig.id);
      setRelations(response.data);
      relationForm.resetFields();
    } catch (error) {
      message.error('添加关联失败');
    }
  };

  const getStatusColor = (status: string) => {
    const colorMap: Record<string, string> = {
      pending: 'default',
      deploying: 'processing',
      success: 'success',
      failed: 'error'
    };
    return colorMap[status] || 'default';
  };

  const getStatusText = (status: string) => {
    const textMap: Record<string, string> = {
      pending: '等待中',
      deploying: '下发中',
      success: '成功',
      failed: '失败'
    };
    return textMap[status] || status;
  };

  const columns = [
    {
      title: '配置名称',
      dataIndex: 'name',
      key: 'name'
    },
    {
      title: '配置类型',
      dataIndex: 'type',
      key: 'type',
      render: (type: ConfigType) => {
        const colorMap: Record<ConfigType, string> = {
          broker: 'blue',
          topic: 'green',
          consumer: 'purple',
          acl: 'orange'
        };
        const labelMap: Record<ConfigType, string> = {
          broker: 'Broker配置',
          topic: 'Topic配置',
          consumer: '消费组配置',
          acl: '权限配置'
        };
        return <Tag color={colorMap[type]}>{labelMap[type]}</Tag>;
      }
    },
    {
      title: '所属集群',
      dataIndex: 'clusterId',
      key: 'clusterId',
      render: (id: string) => {
        const cluster = clusters.find(c => c.id === id);
        return cluster?.name || id;
      }
    },
    {
      title: '版本',
      dataIndex: 'version',
      key: 'version',
      render: (v: number) => `v${v}`
    },
    {
      title: '更新时间',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm')
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Config) => (
        <Space size="small" wrap>
          <Tooltip title="版本历史">
            <Button type="link" size="small" icon={<HistoryOutlined />} onClick={() => handleShowVersions(record)} />
          </Tooltip>
          <Tooltip title="配置下发">
            <Button type="link" size="small" icon={<RocketOutlined />} onClick={() => handleShowDeploy(record)} />
          </Tooltip>
          <Tooltip title="跨集群同步">
            <Button type="link" size="small" icon={<SyncOutlined />} onClick={() => handleShowSync(record)} />
          </Tooltip>
          <Tooltip title="关联配置">
            <Button type="link" size="small" icon={<LinkOutlined />} onClick={() => handleShowRelations(record)} />
          </Tooltip>
          <Tooltip title="编辑">
            <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)} />
          </Tooltip>
          <Popconfirm title="确定要删除这个配置吗？" onConfirm={() => handleDelete(record.id)} okText="确定" cancelText="取消">
            <Button type="link" size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      )
    }
  ];

  const versionColumns = [
    {
      title: '版本号',
      dataIndex: 'version',
      key: 'version',
      render: (v: number) => `v${v}`
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description'
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm')
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: ConfigVersion) => (
        <Space>
          <Popconfirm
            title={
              <div>
                <p>确定要回滚到此版本吗？</p>
                <Checkbox id="includeRelated">同时回滚关联配置</Checkbox>
              </div>
            }
            onConfirm={() => {
              const checkbox = document.getElementById('includeRelated') as HTMLInputElement;
              handleRollback(record.configId, record.version, checkbox?.checked || false);
            }}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" size="small" icon={<RollbackOutlined />}>
              回滚
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  const filteredConfigs = configs.filter(c => c.type === configType);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2>配置管理</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
          添加配置
        </Button>
      </div>

      <Card>
        <Tabs
          activeKey={configType}
          onChange={(key) => setConfigType(key as ConfigType)}
          items={[
            { key: 'topic', label: 'Topic配置' },
            { key: 'consumer', label: '消费组配置' },
            { key: 'broker', label: 'Broker配置' },
            { key: 'acl', label: '权限配置' }
          ]}
        />
        <Table
          columns={columns}
          dataSource={filteredConfigs}
          rowKey="id"
          loading={loading}
          style={{ marginTop: 16 }}
        />
      </Card>

      <Modal
        title={editingConfig ? '编辑配置' : '添加配置'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item name="name" label="配置名称" rules={[{ required: true, message: '请输入配置名称' }]}>
            <Input placeholder="请输入配置名称" />
          </Form.Item>

          <Form.Item name="type" label="配置类型" rules={[{ required: true, message: '请选择配置类型' }]}>
            <Select placeholder="请选择配置类型">
              <Option value="broker">Broker配置</Option>
              <Option value="topic">Topic配置</Option>
              <Option value="consumer">消费组配置</Option>
              <Option value="acl">权限配置</Option>
            </Select>
          </Form.Item>

          <Form.Item name="clusterId" label="所属集群" rules={[{ required: true, message: '请选择集群' }]}>
            <Select placeholder="请选择集群">
              {clusters.map((cluster) => (
                <Option key={cluster.id} value={cluster.id}>
                  {cluster.name}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item name="content" label="配置内容 (JSON)" rules={[{ required: true, message: '请输入配置内容' }]}>
            <TextArea rows={8} placeholder='{"key": "value"}' />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setModalVisible(false)}>取消</Button>
              <Button type="primary" htmlType="submit">
                {editingConfig ? '更新' : '创建'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`版本历史 - ${selectedConfig?.name}`}
        open={versionModalVisible}
        onCancel={() => setVersionModalVisible(false)}
        footer={null}
        width={700}
      >
        <Table
          columns={versionColumns}
          dataSource={versions}
          rowKey="id"
          pagination={false}
        />
      </Modal>

      <Modal
        title={`配置下发 - ${selectedConfig?.name}`}
        open={deployModalVisible}
        onCancel={() => setDeployModalVisible(false)}
        footer={null}
        width={600}
      >
        <Tabs
          items={[
            {
              key: 'deploy',
              label: '下发配置',
              children: (
                <Form form={deployForm} layout="vertical" onFinish={handleDeploy} style={{ marginTop: 16 }}>
                  <Form.Item name="clusterId" label="目标集群" rules={[{ required: true }]}>
                    <Select disabled>
                      {clusters.map((c) => (
                        <Option key={c.id} value={c.id}>{c.name}</Option>
                      ))}
                    </Select>
                  </Form.Item>
                  <Form.Item name="batch" label="下发方式" valuePropName="checked">
                    <Checkbox>批量下发到所有节点</Checkbox>
                  </Form.Item>
                  <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
                    <Button type="primary" htmlType="submit" icon={<RocketOutlined />}>
                      开始下发
                    </Button>
                  </Form.Item>
                </Form>
              )
            },
            {
              key: 'history',
              label: '下发历史',
              children: (
                <Timeline style={{ marginTop: 16 }}>
                  {deployRecords.slice(0, 5).map((record) => (
                    <Timeline.Item
                      key={record.id}
                      color={record.status === 'success' ? 'green' : record.status === 'failed' ? 'red' : 'blue'}
                    >
                      <p>
                        <Tag color={getStatusColor(record.status)}>{getStatusText(record.status)}</Tag>
                        <span style={{ marginLeft: 8 }}>
                          {record.isBatch ? '批量下发' : '单节点下发'}
                        </span>
                      </p>
                      <p style={{ color: '#666', fontSize: '12px', margin: 0 }}>
                        {dayjs(record.createdAt).format('YYYY-MM-DD HH:mm:ss')}
                      </p>
                      <p style={{ margin: '4px 0 0', fontSize: '12px' }}>{record.result}</p>
                      {record.failedNodes && record.failedNodes.length > 0 && (
                        <Button size="small" type="link" icon={<ReloadOutlined />} onClick={() => handleRetryDeploy(record.id)}>
                          重试失败节点
                        </Button>
                      )}
                    </Timeline.Item>
                  ))}
                  {deployRecords.length === 0 && <p style={{ color: '#999' }}>暂无下发记录</p>}
                </Timeline>
              )
            }
          ]}
        />
      </Modal>

      <Modal
        title="下发进度"
        open={deployProgressVisible}
        onCancel={() => {
          setDeployProgressVisible(false);
          if (progressInterval) {
            clearInterval(progressInterval);
            setProgressInterval(null);
          }
        }}
        footer={[
          <Button key="close" onClick={() => {
            setDeployProgressVisible(false);
            if (progressInterval) {
              clearInterval(progressInterval);
              setProgressInterval(null);
            }
          }}>
            关闭
          </Button>
        ]}
        width={600}
      >
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <Progress
            type="circle"
            percent={deployProgress}
            status={currentDeployRecord?.status === 'failed' ? 'exception' : undefined}
          />
          <p style={{ marginTop: 16 }}>
            <Tag color={getStatusColor(currentDeployRecord?.status || '')}>
              {getStatusText(currentDeployRecord?.status || '')}
            </Tag>
          </p>
          <p style={{ color: '#666' }}>
            {currentDeployRecord?.completedNodes || 0} / {currentDeployRecord?.totalNodes || 0} 个节点已完成
          </p>
        </div>

        {currentDeployRecord?.nodeDetails && currentDeployRecord.nodeDetails.length > 0 && (
          <div>
            <h4 style={{ marginBottom: 12 }}>节点详情</h4>
            <Table
              size="small"
              dataSource={currentDeployRecord.nodeDetails}
              rowKey="nodeId"
              pagination={false}
              columns={[
                {
                  title: '节点',
                  dataIndex: 'nodeName',
                  key: 'nodeName'
                },
                {
                  title: '状态',
                  dataIndex: 'status',
                  key: 'status',
                  render: (status: string) => (
                    <Tag color={getStatusColor(status)}>{getStatusText(status)}</Tag>
                  )
                },
                {
                  title: '重试次数',
                  dataIndex: 'retryCount',
                  key: 'retryCount'
                },
                {
                  title: '结果',
                  dataIndex: 'result',
                  key: 'result',
                  render: (text: string) => text || '-'
                }
              ]}
            />
          </div>
        )}

        {currentDeployRecord?.failedNodes && currentDeployRecord.failedNodes.length > 0 && currentDeployRecord.status === 'success' && (
          <div style={{ marginTop: 16, textAlign: 'center' }}>
            <Button type="primary" danger icon={<ReloadOutlined />} onClick={() => handleRetryDeploy(currentDeployRecord.id)}>
              重试失败节点 ({currentDeployRecord.failedNodes.length})
            </Button>
          </div>
        )}
      </Modal>

      <Modal
        title={`跨集群同步 - ${selectedConfig?.name}`}
        open={syncModalVisible}
        onCancel={() => setSyncModalVisible(false)}
        footer={null}
        width={500}
      >
        <Form form={syncForm} layout="vertical" onFinish={handleSyncClusters}>
          <Form.Item
            name="targetClusterIds"
            label="选择目标集群"
            rules={[{ required: true, message: '请选择至少一个目标集群' }]}
          >
            <Select mode="multiple" placeholder="请选择要同步到的集群">
              {clusters
                .filter((c) => c.id !== selectedConfig?.clusterId)
                .map((c) => (
                  <Option key={c.id} value={c.id}>{c.name}</Option>
                ))}
            </Select>
          </Form.Item>
          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setSyncModalVisible(false)}>取消</Button>
              <Button type="primary" htmlType="submit" icon={<SyncOutlined />}>
                开始同步
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`关联配置管理 - ${selectedConfig?.name}`}
        open={relationModalVisible}
        onCancel={() => setRelationModalVisible(false)}
        footer={null}
        width={600}
      >
        <Tabs
          items={[
            {
              key: 'list',
              label: '关联列表',
              children: (
                <div style={{ marginTop: 16 }}>
                  {relations.length > 0 ? (
                    relations.map((rel, idx) => {
                      const targetConfig = configs.find(
                        (c) => c.id === rel.targetConfigId || c.id === rel.sourceConfigId
                      );
                      return (
                        <Card key={idx} size="small" style={{ marginBottom: 8 }}>
                          <Row justify="space-between" align="middle">
                            <Col>
                              <Tag color="blue">{rel.relationType}</Tag>
                              <span>{targetConfig?.name || (rel.sourceConfigId === selectedConfig?.id ? rel.targetConfigId : rel.sourceConfigId)}</span>
                            </Col>
                            <Col>
                              <Button size="small" type="link" danger>
                                解除关联
                              </Button>
                            </Col>
                          </Row>
                        </Card>
                      );
                    })
                  ) : (
                    <p style={{ color: '#999', textAlign: 'center' }}>暂无关联配置</p>
                  )}
                </div>
              )
            },
            {
              key: 'add',
              label: '添加关联',
              children: (
                <Form form={relationForm} layout="vertical" onFinish={handleAddRelation} style={{ marginTop: 16 }}>
                  <Form.Item name="targetConfigId" label="目标配置" rules={[{ required: true }]}>
                    <Select placeholder="请选择要关联的配置">
                      {configs
                        .filter((c) => c.id !== selectedConfig?.id)
                        .map((c) => (
                          <Option key={c.id} value={c.id}>{c.name}</Option>
                        ))}
                    </Select>
                  </Form.Item>
                  <Form.Item name="relationType" label="关联类型" rules={[{ required: true }]}>
                    <Select placeholder="请选择关联类型">
                      <Option value="dependency">依赖关系</Option>
                      <Option value="consumer_group">消费组绑定</Option>
                      <Option value="acl_binding">权限绑定</Option>
                    </Select>
                  </Form.Item>
                  <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
                    <Button type="primary" htmlType="submit">
                      添加关联
                    </Button>
                  </Form.Item>
                </Form>
              )
            }
          ]}
        />
      </Modal>
    </div>
  );
};

export default Configs;
