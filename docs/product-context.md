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
- **Note**: General text storage with title and content.
- **Todo**: Task management with completion status.
- **Conversation**: Metadata for AI chat sessions.
- **Message**: Individual chat entries (role: 'user' | 'bot').

### Key Paths
- `/users/{userId}`
- `/users/{userId}/notes/{noteId}`
- `/users/{userId}/todos/{todoId}`
- `/users/{userId}/conversations/{conversationId}`
- `/users/{userId}/conversations/{conversationId}/messages/{messageId}`

## 3. Core Features
- **Authentication**: Email/Password sign-in and sign-up with non-blocking logic.
- **Dashboard**: Modular, drag-and-drop interface (`dnd-kit`) with persistent layout (localStorage).
- **AI Assistant**: Real-time streaming chat with tool use (time/date retrieval).
- **Profile Management**: Support for display name updates and profile photo uploads (stored in Firebase Storage).
- **Data Inspection**: A "Raw App Data" view for real-time Firestore JSON debugging.
- **Theming**: System-aware light/dark mode support via `next-themes`.

## 4. UX & Design Principles
- **Responsiveness**: Mobile-first design with a collapsible sidebar and responsive tables.
- **Feedback**: Consistent use of Toasts for error handling and UI notifications.
- **Performance**: Use of non-blocking Firebase writes (`setDoc`, `addDoc`) for optimistic UI responsiveness.
- **Accessibility**: ARIA-compliant components (Shadcn UI) and keyboard-navigable dashboard widgets.

## 5. Development Utilities
- **Firebase Hooks**: Custom hooks (`useCollection`, `useDoc`) for boilerplate-free real-time data.
- **Memoization**: `useMemoFirebase` for stable Firestore references to prevent infinite render loops.
- **Error Handling**: Centralized `errorEmitter` and `FirebaseErrorListener` for surfacing Security Rules issues during development.
- **Mocking**: Established Jest patterns for mocking Firebase Auth and Firestore in unit tests.

## 6. Project Directory Structure
- `src/app`: Next.js pages and layouts.
- `src/components`: UI components (Shadcn + custom).
- `src/firebase`: Firebase configuration, hooks, and service wrappers.
- `src/ai`: Genkit flows, prompts, and tool definitions.
- `docs`: Backend blueprints and architectural documentation.
