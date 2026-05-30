import React, { useState, useEffect } from 'react';
import { Table, Card, Select, Tag, Input, DatePicker, Space, Descriptions, Modal } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { logsApi } from '../services/api';
import { OperationLog } from '../types';
import dayjs from 'dayjs';

const { Option } = Select;
const { RangePicker } = DatePicker;

const Logs: React.FC = () => {
  const [logs, setLogs] = useState<OperationLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [filters, setFilters] = useState<any>({});
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedLog, setSelectedLog] = useState<OperationLog | null>(null);

  useEffect(() => {
    loadLogs();
  }, [page, filters]);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const response = await logsApi.getAll({ page, pageSize, ...filters });
      setLogs(response.data.logs);
      setTotal(response.data.total);
    } catch (error) {
      console.error('加载操作日志失败', error);
    } finally {
      setLoading(false);
    }
  };

  const getOperationColor = (operation: string) => {
    const colorMap: Record<string, string> = {
      CREATE: 'green',
      UPDATE: 'blue',
      DELETE: 'red',
      ROLLBACK: 'orange',
      DEPLOY_NODE: 'purple',
      DEPLOY_CLUSTER: 'cyan',
      ADD_NODE: 'cyan',
      REMOVE_NODE: 'red'
    };
    return colorMap[operation] || 'default';
  };

  const getResourceTypeLabel = (type: string) => {
    const labelMap: Record<string, string> = {
      cluster: '集群',
      config: '配置',
      user: '用户'
    };
    return labelMap[type] || type;
  };

  const handleViewDetail = (log: OperationLog) => {
    setSelectedLog(log);
    setDetailVisible(true);
  };

  const columns = [
    {
      title: '操作人',
      dataIndex: 'username',
      key: 'username',
      width: 120
    },
    {
      title: '操作类型',
      dataIndex: 'operation',
      key: 'operation',
      width: 120,
      render: (op: string) => (
        <Tag color={getOperationColor(op)}>{op}</Tag>
      )
    },
    {
      title: '资源类型',
      dataIndex: 'resourceType',
      key: 'resourceType',
      width: 100,
      render: (type: string) => getResourceTypeLabel(type)
    },
    {
      title: '资源ID',
      dataIndex: 'resourceId',
      key: 'resourceId',
      width: 200,
      ellipsis: true
    },
    {
      title: 'IP地址',
      dataIndex: 'ipAddress',
      key: 'ipAddress',
      width: 130
    },
    {
      title: '操作时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm:ss')
    },
    {
      title: '操作',
      key: 'action',
      width: 80,
      render: (_: any, record: OperationLog) => (
        <a onClick={() => handleViewDetail(record)}>详情</a>
      )
    }
  ];

  return (
    <div>
      <h2 style={{ marginBottom: 16 }}>操作日志</h2>

      <Card>
        <div style={{ marginBottom: 16 }}>
          <Space wrap>
            <Select
              placeholder="操作类型"
              style={{ width: 150 }}
              allowClear
              onChange={(value) => setFilters({ ...filters, operation: value })}
            >
              <Option value="CREATE">创建</Option>
              <Option value="UPDATE">更新</Option>
              <Option value="DELETE">删除</Option>
              <Option value="ROLLBACK">回滚</Option>
              <Option value="DEPLOY_NODE">节点下发</Option>
              <Option value="DEPLOY_CLUSTER">集群下发</Option>
            </Select>

            <Select
              placeholder="资源类型"
              style={{ width: 120 }}
              allowClear
              onChange={(value) => setFilters({ ...filters, resourceType: value })}
            >
              <Option value="cluster">集群</Option>
              <Option value="config">配置</Option>
              <Option value="user">用户</Option>
            </Select>

            <Input
              placeholder="操作人"
              style={{ width: 150 }}
              prefix={<SearchOutlined />}
              allowClear
              onChange={(e) => setFilters({ ...filters, username: e.target.value })}
            />

            <RangePicker
              showTime
              placeholder={['开始时间', '结束时间']}
              onChange={(dates) => {
                if (dates && dates[0] && dates[1]) {
                  setFilters({
                    ...filters,
                    startDate: dates[0].toISOString(),
                    endDate: dates[1].toISOString()
                  });
                } else {
                  const { startDate, endDate, ...rest } = filters;
                  setFilters(rest);
                }
              }}
            />
          </Space>
        </div>

        <Table
          columns={columns}
          dataSource={logs}
          rowKey="id"
          loading={loading}
          pagination={{
            current: page,
            pageSize,
            total,
            onChange: (p) => setPage(p),
            showSizeChanger: false
          }}
        />
      </Card>

      <Modal
        title="操作详情"
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        footer={null}
        width={700}
      >
        {selectedLog && (
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="操作人">{selectedLog.username}</Descriptions.Item>
            <Descriptions.Item label="操作类型">
              <Tag color={getOperationColor(selectedLog.operation)}>{selectedLog.operation}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="资源类型">{getResourceTypeLabel(selectedLog.resourceType)}</Descriptions.Item>
            <Descriptions.Item label="资源ID">{selectedLog.resourceId}</Descriptions.Item>
            <Descriptions.Item label="IP地址">{selectedLog.ipAddress}</Descriptions.Item>
            <Descriptions.Item label="操作时间">
              {dayjs(selectedLog.createdAt).format('YYYY-MM-DD HH:mm:ss')}
            </Descriptions.Item>
            {selectedLog.beforeData && (
              <Descriptions.Item label="变更前数据">
                <pre style={{ whiteSpace: 'pre-wrap', maxHeight: 150, overflow: 'auto' }}>
                  {JSON.stringify(selectedLog.beforeData, null, 2)}
                </pre>
              </Descriptions.Item>
            )}
            {selectedLog.afterData && (
              <Descriptions.Item label="变更后数据">
                <pre style={{ whiteSpace: 'pre-wrap', maxHeight: 150, overflow: 'auto' }}>
                  {JSON.stringify(selectedLog.afterData, null, 2)}
                </pre>
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>
    </div>
  );
};

export default Logs;
