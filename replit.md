# SwipeInbox - Gmail Management App

## Overview

SwipeInbox is a modern web application that provides a Tinder-like interface for managing Gmail emails. Users can swipe left to delete emails and swipe right to keep them, making email management quick and intuitive. The application uses Google OAuth for authentication and Gmail API integration to fetch and manage emails directly from users' Gmail accounts.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript and Vite as the build tool
- **UI Library**: Shadcn/ui components built on Radix UI primitives with Tailwind CSS for styling
- **State Management**: TanStack Query (React Query) for server state management and data fetching
- **Routing**: Wouter for client-side routing
- **Animation**: Framer Motion for smooth transitions and swipe gestures
- **Styling**: Tailwind CSS with CSS variables for theming support

### Backend Architecture
- **Runtime**: Node.js with Express.js server
- **Language**: TypeScript with ES modules
- **Session Management**: Express sessions with in-memory storage
- **Development Setup**: Hot Module Replacement (HMR) with Vite in development mode
- **Build Process**: ESBuild for server bundling, Vite for client bundling

### Data Storage Solutions
- **Database**: PostgreSQL configured with Drizzle ORM
- **Database Provider**: Neon Database (serverless PostgreSQL)
- **Schema Management**: Drizzle Kit for migrations and schema management
- **Storage Pattern**: Repository pattern with both database and in-memory implementations

### Authentication and Authorization
- **OAuth Provider**: Google OAuth 2.0 for user authentication
- **Scopes**: Gmail read/modify permissions, user profile access
- **Session Storage**: Server-side sessions with secure cookie configuration
- **Token Management**: Access and refresh token storage for Gmail API access

### External Service Integrations
- **Gmail API**: Full integration for reading, labeling, and managing emails
- **Google OAuth 2.0**: User authentication and authorization
- **Neon Database**: Cloud PostgreSQL database hosting

### Key Design Patterns
- **Modular Architecture**: Clear separation between client, server, and shared code
- **Component-Based UI**: Reusable UI components with consistent design system
- **Hook-Based Logic**: Custom React hooks for business logic and API interactions
- **Type Safety**: Full TypeScript implementation with shared type definitions
- **Progressive Enhancement**: Mobile-first responsive design with touch gesture support

## External Dependencies

### Core Framework Dependencies
- **@tanstack/react-query**: Server state management and caching
- **express**: Web application framework for Node.js
- **drizzle-orm**: TypeScript ORM for database operations
- **@neondatabase/serverless**: Neon database client for serverless environments

### Authentication & External APIs
- **googleapis**: Official Google APIs client library
- **express-session**: Session middleware for Express

### UI and Styling
- **@radix-ui/***: Comprehensive set of low-level UI primitives
- **tailwindcss**: Utility-first CSS framework
- **framer-motion**: Animation library for React
- **lucide-react**: Icon library

### Development Tools
- **vite**: Fast build tool and development server
- **tsx**: TypeScript execution environment
- **drizzle-kit**: Database schema management and migration tool
- **wouter**: Lightweight client-side router

### Database and Storage
- **connect-pg-simple**: PostgreSQL session store
- **drizzle-zod**: Integration between Drizzle and Zod for validation

The application follows modern web development practices with a focus on type safety, performance, and user experience. The architecture supports both development and production environments with proper error handling, logging, and session management.