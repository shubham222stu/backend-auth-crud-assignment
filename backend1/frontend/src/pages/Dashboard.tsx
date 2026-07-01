import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  Plus, LogOut, CheckCircle, Clock, ListTodo, Shield, Trash2, Edit2, 
  Search, ShieldAlert, CheckCircle2, User, AlertCircle, BarChart3
} from 'lucide-react';

interface Task {
  id: string;
  title: string;
  description: string | null;
  status: 'TODO' | 'IN_PROGRESS' | 'DONE';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  userId: string;
  createdAt: string;
  user?: {
    name: string;
    email: string;
  };
}

interface AdminStats {
  totalUsers: number;
  totalTasks: number;
  statusCounts: {
    TODO: number;
    IN_PROGRESS: number;
    DONE: number;
  };
  priorityCounts: {
    LOW: number;
    MEDIUM: number;
    HIGH: number;
  };
}

export const Dashboard: React.FC = () => {
  const { user, token, logout } = useAuth();
  
  // States
  const [tasks, setTasks] = useState<Task[]>([]);
  const [adminStats, setAdminStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Search & Filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');

  // Modal forms
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    status: 'TODO',
    priority: 'MEDIUM',
  });

  // Fetch tasks
  const fetchTasks = useCallback(async () => {
    if (!token) return;
    try {
      const response = await fetch('/api/v1/tasks', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || 'Failed to fetch tasks');
      }
      setTasks(result.data || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load tasks');
    }
  }, [token]);

  // Fetch admin telemetry stats
  const fetchAdminStats = useCallback(async () => {
    if (!token || user?.role !== 'ADMIN') return;
    try {
      const response = await fetch('/api/v1/admin/stats', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      const result = await response.json();
      if (response.ok && result.success) {
        setAdminStats(result.data);
      }
    } catch (err) {
      console.error('Failed to load admin stats', err);
    }
  }, [token, user?.role]);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setError(null);
    await Promise.all([fetchTasks(), fetchAdminStats()]);
    setLoading(false);
  }, [fetchTasks, fetchAdminStats]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Handle alerts auto-clear
  const showFeedback = (msg: string, type: 'success' | 'error') => {
    if (type === 'success') {
      setSuccess(msg);
      setError(null);
      setTimeout(() => setSuccess(null), 3000);
    } else {
      setError(msg);
      setSuccess(null);
      setTimeout(() => setError(null), 5000);
    }
  };

  // Open Modal
  const openModal = (task?: Task) => {
    if (task) {
      setEditingTask(task);
      setFormData({
        title: task.title,
        description: task.description || '',
        status: task.status,
        priority: task.priority,
      });
    } else {
      setEditingTask(null);
      setFormData({
        title: '',
        description: '',
        status: 'TODO',
        priority: 'MEDIUM',
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingTask(null);
  };

  // Submit task create/update
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (!formData.title.trim()) {
      showFeedback('Task title is required', 'error');
      return;
    }

    try {
      const url = editingTask ? `/api/v1/tasks/${editingTask.id}` : '/api/v1/tasks';
      const method = editingTask ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Operation failed');
      }

      showFeedback(
        editingTask ? 'Task updated successfully' : 'Task created successfully',
        'success'
      );
      closeModal();
      loadDashboardData();
    } catch (err: any) {
      showFeedback(err.message || 'Error processing request', 'error');
    }
  };

  // Delete task
  const handleDeleteTask = async (id: string) => {
    if (!token) return;
    if (!window.confirm('Are you sure you want to delete this task?')) return;

    try {
      const response = await fetch(`/api/v1/tasks/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Delete operation failed');
      }

      showFeedback('Task deleted successfully', 'success');
      loadDashboardData();
    } catch (err: any) {
      showFeedback(err.message || 'Error deleting task', 'error');
    }
  };

  // Update task status directly from card dropdown
  const handleStatusChange = async (task: Task, newStatus: Task['status']) => {
    if (!token) return;

    try {
      const response = await fetch(`/api/v1/tasks/${task.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Failed to update status');
      }

      showFeedback('Status updated', 'success');
      loadDashboardData();
    } catch (err: any) {
      showFeedback(err.message || 'Error updating status', 'error');
    }
  };

  // Filter computations
  const filteredTasks = tasks.filter(task => {
    const matchesSearch = 
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (task.description && task.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (task.user?.name && task.user.name.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus = statusFilter === 'ALL' || task.status === statusFilter;
    const matchesPriority = priorityFilter === 'ALL' || task.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesPriority;
  });

  // Task Stats Summary
  const totalCount = tasks.length;
  const todoCount = tasks.filter(t => t.status === 'TODO').length;
  const progressCount = tasks.filter(t => t.status === 'IN_PROGRESS').length;
  const doneCount = tasks.filter(t => t.status === 'DONE').length;

  return (
    <div>
      {/* Navigation bar */}
      <nav className="navbar">
        <div className="container navbar-container">
          <a href="#" className="brand">
            <span className="brand-icon">
              <Shield size={20} color="#fff" />
            </span>
            <span>TaskWorkspace</span>
          </a>
          <div className="nav-actions">
            {user && (
              <div className="user-info">
                <span className="user-name">{user.name}</span>
                <span className="user-role-badge">{user.role} Account</span>
              </div>
            )}
            <button className="btn btn-secondary btn-icon" onClick={logout} title="Log Out">
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </nav>

      {/* Main dashboard content */}
      <main className="container dashboard-layout">
        
        {/* Global Feedback alerts */}
        {error && (
          <div className="alert alert-error">
            <ShieldAlert size={18} />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="alert alert-success">
            <CheckCircle size={18} />
            <span>{success}</span>
          </div>
        )}

        {/* Loading overlay */}
        {loading && tasks.length === 0 ? (
          <div className="flex-center" style={{ minHeight: '300px', flexDirection: 'column', gap: '16px' }}>
            <div className="spinner" style={{ width: '40px', height: '40px' }}></div>
            <p style={{ color: 'var(--text-secondary)' }}>Syncing secure workspace...</p>
          </div>
        ) : (
          <>
            {/* Admin Stats Telemetry Panel */}
            {user?.role === 'ADMIN' && adminStats && (
              <div className="glass-card admin-stats-panel">
                <div className="admin-panel-title">
                  <BarChart3 size={20} />
                  <span>Admin Telemetry Dashboard (System-wide Overview)</span>
                </div>
                <div className="admin-stats-wrapper">
                  <div className="admin-stat-mini">
                    <div className="admin-stat-mini-val">{adminStats.totalUsers}</div>
                    <div className="admin-stat-mini-lbl">Registered Users</div>
                  </div>
                  <div className="admin-stat-mini">
                    <div className="admin-stat-mini-val">{adminStats.totalTasks}</div>
                    <div className="admin-stat-mini-lbl">Total Tasks Created</div>
                  </div>
                  <div className="admin-stat-mini">
                    <div className="admin-stat-mini-val" style={{ color: 'var(--color-inprogress)' }}>
                      {adminStats.statusCounts.IN_PROGRESS}
                    </div>
                    <div className="admin-stat-mini-lbl">Active in Progress</div>
                  </div>
                  <div className="admin-stat-mini">
                    <div className="admin-stat-mini-val" style={{ color: 'var(--color-done)' }}>
                      {adminStats.statusCounts.DONE}
                    </div>
                    <div className="admin-stat-mini-lbl">System Completed</div>
                  </div>
                </div>
              </div>
            )}

            {/* Quick stats counter */}
            <div className="stats-grid">
              <div className="glass-card stat-card">
                <div className="stat-icon blue">
                  <ListTodo size={24} />
                </div>
                <div className="stat-info">
                  <span className="stat-value">{totalCount}</span>
                  <span className="stat-label">Total Tasks</span>
                </div>
              </div>
              <div className="glass-card stat-card">
                <div className="stat-icon orange">
                  <Clock size={24} />
                </div>
                <div className="stat-info">
                  <span className="stat-value">{todoCount}</span>
                  <span className="stat-label">To Do</span>
                </div>
              </div>
              <div className="glass-card stat-card">
                <div className="stat-icon purple">
                  <Clock size={24} style={{ transform: 'rotate(90deg)' }} />
                </div>
                <div className="stat-info">
                  <span className="stat-value">{progressCount}</span>
                  <span className="stat-label">In Progress</span>
                </div>
              </div>
              <div className="glass-card stat-card">
                <div className="stat-icon green">
                  <CheckCircle2 size={24} />
                </div>
                <div className="stat-info">
                  <span className="stat-value">{doneCount}</span>
                  <span className="stat-label">Completed</span>
                </div>
              </div>
            </div>

            {/* Controls Bar */}
            <div className="controls-bar">
              <div className="filters-wrapper">
                <div style={{ position: 'relative', flexGrow: 1 }}>
                  <Search size={16} color="#64748b" style={{ position: 'absolute', left: '12px', top: '13px' }} />
                  <input
                    type="text"
                    className="form-input search-input"
                    placeholder={user?.role === 'ADMIN' ? "Search title, description or owner..." : "Search title or description..."}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{ paddingLeft: '38px', height: '42px' }}
                  />
                </div>
                
                <select
                  className="select-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={{ height: '42px' }}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="DONE">Completed</option>
                </select>

                <select
                  className="select-filter"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  style={{ height: '42px' }}
                >
                  <option value="ALL">All Priorities</option>
                  <option value="LOW">Low Priority</option>
                  <option value="MEDIUM">Medium Priority</option>
                  <option value="HIGH">High Priority</option>
                </select>
              </div>

              <button className="btn btn-primary" onClick={() => openModal()} style={{ height: '42px' }}>
                <Plus size={18} /> Add New Task
              </button>
            </div>

            {/* Task Grid display */}
            <div className="tasks-grid">
              {filteredTasks.length > 0 ? (
                filteredTasks.map(task => (
                  <div key={task.id} className={`glass-card task-card ${task.status.toLowerCase()}`}>
                    
                    <div>
                      <div className="task-card-header">
                        <h3 className="task-title">{task.title}</h3>
                        <span className={`badge badge-${task.priority.toLowerCase()}`}>
                          {task.priority}
                        </span>
                      </div>

                      <p className="task-description">
                        {task.description || <i>No description provided</i>}
                      </p>
                    </div>

                    <div>
                      {/* Meta context info */}
                      <div className="task-meta">
                        <span className={`badge badge-${task.status.toLowerCase()}`}>
                          {task.status.replace('_', ' ')}
                        </span>
                        
                        {user?.role === 'ADMIN' && task.user && (
                          <span className="task-owner">
                            <User size={12} /> {task.user.name} ({task.user.email})
                          </span>
                        )}
                      </div>

                      {/* Card Operations */}
                      <div className="task-actions">
                        <select
                          className="task-status-selector"
                          value={task.status}
                          onChange={(e) => handleStatusChange(task, e.target.value as Task['status'])}
                        >
                          <option value="TODO">To Do</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="DONE">Done</option>
                        </select>

                        <div className="action-buttons-group">
                          <button className="btn btn-secondary btn-icon" onClick={() => openModal(task)} title="Edit Task">
                            <Edit2 size={14} />
                          </button>
                          <button className="btn btn-danger btn-icon" onClick={() => handleDeleteTask(task.id)} title="Delete Task">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>

                  </div>
                ))
              ) : (
                <div className="glass-card no-tasks-fallback">
                  <AlertCircle size={40} />
                  <h3>No tasks found</h3>
                  <p style={{ marginTop: '8px' }}>
                    {searchQuery || statusFilter !== 'ALL' || priorityFilter !== 'ALL' 
                      ? 'Try updating your search query or dropdown filters' 
                      : 'Get started by creating your first secure task entry above'}
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {/* Task Create / Edit Modal Dialog */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="glass-card modal-content" onClick={(e) => e.stopPropagation()}>
            
            <div className="modal-header">
              <h2 className="modal-title">{editingTask ? 'Edit Task' : 'Create New Task'}</h2>
              <button className="modal-close-btn" onClick={closeModal}>&times;</button>
            </div>

            <form onSubmit={handleFormSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="task-title">Task Title</label>
                <input
                  id="task-title"
                  type="text"
                  className="form-input"
                  placeholder="Review security audit report..."
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="task-desc">Description</label>
                <textarea
                  id="task-desc"
                  className="form-input"
                  placeholder="Add additional context or steps required..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={4}
                  style={{ resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="task-status">Status</label>
                  <select
                    id="task-status"
                    className="select-filter form-input"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    <option value="TODO">To Do</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="DONE">Completed</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="task-priority">Priority</label>
                  <select
                    id="task-priority"
                    className="select-filter form-input"
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                  </select>
                </div>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingTask ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}
    </div>
  );
};
