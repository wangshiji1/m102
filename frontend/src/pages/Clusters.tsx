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
  Card
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, EyeOutlined } from '@ant-design/icons';
import { clusterApi } from '../services/api';
import { Cluster, ClusterType } from '../types';
import dayjs from 'dayjs';

const { Option } = Select;

const Clusters: React.FC = () => {
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingCluster, setEditingCluster] = useState<Cluster | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    loadClusters();
  }, []);

  const loadClusters = async () => {
    setLoading(true);
    try {
      const response = await clusterApi.getAll();
      setClusters(response.data);
    } catch (error) {
      message.error('加载集群列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingCluster(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (cluster: Cluster) => {
    setEditingCluster(cluster);
    form.setFieldsValue(cluster);
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await clusterApi.delete(id);
      message.success('删除成功');
      loadClusters();
    } catch (error) {
      message.error('删除失败');
    }
  };

  const handleSubmit = async (values: any) => {
    try {
      if (editingCluster) {
        await clusterApi.update(editingCluster.id, values);
        message.success('更新成功');
      } else {
        await clusterApi.create(values);
        message.success('创建成功');
      }
      setModalVisible(false);
      loadClusters();
    } catch (error) {
      message.error(editingCluster ? '更新失败' : '创建失败');
    }
  };

  const columns = [
    {
      title: '集群名称',
      dataIndex: 'name',
      key: 'name'
    },
    {
      title: '集群类型',
      dataIndex: 'type',
      key: 'type',
      render: (type: ClusterType) => (
        <Tag color="blue">{type.toUpperCase()}</Tag>
      )
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: Cluster['status']) => (
        <Tag color={status === 'online' ? 'success' : 'error'}>
          {status === 'online' ? '在线' : '离线'}
        </Tag>
      )
    },
    {
      title: '节点数',
      dataIndex: 'nodes',
      key: 'nodes',
      render: (nodes: any[]) => nodes?.length || 0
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
      render: (_: any, record: Cluster) => (
        <Space>
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => message.info('查看详情功能开发中')}
          >
            详情
          </Button>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个集群吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2>集群管理</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
          添加集群
        </Button>
      </div>

      <Card>
        <Table
          columns={columns}
          dataSource={clusters}
          rowKey="id"
          loading={loading}
        />
      </Card>

      <Modal
        title={editingCluster ? '编辑集群' : '添加集群'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item
            name="name"
            label="集群名称"
            rules={[{ required: true, message: '请输入集群名称' }]}
          >
            <Input placeholder="请输入集群名称" />
          </Form.Item>

          <Form.Item
            name="type"
            label="集群类型"
            rules={[{ required: true, message: '请选择集群类型' }]}
          >
            <Select placeholder="请选择集群类型">
              <Option value="kafka">Kafka</Option>
              <Option value="rocketmq">RocketMQ</Option>
              <Option value="pulsar">Pulsar</Option>
              <Option value="rabbitmq">RabbitMQ</Option>
            </Select>
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setModalVisible(false)}>取消</Button>
              <Button type="primary" htmlType="submit">
                {editingCluster ? '更新' : '创建'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Clusters;
