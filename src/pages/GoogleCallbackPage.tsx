import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { setUser, setLoginError } from '@/store/authSlice';
import { API_BASE } from '@/config/api';

export default function GoogleCallbackPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [statusMessage, setStatusMessage] = useState('Verifying your Google Workspace account...');
  const [errorDetails, setErrorDetails] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    async function processGoogleAuth() {
      const searchParams = new URLSearchParams(window.location.search);
      const code = searchParams.get('code');
      const error = searchParams.get('error');

      if (error) {
        const errorDesc = searchParams.get('error_description') || 'Google sign-in was cancelled or denied.';
        dispatch(setLoginError(errorDesc));
        navigate('/login', { replace: true });
        return;
      }

      if (!code) {
        dispatch(setLoginError('No authorization code received from Google.'));
        navigate('/login', { replace: true });
        return;
      }

      try {
        setStatusMessage('Completing secure handshake with AccreditIQ identity provider...');
        const redirectUri = `${window.location.origin}/auth/google/callback`;

        const res = await fetch(`${API_BASE}/api/auth/google/callback`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, redirectUri }),
        });

        const data = await res.json();

        if (isCancelled) return;

        if (!res.ok || !data.success) {
          setErrorDetails(data.error || 'Authentication failed.');
          dispatch(setLoginError(data.error || 'Failed to authenticate with Google.'));
          setTimeout(() => navigate('/login', { replace: true }), 3000);
          return;
        }

        // Check if MFA is required
        if (data.requiresMfa) {
          navigate('/mfa', { state: { challengeToken: data.mfaChallengeToken }, replace: true });
          return;
        }

        // Store access token
        localStorage.setItem('accreditiq_token', data.accessToken);

        const normRole = (data.user.role || '').toLowerCase();
        const isSuperAdmin = normRole === 'director' || normRole === 'platform_admin';

        dispatch(setUser({
          id: data.user.id,
          name: data.user.name,
          email: data.user.email,
          role: data.user.role,
          roleGroup: isSuperAdmin ? 'Super Admin' : 'Faculty Member',
          department: data.user.department,
          institution: data.user.institution,
          tenantId: data.user.tenantId,
          capabilities: data.user.capabilities || [],
          assignedCriteria: data.user.scope?.criteria || ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10'],
          avatarInitials: data.user.name.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase(),
        }));

        // Route by role persona
        if (normRole === 'director' || normRole === 'coordinator' || normRole === 'principal' || normRole === 'hod') {
          navigate('/select-scope', { replace: true });
        } else if (normRole === 'faculty') {
          navigate('/faculty', { replace: true });
        } else if (normRole === 'platform_admin' || normRole === 'admin') {
          navigate('/admin', { replace: true });
        } else {
          navigate('/dashboard', { replace: true });
        }
      } catch (err: any) {
        if (!isCancelled) {
          setErrorDetails(err.message || 'Network error communicating with authentication server.');
          dispatch(setLoginError('Authentication server unreachable.'));
          setTimeout(() => navigate('/login', { replace: true }), 3000);
        }
      }
    }

    processGoogleAuth();

    return () => {
      isCancelled = true;
    };
  }, [dispatch, navigate]);

  return (
    <div style={{
      minHeight: '100vh',
      width: '100vw',
      background: '#0a0a0c',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#fff',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      padding: '20px',
    }}>
      <div style={{
        background: 'rgba(255, 255, 255, 0.05)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '16px',
        padding: '36px 32px',
        maxWidth: '420px',
        width: '100%',
        textAlign: 'center',
        boxShadow: '0 20px 40px rgba(0, 0, 0, 0.5)',
      }}>
        {/* Google / AccreditIQ logo badge */}
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          background: 'rgba(255, 255, 255, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 20px',
          border: '1px solid rgba(255, 255, 255, 0.15)',
        }}>
          <svg width="32" height="32" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
          </svg>
        </div>

        <h3 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 10px', color: '#f3f4f6' }}>
          {errorDetails ? 'Authentication Problem' : 'Signing In'}
        </h3>

        <p style={{ fontSize: '13px', color: errorDetails ? '#f87171' : '#9ca3af', lineHeight: 1.5, margin: '0 0 24px' }}>
          {errorDetails || statusMessage}
        </p>

        {!errorDetails ? (
          <div style={{
            width: '28px',
            height: '28px',
            border: '3px solid rgba(255, 255, 255, 0.2)',
            borderTopColor: '#38bdf8',
            borderRadius: '50%',
            animation: 'spin 0.8s linear infinite',
            margin: '0 auto',
          }} />
        ) : (
          <button
            onClick={() => navigate('/login', { replace: true })}
            style={{
              padding: '8px 18px',
              borderRadius: '8px',
              background: '#38bdf8',
              color: '#000',
              fontWeight: 600,
              border: 'none',
              cursor: 'pointer',
              fontSize: '13px',
            }}
          >
            Back to Login
          </button>
        )}
      </div>

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

