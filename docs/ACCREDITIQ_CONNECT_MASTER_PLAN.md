# AccreditIQ Connect — Master Implementation Plan
**Unified Real-Time Messaging, Structured Accreditation Cards, WebRTC Calls & Governance**

---

## 1. Executive Vision & Core Philosophy

**AccreditIQ Connect** eliminates the reliance on fragmented, non-compliant external channels (WhatsApp, phone calls, unrecorded Zoom/Google Meet, unorganized emails) for NBA accreditation work. 

It establishes an institutional, server-enforced, real-time communication nervous system across all tiers of leadership:
- **Top-Down & Cross-Tier**: Direct communication from the **Director** to any individual faculty member across all 9 colleges, down to departmental coordinators.
- **Accreditation-Native Context**: Every chat, voice note, or meeting can be anchored to the exact Criterion (C1–C9), sub-criterion, task, event, or evidence file it pertains to.
- **Zero-Friction Pop-up**: A non-intrusive launcher docked in the bottom-right corner of every screen that smoothly expands into chat without disrupting the user's ongoing work.
- **Built-In Audio & Video**: Native LiveKit-powered calling, channel huddles, and recorded IQAC/DAB meetings with automatic AI minutes and action-item generation.

---

## 2. Server-Enforced Permission Matrix (`canMessage` & `canMention`)

Client-side role checks are treated strictly as display hints. The Express server and PostgreSQL Row-Level Security (RLS) enforce communication boundaries:

```mermaid
graph TD
    DIR[Director (Group-Wide)] -->|All 9 Colleges & 45 Depts| ALL[Anyone in Group]
    PRIN[Principal (College-Wide)] -->|Own College + Director| COL_P[College Members & Director]
    COORD[Coordinator (College-Wide)] -->|Own College + Director| COL_C[College Members & Director]
    HOD[HOD (Dept-Wide)] -->|Own Dept + Principal + Coord + Director| DEPT_H[Dept + Leadership]
    FAC[Faculty (Ground Level)] -->|Own HOD + Coord + Principal + Dept/Crit Peers| PEERS[Peers & Dept Leadership]
    FAC -.->|Reply Only| DIR
    ADMIN[Platform Admin] -->|Account Notices Only| USERS[Users (No Academic Access)]
```

### Permission Matrix Specifications
1. **Director**:
   - May start a Direct Message (DM) or Group with **anyone in the entire trust** (all 9 colleges, 45 departments).
   - May broadcast official Announcements group-wide or scoped to specific colleges/departments.
   - May `@mention` anyone in the trust.
2. **Principal & Coordinator**:
   - May message anyone within their **own college**, plus the Director.
   - May broadcast announcements within their own college.
   - May `@mention` anyone within their own college.
3. **Head of Department (HOD)**:
   - May message anyone in their **own department**, their college's Principal & Coordinator, and the Director.
   - May broadcast announcements to their own department.
4. **Faculty**:
   - May message their own HOD, Coordinator, Principal, peers in their department, and co-assignees on the same Criterion.
   - May message the Director **only in reply** to a message initiated by the Director.
5. **Universal Reply Rule**: A user may **always reply** to any user who has messaged them.
6. **Platform Admin**: Strictly limited to system service notices; **hard-blocked by PostgreSQL RLS from reading private conversations or academic discussions**.

---

## 3. Architecture & Tech Stack Additions

