/**
 * AccreditIQ Connect — Client-Side WebSocket Manager
 * 
 * Manages:
 * - Handshake ticket retrieval and WebSocket connection
 * - Automatic reconnect with exponential backoff
 * - Event dispatching to Redux slice and TanStack Query
 * - Message sending, typing updates, read receipts, and presence updates
 */

import { store } from '@/store';
import {
  setUserPresence,
  setTyping,
  setIncomingCall,
} from '@/store/connectSlice';

class ConnectSocketService {
  private ws: WebSocket | null = null;
  private reconnectTimeout: any = null;
  private heartbeatInterval: any = null;
  private isConnecting: boolean = false;
  private lastEventId: string | null = null;
  private listeners: Set<(event: any) => void> = new Set();

  public subscribe(listener: (event: any) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public async connect() {
    if (this.ws?.readyState === WebSocket.OPEN || this.isConnecting) return;
    this.isConnecting = true;

    try {
      // 1. Fetch short-lived ticket from REST endpoint
      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
      if (!token) {
        this.isConnecting = false;
        return;
      }

      const res = await fetch('/api/connect/ticket', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        this.isConnecting = false;
        this.scheduleReconnect();
        return;
      }

      const { ticket } = await res.json();
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.hostname === 'localhost' ? 'localhost:3001' : window.location.host;
      const wsUrl = `${protocol}//${host}/ws/connect?ticket=${ticket}`;

      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.isConnecting = false;
        // Resume session if lastEventId exists
        if (this.lastEventId) {
          this.send({ type: 'resume', lastEventId: this.lastEventId });
        }

        // Heartbeat ping every 25s
        if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
        this.heartbeatInterval = setInterval(() => {
          this.send({ type: 'ping' });
        }, 25000);
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleInboundEvent(data);
        } catch (err) {
          console.warn('WS message parsing error:', err);
        }
      };

      this.ws.onclose = () => {
        this.isConnecting = false;
        if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
        this.scheduleReconnect();
      };

      this.ws.onerror = (err) => {
        console.warn('WS connection error:', err);
        this.ws?.close();
      };
    } catch (err) {
      this.isConnecting = false;
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout);
    this.reconnectTimeout = setTimeout(() => {
      this.connect();
    }, 3000);
  }

  private handleInboundEvent(data: any) {
    if (data.eventId) {
      this.lastEventId = data.eventId;
    }

    // Dispatch to registered listener components
    for (const listener of this.listeners) {
      listener(data);
    }

    // Global Redux handling
    switch (data.type) {
      case 'typing':
        store.dispatch(
          setTyping({
            conversationId: data.conversationId,
            userName: data.userName || 'Someone',
            isTyping: data.isTyping,
          })
        );
        break;

      case 'presence':
        store.dispatch(
          setUserPresence({
            userId: data.userId,
            status: data.status,
          })
        );
        break;

      case 'call.ring':
        store.dispatch(
          setIncomingCall({
            callId: data.callId,
            callerId: data.callerId,
            callerName: data.callerName,
            callerRole: data.callerRole,
            conversationId: data.conversationId,
            kind: data.kind || 'call',
            livekitRoom: data.livekitRoom,
          })
        );
        break;
    }
  }

  public send(payload: any) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public sendMessage(conversationId: string, body: string, options: any = {}) {
    this.send({
      type: 'message.send',
      conversationId,
      body,
      ...options,
    });
  }

  public sendTyping(conversationId: string, isTyping: boolean) {
    this.send({
      type: 'typing',
      conversationId,
      isTyping,
    });
  }

  public sendRead(conversationId: string, seq: number) {
    this.send({
      type: 'read',
      conversationId,
      seq,
    });
  }

  public setPresence(status: 'online' | 'away' | 'dnd' | 'offline') {
    this.send({
      type: 'presence.set',
      status,
    });
  }

  public disconnect() {
    if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
    if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout);
    this.ws?.close();
    this.ws = null;
  }
}

export const connectSocket = new ConnectSocketService();
