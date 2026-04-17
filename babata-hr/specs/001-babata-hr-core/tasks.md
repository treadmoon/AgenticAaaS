# BabataHR Tasks - AI Conversational UI Implementation

## Overview
This document tracks all tasks for implementing AI Conversational UI, inspired by featureAIHR's intent-driven approach.

---

## Phase 1: Foundation (T073-T078)

### T073: Install AI SDK Dependencies
**Status:** completed
**Priority:** P0
- Install `ai` package (Vercel AI SDK)
- Install `@ai-sdk/openai` provider
- Install `react-markdown` for markdown rendering
- Update package.json and regenerate lockfile
- **Verification:** `pnpm build` succeeds without errors

### T074: Create Backend /api/chat Route
**Status:** completed
**Priority:** P0
- Create `src/api/routes/chat.ts`
- Implement POST /api/chat endpoint
- Accept `{ messages: Message[], userId: string }`
- Return streaming response with AI-generated content
- Integrate with existing intent/actor services for context
- Add route to `src/api/index.ts`
- **Verification:** curl test returns valid streaming response

### T075: Create ChatInput Component
**Status:** completed
**Priority:** P0
- Create `frontend/src/components/chat/ChatInput.tsx`
- Text input with placeholder "Ask me anything..."
- Voice input button (microphone icon)
- Attachment button (for screenshots/files)
- Submit on Enter, shift+Enter for newline
- Send button with loading state
- **Verification:** Component renders and handles input correctly

### T076: Create ChatMessage Component
**Status:** completed
**Priority:** P0
- Create `frontend/src/components/chat/ChatMessage.tsx`
- Support user messages (right-aligned, accent bg)
- Support AI messages (left-aligned, card style)
- Support markdown rendering in AI responses
- Support tool cards rendering within messages
- Timestamp display
- **Verification:** All message types render correctly

### T077: Create HomeContent Component
**Status:** completed
**Priority:** P0
- Create `frontend/src/components/HomeContent.tsx`
- Role-based greeting message
- Quick action buttons grid (Request Leave, Check Attendance, etc.)
- Recent activity feed
- Role-specific content:
  - Employee: Leave, Attendance, IT Support
  - Manager: Team Overview, Pending Approvals
  - HR: Workforce Analytics, Policy Updates
  - IT Admin: System Health, Access Requests
- **Verification:** Different roles see different content

### T078: Create ChatProvider Context
**Status:** completed
**Priority:** P0
- Create `frontend/src/contexts/ChatContext.tsx`
- Manage chat messages state
- Handle streaming AI responses
- Provide `sendMessage()` function
- Manage loading/error states
- Persist chat history to localStorage
- **Verification:** Chat context provides all required functions
- **Note:** State management integrated into HomeContent directly

---

## Phase 2: Multi-Modal Tool Cards (T079-T082)

### T079: Create ToolCard Component
**Status:** completed
**Priority:** P1
- Create `frontend/src/components/chat/ToolCard.tsx`
- Card with title, description, icon
- Action buttons (View, Execute, Dismiss)
- Loading state during execution
- Success/error feedback animation
- Support different tool types:
  - FormToolCard (with input fields)
  - ActionToolCard (one-click actions)
  - InfoToolCard (read-only information)
- **Verification:** ToolCard renders with all states

### T080: Create QuickActionBar Component
**Status:** completed
**Priority:** P1
- Create `frontend/src/components/chat/QuickActionBar.tsx`
- Horizontal scrollable bar
- Quick action chips/buttons
- Click to send predefined query
- Animated entry/exit
- **Verification:** Quick actions appear and work

### T081: Create NotificationPanel Component
**Status:** completed
**Priority:** P1
- Create `frontend/src/components/chat/NotificationPanel.tsx`
- Slide-in panel from right
- Notification list with timestamps
- Mark as read/unread
- Filter by type (info, warning, action_required)
- Close button and backdrop
- **Verification:** Panel opens/closes, notifications display

### T082: Create FeedbackModal Component
**Status:** completed
**Priority:** P1
- Create `frontend/src/components/chat/FeedbackModal.tsx`
- Modal dialog for AI response feedback
- Star rating (1-5)
- Optional text comment
- Submit/Cancel buttons
- Success animation on submit
- **Verification:** Modal opens, submits feedback correctly

---

## Phase 3: Backend AI Integration (T083-T088)

### T083: Create /api/chat-history Route
**Status:** completed
**Priority:** P1
- Create `src/api/routes/chat-history.ts`
- GET endpoint to fetch user's chat history
- POST endpoint to save new chat sessions
- Store in database with userId, messages, createdAt
- **Verification:** Chat history persists across sessions

### T084: Create /api/notifications Route
**Status:** completed
**Priority:** P1
- Create `src/api/routes/notifications.ts`
- GET endpoint for user notifications
- POST to mark notifications as read
- Integration with intent system for action items
- **Verification:** Notifications appear and can be marked read

### T085: Create /api/feedback Route
**Status:** completed
**Priority:** P1
- Create `src/api/routes/feedback.ts`
- POST endpoint for AI feedback
- Store rating, comment, messageId, userId
- **Verification:** Feedback submissions persist