```
┌────────────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React 18 + Vite)                      │
│  ┌───────────────────────┐  ┌────────────────────────────────────────┐ │
│  │ ConnectDock Launcher  │  │ Full-Page (/messages) Three-Pane View  │ │
│  │  - Connect Messenger  │  │  - Conversation List & Filters          │ │
│  │  - AI Assistant       │  │  - Active Message Stream + Composer    │ │
│  │  - Unified Bell Centre│  │  - Details: Members, Files, Context    │ │
│  └───────────────────────┘  └────────────────────────────────────────┘ │
└────────────────────────────────────▲───────────────────────────────────┘
                                     │ WebSocket & REST
┌────────────────────────────────────▼───────────────────────────────────┐
│                    BACKEND (Node.js Express + ws)                      │
│  ┌─────────────────────────┐  ┌──────────────────────────────────────┐ │
│  │  REST API (/api/connect)│  │ WebSocket Server (/ws/connect)       │ │
│  │   - Zod Validation      │  │   - Ticket-based Auth                │ │
│  │   - Idempotent Send     │  │   - Monotonic Sequence Numbers (seq) │ │
│  │   - Permission Matrix   │  │   - Reconnect Resume (lastEventId)   │ │
│  └─────────────────────────┘  └──────────────────────────────────────┘ │
│  ┌─────────────────────────┐  ┌──────────────────────────────────────┐ │
│  │ LiveKit WebRTC SFU      │  │ AI Gateway (6-Pool Failover)         │ │
│  │   - Short-lived Tokens  │  │   - G1: Whisper Voice/Call STT       │ │
│  │   - Ringing & Huddles   │  │   - G2: Catchup & Summaries          │ │
│  │   - Screen Share & PiP  │  │   - G3: Task/Action Extraction       │ │
│  └─────────────────────────┘  └──────────────────────────────────────┘ │
└────────────────────────────────────▲───────────────────────────────────┘
                                     │ SQL + RLS
┌────────────────────────────────────▼───────────────────────────────────┐
│               5 NEON POSTGRES DATABASES & OBJECT STORAGE               │
│  ┌──────────────────────┐ ┌──────────────────────┐ ┌─────────────────┐ │
│  │ aiq_core (Tenancy,   │ │ aiq_ops (Activity Log│ │ Object Storage  │ │
│  │  Conversations, RLS) │ │  Hash-Chained Audit) │ │  (Vault / S3)   │ │
│  └──────────────────────┘ └──────────────────────┘ └─────────────────┘ │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Workstream Breakdown (CH-0 through CH-11)

### Workstream CH-0: Verification & Permission Engine
- Audit dependencies and add `ws`, `zod`, `livekit-server-sdk`, `livekit-client`.
- Implement `canMessage(sender, recipient)` and `canMention(sender, recipient, conversation)`.
- Implement capability definitions: `connect.message`, `connect.announcement.group`, `connect.call`, `connect.legal_hold`.
- Verify database connectivity across Neon pools.

### Workstream CH-1: Database Schema & REST Layer
- Provision tables in `aiq_core` with PostgreSQL RLS:
  - `conversations` (direct, private group, department channel, criterion channel, event channel, leadership channel, announcement)
  - `conversation_members` (roles, last_read_seq, last_delivered_seq, muted_until)
  - `messages` (monotonic sequence `seq`, client_msg_id idempotency, priority, attachments, context jsonb)
  - `message_edits`, `message_reactions`, `message_pins`, `saved_messages`, `message_reports`
  - `announcements` & `announcement_acks` (acknowledgement tracking)
  - `request_cards` & `polls` / `poll_votes`
- Provision system channels automatically:
  - Department channels (`dept_{dept_id}`)
  - Criterion channels (`crit_{dept_id}_{c1..c9}`)
  - Leadership channels (`leadership_{college_id}`)
- Mount Zod-validated REST endpoints under `/api/connect`.

### Workstream CH-2: Real-Time WebSocket Core (`server/src/realtime/`)
- Mount `/ws/connect` with short-lived ticket authentication.
- Establish per-conversation monotonic sequence numbers (`seq`).
- Implement delivery and read receipts (`receipt`), typing indicators, and presence tracking (`online`, `away`, `dnd`, `offline`).
- Implement idempotent sending with `client_msg_id`.
- Implement reconnect resume via `lastEventId` with gap detection (`resume.ok` vs `resume.gap`).
- Postgres `LISTEN/NOTIFY` fan-out for multi-instance readiness.

### Workstream CH-3: UI Shell — Bottom-Right Dock & Full Page
- **ConnectDock Component**: Unified floating dock in bottom-right corner housing both **Connect** and **Assistant** buttons.
- **Compact Panel**: 380 × 560 px responsive sheet with tabs:
  - *Chats* (DMs & groups)
  - *Channels* (Criterion, Dept, Leadership)
  - *@Mentions* (Direct alerts)
  - *Announcements* (Needs-acknowledgement counter)
  - *Requests* (Structured action cards)
- **Full-Page `/messages` View**: Three-pane responsive view with filter drawer, active message timeline, and right metadata panel.
- Keyboard navigation: `Ctrl+K` quick switcher, `Ctrl+Shift+M` toggle pop-up, `Esc` dismiss.

### Workstream CH-4: NBA Context Linking & Mentions
- `@` mention auto-complete scoped strictly by permission.
- `#` context auto-complete referencing Criteria (C1–C9), Tasks, Events, and Evidence files.
- Visual Context Card embedded in messages with clickable deep links.
- 1-click **Message** actions embedded throughout the existing platform:
  - Executive Dashboard faculty rows
  - Criterion Card workspaces
  - Task item rows
  - Evidence vault files

