import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { setUser, setLoginError, clearLoginError, selectLoginError } from '@/store/authSlice';
import { API_BASE } from '@/config/api';
import './LoginPage.css';

// ── Mic permission modal shown before login ───────────────────
function MicPermissionModal({ onGrant, onSkip }: { onGrant: () => void; onSkip: () => void }) {
  const [requesting, setRequesting] = useState(false);

  async function requestMic() {
    setRequesting(true);
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
      localStorage.setItem('accreditiq_mic_granted', '1');
      onGrant();
    } catch {
      onSkip(); // denied — continue without voice
    } finally {
      setRequesting(false);
    }
  }

  return (
    <div style={{
      position:'fixed', inset:0, zIndex:9999,
      background:'rgba(0,0,0,0.55)', backdropFilter:'blur(6px)',
      display:'flex', alignItems:'center', justifyContent:'center',
    }}>
      <div style={{
        width:360, borderRadius:24, overflow:'hidden',
        background:'white',
        boxShadow:'0 20px 60px rgba(0,0,0,0.25)',
        animation:'geminiCardIn 0.4s cubic-bezier(0.34,1.56,0.64,1)',
      }}>
        {/* Rainbow top */}
        <div style={{ height:4, background:'linear-gradient(90deg,#6366f1,#8b5cf6,#ec4899,#f59e0b,#10b981,#3b82f6)', backgroundSize:'200% 100%', animation:'geminiBarSlide 2s linear infinite' }} />

        <div style={{ padding:'24px 24px 20px', display:'flex', flexDirection:'column', alignItems:'center', gap:16, textAlign:'center' }}>
          {/* Robot */}
          <div style={{ width:72, height:72, borderRadius:20, background:'linear-gradient(135deg,#4F46E5,#7C3AED)', display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 8px 24px rgba(79,70,229,0.4)', animation:'geminiRobotBob 2s ease-in-out infinite' }}>
            <img src="/chatbot-icon.png" alt="AccreditIQ" style={{ width:58, height:58, borderRadius:14, objectFit:'cover' }} />
          </div>

          <div>
            <div style={{ fontSize:18, fontWeight:800, color:'#1e1b4b', marginBottom:6 }}>Enable Voice Assistant</div>
            <div style={{ fontSize:13, color:'#6B7280', lineHeight:1.6 }}>
              AccreditIQ can listen for <strong style={{color:'#4F46E5'}}>"Hey AccreditIQ"</strong> while you work on the dashboard, so you can get instant AI help hands-free.
            </div>
          </div>

          <div style={{ display:'flex', gap:8, width:'100%' }}>
            <button onClick={onSkip}
              style={{ flex:1, padding:'10px 0', borderRadius:12, border:'1.5px solid rgba(99,102,241,0.25)', background:'transparent', color:'#6B7280', fontSize:13, fontWeight:600, cursor:'pointer' }}>
              Skip for now
            </button>
            <button onClick={requestMic} disabled={requesting}
              style={{ flex:2, padding:'10px 0', borderRadius:12, border:'none', background:'linear-gradient(135deg,#4F46E5,#7C3AED)', color:'white', fontSize:13, fontWeight:700, cursor:'pointer', boxShadow:'0 4px 12px rgba(79,70,229,0.35)', display:'flex', alignItems:'center', justifyContent:'center', gap:6 }}>
              {requesting
                ? <span style={{ width:14, height:14, border:'2px solid rgba(255,255,255,0.4)', borderTopColor:'white', borderRadius:'50%', display:'inline-block', animation:'spin 0.8s linear infinite' }} />
                : <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 2a3 3 0 00-3 3v7a3 3 0 006 0V5a3 3 0 00-3-3z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 10v2a7 7 0 01-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22" strokeWidth={2.5}/></svg>
              }
              Allow Microphone
            </button>
          </div>
          <div style={{ fontSize:10, color:'#9CA3AF' }}>Your voice is processed locally. No audio is stored.</div>
        </div>
      </div>

      <style>{`
        @keyframes geminiCardIn { from{opacity:0;transform:translateY(20px) scale(0.95)} to{opacity:1;transform:translateY(0) scale(1)} }
        @keyframes geminiBarSlide { 0%{background-position:0% 0} 100%{background-position:200% 0} }
        @keyframes geminiRobotBob { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-5px)} }
        @keyframes spin { to{transform:rotate(360deg)} }
      `}</style>
    </div>
  );
}

export default function LoginPage({ onBack }: { onBack?: () => void } = {}) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const loginError = useSelector(selectLoginError);
  const [lightLevel, setLightLevel] = useState('10');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showMicModal, setShowMicModal] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const handleGoogleLogin = async () => {
    try {
      setIsGoogleLoading(true);
      dispatch(clearLoginError());
      const redirectUri = `${window.location.origin}/auth/google/callback`;
      const res = await fetch(`${API_BASE}/api/auth/google/url?redirect_uri=${encodeURIComponent(redirectUri)}`);
      const data = await res.json();
      if (data.success && data.url) {
        window.location.href = data.url;
      } else {
        dispatch(setLoginError(data.error || 'Failed to initiate Google Single Sign-On.'));
      }
    } catch {
      dispatch(setLoginError('Unable to connect to Google authentication service.'));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    dispatch(clearLoginError());
    if (!identifier.trim() || !password) {
      dispatch(setLoginError('Please enter both Login ID / Email and password.'));
      return;
    }
    setIsSubmitting(true);

    try {
      // Real backend authentication
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          loginId: identifier.trim(),
          email: identifier.trim(),
          password,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success) {
        // 1. Forced Password Change Check
        if (data.mustChangePassword) {
          localStorage.setItem('accreditiq_temp_token', data.tempToken);
          navigate('/first-login');
          return;
        }

        // 2. MFA Setup / Challenge Check
        if (data.requiresMfa) {
          localStorage.setItem('accreditiq_mfa_token', data.mfaChallengeToken);
          navigate('/mfa');
          return;
        }

        if (data.mustSetupMfa) {
          localStorage.setItem('accreditiq_temp_token', data.mfaSetupToken);
          navigate('/first-login');
          return;
        }

        // 3. Full Token Issuance
        if (data.accessToken && data.user) {
          localStorage.setItem('accreditiq_token', data.accessToken);
          const normRole = (data.user.role || '').toLowerCase();
          const isSuperAdmin = ['admin', 'platform_admin', 'director', 'coordinator', 'principal', 'hod'].includes(normRole);

          dispatch(setUser({
            id: data.user.id,
            loginId: data.user.loginId,
            name: data.user.name,
            email: data.user.email,
            password: '',
            role: data.user.role,
            roleGroup: isSuperAdmin ? 'Super Admin' : 'Faculty Member',
            department: data.user.department,
            institution: data.user.institution,
            tenantId: data.user.tenantId,
            capabilities: data.user.capabilities || [],
            assignedCriteria: data.user.scope?.criteria || ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10'],
            avatarInitials: data.user.name.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase(),
          }));

          // Route by persona
          if (normRole === 'director' || normRole === 'coordinator' || normRole === 'principal' || normRole === 'hod') {
            navigate('/select-scope');
          } else if (normRole === 'faculty') {
            navigate('/faculty');
          } else if (normRole === 'platform_admin' || normRole === 'admin') {
            navigate('/admin');
          } else {
            navigate('/dashboard');
          }
          return;
        }

        dispatch(setLoginError(data.error || 'Invalid credentials.'));
      } else {
        dispatch(setLoginError(data.error || 'Invalid Login ID, Email, or Password.'));
      }
    } catch {
      dispatch(setLoginError(`Unable to connect to authentication server (${API_BASE}). Please ensure the backend server is running.`));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-page-wrapper" data-light={lightLevel}>
      {/* Mic permission modal — shown once before login */}
      {showMicModal && (
        <MicPermissionModal
          onGrant={() => setShowMicModal(false)}
          onSkip={() => { localStorage.setItem('accreditiq_mic_skipped', '1'); setShowMicModal(false); }}
        />
      )}
      {/* Slider form above lamp */}
      <form className="slider-form" onSubmit={(e) => e.preventDefault()}>
        <div className="icon sun">
          <div className="ray"></div>
          <div className="ray"></div>
          <div className="ray"></div>
          <div className="ray"></div>
          <div className="ray"></div>
          <div className="ray"></div>
          <div className="ray"></div>
          <div className="ray"></div>
        </div>
        <input
          type="range"
          value={lightLevel}
          min="0"
          max="10"
          onChange={(e) => setLightLevel(e.target.value)}
        />
      </form>

      {/* Lamp in the center */}
      <div className="lamp-wrapper">
        <div className="lamp-rope"></div>
        <div className="lamp">
          <div className="lamp-part -top">
            <div className="lamp-part -top-part"></div>
            <div className="lamp-part -top-part right"></div>
          </div>
          <div className="lamp-part -body"></div>
          <div className="lamp-part -body right"></div>
          <div className="lamp-part -bottom"></div>
          <div className="blub"></div>
        </div>
        <div className="wall-light-shadow"></div>
      </div>

      {/* Login form below lamp */}
      <div className="login-form">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#38bdf8',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              marginBottom: 10,
              padding: 0,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            ← Back to Landing Page
          </button>
        )}
        <h2>Welcome</h2>
        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label htmlFor="login-email">Login ID or Email:</label>
            <input
              type="text"
              id="login-email"
              name="identifier"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. director, principal, or email"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="login-password">Password:</label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                id="login-password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ paddingRight: '40px' }}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '10px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '16px',
                  padding: '2px',
                  lineHeight: 1,
                  opacity: 0.8,
                }}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? '🙈' : '👁️'}
              </button>
            </div>
          </div>
          {loginError && (
            <div className="login-error">{loginError}</div>
          )}
          <button type="submit" className="login-btn" disabled={isSubmitting || isGoogleLoading} style={{ opacity: isSubmitting ? 0.7 : 1, cursor: isSubmitting ? 'not-allowed' : 'pointer' }}>
            {isSubmitting ? 'Logging in...' : 'Login'}
          </button>

          <div className="login-divider">or continue with</div>

          <button
            type="button"
            className="google-sso-btn"
            onClick={handleGoogleLogin}
            disabled={isSubmitting || isGoogleLoading}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            <span>{isGoogleLoading ? 'Connecting...' : 'Sign in with Google'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
