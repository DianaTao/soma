import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const todos = await prisma.todo.findMany({
      include: {
        dependencies: {
          select: {
            requiredId: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
    
    // Transform to include dependency IDs in a simpler format
    const todosWithDeps = todos.map(todo => ({
      ...todo,
      dependencyIds: todo.dependencies.map(dep => dep.requiredId),
    }));
    
    return NextResponse.json(todosWithDeps);
  } catch (error) {
    return NextResponse.json({ error: 'Error fetching todos' }, { status: 500 });
  }
}

async function fetchImageFromPexels(query: string): Promise<string | null> {
  try {
    const apiKey = process.env.pexels_api || process.env.PEXELS_API;
    if (!apiKey) {
      console.error('Pexels API key not found');
      return null;
    }

    const response = await fetch(
      `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=1`,
      {
        headers: {
          Authorization: apiKey,
        },
      }
    );

    if (!response.ok) {
      console.error('Pexels API error:', response.statusText);
      return null;
    }

    const data = await response.json();
    if (data.photos && data.photos.length > 0) {
      return data.photos[0].src.medium || data.photos[0].src.small;
    }
    return null;
  } catch (error) {
    console.error('Error fetching image from Pexels:', error);
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const { title, dueDate } = await request.json();
    if (!title || title.trim() === '') {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    // Fetch image from Pexels API
    const imageUrl = await fetchImageFromPexels(title);

    const todo = await prisma.todo.create({
      data: {
        title,
        dueDate: dueDate ? new Date(dueDate) : null,
        imageUrl,
      },
      include: {
        dependencies: {
          select: {
            requiredId: true,
          },
        },
      },
    });
    
    const todoWithDeps = {
      ...todo,
      dependencyIds: todo.dependencies.map(dep => dep.requiredId),
    };
    
    return NextResponse.json(todoWithDeps, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Error creating todo' }, { status: 500 });
  }
}