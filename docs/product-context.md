# FirebaseFlow: Product Development Context

This document provides a comprehensive overview of the application's architecture, data structures, and feature set to guide product development and feature expansion.

## 1. Technical Stack Overview
- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript (Strict mode)
- **Styling**: Tailwind CSS
- **UI Components**: Shadcn UI (Radix UI primitives)
- **Icons**: Lucide React
- **State Management**: React Hooks + Firebase Real-time listeners
- **AI Engine**: Genkit (Google Gemini 2.5 Flash)
- **Testing**: Jest + React Testing Library

## 2. Data Architecture (Firebase)
The application uses a strict user-ownership model. All user-specific data is nested under `/users/{userId}`.

### Core Entities
- **User**: Profile data (email, displayName, photoURL) and `preferences` (e.g., pinned weather location).
- **Metrics**: Global productivity tracking (score, streak, last activity date, total tasks completed).
- **Note**: General text storage with title, content, `isPinned`, and soft-delete flags.
- **Todo**: Task management with completion status, `subtasks`, `isPinned`, `isRecurring`, and soft-delete flags.
- **Conversation**: Metadata for AI chat sessions, including `contextSummary` for AI-generated memory.
- **Message**: Individual chat entries (role: 'user' | 'bot').

### Key Paths
- `/users/{userId}`
- `/users/{userId}/metrics/stats`
- `/users/{userId}/notes/{noteId}`
- `/users/{userId}/todos/{todoId}`
- `/users/{userId}/conversations/{conversationId}`
- `/users/{userId}/conversations/{conversationId}/messages/{messageId}`

## 3. Core Features & AI Productivity Suite
- **Authentication**: Email/Password sign-in and sign-up with robust profile initialization.
- **Dashboard**: Modular, draggable interface with real-time widgets (Metrics, Weather, Tasks, AI Features).
- **Gamified Productivity**: 
    - **Score & Levels**: Points earned for task completion with automated leveling.
    - **Daily Streaks**: Visual streak tracking to encourage consistent engagement.
- **Weather Insights**: 
    - **Autodetection**: Local weather via browser geolocation.
    - **Global Search**: Search for any city using Open-Meteo integration.
    - **Persistence**: Pin a city to save it as your cross-device default.
- **AI Assistant**: Real-time streaming chat with tool use (time/date retrieval) and context awareness.
- **Task Optimization**:
    - **Nested Tasks**: Support for subtasks with automatic progress tracking per parent task.
    - **Recurrence**: Support for daily/weekly task patterns with visual indicators.
- **Trash Bin**: Soft-delete system for notes and tasks with restoration and permanent deletion capabilities.
- **Global AI Search**: Natural language query parsing into structured Firestore filters across all entities.
- **Theme Management**: Persistent dark/light mode preferences synchronized with user login state.

## 4. UX & Design Principles
- **Responsiveness**: Mobile-first design with a collapsible sidebar and responsive tables.
- **Feedback**: Consistent use of Toasts for error handling and AI processing notifications.
- **Stability**: Robust write operations using `setDoc` with merge logic for dynamic user data.
- **Accessibility**: ARIA-compliant components and keyboard-navigable dashboard widgets.

## 5. Development Utilities
- **Firebase Hooks**: Custom hooks (`useCollection`, `useDoc`) for boilerplate-free real-time data.
- **Memoization**: `useMemoFirebase` for stable Firestore references to prevent infinite render loops.
- **Error Handling**: Centralized `errorEmitter` for surfacing Security Rules issues.
- **Non-Blocking Writes**: Wrapper functions `setDocumentNonBlocking` and `updateDocumentNonBlocking` that perform Firestore write operations inside `requestIdleCallback`. This ensures that data persistence operations do not block the main thread, leading to a smoother user experience, especially during rapid interactions.
- **AI Flows**: Isolated, server-side Genkit flows with strictly typed input/output schemas.

## 6. Project Directory Structure
- `src/app`: Next.js pages and layouts.
- `src/components`: UI components (Shadcn + custom).
- `src/firebase`: Firebase configuration, hooks, and service wrappers.
- `src/ai/flows`: Specialized AI agents (Summarize, Extract, Command Interpreter, etc.).
- `docs`: Backend blueprints and architectural documentation.
