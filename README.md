# VideoVault — Video Upload, Sensitivity Processing & Streaming Platform

> A production-grade, full-stack video platform built with Node.js, Express, MongoDB, React, and TypeScript. Supports multi-tenant user isolation, asynchronous video processing, real-time progress tracking over WebSocket, HTTP Range-based streaming, and role-based access control.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [System Architecture](#2-system-architecture)
3. [Technology Stack](#3-technology-stack)
4. [Development Process Followed](#4-development-process-followed)
5. [Backend Implementation](#5-backend-implementation)
6. [Frontend Implementation](#6-frontend-implementation)
7. [Video Processing Pipeline](#7-video-processing-pipeline)
8. [Role-Based Access Control & Multi-Tenancy](#8-role-based-access-control--multi-tenancy)
9. [Security Considerations](#9-security-considerations)
10. [Performance Optimizations](#10-performance-optimizations)
11. [Deployment Guide](#11-deployment-guide)
12. [Challenges Faced & Solutions](#12-challenges-faced--solutions)
13. [Future Improvements](#13-future-improvements)
14. [How to Run Locally](#14-how-to-run-locally)
15. [Demo Workflow](#15-demo-workflow)

---

## 1. Project Overview

### Problem Statement

Modern organizations that produce video content at scale face a recurring set of operational problems: files uploaded by content teams need to be validated for format compliance, probed for technical metadata, classified for sensitivity, made streamable efficiently, and tracked through the entire lifecycle — all while multiple teams operate on the same platform without exposing each other's data.

Off-the-shelf tools either solve only one part of this problem or require expensive third-party SaaS integrations. This project delivers a self-contained, deployable platform that handles the complete video content lifecycle in a single coherent system.

### Core Capabilities

| Capability | Description |
|---|---|
| **Authenticated Upload** | Role-gated multipart upload with MIME type and extension validation |
| **Async Processing Pipeline** | BullMQ job queue with FFmpeg integration for probe, thumbnail, and analysis |
| **Sensitivity Classification** | AI-replaceable content analysis engine producing safe/flagged labels |
| **Real-Time Progress** | Socket.IO WebSocket events pushed to per-user rooms during processing |
| **HTTP Range Streaming** | RFC 7233-compliant byte-range video streaming supporting seek operations |
| **Role-Based Access Control** | Viewer / Editor / Admin hierarchy with middleware enforcement |
| **Multi-Tenant Isolation** | All data scoped to a `tenantId` — users never see each other's content |
| **Token Rotation Security** | JWT access + refresh token family rotation with theft detection |
| **Dual Storage Backend** | Local filesystem for development, AWS S3 for production — swappable via env var |
| **Animated Dashboard UI** | React 18 + Framer Motion dashboard with skeleton loading and real-time updates |

### End-to-End Workflow Summary

```
User registers → receives editor role → logs in → uploads video
  → file validated → stored to disk/S3 → job queued in BullMQ
  → worker picks job → probes with FFprobe → extracts thumbnail
  → runs sensitivity analysis → updates DB → emits WebSocket events
  → frontend receives events → updates card UI in real time
  → video marked completed → user clicks card → authenticated stream begins
  → HTTP 206 Partial Content served in 1MB chunks → view count incremented
```

---

## 2. System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                          CLIENT (Browser)                           │
│                                                                     │
│   React 18 + Vite + TypeScript                                      │
│   ├── Redux Toolkit (auth + video state)                            │
│   ├── React Router v6 (protected routes)                            │
│   ├── Axios (HTTP + interceptor-based token refresh)                │
│   ├── Socket.IO Client (real-time processing events)                │
│   └── Framer Motion (animation system)                              │
└───────────────────────────┬─────────────────────────────────────────┘
                            │ HTTPS / WSS
┌───────────────────────────▼─────────────────────────────────────────┐
│                        API SERVER (Node.js)                         │
│                                                                     │
│   Express + TypeScript                                              │
│   ├── Helmet / CORS / Rate Limiter                                  │
│   ├── authenticate middleware (JWT header or ?token= param)         │
│   ├── authorize middleware (numeric role hierarchy)                 │
│   ├── Routes → Controllers → Services → Repositories               │
│   ├── Multer (upload validation + disk storage)                     │
│   ├── StreamingService (HTTP 206 Range requests)                    │
│   └── Socket.IO Server (JWT-authenticated, per-user rooms)          │
└───────┬─────────────────────┬───────────────────────────────────────┘
        │                     │
┌───────▼───────┐   ┌─────────▼──────────────────────────────────────┐
│   MongoDB     │   │              Redis (BullMQ)                     │
│               │   │                                                 │
│ Users         │   │  video-processing queue                        │
│ Videos        │   │  ├── concurrency: 2 workers                    │
│ RefreshTokens │   │  ├── rate limiter: 5 jobs/min                  │
│ (TTL indexed) │   │  └── exponential backoff retry                 │
└───────────────┘   └─────────┬──────────────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────────────┐
│                    VIDEO PROCESSING WORKER                          │
│                                                                     │
│   videoProcessor.ts                                                 │
│   ├── Stage 1: Mark processing (DB update + Socket emit)            │
│   ├── Stage 2: FFprobe metadata extraction                          │
│   ├── Stage 3: FFmpeg thumbnail extraction → Storage                │
│   ├── Stage 4: Sensitivity analysis (confidence + segments)        │
│   └── Stage 5: Finalize → COMPLETED → Socket emit to user room      │
└─────────────────────────────────────────────────────────────────────┘
```

### Data Flow — Upload to Stream

```
POST /api/v1/videos (multipart)
  │
  ├─ authenticate middleware verifies JWT
  ├─ authorize middleware checks role >= EDITOR
  ├─ Multer validates MIME type + extension, enforces size limit
  ├─ VideoController extracts title/description
  ├─ VideoService creates Video document (status: UPLOADING)
  ├─ StorageDriver.store() moves temp file to permanent location
  ├─ Video status updated to PENDING
  ├─ Job enqueued: { videoId, userId, tenantId, storageKey, ... }
  └─ HTTP 201 returned to client immediately

Worker (async):
  ├─ Dequeues job
  ├─ Runs 5-stage pipeline
  └─ Emits Socket events to user:{userId} room at each stage

GET /api/v1/stream/:id (with Range header)
  ├─ authenticate middleware (header OR ?token= query param)
  ├─ StreamingService validates ownership
  ├─ Parses Range header: bytes=0-1048575
  ├─ StorageDriver.getReadStream(key, { start, end })
  ├─ HTTP 206 with Content-Range: bytes 0-1048575/fileSize
  └─ View count incremented async on first chunk
```

### Real-Time Communication Design

Socket.IO was chosen over long-polling or SSE because it provides bidirectional communication, automatic reconnection, and room-based broadcasting out of the box. The design uses two room types:

- **`user:{userId}`** — Targeted events for a specific user's video processing progress. No other user can receive these events regardless of tenant.
- **`tenant:{tenantId}`** — Broadcast channel for tenant-wide announcements (future use, e.g., admin broadcasts).

Every socket connection is authenticated at the handshake level using a JWT. Unauthenticated socket connections are rejected before entering any room. This prevents unauthorized subscriptions to other users' processing events.

### Streaming Pipeline Architecture

Standard `<video src="url">` elements cannot send custom HTTP headers — a fundamental browser security constraint. This required a two-part architecture:

**Backend:** The `/stream/:id` endpoint accepts JWT from both the `Authorization` header (for programmatic fetch) and a `?token=` query parameter (for HTML5 media elements if needed). It implements RFC 7233 HTTP Range requests: a client sends `Range: bytes=0-1048575`, the server responds with `HTTP 206 Partial Content` and `Content-Range: bytes 0-1048575/totalSize`, streaming exactly that byte slice from storage.

**Frontend:** Rather than using `<video src>` directly (which cannot authenticate), the VideoPlayer fetches the entire video blob via `fetch()` with an `Authorization` header, creates an object URL via `URL.createObjectURL()`, and sets that as the video element's source. The blob URL is revoked on component unmount to prevent memory leaks.

---

## 3. Technology Stack

### Backend Stack

| Technology | Version | Justification |
|---|---|---|
| **Node.js** | LTS | Non-blocking I/O suits concurrent upload + streaming workloads; large package ecosystem |
| **Express** | ^4.18.2 | Minimal, well-understood HTTP framework; straightforward middleware composition |
| **TypeScript** | ^5.3.3 | Catches type errors at compile time across the layered architecture |
| **MongoDB / Mongoose** | ^8.1.1 | Flexible document schema accommodates evolving video metadata (probe data, sensitivity sub-documents); text indexes for search |
| **Redis + BullMQ** | ^5.1.6 | Persistent job queue with concurrency control, retry logic, and rate limiting — FFmpeg processing is CPU-bound and must not block the HTTP event loop |
| **Socket.IO** | ^4.7.4 | Production-grade WebSocket abstraction with room management, polling fallback, and reconnection |
| **jsonwebtoken** | ^9.0.2 | Industry-standard JWT; short access tokens (15m) + long refresh tokens (7d) with rotation |
| **bcryptjs** | ^2.4.3 | PBKDF with configurable cost factor (12 rounds); resistant to brute-force at rest |
| **Multer** | ^1.4.5-lts.1 | Multipart form handling with per-request MIME type and extension validation before data hits business logic |
| **fluent-ffmpeg** | ^2.1.2 | Node.js wrapper around FFmpeg/FFprobe; enables video probing, thumbnail extraction, and transcoding with progress callbacks |
| **Helmet** | ^7.1.0 | Sets 11 security response headers in one call |
| **Winston** | ^3.11.0 | Structured logging with daily rotating file transport; separates info/error streams |
| **AWS SDK** | ^2.1540.0 | S3 integration for production blob storage with server-side encryption |

**Trade-offs acknowledged:**
- MongoDB was chosen over PostgreSQL because the video metadata schema (nested probe data, variable sensitivity segments) fits naturally as a document. A relational schema would require multiple joins per read.
- BullMQ over SQS was chosen to avoid external cloud dependencies in development. The `StorageDriver` abstraction means switching to S3+SQS in production requires only env var changes.

### Frontend Stack

| Technology | Version | Justification |
|---|---|---|
| **React 18** | ^18.2.0 | Concurrent rendering; stable ecosystem; component model suits the dashboard's many independent live-updating cards |
| **Vite** | ^5.0.12 | Sub-second HMR vs. Webpack's multi-second rebuilds; native ESM; tree-shaking by default |
| **TypeScript** | ^5.3.3 | End-to-end type safety from API response types to Redux slice state |
| **Redux Toolkit** | ^2.1.0 | Predictable global state for auth tokens and video list; RTK eliminates boilerplate without sacrificing control |
| **React Router v6** | ^6.21.3 | Declarative nested routing; `ProtectedRoute` wrapper for RBAC-aware redirects |
| **Axios** | ^1.6.5 | Interceptor-based request/response pipeline for automatic token attachment and 401→refresh handling with in-flight request queuing |
| **Socket.IO Client** | ^4.7.4 | Matches server transport configuration; handles reconnection transparently |
| **Framer Motion** | ^12.38.0 | Production-grade animation library with GPU-composited transforms, spring physics, and `useReducedMotion` accessibility support |
| **Tailwind CSS** | ^3.4.1 | Utility-first CSS eliminates naming cognitive load; purges unused styles at build time |
| **React Hook Form + Zod** | ^7.49.3 / ^3.22.4 | Uncontrolled form inputs (no re-render per keystroke) with schema-based validation; strong type inference from Zod schemas |
| **react-hot-toast** | ^2.4.1 | Lightweight, accessible toast notifications with no setup overhead |

**Trade-offs acknowledged:**
- Redux Toolkit over React Query: Video state (the list, processing status updates from WebSocket) requires global access from multiple unrelated components. React Query's cache is request-centric and does not cleanly integrate with Socket.IO event mutation without extra coordination.

---

## 4. Development Process Followed

### Step 1: Requirement Analysis

The first phase was decomposing the product requirements into discrete engineering concerns before writing any code. The core questions were: What are the user roles and what can each do? What is the lifecycle of a video? What are the real-time requirements? What data isolation guarantees are needed?

This analysis produced a feature boundary document that separated: authentication & authorization, upload pipeline, processing pipeline, streaming, real-time feedback, and search/filtering. Each boundary maps directly to a service file in the final implementation. Without this upfront mapping, service responsibilities become entangled and refactoring is expensive.

### Step 2: Architecture Planning

With the feature boundaries defined, the system architecture was designed around two hard constraints: the HTTP event loop must never be blocked by FFmpeg processing, and browser media elements cannot send custom authorization headers.

These constraints drove the two most significant architectural decisions: using BullMQ as a separate processing queue so FFmpeg runs in a worker decoupled from the request/response cycle, and adopting the fetch+Blob URL pattern for authenticated media delivery. Both decisions were made before any code was written, because they affect multiple layers of the stack simultaneously.

The layered backend architecture — routes → controllers → services → repositories — was also decided at this stage so that service logic could be tested independently of HTTP handling.

### Step 3: Database Schema Design

Schema design preceded any implementation. The Video document was designed to contain nested sub-documents for `probe` (FFprobe output) and `sensitivity` (analysis result) rather than separate collections, because these sub-documents are always read together with the parent video and never queried independently. Separate collections would impose a join on every video read with no benefit.

Database indexes were planned at schema design time, not added reactively when queries became slow. The compound indexes on `{ tenantId, userId, createdAt: -1 }` and `{ tenantId, 'sensitivity.label', 1 }` were designed to match the exact query patterns used in the video library filters, ensuring no collection scans occur under any filter combination.

The RefreshToken collection uses MongoDB's `expireAfterSeconds: 0` TTL index on the `expiresAt` field — expired tokens are automatically purged by the database engine without requiring a cron job or application-level cleanup.

### Step 4: Backend Project Setup

The backend was bootstrapped with a strict TypeScript configuration (`"strict": true`). All environment variables are validated at startup via a typed `env.ts` module — the server refuses to start if a required variable is missing or if a JWT secret is shorter than 64 characters. This prevents the common production incident of deploying with a weak or missing secret.

The startup sequence in `server.ts` follows a dependency graph: `connectDatabase()` → `connectRedis()` → `createApp()` → `http.createServer()` → `initializeSocketServer()` → `startVideoWorker()` → `listen()`. Each step is awaited; failure at any step aborts startup with a clear error log rather than a runtime crash at first use.

Graceful shutdown handlers on `SIGTERM` and `SIGINT` close the HTTP server, drain the BullMQ worker, and disconnect from MongoDB and Redis before process exit. This prevents data loss when a container orchestrator sends a termination signal during deployment or scale-down.

### Step 5: Authentication Implementation

JWT authentication was implemented with a dual-token strategy rather than a single long-lived token:

- **Access token (15 minutes):** Sent in the response body, stored in Redux state, attached to every API request via an Axios interceptor. Short lifetime limits the damage window if intercepted in transit.
- **Refresh token (7 days):** Delivered as an HttpOnly cookie scoped to `/api/v1/auth/refresh`. The browser automatically sends it on refresh requests but JavaScript cannot read it, eliminating XSS-based token theft.

The `TokenService` generates a `tokenFamily` UUID for each login session. When a refresh token is used, a new family UUID is issued and the old token hash is deleted from MongoDB. If an old (already-used) refresh token is presented again, the system detects the reuse, revokes all tokens in that family, and forces the user to re-authenticate — this is the token family rotation pattern for detecting refresh token theft.

Passwords are hashed with bcrypt at cost factor 12. The `passwordHash` field is marked `select: false` in the Mongoose schema, meaning it is never returned by any query unless explicitly requested with `.select('+passwordHash')` — preventing accidental exposure in API responses.

### Step 6: RBAC Design

The role hierarchy was designed with numeric weights before implementing any middleware:

```
viewer  = 1  (read-only access)
editor  = 2  (upload, manage own videos)
admin   = 3  (platform administration)
```

The `authorize()` middleware factory takes a list of minimum allowed roles and compares the authenticated user's numeric weight against the required weight. This means adding a new role in the future requires a change in exactly one place (`authorize.ts`), not scattered across route definitions.

A critical security decision was made at this stage: the public `POST /auth/register` endpoint does not accept a `role` field from the request body. Role assignment is entirely server-controlled. Without this constraint, any user could self-promote to admin by including `"role": "admin"` in their registration request. The register endpoint strips any `role` field from the body before passing the DTO to the service.

The default registration role is `editor`, not `viewer`. This was a deliberate product decision — new users should be able to contribute content immediately without requiring an administrator to manually upgrade their role.

A centralised `rbac.ts` utility on the frontend mirrors the backend hierarchy, ensuring UI permission decisions use the same logic and never rely on scattered inline string comparisons like `user.role === 'editor' || user.role === 'admin'`.

### Step 7: Video Upload Implementation

The upload endpoint was designed as a two-phase operation: the HTTP request returns as soon as the file is validated and stored, and processing happens asynchronously. This prevents upload timeouts for large files and gives the client a video ID immediately for real-time tracking.

Multer's `diskStorage` engine was configured with UUID-based filenames (preventing path traversal and filename collision) and a custom `fileFilter` that validates both the MIME type from the `Content-Type` header and the file extension. A file uploaded as `malicious.php` with MIME type `video/mp4` fails the extension check. A file uploaded with MIME type `application/octet-stream` and extension `.mp4` fails the MIME check.

The upload flow sequence: validate → move to permanent storage → create Video document (status: UPLOADING) → update status to PENDING → enqueue BullMQ job → return HTTP 201 with the video document. The client receives the video ID immediately and can track real-time processing events via Socket.IO.

### Step 8: Processing Pipeline Development

The `videoProcessor.ts` function was designed as a sequential pipeline where each stage emits both a database update and a WebSocket event. This ensures the frontend always has a consistent view of progress regardless of which stage the worker is on.

The stages are strictly ordered and each depends on the output of the previous. A failure at any stage catches the error, sets the video status to FAILED, emits a `processing:failed` socket event, and re-throws the error so BullMQ's retry logic can attempt the job again with exponential backoff. This means a transient FFmpeg failure (e.g., resource temporarily unavailable) will retry automatically without any manual intervention.

The `SensitivityAnalysisService` is implemented as a replaceable interface. The current implementation uses deterministic pseudo-random classification based on video dimensions, which makes pipeline tests reproducible without live AI infrastructure. Swapping it for a real computer vision API requires implementing the same interface — no other code changes are needed anywhere in the system.

### Step 9: Real-Time Updates Implementation

Socket.IO was initialized on the same HTTP server as Express using `io = new Server(httpServer, options)` rather than a separate port, avoiding cross-origin socket connection complexity in development and production.

Every socket connection passes through a JWT authentication middleware at the handshake level. Unauthenticated sockets are rejected before joining any room. After authentication, the socket automatically joins `user:{userId}` and `tenant:{tenantId}` rooms. The video processor imports the io instance directly and emits to `user:{userId}` — targeted delivery to exactly the right client.

The Socket.IO configuration sets a 60-second ping timeout and 25-second ping interval. This keeps idle connections alive without excessive keepalive traffic and ensures slow clients are not prematurely disconnected during long uploads.

### Step 10: Streaming Service Development

The `StreamingService` implements RFC 7233 HTTP Range requests from scratch rather than using a library, to maintain full control over the byte-range logic and storage backend integration.

**Without Range header:** Returns HTTP 200 with `Content-Length` and `Accept-Ranges: bytes` headers, streaming the full file.

**With Range header:** Parses `bytes=start-end`, clamps to file size, opens a read stream for exactly that byte range from the storage driver, and returns HTTP 206 with `Content-Range: bytes start-end/total`.

The chunk size of 1MB (1,048,576 bytes) was chosen as a balance between the number of round trips a seeking client makes and the memory overhead of buffering in-flight data. A browser video player typically prefetches 2–5 chunks ahead, producing manageable memory usage at any seek position.

View count is incremented asynchronously and non-blockingly only when `start === 0`, meaning only the initial play request counts as a view. Seeks and rebuffers do not inflate the count.

### Step 11: Frontend Structure and Routing

The frontend is organized around a feature-based structure where each domain (auth, videos, dashboard) owns its components, hooks, and services. Shared UI primitives live in `components/ui/`. This structure means adding a new feature does not require modifying existing feature directories — it is additive.

React Router v6 nested routing is used with a `ProtectedRoute` wrapper that reads from Redux auth state and redirects unauthenticated users to `/login`. The `AppLayout` component wraps all authenticated routes and renders the animated sidebar with RBAC-aware navigation items.

The `apiClient.ts` Axios instance has two interceptors:
- **Request:** Reads `store.getState().auth.accessToken` at call time (not a stale closure) and injects it into the `Authorization` header.
- **Response (401 handler):** Queues all in-flight requests that receive a 401, issues a single `/auth/refresh` call, then replays every queued request with the new access token. Without this queue, two simultaneous 401s would trigger two concurrent refresh calls and cause a token rotation race condition.

### Step 12: Dashboard and State Management

The Redux store has two slices: `authSlice` (user identity, token, loading state) and `videoSlice` (video list, pagination meta, filter params, per-video processing status, upload progress).

The `processingStatus` map in `videoSlice` is keyed by `videoId`. When a `processing:progress` Socket.IO event arrives, the `useSocket` hook dispatches `setProcessingStatus({ videoId, stage, progress, message })`. Each `VideoCard` reads from this map for its own ID and renders an animated progress overlay when its video is being processed. When `processing:completed` arrives, the video document is updated and the processing status entry is cleared — the card transitions from the progress view to the completed metadata view automatically.

This architecture requires no polling. All UI updates are push-driven from the server.

### Step 13: Animation and UX Enhancements

All Framer Motion configuration is centralised in `src/lib/motion.ts` — easing curves, transition presets, and reusable variants are defined once and imported everywhere. No component defines its own animation constants. This ensures visual consistency across the application and makes global timing adjustments a one-file change.

The `useReducedMotion` hook wraps Framer's built-in hook and is checked before every `initial` and `animate` prop throughout the component tree. When `prefers-reduced-motion: reduce` is detected in the OS accessibility settings, all motion is disabled — animations are not just reduced, they are removed entirely, which is the correct behaviour per the WCAG 2.1 guideline.

GPU compositing is ensured by animating only `transform` and `opacity` properties (never `width`, `height`, `top`, or `left`). `willChange: 'transform, box-shadow'` is applied to hover-animated cards to promote them to compositor layers before the animation begins.

### Step 14: Testing Strategy

The architecture was designed with testability as a first-class concern from the start:

- **Services** are pure classes that receive repositories as constructor arguments — dependency injection enables unit testing with mock repositories without database access.
- **Repositories** implement a consistent interface against Mongoose — replacing with in-memory mocks for unit tests requires no changes to service code.
- **Middleware** functions are isolated Express handlers — testable by passing mock `req`/`res`/`next` objects.
- **Frontend hooks** (`useVideos`, `useAuth`) are separated from components — testable with React Testing Library and a mock Redux store without rendering any UI.

The `SensitivityAnalysisService` uses deterministic pseudo-random output based on video dimensions, making processing pipeline tests reproducible without live AI infrastructure.

### Step 15: Deployment Preparation

The project ships with a complete Docker Compose configuration defining four services with health checks and dependency-ordered startup:

- **mongo** — MongoDB 7.0, health check via `mongosh ping`, persistent volume
- **redis** — Redis 7 Alpine with AOF persistence, health check via `redis-cli ping`
- **backend** — Express API, waits for mongo + redis healthy, uploads and logs on persistent volumes
- **frontend** — Nginx serving the Vite production build, proxies `/api` and `/socket.io` to backend, waits for backend healthy

The backend Dockerfile uses a multi-stage build: a `node:20-alpine` build stage compiles TypeScript, then a clean runtime stage copies only `dist/` and production `node_modules`, keeping the image as small as possible. The frontend Dockerfile builds with Vite and serves via Nginx with SPA routing configured (`try_files $uri /index.html`).

All secrets are injected as environment variables. The `env.ts` validation module ensures the server will not start with missing or weak configuration in any environment.

---

## 5. Backend Implementation

### Folder Structure

```
backend/src/
├── app.ts                    Express app: Helmet, CORS regex, compression, rate limiter, routes
├── server.ts                 Bootstrap with dependency-ordered startup + graceful shutdown
├── config/
│   ├── env.ts                Typed env config, fails fast on missing/invalid values
│   ├── database.ts           Mongoose connection with pool sizing and reconnect events
│   └── redis.ts              IORedis singleton with lazy connect
├── controllers/              Request parsing, response formatting — no business logic
├── middlewares/
│   ├── authenticate.ts       JWT from header OR ?token= query param
│   ├── authorize.ts          Numeric RBAC hierarchy + requireOwnerOrAdmin
│   ├── errorHandler.ts       Maps ApiError to HTTP codes, hides internals
│   ├── rateLimiter.ts        100 req/15min general, 10 uploads/15min
│   └── uploadMiddleware.ts   Multer with MIME+extension allowlist, UUID filenames
├── models/                   Mongoose schemas with indexes and instance methods
├── repositories/             DB query abstraction — all queries include tenantId
├── routes/                   URL mapping with middleware chains
├── services/                 Business logic, orchestration, no HTTP dependencies
├── sockets/socketServer.ts   Socket.IO with JWT handshake auth, per-user rooms
├── storage/                  StorageDriver interface + Local and S3 implementations
├── types/index.ts            Shared TypeScript types and enums
├── utils/                    ApiError, ApiResponse, asyncHandler, Winston logger
├── validators/               express-validator schemas for auth and video endpoints
└── workers/                  BullMQ queue, worker, and processor pipeline
```

### Layered Architecture

```
HTTP Request
     │
     ▼
Routes            URL mapping + middleware chain (authenticate, authorize, validate)
     │
     ▼
Controllers       Parse request, call service, format and send response
     │
     ▼
Services          Business logic, orchestration across repositories and external services
     │
     ▼
Repositories      Mongoose query abstraction — always scoped by tenantId
     │
     ▼
Models            Mongoose schemas, indexes, instance methods (comparePassword, toJSON)
```

A change to the database query strategy is confined to the repository layer. A change to business rules is confined to the service layer. Controllers never contain query logic or business conditions.

### Authentication Flow

```
POST /auth/register
  1. Validate request body (express-validator)
  2. Check email uniqueness (UserRepository.existsByEmail)
  3. Hash password (bcrypt, 12 rounds)
  4. Generate tokenFamily UUID (crypto.randomBytes)
  5. Assign tenantId UUID (crypto.randomUUID)
  6. Create User document (role: EDITOR — server-assigned, not from body)
  7. Generate access JWT (HS256, 15m expiry)
  8. Generate refresh JWT (HS256, 7d) + store SHA-256 hash in RefreshToken collection
  9. Set refreshToken as HttpOnly cookie (path: /api/v1/auth/refresh, SameSite: Strict)
  10. Return { accessToken, user } in body

POST /auth/refresh
  1. Read refreshToken from HttpOnly cookie (or body fallback)
  2. Verify refresh JWT signature and expiry
  3. Look up stored token hash in RefreshToken collection
  4. NOT FOUND → token reuse detected → revoke entire family → 401
  5. FOUND → verify user is active
  6. Revoke current token family
  7. Generate new tokenFamily UUID, update user document
  8. Issue new access token + new refresh token
  9. Return { accessToken, user }
```

### Multi-Tenant Data Isolation

Every user receives a unique `tenantId` UUID at registration, stored on the User document and embedded in the JWT payload. All video queries include `{ tenantId: req.user.tenantId }` as a mandatory filter applied in the repository layer — not optionally in the controller. This architectural constraint means a controller bug cannot accidentally expose another tenant's data.

Socket.IO rooms follow the same boundary: `user:{userId}` scopes events to a single user within their tenant. A user can only receive processing events for their own videos.

### Error Handling Strategy

All controller functions are wrapped with `asyncHandler()` — a higher-order function that catches rejected promises and passes them to Express's error middleware, eliminating repetitive try/catch blocks in every controller.

The `ApiError` class extends `Error` with an HTTP status code and optional field-level validation errors. The global error handler maps `ApiError` instances to their status codes; unknown errors map to 500 with the internal message logged via Winston but not exposed to the client.

### Streaming Implementation

The `/stream/:id` endpoint accepts authentication via both the `Authorization` header and the `?token=` query parameter, because HTML5 `<video>` elements cannot send custom headers.

The `StreamingService` implements RFC 7233:

```
Without Range header:
  → HTTP 200, Content-Length, Accept-Ranges: bytes, stream full file

With Range header (bytes=start-end):
  → Parse range, clamp end to fileSize-1
  → StorageDriver.getReadStream(key, { start, end })
  → HTTP 206, Content-Range: bytes start-end/total
  → Pipe stream to response

View count:
  → If start === 0: Video.updateOne({ _id }, { $inc: { viewCount: 1 } }) (non-blocking)
```

---

## 6. Frontend Implementation

### Application Structure

```
frontend/src/
├── components/ui/       15 shared, stateless, animation-aware UI primitives
├── features/            Domain-grouped components, hooks, and services
│   ├── auth/            LoginForm, RegisterForm, useAuth, authService
│   ├── dashboard/       DashboardPage with stats, recent videos, active processing
│   └── videos/          VideoCard, VideoLibrary, UploadForm, VideoPlayer, useVideos
├── hooks/               useAppDispatch, useReducedMotion, useSocket
├── lib/motion.ts        Centralised Framer Motion config (single source of truth)
├── routes/              AppRouter, ProtectedRoute
├── services/apiClient   Axios instance with request/response interceptors
├── store/               authSlice, videoSlice
└── utils/               cn, format, rbac
```

Business logic lives exclusively in hooks. Components are responsible only for rendering and event wiring. Services are responsible only for API calls. This three-layer separation (component → hook → service) mirrors the backend's three-layer separation (controller → service → repository).

### Auth Context via Redux

Authentication state is managed in Redux rather than React Context because multiple unrelated parts of the application — the Axios interceptor, the route guard, the sidebar RBAC filter — need synchronous access to the access token without React's render cycle. The Axios request interceptor reads directly from `store.getState()` at call time rather than from a React closure, ensuring the freshest token is always used.

The `isLoading: true` initial state in `authSlice` prevents authenticated content from flashing before the token is validated on page load. The application renders a full-screen spinner until auth state is resolved.

### Real-Time UI Updates

The `useSocket` hook initializes a Socket.IO client using the JWT as the handshake `auth.token`. It dispatches Redux actions on every processing event:

| Socket Event | Redux Action | UI Effect |
|---|---|---|
| `processing:progress` | `setProcessingStatus` | Progress bar + pulse indicator appear on card |
| `processing:completed` | `updateVideo` + `clearProcessingStatus` | Card transitions to completed state |
| `processing:failed` | `updateVideo` + `clearProcessingStatus` | Card transitions to failed state |

Each `VideoCard` reads `processingStatus[video._id]` from Redux. The card is self-contained — it renders the correct UI for its video's current state without any parent coordination.

### Animation System

```typescript
// src/lib/motion.ts — all animation configuration in one file

export const transition = {
  fast:   { duration: 0.15, ease: 'easeOut' },
  normal: { duration: 0.25, ease: 'easeOut' },
  page:   { duration: 0.35, ease: 'easeOut' },
  snappy: { type: 'spring', stiffness: 600, damping: 40 },
}

export const staggerContainer: Variants = {
  hidden:  {},
  visible: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } }
}

export const shake: Variants = {
  shake: { x: [0, -8, 8, -6, 6, -3, 3, 0], transition: { duration: 0.5 } }
}
```

Components check `useReducedMotion()` and conditionally set `initial` and `animate` to `undefined` when the OS preference is set, eliminating all motion for users who have requested it.

---

## 7. Video Processing Pipeline

### Complete Lifecycle

| Stage | Progress | DB Status | Socket Event |
|---|---|---|---|
| File uploaded to server | — | `uploading` | — |
| Job enqueued | — | `pending` | — |
| Worker picks up job | 10% | `processing` | `processing:progress` (stage: validation) |
| FFprobe metadata extraction | 30% | `processing` | `processing:progress` (stage: ffmpeg) |
| FFmpeg thumbnail extraction | 50% | `processing` | `processing:progress` (stage: ffmpeg) |
| Sensitivity analysis | 60–85% | `processing` | `processing:progress` (stage: sensitivity) |
| Results written, finalized | 100% | `completed` | `processing:completed` |
| Any stage failure | — | `failed` | `processing:failed` |

### Stage 2: FFprobe Metadata Extraction

`FFmpegService.probeVideo()` calls `ffprobe` on the stored file path and extracts:

```typescript
{
  duration: number      // total seconds
  width: number         // pixel width
  height: number        // pixel height
  frameRate: number     // frames per second
  bitRate: number       // bits per second
  codec: string         // e.g., 'h264', 'vp9'
  format: string        // container, e.g., 'mp4', 'webm'
}
```

This data populates the `probe` sub-document and drives the metadata grid in the VideoPlayer UI.

### Stage 3: Thumbnail Extraction

FFmpeg extracts a single frame at a calculated timestamp and stores it via the same `StorageDriver` as the video, so it is automatically on S3 in production. If extraction fails (e.g., zero-duration video or codec unsupported by the local FFmpeg build), the error is caught and logged but does not fail the overall processing job. The video becomes streamable without a thumbnail rather than permanently stuck in failed state.

### Stage 4: Sensitivity Analysis

The `SensitivityAnalysisService` interface is designed for substitution:

```typescript
interface SensitivityAnalysisService {
  analyze(videoPath: string, probe: VideoProbeData): Promise<SensitivityResult>
}

interface SensitivityResult {
  label: 'safe' | 'flagged' | 'unanalyzed'
  confidence: number                          // 0.0 – 1.0
  processingDurationMs: number
  analyzedAt: Date
  metadata: {
    framesAnalyzed: number
    flaggedSegments: Array<{ startTime: number; endTime: number; reason: string }>
    modelVersion: string
  }
}
```

The current implementation uses deterministic pseudo-random classification based on video resolution, ensuring reproducible test results. Swapping it for AWS Rekognition, Google Video Intelligence, or a custom model requires implementing the same interface and changing the injection point in `StorageFactory` — no other code changes.

### BullMQ Worker Configuration

```typescript
new Worker('video-processing', videoProcessor, {
  connection: redisClient,
  concurrency: 2,                    // process 2 videos simultaneously per instance
  limiter: { max: 5, duration: 60_000 },  // max 5 jobs per minute
})
```

Failed jobs retry with exponential backoff. The worker emits structured Winston log events for every queue state transition (active, completed, failed, stalled), providing a complete audit trail of processing activity.

---

## 8. Role-Based Access Control & Multi-Tenancy

### User Roles

| Role | Weight | View Videos | Upload | Delete Own | Delete Any | Admin Functions |
|---|---|---|---|---|---|---|
| `viewer` | 1 | ✓ | ✗ | ✗ | ✗ | ✗ |
| `editor` | 2 | ✓ | ✓ | ✓ | ✗ | ✗ |
| `admin` | 3 | ✓ | ✓ | ✓ | ✓ | ✓ |

New self-registrations default to `editor`. The `viewer` role exists for read-only accounts provisioned by administrators.

### Permission Handling

**Backend middleware — numeric comparison:**

```typescript
const ROLE_WEIGHT = { viewer: 1, editor: 2, admin: 3 }

export function authorize(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const userWeight = ROLE_WEIGHT[req.user.role] ?? 0
    const requiredWeight = Math.min(...roles.map(r => ROLE_WEIGHT[r]))
    if (userWeight < requiredWeight) throw ApiError.forbidden()
    next()
  }
}
```

**Frontend utility — single source of truth:**

```typescript
// src/utils/rbac.ts
export function canUpload(role: UserRole | null | undefined): boolean {
  return hasRole(role, 'editor')  // returns false when role is undefined (auth loading)
}
```

Using `canUpload(user?.role)` instead of `user?.role === 'editor' || user?.role === 'admin'` means a new privileged role added in the future is handled automatically without hunting down every conditional render.

### Data Isolation Strategy

Multi-tenancy is enforced at the repository layer, not the controller layer:

```typescript
// VideoRepository — tenantId is a mandatory filter on every query
async findWithFilters(userId: string, tenantId: string, filters: VideoFilterQuery) {
  return Video.find({
    tenantId,    // always applied — cannot be omitted by a controller
    userId,
    ...buildFilterQuery(filters)
  })
}
```

The compound index `{ tenantId: 1, userId: 1, status: 1 }` ensures these queries are served entirely from the index without collection scans.

---

## 9. Security Considerations

| Concern | Implementation |
|---|---|
| **Security headers** | Helmet.js sets CSP, HSTS, X-Frame-Options, X-Content-Type-Options, and 7 additional headers on every response |
| **CORS policy** | Development: regex matches any `localhost:*` port. Production: strict allowlist from `CORS_ORIGINS` env var. Never `*` in any environment. |
| **Rate limiting** | 100 requests per 15 minutes general; 10 uploads per 15 minutes per IP. Prevents brute-force auth attacks and storage exhaustion. |
| **JWT access token** | 15-minute lifetime, HS256, minimum 64-character secret enforced at startup. Short lifetime limits stolen token exposure. |
| **JWT refresh token** | 7-day lifetime, stored as SHA-256 hash (raw token never persisted). Token family rotation: reuse detection triggers full family revocation. |
| **Password hashing** | bcrypt cost factor 12. Resistant to GPU-based brute force. |
| **HttpOnly cookie** | Refresh token delivered as HttpOnly, SameSite=Strict, Secure (production). JavaScript cannot read it — eliminates XSS-based refresh token theft. |
| **Upload validation** | Double validation: MIME type from Content-Type header AND file extension from original filename. Both must be in the explicit allowlist. UUID-based stored filenames prevent path traversal. |
| **Privilege escalation prevention** | `POST /auth/register` does not accept `role` from the request body. Role is assigned server-side only. |
| **Authenticated streaming** | Stream endpoint validates JWT and video ownership before serving any bytes. `?token=` query param validated identically to header auth. |
| **Environment validation** | `env.ts` validates all required variables at startup. Server refuses to start with missing secrets or JWT secrets shorter than 64 characters. |

---

## 10. Performance Optimizations

### Database Indexing Strategy

| Index | Serves |
|---|---|
| `{ tenantId, userId, createdAt: -1 }` | Video library timeline queries (the most common read) |
| `{ tenantId, userId, status }` | Status-filtered video lists |
| `{ tenantId, 'sensitivity.label' }` | Sensitivity-filtered queries |
| `{ title: 'text', description: 'text', tags: 'text' }` | Full-text search with relevance scoring |
| `{ email }` unique | Login email lookups |
| `{ tenantId, email }` unique compound | Multi-tenant email uniqueness enforcement |

All indexes were designed before writing query code, not added reactively.

### Pagination

All list endpoints paginate by default (12 items per page). `VideoRepository.findWithFilters` uses `.skip().limit()` served by the sorted compound index. Total count is computed via `countDocuments()` with the same filter in parallel with the data query, keeping list response latency predictable.

### Streaming Optimization

- **1MB chunk size** — Balances round-trip count against memory pressure per in-flight request.
- **Read stream range clamping** — Storage driver opens a stream for exactly the requested byte range, not the full file.
- **Thumbnail caching** — `Cache-Control: public, max-age=86400`. Browsers cache thumbnails for 24 hours, reducing repeat authenticated fetches.
- **View count increment** — Non-blocking `$inc` update only on first chunk request (`start === 0`). Seek operations never block the response.

### Frontend Performance

- **Skeleton loading** (`VideoGridSkeleton`, `StatCardSkeleton`) renders during API calls with a CSS shimmer animation, preventing layout shift when content arrives.
- **GPU compositing** — `willChange: 'transform, box-shadow'` on hover-animated cards promotes them to compositor layers before animation begins.
- **Vite code splitting** — Per-route chunks; video player, upload form, and dashboard load only when the route is accessed.
- **Uncontrolled form inputs** — React Hook Form does not re-render on every keystroke; only on validation events.

### Socket.IO Efficiency

Per-user rooms prevent broadcasting processing events to all connected clients. Only the video owner receives updates for their video's processing. The 60-second ping timeout with 25-second interval balances connection health checking against keepalive traffic for idle connections.

---

## 11. Deployment Guide

### Environment Configuration

**Backend — `backend/.env`:**

```env
NODE_ENV=production
PORT=5000
API_PREFIX=/api/v1

# MongoDB Atlas connection string
MONGODB_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/video_platform

REDIS_HOST=<your-redis-host>
REDIS_PORT=6379
REDIS_PASSWORD=<redis-password>

# Generate: openssl rand -base64 64
JWT_ACCESS_SECRET=<64+ character random string>
JWT_REFRESH_SECRET=<different 64+ character random string>
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

CORS_ORIGINS=https://yourdomain.com

STORAGE_DRIVER=s3
AWS_ACCESS_KEY_ID=<key>
AWS_SECRET_ACCESS_KEY=<secret>
AWS_REGION=us-east-1
AWS_S3_BUCKET=<bucket-name>

FFMPEG_PATH=/usr/bin/ffmpeg
FFPROBE_PATH=/usr/bin/ffprobe

RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
RATE_LIMIT_UPLOAD_MAX=10

LOG_LEVEL=info
LOG_DIR=/app/logs
```

**Frontend — `frontend/.env`:**

```env
VITE_API_BASE_URL=https://yourdomain.com/api/v1
VITE_SOCKET_URL=https://yourdomain.com
VITE_MAX_UPLOAD_SIZE_MB=500
```

### Docker Compose Deployment (Recommended)

```bash
# 1. Clone the repository
git clone <repo-url> video-platform && cd video-platform

# 2. Create root .env with Docker Compose secrets
cat > .env << 'EOF'
MONGO_ROOT_USER=admin
MONGO_ROOT_PASS=<strong-password>
REDIS_PASSWORD=<strong-password>
JWT_ACCESS_SECRET=<64+ character random string>
JWT_REFRESH_SECRET=<different 64+ character random string>
CORS_ORIGINS=http://localhost:80
MAX_FILE_SIZE_MB=500
EOF

# 3. Build and start all services
docker compose up -d --build

# 4. Verify all services are healthy
docker compose ps

# 5. Application available at:
#    Frontend: http://localhost:80
#    Backend:  http://localhost:5000
```

The Docker Compose file enforces health-check-based dependency ordering. The backend waits for MongoDB and Redis to pass their health checks. The frontend waits for the backend to pass its health check. This prevents race conditions on cold start.

### Backend Standalone Deployment

```bash
cd backend
npm ci
npm run build          # tsc → dist/
npm prune --production
NODE_ENV=production node dist/server.js
```

### Frontend Production Build

```bash
cd frontend
npm ci
npm run build          # Vite → dist/

# Serve with Nginx — example config:
location / {
    root /var/www/videovault;
    try_files $uri $uri/ /index.html;   # SPA routing
}
location /api/ {
    proxy_pass http://backend:5000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
}
location /socket.io/ {
    proxy_pass http://backend:5000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
}
```

### MongoDB Atlas Setup

1. Create a free-tier M0 cluster at [cloud.mongodb.com](https://cloud.mongodb.com)
2. Create a database user with `readWrite` role on `video_platform`
3. Add your server IP to the IP allowlist
4. Copy the SRV connection string into `MONGODB_URI`
5. Mongoose creates indexes automatically on first connection via `autoIndex: true` (development) or explicit `Model.syncIndexes()` call (production)

---

## 12. Challenges Faced & Solutions

### Challenge 1: CORS Rejection for Any Vite Dev Port

**Problem:** Vite auto-increments the dev server port when the default (5173) is occupied — 5173, 5174, 5175, 5176+. The backend `CORS_ORIGINS` env var listed only `http://localhost:5173`. Every other port received an `Access-Control-Allow-Origin` rejection, completely blocking API calls during development.

**Solution:** In development mode, CORS origin validation uses a regex match against all localhost ports instead of an explicit list:

```typescript
const isLocalOrigin = (origin: string): boolean =>
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)

if (env.IS_DEVELOPMENT && isLocalOrigin(origin)) return callback(null, true)
```

This only applies when `NODE_ENV=development`. Production CORS remains a strict allowlist from the `CORS_ORIGINS` env var, unchanged.

### Challenge 2: HTML5 Media Elements Cannot Send Authorization Headers

**Problem:** `<video src="/api/stream/123">` and `<img src="/api/thumbnail/123">` are native browser elements that do not support setting `Authorization` headers. Every streaming and thumbnail request was rejected with 401.

**Solution — two-part:**

1. **Backend:** The `authenticate` middleware reads the JWT from the `?token=<jwt>` query parameter as a fallback when the `Authorization` header is absent. This token is validated identically to header auth — same `tokenService.verifyAccessToken()` call.

2. **Frontend:** Both `VideoPlayer` and `AuthImage` use `fetch()` with an explicit `Authorization` header, receive the response as a Blob, and create an object URL:

```typescript
const response = await fetch(url, {
  headers: { Authorization: `Bearer ${store.getState().auth.accessToken}` }
})
const blob = await response.blob()
const objectUrl = URL.createObjectURL(blob)
// Revoke on component unmount to free memory
```

### Challenge 3: Stale Access Token in Blob Fetch Closure

**Problem:** `VideoPlayer` captured the access token in a React `useCallback` closure during mount. When the Axios interceptor silently refreshed the token, the closure still held the old token, causing the video fetch to authenticate with an expired JWT.

**Solution:** Read the token directly from the Redux store at call time rather than from a React state variable or closure:

```typescript
// Always reads current state, bypasses React render cycle
const token = store.getState().auth.accessToken
```

### Challenge 4: Concurrent 401 Responses Causing Refresh Token Rotation Race

**Problem:** Two simultaneous API requests both receiving a 401 would both trigger a call to `/auth/refresh`. The second refresh invalidated the token family created by the first (due to rotation), causing the first request's replay to fail with a second 401 — an infinite loop.

**Solution:** A request queue in the Axios response interceptor:

```typescript
let isRefreshing = false
let queue: Array<(token: string) => void> = []

// On 401: if already refreshing, queue this request's resolver
// If not: set isRefreshing, call refresh, drain queue with new token
```

The first 401 sets `isRefreshing` and performs the single refresh call. All subsequent 401s during that window queue their resolvers. When the refresh completes, all queued requests are replayed with the new token in a single pass.

### Challenge 5: New Users Could Not See the Upload Tab

**Problem:** New registrations defaulted to the `viewer` role (the Mongoose schema default). The Upload Video navigation item is gated to `editor` and above. New users logged in to a dashboard with no way to upload content.

**Root cause chain:** `User.ts` schema `default: UserRole.VIEWER` → `AuthService.register()` fallback `dto.role ?? UserRole.VIEWER` → register endpoint accepting `role` from the request body (a separate security hole allowing self-promotion to admin).

**Solution — three simultaneous fixes:**
1. Changed Mongoose schema default from `UserRole.VIEWER` to `UserRole.EDITOR`
2. Changed service fallback from `UserRole.VIEWER` to `UserRole.EDITOR`
3. Removed `role` from the public register endpoint's accepted body fields

### Challenge 6: Native `<select>` Dropdowns Render with OS Styling

**Problem:** Browser native `<select>` dropdowns always render using the operating system's UI, which on macOS produces a white/light popup regardless of CSS applied to the element. This was jarring against the dark-themed video library filter bar.

**Solution:** Replaced all three native `<select>` elements with a custom `CustomSelect` component:
- Dark-themed trigger button matching the application's design system
- `AnimatePresence` fade+scale animation on the dropdown
- Dark option list with a checkmark indicator for the selected value
- Outside-click and Escape-key dismissal
- `aria-selected` attributes for accessibility

### Challenge 7: Sidebar Active Indicator Overflow

**Problem:** The initial sidebar implementation used an absolutely-positioned `motion.div` as a sliding active route indicator. Its position was computed from `getBoundingClientRect()` offsets, but an incorrect `+ 16` offset was added on top of the already-computed relative position. This caused the indicator to extend well beyond the active nav item — a large blue rectangle visible across multiple items.

**Solution:** Removed the floating absolute indicator approach entirely. Active styling is applied directly on the `NavLink` component via Tailwind's `transition-all duration-200` for smooth color transitions. The per-item `motion.div` wrapper still provides staggered entrance animation on page load. This eliminated the positioning calculation complexity while maintaining the same visual quality.

---

## 13. Future Improvements

### Near-Term

| Improvement | Rationale |
|---|---|
| **Adaptive Bitrate Streaming (HLS)** | Transcode videos to multiple quality tiers (360p, 720p, 1080p) and generate `.m3u8` manifests for true ABR playback via `hls.js`. Eliminates the full-blob download approach and enables real seeking without loading the entire file into memory. |
| **Real Sensitivity Analysis Model** | Replace the simulated classifier with AWS Rekognition Video or Google Video Intelligence using the existing `SensitivityAnalysisService` interface. Zero other code changes required. |
| **Admin Management Panel** | User management UI for admins: list all users, change roles, deactivate accounts, view platform-wide statistics. The RBAC infrastructure already supports this. |
| **Video Tags and Collections** | The Video schema already indexes `tags: string[]`. A tagging UI and collection grouping feature would leverage entirely existing infrastructure. |

### Medium-Term

| Improvement | Rationale |
|---|---|
| **Socket.IO Redis Adapter** | Add `@socket.io/redis-adapter` to enable horizontal scaling of the API server. Currently Socket.IO rooms exist in-process; a second API instance cannot see them. |
| **CDN Integration** | Serve S3-stored media via CloudFront with signed URLs rather than proxying through the API server. Removes bandwidth cost from the API and improves global latency. |
| **Audit Log** | Record all significant actions (upload, delete, role change, sensitivity override) in a separate `AuditLog` collection for compliance reporting. |
| **Webhook Notifications** | Allow tenants to register webhook URLs for processing completion events, enabling integration with external systems. |
| **Resumable Uploads (TUS Protocol)** | For very large files (>1GB), implement the TUS resumable upload protocol so network interruptions do not require re-uploading from the start. |

### Long-Term

| Improvement | Rationale |
|---|---|
| **Microservices Decomposition** | Separate the processing worker, streaming service, and auth service into independently deployable units communicating via Redis pub/sub or a message broker. |
| **Multi-Language Transcription** | Integrate OpenAI Whisper or AWS Transcribe to generate subtitles and make video content searchable by spoken word. |
| **Analytics Dashboard** | Track view counts, watch duration, and drop-off points using event sourcing into a time-series store (InfluxDB or TimescaleDB). |
| **Mobile Application** | React Native app sharing type definitions and Zod schemas from a shared `packages/types` workspace. |

---

## 14. How to Run Locally

### Prerequisites

| Requirement | Minimum Version | Notes |
|---|---|---|
| Node.js | 20 LTS | `nvm install 20 && nvm use 20` |
| npm | 10+ | Ships with Node 20 |
| MongoDB | 7.0 | Local install or Docker |
| Redis | 7.0 | Local install or Docker |
| FFmpeg | Any recent | Must be on system PATH |

**Install FFmpeg:**

```bash
# macOS (Homebrew)
brew install ffmpeg

# Ubuntu / Debian
sudo apt update && sudo apt install ffmpeg

# Verify installation
ffmpeg -version
ffprobe -version
```

---

### Option A: Docker Infrastructure + Local Dev Servers (Recommended for Development)

This starts only MongoDB and Redis in Docker while running the backend and frontend with hot reload on your machine.

```bash
# 1. Clone the repository
git clone <repo-url> video-platform
cd video-platform

# 2. Start MongoDB and Redis with Docker
docker compose up mongo redis -d

# 3. Configure and start the backend
cd backend
cp .env.example .env
```

Edit `backend/.env` with these minimum values:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://admin:password@localhost:27017/video_platform?authSource=admin
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
JWT_ACCESS_SECRET=development_access_secret_at_least_64_characters_change_for_production
JWT_REFRESH_SECRET=development_refresh_secret_at_least_64_characters_change_for_production
STORAGE_DRIVER=local
UPLOADS_DIR=./uploads
MAX_FILE_SIZE_MB=500
LOG_LEVEL=debug
```

```bash
npm install
npm run dev
# → Server listening on http://localhost:5000
```

```bash
# 4. Configure and start the frontend (new terminal)
cd ../frontend
cp .env.example .env
# .env contents:
# VITE_API_BASE_URL=http://localhost:5000/api/v1
# VITE_SOCKET_URL=http://localhost:5000
# VITE_MAX_UPLOAD_SIZE_MB=500

npm install
npm run dev
# → Frontend available at http://localhost:5173 (or next available port)
```

---

### Option B: Full Docker Compose Stack

Runs all four services (MongoDB, Redis, backend, frontend via Nginx) in containers.

```bash
# 1. Clone the repository
git clone <repo-url> video-platform
cd video-platform

# 2. Create the root .env file
cat > .env << 'EOF'
MONGO_ROOT_USER=admin
MONGO_ROOT_PASS=localdev123
REDIS_PASSWORD=
JWT_ACCESS_SECRET=development_access_secret_at_least_64_characters_change_for_production
JWT_REFRESH_SECRET=development_refresh_secret_at_least_64_characters_change_for_production
CORS_ORIGINS=http://localhost:80,http://localhost:5173
MAX_FILE_SIZE_MB=500
EOF

# 3. Build and start all services
docker compose up -d --build

# 4. Check service health (wait ~30s for startup)
docker compose ps

# 5. View backend logs
docker compose logs backend -f

# 6. Access the application
# Frontend: http://localhost:80
# Backend API: http://localhost:5000/api/v1
# Health check: http://localhost:5000/health
```

---

### Step-by-Step Verification

After starting both services, verify the full stack is working:

```bash
# 1. Check backend health
curl http://localhost:5000/health
# Expected: {"status":"ok","services":{"database":"connected","redis":"connected"}}

# 2. Register a test account
curl -X POST http://localhost:5000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test@1234","firstName":"Test","lastName":"User"}'
# Expected: {"success":true,"data":{"accessToken":"...","user":{"role":"editor",...}}}

# 3. Verify TypeScript compiles cleanly (backend)
cd backend && npx tsc --noEmit
# Expected: no output, exit code 0

# 4. Verify TypeScript compiles cleanly (frontend)
cd ../frontend && npx tsc --noEmit
# Expected: no output, exit code 0
```

---

### Default Admin Account

To access admin functionality, either register normally and promote via MongoDB, or use the pre-seeded admin credentials:

```
Email:    admin@videovault.dev
Password: Admin@1234
```

If this account does not exist, create it:

```bash
# Register via API
curl -X POST http://localhost:5000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@videovault.dev","password":"Admin@1234","firstName":"Admin","lastName":"User"}'

# Promote to admin via MongoDB
docker exec -it videovault_mongo mongosh video_platform \
  --eval 'db.users.updateOne({email:"admin@videovault.dev"},{$set:{role:"admin"}})'
```

---

### Troubleshooting Common Issues

| Issue | Cause | Fix |
|---|---|---|
| `Server refuses to start: JWT_ACCESS_SECRET too short` | Secret is under 64 characters | Generate: `openssl rand -base64 64` |
| `MongoServerError: Authentication failed` | Wrong MongoDB credentials in MONGODB_URI | Check username/password match MONGO_ROOT_USER/PASS in .env |
| `Redis connection refused` | Redis not running | `docker compose up redis -d` |
| `ffmpeg: command not found` | FFmpeg not installed or not on PATH | `brew install ffmpeg` / `apt install ffmpeg` |
| Upload tab not visible | User has `viewer` role (old account from before the fix) | Update via MongoDB: `db.users.updateOne({email:"..."},{$set:{role:"editor"}})` |
| Video thumbnails show alt text | CORS or auth issue on thumbnail endpoint | Check browser console; ensure VITE_API_BASE_URL matches backend port |

---

## 15. Demo Workflow

This section describes the complete end-to-end user journey through every feature of the platform.

### Step 1: Account Registration

Navigate to `http://localhost:5173/register` (or `http://localhost:80/register` for Docker).

Enter first name, last name, a valid email address, and a password that satisfies the policy: minimum 8 characters, at least one uppercase letter, one lowercase letter, and one digit. Submit the form.

The registration request hits `POST /api/v1/auth/register`. The server hashes the password with bcrypt (12 rounds), generates a UUID tenant ID, creates the user with role `editor`, issues a JWT access token (15-minute lifetime) and a refresh token (7-day lifetime), sets the refresh token as an HttpOnly cookie, and returns the access token and user object in the response body.

The frontend dispatches `setCredentials` to Redux with the user object and access token, then navigates to `/dashboard`. A success toast appears: "Account created successfully!"

### Step 2: Dashboard Overview

The dashboard loads immediately and initiates two parallel API calls:
- `GET /api/v1/videos/stats` — Fetches aggregate counts for total videos, ready-to-stream, safe, and flagged content
- `GET /api/v1/videos?limit=6&sortBy=createdAt&sortOrder=desc` — Fetches the most recent videos

During loading, `StatCardSkeleton` and `VideoCardSkeleton` components render with a shimmer animation, preventing layout shift. With a new account, all stat cards show `0` and the recent videos section shows the empty state with an "Upload your first video" button.

The sidebar shows three navigation items: Dashboard, My Videos, and Upload Video — all three are visible because the account has the `editor` role.

### Step 3: Uploading a Video

Click **Upload Video** in the sidebar. The upload form renders with an animated entrance.

**Drag and drop** a video file onto the drop zone, or click the zone to open the file browser. Supported formats: MP4, WebM, MOV, MKV, AVI. Maximum size: 500MB (configurable).

Client-side validation checks the file's MIME type and size before initiating the request. An invalid file triggers a shake animation on the drop zone and an error message below it.

Fill in a **Title** (required, max 256 characters) and an optional **Description** (max 2048 characters). Click **Upload Video**.

The button shows a spinner and the label changes to "Uploading X%...". An animated progress bar below the button reflects real upload progress via `XMLHttpRequest.upload.onprogress`. On completion, a green success banner appears: "Upload complete! Processing has started." The form resets.

### Step 4: Observing Real-Time Processing

Navigate to **My Videos**. The newly uploaded video card appears immediately with a "Queued" status badge.

Within seconds, the BullMQ worker picks up the processing job. The card's thumbnail area fills with an animated progress bar overlay, and the body shows a `ProcessingPulse` component — an amber pulsing dot with the processing stage label.

As the worker progresses through each stage, the progress bar advances:
- **10%** — Validation
- **30%** — FFprobe probing
- **50%** — Thumbnail extraction
- **60–85%** — Sensitivity analysis
- **100%** — Finalizing

When processing completes, the card transitions smoothly: the progress overlay disappears, the thumbnail image loads (if extraction succeeded), the status badge changes to "Ready" (green), and either a "✓ Safe" or "⚠ Flagged" sensitivity badge appears. No page refresh was needed — this entire sequence was driven by Socket.IO events updating Redux state.

### Step 5: Playing a Video

Click the video card thumbnail or title. The VideoPlayer page loads with an animated fade-in entrance.

The player fetches the video via `fetch()` with an `Authorization: Bearer <token>` header. A dual-ring loading animation is displayed during the fetch. Once the blob is ready, it is assigned as the video element's `src` via an object URL. The native browser video player appears with full controls: play/pause, seek bar, volume, fullscreen, and playback rate.

Below the player, the metadata grid displays: **Duration**, **Resolution**, **Codec**, **Frame Rate** (from FFprobe), **File Size**, **View Count**, **Upload Date**, and **AI Confidence** percentage.

The first play request increments the view count on the server asynchronously.

### Step 6: Filtering and Searching the Library

Return to **My Videos**. The filter bar at the top provides:

- **Search field** — Full-text search across video title, description, and tags. Submit with the Search button or Enter key.
- **All statuses** dropdown — Filter by: All / Ready / Processing / Queued / Failed
- **All content** dropdown — Filter by: All / ✓ Safe / ⚠ Flagged
- **Sort** dropdown — Sort by: Newest first / Oldest first / Title A–Z / Largest first / Most viewed

All three dropdowns are custom-built dark-themed components with animated dropdowns and checkmarks on selected values. Changing any filter applies immediately and resets to page 1.

When total results exceed 12, pagination controls appear at the bottom: ← Previous, page indicator (e.g., "2 / 5"), and Next →.

### Step 7: Deleting a Video

Hover over a video card. A small trash icon appears in the card body header. Click it — the icon does not trigger navigation because it calls `e.stopPropagation()`.

An inline confirmation prompt slides in at the bottom of the card: "Delete permanently?" with **Delete** (red) and **Cancel** buttons. Clicking Delete calls `DELETE /api/v1/videos/:id`. The server removes the Video document and the storage file. The Redux `removeVideo(id)` action removes the card from the list — the UI updates immediately without a page reload or refetch.

### Step 8: Admin Perspective

Log out and log back in with the admin account (`admin@videovault.dev` / `Admin@1234`). The dashboard shows all videos on the platform (the admin's `tenantId` scopes to their own videos in this single-tenant demo).

The admin can delete any video regardless of whether they uploaded it — the `requireOwnerOrAdmin` middleware passes when `req.user.role === 'admin'`. The sidebar navigation is identical to editor view since admin inherits all editor permissions.

---

## Project Structure Reference

```
video-platform/
├── backend/
│   ├── src/
│   │   ├── config/          env.ts, database.ts, redis.ts
│   │   ├── controllers/     AuthController, VideoController, StreamController
│   │   ├── middlewares/     authenticate, authorize, rateLimiter, uploadMiddleware, errorHandler
│   │   ├── models/          User, Video, RefreshToken
│   │   ├── repositories/    UserRepository, VideoRepository, RefreshTokenRepository
│   │   ├── routes/          authRoutes, videoRoutes, streamRoutes
│   │   ├── services/        AuthService, TokenService, VideoService, StreamingService,
│   │   │                    FFmpegService, SensitivityAnalysisService
│   │   ├── sockets/         socketServer.ts
│   │   ├── storage/         LocalStorageDriver, S3StorageDriver, StorageFactory
│   │   ├── types/           index.ts
│   │   ├── utils/           ApiError, ApiResponse, asyncHandler, logger
│   │   ├── validators/      authValidators, videoValidators
│   │   ├── workers/         videoQueue, videoWorker, processors/videoProcessor
│   │   ├── app.ts
│   │   └── server.ts
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/      layout/AppLayout, ui/ (15 shared UI primitives)
│   │   ├── features/        auth/, dashboard/, videos/
│   │   ├── hooks/           useAppDispatch, useReducedMotion, useSocket
│   │   ├── lib/             motion.ts
│   │   ├── routes/          AppRouter, ProtectedRoute
│   │   ├── services/        apiClient.ts
│   │   ├── store/           authSlice, videoSlice
│   │   ├── types/           index.ts
│   │   └── utils/           cn, format, rbac
│   ├── .env.example
│   └── package.json
├── docker/
│   ├── Dockerfile.backend
│   ├── Dockerfile.frontend
│   └── nginx.conf
├── docker-compose.yml
└── README.md
```

---

*Built with Node.js · Express · MongoDB · Redis · BullMQ · Socket.IO · FFmpeg · React 18 · Redux Toolkit · TypeScript · Vite · Tailwind CSS · Framer Motion*