### Workstream CH-5: Structured Cards & Leadership Announcements
- **Status Check Card**: Leadership prompt with 1-tap responses (`On track`, `Need help`, `Blocked`).
- **Evidence Request Card**: In-chat upload directly attaching documents to the criterion in the vault.
- **Task Request Card**: Direct task assignment accepting/declining within the stream.
- **Approval Request Card**: Inline approve/return actions for authorized reviewers.
- **Announcement Composer**: Leadership broadcast with recipient count preview, mandatory acknowledgement deadlines, and live **Acknowledgement Tracker** with "Remind non-responders".

### Workstream CH-6: Unified Notification Centre & Web Push
- TopBar notification bell integration into unified Notification Centre.
- Web Push Service Worker for desktop/mobile notifications.
- Email digest fallback for urgent announcements unread after threshold.
- User privacy settings: Quiet Hours, Do-Not-Disturb timers, per-channel mute.

### Workstream CH-7: Chat Power Features
- Inline thread reply chains with counter badges.
- Emoji reactions (`message_reactions`).
- 15-minute edit window with history audit; tombstone deletes.
- Message pinning and starred/saved messages.
- Scheduled message sends.
- Audio voice notes with automatic Groq Whisper transcription (Pool G1).
- Slash commands (`/task`, `/remind`, `/status`, `/poll`, `/meet`, `/summarize`).

### Workstream CH-8: AI Collaboration Features (AI Gateway)
- `chat_catchup`: "What did I miss?" summary grouped by Criterion.
- `chat_summarize`: Digest long channel discussions with source message citations.
- `chat_extract_actions`: Propose tasks, owners, and deadlines (requires human confirmation before creation).
- `chat_draft_reply`: Executive reply suggestions.
- Multi-lingual translation (English, Marathi, Hindi).
- `@AccreditIQ` in-chat bot for natural-language accreditation status queries.

### Workstream CH-9: Native Audio/Video Calling (LiveKit WebRTC)
- 1-to-1 audio and video calls initiated directly from DMs.
- Instant channel audio huddles (`/meet`).
- Scheduled committee meetings (DAB, IQAC, Pre-visit mocks) with in-app room links.
- In-call controls: Screen sharing, mute, camera toggle, low-bandwidth mode.
- Docked Picture-in-Picture (PiP) call bar allowing users to navigate AccreditIQ while talking.
- Consented meeting recording and live captions.
- AI meeting minutes: Automatic drafting of decisions and actionable tasks.

### Workstream CH-10: Governance, Retention & Leader Insights
- Configurable tenant retention policies and automatic expiration purges.
- Legal-hold export with dual-officer approval and hash-chained audit logging.
- Communication Health Dashboard widget for Director & Principal:
  - Unacknowledged announcements
  - Average request response times
  - Overdue evidence requests
  - Zero surveillance of private message bodies

### Workstream CH-11: Performance, Accessibility & Acceptance
- WCAG 2.1 AA accessibility audit (keyboard traps, ARIA roles, color contrast).
- Mobile layout optimizations and installable PWA support.
- Automated k6 load tests: 500 concurrent WebSocket connections, p95 fan-out < 300ms.
- Full verification of all 10 manual acceptance scenarios.

---

## 5. Execution Rules & Quality Gates

1. **Local Commits Only**: Follow Conventional Commits format (`CH-0: ...`, `CH-1: ...`). **Never run `git push`** until explicitly commanded.
2. **Deterministic Security**: Zero mock fixtures in production paths; strict RLS tenant isolation.
3. **Step-by-Step Reporting**: Provide detailed progress report after each workstream before commencing the next.
