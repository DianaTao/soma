import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

interface TodoWithDeps {
  id: number;
  title: string;
  dueDate: Date | null;
  dependencies: { requiredId: number }[];
}

// Calculate earliest start dates for all tasks
function calculateEarliestStartDates(todos: TodoWithDeps[]): Record<number, Date> {
  const earliestDates: Record<number, Date> = {};
  const calculated = new Set<number>();
  
  function calculateForTask(todoId: number, visited = new Set<number>()): Date {
    if (earliestDates[todoId]) return earliestDates[todoId];
    if (visited.has(todoId)) return new Date(); // Circular dependency fallback
    
    visited.add(todoId);
    
    const todo = todos.find(t => t.id === todoId);
    if (!todo) return new Date();
    
    // If no dependencies, can start now
    if (!todo.dependencies || todo.dependencies.length === 0) {
      earliestDates[todoId] = new Date();
      return earliestDates[todoId];
    }
    
    // Calculate based on dependencies
    let latestRequiredDate = new Date();
    
    for (const dep of todo.dependencies) {
      const requiredTodo = todos.find(t => t.id === dep.requiredId);
      if (requiredTodo) {
        // Get the earliest start date of the required task
        const requiredStart = calculateForTask(dep.requiredId, new Set(visited));
        
        // Add 1 day as assumed completion time for the required task
        const requiredEnd = new Date(requiredStart);
        requiredEnd.setDate(requiredEnd.getDate() + 1);
        
        if (requiredEnd > latestRequiredDate) {
          latestRequiredDate = requiredEnd;
        }
      }
    }
    
    earliestDates[todoId] = latestRequiredDate;
    return latestRequiredDate;
  }
  
  // Calculate for all tasks
  todos.forEach(todo => calculateForTask(todo.id));
  
  return earliestDates;
}

// Find critical path using topological sort and longest path
function findCriticalPath(todos: TodoWithDeps[]): number[] {
  if (todos.length === 0) return [];
  
  // Build adjacency list
  const graph = new Map<number, number[]>();
  const reverseGraph = new Map<number, number[]>();
  const inDegree = new Map<number, number>();
  
  todos.forEach(todo => {
    graph.set(todo.id, []);
    reverseGraph.set(todo.id, []);
    inDegree.set(todo.id, 0);
  });
  
  todos.forEach(todo => {
    todo.dependencies.forEach(dep => {
      graph.get(dep.requiredId)?.push(todo.id);
      reverseGraph.get(todo.id)?.push(dep.requiredId);
      inDegree.set(todo.id, (inDegree.get(todo.id) || 0) + 1);
    });
  });
  
  // Topological sort
  const queue: number[] = [];
  const sorted: number[] = [];
  
  inDegree.forEach((degree, id) => {
    if (degree === 0) queue.push(id);
  });
  
  while (queue.length > 0) {
    const current = queue.shift()!;
    sorted.push(current);
    
    graph.get(current)?.forEach(neighbor => {
      const newDegree = (inDegree.get(neighbor) || 0) - 1;
      inDegree.set(neighbor, newDegree);
      if (newDegree === 0) {
        queue.push(neighbor);
      }
    });
  }
  
  // Calculate longest path (critical path)
  const distances = new Map<number, number>();
  const predecessors = new Map<number, number | null>();
  
  todos.forEach(todo => {
    distances.set(todo.id, 0);
    predecessors.set(todo.id, null);
  });
  
  // Process in topological order
  sorted.forEach(todoId => {
    const deps = reverseGraph.get(todoId) || [];
    deps.forEach(depId => {
      const newDist = (distances.get(depId) || 0) + 1;
      if (newDist > (distances.get(todoId) || 0)) {
        distances.set(todoId, newDist);
        predecessors.set(todoId, depId);
      }
    });
  });
  
  // Find the task with maximum distance (end of critical path)
  let maxDist = -1;
  let endNode: number | null = null;
  
  distances.forEach((dist, id) => {
    if (dist > maxDist) {
      maxDist = dist;
      endNode = id;
    }
  });
  
  // Build critical path by following predecessors
  const criticalPath: number[] = [];
  let current: number | null = endNode;
  
  while (current !== null) {
    criticalPath.unshift(current);
    current = predecessors.get(current) || null;
  }
  
  return criticalPath;
}

export async function GET() {
  try {
    const todos = await prisma.todo.findMany({
      include: {
        dependencies: {
          select: { requiredId: true },
        },
      },
    });
    
    const earliestStartDates = calculateEarliestStartDates(todos);
    const criticalPath = findCriticalPath(todos);
    
    // Convert dates to ISO strings for JSON response
    const formattedDates: Record<number, string> = {};
    Object.entries(earliestStartDates).forEach(([id, date]) => {
      formattedDates[parseInt(id)] = date.toISOString();
    });
    
    return NextResponse.json({
      earliestStartDates: formattedDates,
      criticalPath,
    });
  } catch (error) {
    console.error('Error calculating analysis:', error);
    return NextResponse.json(
      { error: 'Error calculating analysis' },
      { status: 500 }
    );
  }
}

