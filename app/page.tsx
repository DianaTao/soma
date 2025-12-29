"use client"
import { Todo } from '@prisma/client';
import { useState, useEffect } from 'react';

interface TodoWithDeps extends Todo {
  dependencyIds: number[];
}

interface Analysis {
  earliestStartDates: Record<number, string>;
  criticalPath: number[];
}

export default function Home() {
  const [newTodo, setNewTodo] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [todos, setTodos] = useState<TodoWithDeps[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [loadingImages, setLoadingImages] = useState<Set<number>>(new Set());
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [addingDependencyFor, setAddingDependencyFor] = useState<number | null>(null);
  const [showGraph, setShowGraph] = useState(false);

  useEffect(() => {
    fetchTodos();
    fetchAnalysis();
  }, []);

  const fetchTodos = async () => {
    try {
      const res = await fetch('/api/todos');
      const data = await res.json();
      setTodos(data);
    } catch (error) {
      console.error('Failed to fetch todos:', error);
    }
  };

  const fetchAnalysis = async () => {
    try {
      const res = await fetch('/api/todos/analysis');
      const data = await res.json();
      setAnalysis(data);
    } catch (error) {
      console.error('Failed to fetch analysis:', error);
    }
  };

  const handleAddTodo = async () => {
    if (!newTodo.trim() || isAdding) return;
    setIsAdding(true);
    try {
      await fetch('/api/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTodo, dueDate: dueDate || null }),
      });
      setNewTodo('');
      setDueDate('');
      await fetchTodos();
      await fetchAnalysis();
    } catch (error) {
      console.error('Failed to add todo:', error);
    } finally {
      setIsAdding(false);
    }
  };

  const handleDeleteTodo = async (id: number) => {
    try {
      await fetch(`/api/todos/${id}`, {
        method: 'DELETE',
      });
      await fetchTodos();
      await fetchAnalysis();
    } catch (error) {
      console.error('Failed to delete todo:', error);
    }
  };

  const handleAddDependency = async (dependentId: number, requiredId: number) => {
    try {
      const res = await fetch('/api/todos/dependencies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dependentId, requiredId }),
      });
      
      if (!res.ok) {
        const error = await res.json();
        alert(error.error || 'Failed to add dependency');
        return;
      }
      
      await fetchTodos();
      await fetchAnalysis();
      setAddingDependencyFor(null);
    } catch (error) {
      console.error('Failed to add dependency:', error);
      alert('Failed to add dependency');
    }
  };

  const handleRemoveDependency = async (dependentId: number, requiredId: number) => {
    try {
      await fetch(
        `/api/todos/dependencies?dependentId=${dependentId}&requiredId=${requiredId}`,
        { method: 'DELETE' }
      );
      await fetchTodos();
      await fetchAnalysis();
    } catch (error) {
      console.error('Failed to remove dependency:', error);
    }
  };

  const isInCriticalPath = (todoId: number) => {
    return analysis?.criticalPath.includes(todoId) || false;
  };

  const getEarliestStartDate = (todoId: number) => {
    if (!analysis?.earliestStartDates[todoId]) return null;
    return new Date(analysis.earliestStartDates[todoId]);
  };

  const renderGraph = () => {
    if (!showGraph || todos.length === 0) return null;

    const nodeRadius = 40;
    const levelSpacing = 200;
    const nodeSpacing = 120;
    const padding = 80;

    // Calculate node levels based on dependencies
    const levels = new Map<number, number>();
    const calculateLevel = (todoId: number, visited = new Set<number>()): number => {
      if (levels.has(todoId)) return levels.get(todoId)!;
      if (visited.has(todoId)) return 0;
      
      visited.add(todoId);
      const todo = todos.find(t => t.id === todoId);
      if (!todo || !todo.dependencyIds || todo.dependencyIds.length === 0) {
        levels.set(todoId, 0);
        return 0;
      }
      
      const maxDepLevel = Math.max(
        ...todo.dependencyIds.map(depId => calculateLevel(depId, new Set(visited)))
      );
      const level = maxDepLevel + 1;
      levels.set(todoId, level);
      return level;
    };

    todos.forEach(todo => calculateLevel(todo.id));

    // Group nodes by level
    const nodesByLevel = new Map<number, TodoWithDeps[]>();
    todos.forEach(todo => {
      const level = levels.get(todo.id) || 0;
      if (!nodesByLevel.has(level)) {
        nodesByLevel.set(level, []);
      }
      nodesByLevel.get(level)!.push(todo);
    });

    // Calculate positions
    const positions = new Map<number, { x: number; y: number }>();
    const maxLevel = Math.max(...Array.from(levels.values()), 0);
    const maxNodesInLevel = Math.max(...Array.from(nodesByLevel.values()).map(nodes => nodes.length));
    
    const width = (maxLevel + 1) * levelSpacing + padding * 2;
    const height = maxNodesInLevel * nodeSpacing + padding * 2;

    nodesByLevel.forEach((nodes, level) => {
      const startY = (height - (nodes.length - 1) * nodeSpacing) / 2;
      nodes.forEach((todo, index) => {
        positions.set(todo.id, {
          x: padding + level * levelSpacing,
          y: startY + index * nodeSpacing,
        });
      });
    });

    return (
      <div className="bg-white bg-opacity-95 p-6 rounded-lg shadow-lg mb-6 overflow-x-auto">
        <h3 className="text-xl font-bold mb-4 text-gray-800">Dependency Graph</h3>
        <svg width={width} height={height} className="mx-auto">
          <defs>
            <marker
              id="arrowhead"
              markerWidth="10"
              markerHeight="10"
              refX="9"
              refY="3"
              orient="auto"
            >
              <polygon points="0 0, 10 3, 0 6" fill="#64748b" />
            </marker>
            <marker
              id="arrowhead-critical"
              markerWidth="10"
              markerHeight="10"
              refX="9"
              refY="3"
              orient="auto"
            >
              <polygon points="0 0, 10 3, 0 6" fill="#ef4444" />
            </marker>
          </defs>
          
          {/* Draw edges */}
          {todos.map(todo => {
            if (!todo.dependencyIds || todo.dependencyIds.length === 0) return null;
            const endPos = positions.get(todo.id);
            if (!endPos) return null;
            
            return todo.dependencyIds.map(depId => {
              const startPos = positions.get(depId);
              if (!startPos) return null;
              
              const isCritical = isInCriticalPath(todo.id) && isInCriticalPath(depId);
              
              // Calculate edge endpoints at circle boundaries
              const dx = endPos.x - startPos.x;
              const dy = endPos.y - startPos.y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              const startX = startPos.x + (dx / dist) * nodeRadius;
              const startY = startPos.y + (dy / dist) * nodeRadius;
              const endX = endPos.x - (dx / dist) * nodeRadius;
              const endY = endPos.y - (dy / dist) * nodeRadius;
              
              return (
                <line
                  key={`${depId}-${todo.id}`}
                  x1={startX}
                  y1={startY}
                  x2={endX}
                  y2={endY}
                  stroke={isCritical ? '#ef4444' : '#64748b'}
                  strokeWidth={isCritical ? 3 : 2}
                  markerEnd={`url(#${isCritical ? 'arrowhead-critical' : 'arrowhead'})`}
                />
              );
            });
          })}
          
          {/* Draw nodes */}
          {todos.map(todo => {
            const pos = positions.get(todo.id);
            if (!pos) return null;
            
            const isCritical = isInCriticalPath(todo.id);
            
            return (
              <g key={todo.id}>
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={nodeRadius}
                  fill={isCritical ? '#fee2e2' : '#f1f5f9'}
                  stroke={isCritical ? '#ef4444' : '#94a3b8'}
                  strokeWidth={isCritical ? 3 : 2}
                />
                <text
                  x={pos.x}
                  y={pos.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="text-xs font-semibold pointer-events-none"
                  fill="#1e293b"
                >
                  {todo.title.length > 12 ? todo.title.substring(0, 12) + '...' : todo.title}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="mt-4 flex gap-6 text-sm justify-center">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-red-100 border-2 border-red-500 rounded-full"></div>
            <span className="text-gray-700">Critical Path</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-slate-100 border-2 border-slate-400 rounded-full"></div>
            <span className="text-gray-700">Regular Tasks</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-500 to-red-500 flex flex-col items-center p-4">
      <div className="w-full max-w-4xl">
        <h1 className="text-4xl font-bold text-center text-white mb-8">Things To Do App</h1>
        
        <div className="flex gap-2 mb-6">
          <input
            type="text"
            className="flex-grow p-3 rounded-l-full focus:outline-none text-gray-700"
            placeholder="Add a new todo"
            value={newTodo}
            onChange={(e) => setNewTodo(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === 'Enter') {
                handleAddTodo();
              }
            }}
          />
          <input
            type="date"
            className="p-3 focus:outline-none text-gray-700 bg-white"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <button
            onClick={handleAddTodo}
            disabled={isAdding}
            className="bg-white text-indigo-600 px-6 hover:bg-gray-100 transition duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isAdding ? (
              <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            ) : (
              'Add'
            )}
          </button>
          <button
            onClick={() => setShowGraph(!showGraph)}
            className="bg-white text-indigo-600 px-6 rounded-r-full hover:bg-gray-100 transition duration-300"
          >
            {showGraph ? 'Hide Graph' : 'Show Graph'}
          </button>
        </div>

        {renderGraph()}

        <ul>
          {todos.map((todo) => {
            const isOverdue = todo.dueDate && new Date(todo.dueDate) < new Date();
            const formattedDate = todo.dueDate 
              ? new Date(todo.dueDate).toLocaleDateString('en-US', { 
                  year: 'numeric', 
                  month: 'short', 
                  day: 'numeric' 
                })
              : null;
            
            const earliestStart = getEarliestStartDate(todo.id);
            const formattedEarliestStart = earliestStart
              ? earliestStart.toLocaleDateString('en-US', { 
                  year: 'numeric', 
                  month: 'short', 
                  day: 'numeric' 
                })
              : null;
            
            const isCritical = isInCriticalPath(todo.id);
            const dependencies = todo.dependencyIds || [];
            const dependencyTodos = todos.filter(t => dependencies.includes(t.id));
            
            return (
              <li
                key={todo.id}
                className={`flex justify-between items-start bg-white bg-opacity-95 p-4 mb-4 rounded-lg shadow-lg transition-all ${
                  isCritical ? 'ring-2 ring-red-400' : ''
                }`}
              >
                <div className="flex flex-1 gap-4">
                  {todo.imageUrl && (
                    <div className="flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden bg-gray-200 relative">
                      {loadingImages.has(todo.id) && (
                        <div className="absolute inset-0 flex items-center justify-center bg-gray-200 z-10">
                          <svg className="animate-spin h-6 w-6 text-gray-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                        </div>
                      )}
                      <img
                        src={todo.imageUrl}
                        alt={todo.title}
                        className={`w-full h-full object-cover ${loadingImages.has(todo.id) ? 'opacity-0' : 'opacity-100'} transition-opacity duration-300`}
                        onLoadStart={() => {
                          setLoadingImages(prev => new Set(prev).add(todo.id));
                        }}
                        onLoad={() => {
                          setLoadingImages(prev => {
                            const newSet = new Set(prev);
                            newSet.delete(todo.id);
                            return newSet;
                          });
                        }}
                        onError={() => {
                          setLoadingImages(prev => {
                            const newSet = new Set(prev);
                            newSet.delete(todo.id);
                            return newSet;
                          });
                        }}
                      />
                    </div>
                  )}
                  <div className="flex flex-col flex-1 gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-gray-800 font-medium text-lg">{todo.title}</span>
                      {isCritical && (
                        <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full font-semibold">
                          Critical Path
                        </span>
                      )}
                    </div>
                    
                    <div className="flex flex-col gap-1 text-sm">
                      {formattedDate && (
                        <span className={`${isOverdue ? 'text-red-500 font-semibold' : 'text-gray-600'}`}>
                          📅 Due: {formattedDate}
                        </span>
                      )}
                      {formattedEarliestStart && (
                        <span className="text-blue-600 font-medium">
                          ⏰ Earliest Start: {formattedEarliestStart}
                        </span>
                      )}
                    </div>

                    {dependencies.length > 0 && (
                      <div className="mt-2">
                        <span className="text-xs text-gray-500 font-semibold">Depends on:</span>
                        <div className="flex flex-wrap gap-2 mt-1">
                          {dependencyTodos.map(dep => (
                            <span
                              key={dep.id}
                              className="text-xs bg-indigo-100 text-indigo-700 px-2 py-1 rounded-full flex items-center gap-1"
                            >
                              {dep.title}
                              <button
                                onClick={() => handleRemoveDependency(todo.id, dep.id)}
                                className="text-red-500 hover:text-red-700 font-bold"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-1">
                      {addingDependencyFor === todo.id ? (
                        <div className="bg-gray-50 p-3 rounded-lg">
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-xs font-semibold text-gray-700">Select required task:</span>
                            <button
                              onClick={() => setAddingDependencyFor(null)}
                              className="text-xs text-gray-500 hover:text-gray-700"
                            >
                              Cancel
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {todos
                              .filter(t => t.id !== todo.id && !dependencies.includes(t.id))
                              .map(availableTodo => (
                                <button
                                  key={availableTodo.id}
                                  onClick={() => handleAddDependency(todo.id, availableTodo.id)}
                                  className="text-xs bg-white text-indigo-700 px-3 py-1 rounded-full hover:bg-indigo-50 border border-indigo-200"
                                >
                                  {availableTodo.title}
                                </button>
                              ))}
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => setAddingDependencyFor(todo.id)}
                          className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold"
                        >
                          + Add Dependency
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleDeleteTodo(todo.id)}
                  className="text-red-500 hover:text-red-700 transition duration-300 ml-4"
                >
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