### T086: Implement Intent Detection in AI Responses
**Status:** completed
**Priority:** P1
- Update chat service to detect intents from messages
- Parse user queries into structured intent objects
- Link detected intents to available tool cards
- Return tool card suggestions in AI response
- **Verification:** "I want to apply for leave" shows leave request card

### T087: Implement Streaming Response
**Status:** completed
**Priority:** P1
- Update /api/chat to support streaming
- Use Vercel AI SDK streaming
- Send Server-Sent Events to frontend
- Frontend displays streaming text
- **Verification:** AI response appears word by word

### T088: Create AI Service Layer
**Status:** completed
**Priority:** P1
- Create `src/services/ai.service.ts`
- Abstract AI provider (OpenAI compatible)
- System prompt with role-based instructions
- Context injection (user info, recent intents)
- Tool execution handlers
- **Verification:** AI responses are contextually appropriate

---

## Phase 4: Chat Session Management (T089-T092)

### T089: Implement Chat History Persistence
**Status:** completed
**Priority:** P2
- Save chat sessions to database
- Load previous sessions on login
- Session list sidebar
- Resume previous conversation
- **Verification:** Past conversations are saved and restored

### T090: Implement Chat Search
**Status:** completed
**Priority:** P2
- Search through chat history
- Filter by date, type, content
- Highlight matching terms
- **Verification:** Search returns relevant results

### T091: Implement Chat Export
**Status:** completed
**Priority:** P2
- Export chat as PDF
- Export as Markdown
- Include tool card outputs in export
- **Verification:** Export files are valid and complete

### T092: Create Chat Settings
**Status:** completed
**Priority:** P2
- Theme toggle (light/dark/system)
- Notification preferences
- AI personality settings
- Language preference
- **Verification:** Settings persist and apply correctly

---

## Phase 5: Polish (T093-T098)

### T093: Implement Animations
**Status:** completed
**Priority:** P2
- Framer Motion integration
- Message appear animations
- Tool card entry/exit animations
- Smooth transitions between states
- **Verification:** Animations are smooth and purposeful

### T094: Implement Responsive Design
**Status:** completed
**Priority:** P2
- Mobile-first responsive layout
- Tablet adaptation
- Collapsible sidebar on mobile
- Touch-friendly interactions
- **Verification:** Works well on 320px, 768px, 1024px, 1440px

### T095: Add Accessibility Features
**Status:** completed
**Priority:** P2
- ARIA labels on all interactive elements
- Keyboard navigation support
- Focus management
- Screen reader announcements
- **Verification:** Passes axe-core accessibility scan

### T096: Add Error Handling & Fallbacks
**Status:** completed
**Priority:** P2
- Network error recovery
- AI timeout handling
- Fallback responses
- Retry mechanisms
- **Verification:** Graceful degradation on errors

### T097: Add Loading States
**Status:** completed
**Priority:** P2
- Skeleton loaders for initial load
- Typing indicator for AI
- Progress indicators for tool execution
- Optimistic updates where appropriate
- **Verification:** Loading states appear correctly

### T098: Implement Chat Empty State
**Status:** completed
**Priority:** P2
- Friendly empty state illustration
- Suggested first questions
- Quick start guide
- **Verification:** Empty state displays when no messages

---

## Phase 6: Navigation Integration (T099-T102)

### T099: Create ChatSidebar Component
**Status:** completed
**Priority:** P1
- Create `frontend/src/components/chat/ChatSidebar.tsx`
- Session list with titles/dates
- New chat button
- Search within sessions
- Collapse/expand toggle
- **Verification:** Sidebar shows all sessions correctly

### T100: Integrate Chat into Main Layout
**Status:** completed
**Priority:** P1
- Update `frontend/src/components/Layout.tsx`
- Add chat as main content area (replaces dashboard)
- Sidebar navigation with chat sessions
- Top bar with user menu and notifications
- **Verification:** Chat interface is the primary view

### T101: Create Mobile Navigation
**Status:** completed
**Priority:** P2
- Mobile bottom navigation bar
- Chat, Home, Notifications, Profile tabs
- Swipe gestures for chat sidebar
- **Verification:** Mobile navigation works smoothly

### T102: Final Integration & Testing
**Status:** completed
**Priority:** P0
- End-to-end test of chat flow
- Performance testing (load time, streaming)
- Cross-browser testing
- Final bug fixes
- **Verification:** All features work together seamlessly

---

## Success Criteria

1. User lands on `/` and sees AI chat interface
2. Role-based greeting appears based on user role
3. User can type natural language queries
4. AI responds with streaming text
5. Tool cards render for:
   - Leave requests
   - Attendance queries
   - IT support tickets
   - Policy questions
6. User can execute actions via tool cards
7. Chat history persists across sessions
8. Notifications appear for pending approvals
9. Mobile experience is smooth
10. All tests pass

---

## Dependencies

- React 18 + Vite + TypeScript
- Vercel AI SDK (`ai` package)
- Framer Motion for animations
- react-i18next for localization
- Existing babataHR backend APIs
