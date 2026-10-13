# AccreditIQ Connect — Current Status & Integration Audit

Date: 2026-10-13  
Author: Lead Systems Engineer  
Status: In Progress — Milestone CH-0

---

## 1. Executive Summary

This document records the exact state of all prerequisite subsystems for **AccreditIQ Connect**, our real-time collaboration, messaging, structured card, and WebRTC audio/video call communication platform for NBA accreditation.

---

## 2. Subsystem Audit

| Component | Repository Location | Existing State | Missing / Delta Needed for Connect |
|---|---|---|---|
| **Auth & Persona Roles** | `src/store/authSlice.ts`, `server/src/routes/auth.js` | **Complete**: Ed25519 asymmetric access JWTs (15 min), HMAC rotating refresh tokens, PBKDF2-SHA512 password hashing. Roles normalized: `director`, `principal`, `coordinator`, `hod`, `faculty`, `platform_admin`. | Add short-lived WebSocket authentication ticket endpoint (`POST /api/connect/ws-ticket`). |
| **Role & Scope Middleware** | `server/src/middleware/authContext.js`, `server/src/services/capabilities.js` | **Complete**: `resolveUserScope` queries `org_nodes`, `org_closure`, and `memberships`. Capability matrix defines `exec.*`, `oversight.*`, `criterion.*`. | Add permission matrix functions: `canMessage(sender, recipient)` and `canMention(sender, recipient, conversation)`. Add capability `connect.*`. |
| **Org Tree & Hierarchy** | `org_nodes`, `org_closure`, `memberships` (in `aiq_core`) | **Complete**: 1 group node, 9 college nodes (JSPM & TSSM), 45 core department nodes (Computer, Civil, ENTC, Electrical, Mechanical). | Auto-provision system channels (`dept_*`, `crit_*`, `leadership_*`) bound to these nodes. |
| **Notifications System** | `src/store/notificationsSlice.ts`, `src/components/layout/TopBar.tsx` | **Partial**: In-memory Redux slice for client-side notifications and TopBar bell popover. | Persistent notification store (`notification_prefs`, `push_subscriptions`), server-side event dispatch, Web Push service worker, and unified Notification Centre. |
| **AI Assistant / Chatbot** | `src/components/layout/AIChatBot.tsx`, `server/src/routes/ai.js` | **Complete**: Floating bottom-right widget with Vapi voice assistant, chat window, and Groq/Mistral backends. | Re-dock into unified **ConnectDock** so Connect and Assistant sit side-by-side without overlapping. Connect AI tasks (`chat_catchup`, `chat_summarize`, `chat_extract_actions`, `voice_stt`). |
| **Evidence Vault & Uploads** | `server/src/routes/vault.js`, `aiq_evidence` | **Complete**: Multi-provider vault (S3 / Backblaze B2 / Supabase), SHA-256 hashing, pgvector chunks, presigned URLs. | Signed upload endpoint for chat attachments and in-chat evidence submission cards. |
| **Audit & Activity Log** | `aiq_ops.activity_log` | **Complete**: Cryptographically hash-chained append-only log (`prev_hash`, `curr_hash`, `sequence_num`). | Log official announcements, legal-hold exports, and sensitive moderation actions. |
| **AI Gateway** | 6-pool architecture (`M1-M3`, `G1-G3`) | **Complete**: Gateway failover, Groq Whisper G1, Groq LLaMA G2/G3, Mistral M1-M3. | Map task names: `voice_stt` (G1), `chat_summarize` (G2), `chat_catchup` (G2), `chat_extract_actions` (G3), `chat_draft_reply` (G2). |
| **RoleGate UI** | `src/components/ui/RoleGate.tsx` | **Complete**: RBAC/capability wrapper for conditionally rendering UI actions. | Gate announcement broadcasts, channel admin actions, and Principal/Director call options. |
| **Real-time Server** | None (Polling/HTTP only) | **Missing**: No WebSocket server currently mounted. | Mount WebSocket server (`ws`) under `/ws/connect` with ticket authentication, per-conversation sequence numbering, heartbeats, and reconnect resume. |
| **Calls & WebRTC SFU** | None | **Missing**: No video or audio calling capability. | Integrate LiveKit server tokens, in-app ringing popup, docked call bar, screen sharing, and audio huddles (`/meet`). |

---

## 3. Invariants & Security Boundaries

1. **No Client Trust**: Recipient permissions, group memberships, and visibility scopes are strictly validated by the Express server and PostgreSQL Row-Level Security (RLS).
2. **Privacy of Direct Messages (DMs)**: DMs are accessible exclusively by the 2 participants. Neither platform admins nor Directors can read private faculty DMs. Access requires formal legal-hold export with dual officer approval.
3. **Immutable Official Announcements**: Announcements broadcast by leadership are immutable, hash-chained in `activity_log`, and tracked with explicit user acknowledgement logs.
4. **Context Integrity**: Every NBA card (Status Check, Evidence Request, Task Request, Approval Request) writes directly to the core database tables (`tasks`, `documents`, `sar_approvals`), ensuring complete synchronization.
