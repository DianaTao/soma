import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Check for circular dependencies using DFS
async function wouldCreateCircularDependency(
  dependentId: number,
  requiredId: number
): Promise<boolean> {
  const visited = new Set<number>();
  
  async function hasCycle(currentId: number, targetId: number): Promise<boolean> {
    if (currentId === targetId) return true;
    if (visited.has(currentId)) return false;
    
    visited.add(currentId);
    
    // Get all tasks that currentId depends on
    const dependencies = await prisma.todoDependency.findMany({
      where: { dependentId: currentId },
      select: { requiredId: true },
    });
    
    for (const dep of dependencies) {
      if (await hasCycle(dep.requiredId, targetId)) {
        return true;
      }
    }
    
    return false;
  }
  
  // Check if adding this dependency would create a cycle
  // We're checking if requiredId can reach dependentId through existing dependencies
  return hasCycle(requiredId, dependentId);
}

export async function POST(request: Request) {
  try {
    const { dependentId, requiredId } = await request.json();
    
    if (!dependentId || !requiredId) {
      return NextResponse.json(
        { error: 'Both dependentId and requiredId are required' },
        { status: 400 }
      );
    }
    
    if (dependentId === requiredId) {
      return NextResponse.json(
        { error: 'A task cannot depend on itself' },
        { status: 400 }
      );
    }
    
    // Check for circular dependency
    const wouldCreateCycle = await wouldCreateCircularDependency(dependentId, requiredId);
    if (wouldCreateCycle) {
      return NextResponse.json(
        { error: 'This dependency would create a circular dependency' },
        { status: 400 }
      );
    }
    
    // Check if both todos exist
    const [dependent, required] = await Promise.all([
      prisma.todo.findUnique({ where: { id: dependentId } }),
      prisma.todo.findUnique({ where: { id: requiredId } }),
    ]);
    
    if (!dependent || !required) {
      return NextResponse.json(
        { error: 'One or both tasks not found' },
        { status: 404 }
      );
    }
    
    // Create the dependency
    const dependency = await prisma.todoDependency.create({
      data: {
        dependentId,
        requiredId,
      },
    });
    
    return NextResponse.json(dependency, { status: 201 });
  } catch (error: any) {
    if (error.code === 'P2002') {
      return NextResponse.json(
        { error: 'This dependency already exists' },
        { status: 400 }
      );
    }
    console.error('Error creating dependency:', error);
    return NextResponse.json(
      { error: 'Error creating dependency' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dependentId = parseInt(searchParams.get('dependentId') || '');
    const requiredId = parseInt(searchParams.get('requiredId') || '');
    
    if (isNaN(dependentId) || isNaN(requiredId)) {
      return NextResponse.json(
        { error: 'Valid dependentId and requiredId are required' },
        { status: 400 }
      );
    }
    
    await prisma.todoDependency.deleteMany({
      where: {
        dependentId,
        requiredId,
      },
    });
    
    return NextResponse.json({ message: 'Dependency removed' }, { status: 200 });
  } catch (error) {
    console.error('Error removing dependency:', error);
    return NextResponse.json(
      { error: 'Error removing dependency' },
      { status: 500 }
    );
  }
}

