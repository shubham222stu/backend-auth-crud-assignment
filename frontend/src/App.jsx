import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Utensils, 
  Wifi, 
  WifiOff, 
  RefreshCw, 
  BookOpen, 
  CheckCircle, 
  AlertCircle,
  Loader2 
} from 'lucide-react';

const API_BASE = 'http://localhost:5000';
const WS_URL = 'ws://localhost:5000';

function App() {
  const [dishes, setDishes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [wsStatus, setWsStatus] = useState('disconnected'); // 'connected' | 'reconnecting' | 'disconnected'
  const [toasts, setToasts] = useState([]);
  const [togglingIds, setTogglingIds] = useState(new Set());
  
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const dishesStateRef = useRef([]);

  // Sync ref with state so WebSocket callbacks always have the latest dishes state
  useEffect(() => {
    dishesStateRef.current = dishes;
  }, [dishes]);

  // Helper to add toast notifications
  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random().toString(36).substr(2, 9);
    setToasts(prev => [...prev, { id, message, type, fading: false }]);
    
    // Start fade out animation
    setTimeout(() => {
      setToasts(prev => prev.map(t => t.id === id ? { ...t, fading: true } : t));
    }, 3600);

    // Remove toast
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  // Connect to WebSocket Server
  const connectWebSocket = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
    }

    console.log('Connecting to WebSocket...');
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('WebSocket connected');
      setWsStatus('connected');
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'INITIAL_STATE' || message.type === 'UPDATE_DISHES') {
          const newDishes = message.data;
          
          // If this is an update, let's detect what changed to show a toast alert
          if (message.type === 'UPDATE_DISHES' && dishesStateRef.current.length > 0) {
            newDishes.forEach(newDish => {
              const oldDish = dishesStateRef.current.find(d => d.dishId === newDish.dishId);
              if (oldDish && oldDish.isPublished !== newDish.isPublished) {
                // Determine if this change was triggered externally (not from this client's active toggling)
                const isLocalToggle = togglingIds.has(newDish.dishId);
                const statusText = newDish.isPublished ? 'Published' : 'unpublished (Draft)';
                
                if (isLocalToggle) {
                  addToast(`"${newDish.dishName}" is now ${statusText}`, 'success');
                } else {
                  // External change detected (e.g. from the backend direct toggle or another tab)
                  addToast(`[Sync] "${newDish.dishName}" was ${statusText} from backend`, 'info');
                }
              }
            });
          }

          setDishes(newDishes);
          setLoading(false);
        }
      } catch (err) {
        console.error('Error parsing WebSocket message:', err);
      }
    };

    ws.onclose = () => {
      console.log('WebSocket disconnected');
      setWsStatus('reconnecting');
      // Attempt reconnection in 3 seconds
      reconnectTimeoutRef.current = setTimeout(() => {
        connectWebSocket();
      }, 3000);
    };

    ws.onerror = (err) => {
      console.error('WebSocket error:', err);
      ws.close();
    };
  }, [addToast, togglingIds]);

  // Initial HTTP Fetch (backup/fallback if WS slow)
  const fetchDishes = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/dishes`);
      if (res.ok) {
        const data = await res.json();
        setDishes(data);
        setLoading(false);
      }
    } catch (err) {
      console.error('API fetch error:', err);
    }
  };

  useEffect(() => {
    fetchDishes();
    connectWebSocket();

    return () => {
      if (wsRef.current) wsRef.current.close();
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
    };
  }, [connectWebSocket]);

  // Handle toggle switch action
  const handleToggle = async (dishId, currentStatus) => {
    // Add to toggling set to track active local triggers
    setTogglingIds(prev => {
      const next = new Set(prev);
      next.add(dishId);
      return next;
    });

    // Optimistically update local UI state immediately for responsive feel
    setDishes(prev => prev.map(dish => 
      dish.dishId === dishId ? { ...dish, isPublished: !currentStatus } : dish
    ));

    try {
      const res = await fetch(`${API_BASE}/api/dishes/${dishId}/toggle`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!res.ok) {
        throw new Error('Failed to update status');
      }
      
      // The server will respond and trigger a WS broadcast.
      // We will remove it from the toggling list after a brief delay
      // to let the WebSocket message catch up and align.
      setTimeout(() => {
        setTogglingIds(prev => {
          const next = new Set(prev);
          next.delete(dishId);
          return next;
        });
      }, 500);

    } catch (err) {
      console.error('Error toggling dish status:', err);
      addToast('Failed to toggle status. Reverting changes...', 'info');
      
      // Revert optimistic update on error
      setDishes(prev => prev.map(dish => 
        dish.dishId === dishId ? { ...dish, isPublished: currentStatus } : dish
      ));

      setTogglingIds(prev => {
        const next = new Set(prev);
        next.delete(dishId);
        return next;
      });
    }
  };

  // Compute Statistics
  const totalDishes = dishes.length;
  const publishedCount = dishes.filter(d => d.isPublished).length;
  const draftCount = totalDishes - publishedCount;

  return (
    <div className="dashboard-container">
      {/* Header */}
      <header className="dashboard-header">
        <div className="header-title-section">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <Utensils size={32} color="#6366f1" />
            <h1 style={{ margin: 0 }}>Dish Dashboard</h1>
          </div>
          <p>Manage dish publications and monitor live database updates.</p>
        </div>

        {/* WebSocket Connection Status */}
        <div className={`connection-status ${wsStatus}`}>
          <span className="status-dot"></span>
          {wsStatus === 'connected' && (
            <>
              <Wifi size={14} style={{ marginRight: '2px' }} />
              Live Sync Active
            </>
          )}
          {wsStatus === 'reconnecting' && (
            <>
              <RefreshCw size={14} className="spinner" style={{ animationDuration: '2s', marginRight: '2px' }} />
              Reconnecting...
            </>
          )}
          {wsStatus === 'disconnected' && (
            <>
              <WifiOff size={14} style={{ marginRight: '2px' }} />
              Disconnected
            </>
          )}
        </div>
      </header>

      {/* Loading State */}
      {loading ? (
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Fetching dishes from database...</p>
        </div>
      ) : (
        <>
          {/* Summary Stats Cards */}
          <section className="stats-summary">
            <div className="stat-box">
              <div className="stat-icon total">
                <BookOpen size={24} />
              </div>
              <div className="stat-info">
                <span className="stat-value">{totalDishes}</span>
                <span className="stat-label">Total Dishes</span>
              </div>
            </div>

            <div className="stat-box">
              <div className="stat-icon published">
                <CheckCircle size={24} />
              </div>
              <div className="stat-info">
                <span className="stat-value">{publishedCount}</span>
                <span className="stat-label">Published</span>
              </div>
            </div>

            <div className="stat-box">
              <div className="stat-icon draft">
                <AlertCircle size={24} />
              </div>
              <div className="stat-info">
                <span className="stat-value">{draftCount}</span>
                <span className="stat-label">Draft / Unpublished</span>
              </div>
            </div>
          </section>

          {/* Grid Layout of Dishes */}
          {dishes.length === 0 ? (
            <div className="empty-state">
              <p>No dishes found in the database. Run seed script to populate.</p>
            </div>
          ) : (
            <main className="dish-grid">
              {dishes.map((dish) => (
                <article key={dish.dishId} className="dish-card">
                  <div className="dish-image-container">
                    <img 
                      src={`${API_BASE}${dish.imageUrl}`} 
                      alt={dish.dishName} 
                      className="dish-image"
                      loading="lazy"
                    />
                    <span className={`dish-badge ${dish.isPublished ? 'published' : 'draft'}`}>
                      {dish.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  
                  <div className="dish-body">
                    <h2 className="dish-name">{dish.dishName}</h2>
                    
                    <div className="dish-actions">
                      <span className="action-label">
                        {dish.isPublished ? 'Make Draft' : 'Publish'}
                      </span>
                      <label className="switch-container">
                        <input 
                          type="checkbox" 
                          checked={dish.isPublished}
                          disabled={togglingIds.has(dish.dishId)}
                          onChange={() => handleToggle(dish.dishId, dish.isPublished)}
                          className="switch-input"
                          id={`toggle-${dish.dishId}`}
                        />
                        <span className="switch-slider"></span>
                      </label>
                    </div>
                  </div>
                </article>
              ))}
            </main>
          )}
        </>
      )}

      {/* Toast Notifications */}
      <div className="toast-container">
        {toasts.map(toast => (
          <div 
            key={toast.id} 
            className={`toast-item ${toast.fading ? 'fade-out' : ''}`}
          >
            <div className={`toast-icon ${toast.type}`}>
              {toast.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
            </div>
            <div className="toast-message">{toast.message}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
