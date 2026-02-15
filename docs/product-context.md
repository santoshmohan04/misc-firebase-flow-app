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
- **User**: Profile data (email, displayName, photoURL).
- **Note**: General text storage with title, content, `isPinned`, and soft-delete flags.
- **Todo**: Task management with completion status, `subtasks` (nested productivity), `isPinned`, and soft-delete flags.
- **Conversation**: Metadata for AI chat sessions, including `contextSummary` for AI-generated memory.
- **Message**: Individual chat entries (role: 'user' | 'bot').

### Key Paths
- `/users/{userId}`
- `/users/{userId}/notes/{noteId}`
- `/users/{userId}/todos/{todoId}`
- `/users/{userId}/conversations/{conversationId}`
- `/users/{userId}/conversations/{conversationId}/messages/{messageId}`

## 3. Core Features & AI Productivity Suite
- **Authentication**: Email/Password sign-in and sign-up with non-blocking logic.
- **Dashboard**: Modular interface with persistent layout, real-time widgets, and drag-and-drop customization.
- **AI Assistant**: Real-time streaming chat with tool use (time/date retrieval) and context awareness.
- **Trash Bin**: Soft-delete system for notes and tasks with restoration and permanent deletion capabilities.
- **Pinning System**: Global support for pinning critical notes or tasks to the top of lists.
- **Note Intelligence**:
    - **Summarization**: High-level summaries of note content.
    - **Professional Rewrite**: Tone and structure improvement for business clarity.
    - **Checklist Generation**: Conversion of prose into actionable checklists.
- **Task Optimization**:
    - **Nested Tasks**: Support for subtasks with automatic progress tracking per parent task.
    - **Task Extraction**: AI-driven identification of actionable items from notes.
    - **Urgency Analysis**: Automated priority determination with reasoning.
    - **Due Date Suggestion**: Context-aware deadline suggestions.
- **Global AI Search**: Natural language query parsing into structured Firestore filters across all entities.
- **Contextual Memory**: Conversation summarization that persists user intent and key decisions in `contextSummary`.
- **Profile Management**: Support for display name updates and profile photo uploads (Firebase Storage).

## 4. UX & Design Principles
- **Responsiveness**: Mobile-first design with a collapsible sidebar and responsive tables.
- **Feedback**: Consistent use of Toasts for error handling and AI processing notifications.
- **Performance**: Use of non-blocking Firebase writes (`setDoc`, `addDoc`) and optimized Genkit flows.
- **Accessibility**: ARIA-compliant components and keyboard-navigable dashboard widgets.

## 5. Development Utilities
- **Firebase Hooks**: Custom hooks (`useCollection`, `useDoc`) for boilerplate-free real-time data.
- **Memoization**: `useMemoFirebase` for stable Firestore references to prevent infinite render loops.
- **Error Handling**: Centralized `errorEmitter` for surfacing Security Rules issues.
- **AI Flows**: Isolated, server-side Genkit flows with strictly typed input/output schemas.

## 6. Project Directory Structure
- `src/app`: Next.js pages and layouts.
- `src/components`: UI components (Shadcn + custom).
- `src/firebase`: Firebase configuration, hooks, and service wrappers.
- `src/ai/flows`: Specialized AI agents (Summarize, Extract, Rewrite, etc.).
- `docs`: Backend blueprints and architectural documentation.
