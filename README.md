## Soma Capital Technical Assessment

This is a technical assessment as part of the interview process for Soma Capital.

> [!IMPORTANT]  
> You will need a Pexels API key to complete the technical assessment portion of the application. You can sign up for a free API key at https://www.pexels.com/api/  

To begin, clone this repository to your local machine.

## Development

This is a [NextJS](https://nextjs.org) app, with a SQLite based backend, intended to be run with the LTS version of Node.

To run the development server:

```bash
npm i
npm run dev
```

## Task:

Modify the code to add support for due dates, image previews, and task dependencies.

### Part 1: Due Dates 

When a new task is created, users should be able to set a due date.

When showing the task list is shown, it must display the due date, and if the date is past the current time, the due date should be in red.

### Part 2: Image Generation 

When a todo is created, search for and display a relevant image to visualize the task to be done. 

To do this, make a request to the [Pexels API](https://www.pexels.com/api/) using the task description as a search query. Display the returned image to the user within the appropriate todo item. While the image is being loaded, indicate a loading state.

You will need to sign up for a free Pexels API key to make the fetch request. 

### Part 3: Task Dependencies

Implement a task dependency system that allows tasks to depend on other tasks. The system must:

1. Allow tasks to have multiple dependencies
2. Prevent circular dependencies
3. Show the critical path
4. Calculate the earliest possible start date for each task based on its dependencies
5. Visualize the dependency graph

## Solution

This solution implements all three required features: due dates, image previews, and task dependencies. Below is a detailed breakdown of each implementation.

---

### Part 1: Due Dates

**Implementation:**
- Added an optional `dueDate` field (DateTime) to the `Todo` model in the Prisma schema
- Users can set a due date when creating a new task using the date picker input
- Due dates are displayed below each task title in a formatted, human-readable format
- Overdue tasks (past current date) are automatically highlighted in red with bold styling

**Files Modified:**
- `prisma/schema.prisma` - Added `dueDate DateTime?` field to Todo model
- `app/api/todos/route.ts` - Updated POST endpoint to accept and store `dueDate`
- `app/page.tsx` - Added date input, date state management, and conditional styling for overdue tasks



![Part 1: Due Dates](./img/part1.png)

---

### Part 2: Image Generation

**Implementation:**
- Integrated with Pexels API to fetch relevant images based on task descriptions
- Added `imageUrl` field to store the fetched image URL in the database
- Images are automatically fetched when a todo is created using the task title as the search query
- Loading spinners indicate when images are being fetched and loaded
- Images are displayed as 80×80px thumbnails next to each task

**Files Modified:**
- `prisma/schema.prisma` - Added `imageUrl String?` field to Todo model
- `app/api/todos/route.ts` - Added `fetchImageFromPexels()` function and integrated it into the POST endpoint
- `app/page.tsx` - Added image rendering, loading state management, and loading spinner UI
- `.env` - Added `pexels_api` environment variable (not tracked in git)



---

### Part 3: Task Dependencies

**Implementation:**
This is the most complex feature, implementing a complete task dependency management system with graph visualization and critical path analysis.

#### Database Schema
Created a new `TodoDependency` model with a many-to-many self-referential relationship:
- `dependentId` - The task that has dependencies
- `requiredId` - The task that must be completed first
- Unique constraint prevents duplicate dependencies
- Cascade delete ensures data integrity

#### API Endpoints

**`/api/todos/dependencies` (New)**
- **POST:** Add dependencies with circular dependency detection using DFS algorithm
- **DELETE:** Remove dependencies between tasks

**`/api/todos/analysis` (New)**
- Calculates the critical path using topological sort and longest path algorithm
- Computes earliest possible start dates based on dependency chains
- Returns structured analysis data for frontend visualization

**`/api/todos` (Modified)**
- GET endpoint now includes dependency information
- POST endpoint returns dependency data in response

#### UI Features

**Dependency Management:**
- Click "+ Add Dependency" on any task to add a dependency
- Select from a list of available tasks (excludes self and existing dependencies)
- Remove dependencies with a simple × button next to each dependency
- Real-time validation prevents circular dependencies with user-friendly error messages

**Critical Path Visualization:**
- Tasks on the critical path are highlighted with a red ring border
- "Critical Path" badge appears on critical tasks
- Shows the longest chain of dependencies through the project

**Earliest Start Dates:**
- Automatically calculated based on the entire dependency chain
- Displayed with a ⏰ icon on each task
- Assumes 1-day completion time per task for calculation

**Interactive Dependency Graph:**
- Toggle button to show/hide the visual dependency graph
- Automatic hierarchical layout based on dependency levels
- Color-coded nodes: red for critical path, gray for regular tasks
- Directed arrows show dependency relationships
- Responsive SVG rendering that adapts to the number of tasks

**Files Modified:**
- `prisma/schema.prisma` - Added `TodoDependency` model with proper relations
- `app/api/todos/route.ts` - Updated to include dependency data in responses
- `app/api/todos/dependencies/route.ts` - **New file** for dependency CRUD operations
- `app/api/todos/analysis/route.ts` - **New file** for critical path and earliest start date calculations
- `app/page.tsx` - Complete UI overhaul with dependency management, graph visualization, and analysis display

#### Algorithms Implemented

**Circular Dependency Detection:**
```typescript
// Uses Depth-First Search (DFS) to detect cycles
// Prevents adding dependencies that would create circular references
```

The system actively prevents circular dependencies by validating each new dependency before it's added. If a circular dependency would be created, the user receives a clear error message.

![Circular Dependency Prevention](./img/part3-prevent-circular.png)

**Critical Path Analysis:**
```typescript
// 1. Topological sort to order tasks by dependencies
// 2. Calculate longest path through dependency graph
// 3. Backtrack to identify critical path tasks
```

**Earliest Start Date Calculation:**
```typescript
// Recursive algorithm that:
// 1. Tasks with no dependencies can start immediately
// 2. Tasks with dependencies start after all dependencies complete
// 3. Uses the maximum completion date of all required tasks
```



![Part 3: Dependency Management](./img/part3-1.png)

![Part 3: Dependency Graph Visualization](./img/part3-2.png)

---



## Submission:

1. Add a new "Solution" section to this README with a description and screenshot or recording of your solution. 
2. Push your changes to a public GitHub repository.
3. Submit a link to your repository in the application form.

Thanks for your time and effort. We'll be in touch soon!
