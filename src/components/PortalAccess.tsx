import { secureRequest } from '../lib/secureRequest';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Handshake, LockKeyhole, Mail, ShieldCheck, Sprout } from 'lucide-react';
import { AkbsLogo } from './AkbsLogo';

const URL = import.meta.env.VITE_SUPABASE_URL || 'https://ldffgetuzoeupuhoaubn.supabase.co';
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_KzdI4K0qLXgi3MhA5GXPhg_6f5vB8By';
const SESSION_KEY = 'akbs.portal.custom.emailotp.v1';

type Snapshot = {
  enrolled: boolean;
  profile: { name: string; email: string };
  applications: any[];
  submittedId?: string;
};

type PortalContextValue = Snapshot & {
  rpc: (action: string, data?: Record<string, unknown>) => Promise<Snapshot>;
  refresh: () => Promise<Snapshot>;
  timeline: (leadId: string) => Promise<any>;
  loadDraft: () => Promise<any>;
  saveDraft: (requestId: string, form: Record<string, unknown>, currentStage: number) => Promise<any>;
  deleteDraft: (requestId: string) => Promise<any>;
  sendPaymentReceipt: (applicationId: string) => Promise<any>;
  submitPaymentProof: (applicationId: string, reference: string, file?: { name: string; type: string; data: string } | null) => Promise<any>;
  getFeeConfig: () => Promise<any>;
  getCheckoutAvailability: () => Promise<{enabled:boolean;basePaise?:number;gstPaise?:number;gstPercent?:number;totalPaise?:number}>;
  createCheckout: (applicationId:string,feeAccepted:boolean,paymentDeclarationAccepted:boolean) => Promise<{url:string;statusOnly:boolean}>;
  signOut: () => Promise<void>;
};

const PortalContext = createContext<PortalContextValue | null>(null);

export function usePortal() {
  const context = useContext(PortalContext);
  if (!context) throw new Error('Portal access is required.');
  return context;
}

async function rpcCall(fn: string, body: Record<string, unknown>) {
  return secureRequest(fn, body);
}

export function PortalAccess({ kind, children }: { kind: 'customer' | 'partner'; children: React.ReactNode }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [checking, setChecking] = useState(true);
  const [sessionToken, setSessionToken] = useState('');
  const [mode, setMode] = useState<'login' | 'signup' | 'enroll'>('login');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [name, setName] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const partner = kind === 'partner';
  const title = partner ? 'Partner' : 'Customer';

  async function loadDraft() {
    if (!sessionToken) throw new Error('Verify your email OTP first.');
    return rpcCall('akbs_portal_draft_load', {
      p_kind: kind,
      p_session_token: sessionToken
    });
  }

  async function saveDraft(requestId: string, form: Record<string, unknown>, currentStage: number) {
    if (!sessionToken) throw new Error('Verify your email OTP first.');
    return rpcCall('akbs_portal_draft_save', {
      p_kind: kind,
      p_session_token: sessionToken,
      p_request_id: requestId,
      p_form: form,
      p_current_stage: currentStage
    });
  }

  async function deleteDraft(requestId: string) {
    if (!sessionToken) throw new Error('Verify your email OTP first.');
    return rpcCall('akbs_portal_draft_delete', {
      p_kind: kind,
      p_session_token: sessionToken,
      p_request_id: requestId
    });
  }

  async function sendPaymentReceipt(applicationId: string) {
    if (!sessionToken) throw new Error('Verify your email OTP first.');
    return secureRequest('akbs-customer-payment-receipt', { sessionToken, applicationId });
  }

  async function submitPaymentProof(applicationId: string, reference: string, file?: { name: string; type: string; data: string } | null) {
    if (!sessionToken) throw new Error('Verify your email OTP first.');
    return secureRequest('akbs-customer-payment-proof', { sessionToken, applicationId, reference, file: file || null });
  }
  async function getCheckoutAvailability() {
    return secureRequest('akbs_savrdh_checkout', {action:'ready'});
  }
  async function createCheckout(applicationId:string, feeAccepted:boolean, paymentDeclarationAccepted:boolean) {
    return secureRequest('akbs_savrdh_checkout',{action:'create',applicationId,feeAccepted,paymentDeclarationAccepted});
  }
  async function getFeeConfig() {
    return rpcCall('akbs_fee_public_config', {});
  }


  async function timeline(leadId: string) {
    if (!sessionToken) throw new Error('Verify your email OTP first.');
    return rpcCall('akbs_portal_timeline', {
      p_kind: kind,
      p_session_token: sessionToken,
      p_lead_id: leadId
    });
  }

  async function portalRpc(action: string, data: Record<string, unknown> = {}) {
    if (!sessionToken) throw new Error('Verify your email OTP first.');
    const result: Snapshot = await rpcCall('akbs_portal_custom', {
      p_action: action,
      p_kind: kind,
      p_session_token: sessionToken,
      p_data: data
    });
    setSnapshot(result);
    return result;
  }

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const parsed = { kind, token: 'cookie' };
        const result: Snapshot = await rpcCall('akbs_portal_custom', {
          p_action: 'snapshot',
          p_kind: kind,
          p_session_token: parsed.token,
          p_data: {}
        });
        if (!active) return;
        setSessionToken('cookie');
        setEmail(result.profile?.email || '');
        setSnapshot(result);
        if (!result.enrolled) setMode('enroll');
      } catch {
        sessionStorage.removeItem(SESSION_KEY);
        if (active) {
          setSessionToken('');
          setSnapshot(null);
        }
      } finally {
        if (active) setChecking(false);
      }
    }
    void restore();
    return () => { active = false; };
  }, [kind]);

  useEffect(() => {
    if (!sessionToken || !snapshot?.enrolled) return;

    let stopped = false;
    let inFlight = false;

    const sync = async () => {
      if (stopped || inFlight || document.visibilityState !== 'visible') return;
      inFlight = true;
      try {
        const current: Snapshot = await rpcCall('akbs_portal_custom', {
          p_action: 'snapshot',
          p_kind: kind,
          p_session_token: sessionToken,
          p_data: {}
        });
        if (!stopped) setSnapshot(current);
      } catch (error: any) {
        if (!stopped && [401,403].includes(error.status)) { setSessionToken(''); setSnapshot(null); setMode('login'); }
      } finally {
        inFlight = false;
      }
    };

    const timer = window.setInterval(() => void sync(), 2000);
    const onFocus = () => void sync();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void sync();
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [sessionToken, snapshot?.enrolled, kind]);

  async function sendOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const normalized = email.trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(normalized)) throw new Error('Please enter a valid email address.');

      await rpcCall('akbs_portal_otp_send', {
        p_kind: kind,
        p_intent: mode === 'signup' ? 'signup' : 'login',
        p_email: normalized
      });

      setOtp('');
      setOtpSent(true);
      setNotice('If your account is eligible, an OTP will arrive shortly. New users should choose Create account.');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (!/^\d{6}$/.test(otp.trim())) throw new Error('Enter the 6-digit OTP.');

      const result = await rpcCall('akbs_portal_otp_verify', {
        p_kind: kind,
        p_intent: mode === 'signup' ? 'signup' : 'login',
        p_email: email.trim().toLowerCase(),
        p_code: otp.trim()
      });

      if (!result?.authenticated) throw new Error('Unable to create verified session.');

      const token = 'cookie';
      setSessionToken(token);

      const current: Snapshot = await rpcCall('akbs_portal_custom', {
        p_action: 'snapshot',
        p_kind: kind,
        p_session_token: token,
        p_data: {}
      });
      setSnapshot(current);
      setOtpSent(false);
      setOtp('');

      if (!current.enrolled) {
        setMode('enroll');
        setName(current.profile?.name || '');
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function enrollPortal(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (!sessionToken) throw new Error('Verify your email OTP first.');
      if (!name.trim()) throw new Error('Please enter your full name.');
      if (!consent) throw new Error('Please accept the consent to continue.');

      const result = await portalRpc('enroll', { name: name.trim(), consent: true });
      setSnapshot(result);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      if (sessionToken) {
        await rpcCall('akbs_portal_custom', {
          p_action: 'logout',
          p_kind: kind,
          p_session_token: sessionToken,
          p_data: {}
        });
      }
    } catch {
    } finally {
      sessionStorage.removeItem(SESSION_KEY);
      setSessionToken('');
      setSnapshot(null);
      setMode('login');
      setEmail('');
      setOtp('');
      setOtpSent(false);
      setBusy(false);
    }
  }

  if (checking) {
    return <div className="akbs-portal-access min-h-screen grid place-items-center"><div role="status" className="akbs-access-muted font-medium">Checking your secure account…</div></div>;
  }

  if (sessionToken && snapshot?.enrolled) {
    return (
      <PortalContext.Provider value={{ ...snapshot, rpc: portalRpc, refresh: () => portalRpc('snapshot'), timeline, loadDraft, saveDraft, deleteDraft, sendPaymentReceipt, submitPaymentProof, getFeeConfig, getCheckoutAvailability, createCheckout, signOut }}>
        <div className="akbs-self-service">
          {error && <p role="alert" className="bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
          {children}
        </div>
      </PortalContext.Provider>
    );
  }

  const enroll = mode === 'enroll' && !!sessionToken;

  return (
    <div className="akbs-portal-access akbs-access-modern min-h-screen flex flex-col">
      <header className="akbs-access-top">
        <a href="https://www.akbspoultry.com/" className="akbs-access-logo" aria-label="AKBS Poultry Farming website"><AkbsLogo theme="light" size="sm" showTagline={false} /></a>
        <a href="https://www.akbspoultry.com/" className="akbs-access-link akbs-access-back"><ArrowLeft size={16}/> Back to website</a>
      </header>

      <main className="akbs-access-layout">
        <section className="akbs-access-hero akbs-access-visual">
          <img src="/images/akbs/farm-sunset.webp" alt="AKBS poultry farm" className="akbs-access-photo"/>
          <div className="akbs-access-shade"/>
          <div className="akbs-access-story">
            <div className="akbs-access-story-label">{partner ? <Handshake size={18}/> : <Sprout size={18}/>} AKBS {title} Portal</div>
            <h1>{partner ? 'Grow your business with AKBS.' : 'Your poultry project starts here.'}</h1>
            <p>{partner ? 'Submit your partnership application and follow its progress in one secure place.' : 'Apply for your poultry project, submit documents and track your application in one secure place.'}</p>
            <div className="akbs-access-features">
              <span><CheckCircle2 size={17}/> {partner ? 'Partner registration' : 'Project application'}</span>
              <span><CheckCircle2 size={17}/> Application tracking</span>
              <span><ShieldCheck size={17}/> Secure email access</span>
            </div>
          </div>
        </section>

        <section className="akbs-access-panel akbs-access-formside" aria-label={title + ' account access'}>
          <div className="akbs-access-forminner">
          <div className="akbs-access-step" aria-label="Email verification progress">
            <span data-current={!otpSent && !enroll}><span className="akbs-access-step-number">{otpSent || enroll ? <CheckCircle2 size={15}/> : '1'}</span> Email</span>
            <span className="akbs-access-step-line" aria-hidden="true"/>
            <span data-current={otpSent && !enroll}><span className="akbs-access-step-number">{enroll ? <CheckCircle2 size={15}/> : '2'}</span> Verify</span>
            <span className="akbs-access-step-line" aria-hidden="true"/>
            <span data-current={enroll}><span className="akbs-access-step-number">3</span> Access</span>
          </div>
          <div className="akbs-access-heading">
            <div className="akbs-access-icon w-11 h-11 rounded-xl grid place-items-center">{enroll ? <ShieldCheck size={21}/> : <LockKeyhole size={21}/>}</div>
            <div>
              <p className="akbs-access-accent text-xs font-bold tracking-widest uppercase">{title} portal</p>
              <h2 className="text-3xl font-bold tracking-tight">{enroll ? `Complete ${title.toLowerCase()} signup` : otpSent ? 'Verify your email' : mode === 'signup' ? 'Create your account' : 'Welcome back'}</h2>
            </div>
          </div>
          <p className="akbs-access-muted mt-3 text-sm leading-relaxed">{enroll ? 'Your email is verified. Enter your name to finish setting up your account.' : otpSent ? `Enter the 6-digit OTP sent to ${email}.` : mode === 'signup' ? 'Verify your email to create your AKBS account.' : 'Enter your registered email to sign in with a one-time code.'}</p>

          {!enroll && !otpSent && (
            <div className="akbs-access-tabs flex p-1 rounded-xl mt-5" role="group" aria-label="Account type">
              <button type="button" onClick={() => { setMode('login'); setError(''); setNotice(''); }} aria-pressed={mode==='login'} className="flex-1 py-2.5 rounded-lg text-sm font-semibold">Existing {title}</button>
              <button type="button" onClick={() => { setMode('signup'); setError(''); setNotice(''); }} aria-pressed={mode==='signup'} className="flex-1 py-2.5 rounded-lg text-sm font-semibold">New {title}</button>
            </div>
          )}

          {enroll ? (
            <form onSubmit={enrollPortal} className="space-y-4 mt-5">
              <label className="block text-sm font-medium">Verified email<input readOnly value={email} className="mt-2 w-full rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900"/></label>
              <label className="block text-sm font-medium">Full name<input required minLength={2} maxLength={200} value={name} onChange={e=>setName(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none " placeholder="Your full name"/></label>
              <label className="akbs-access-muted flex items-start gap-2 text-xs"><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)} className="mt-1 accent-emerald-800"/>I agree to create an AKBS {kind} account and allow AKBS to manage my applications.</label>
              {error && <p role="alert" className="akbs-access-error border p-3 rounded-xl text-sm">{error}</p>}
              <button disabled={busy} className="akbs-access-submit w-full font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2">{busy?'Please wait…':'Complete signup & continue'}<ArrowRight size={17}/></button>
            </form>
          ) : !otpSent ? (
            <form onSubmit={sendOtp} className="space-y-4 mt-5">
              <label className="block text-sm font-medium">Email address<div className="relative mt-2"><Mail size={17} className="akbs-access-muted absolute left-4 top-1/2 -translate-y-1/2"/><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white pl-11 pr-4 py-3 outline-none " placeholder="you@example.com"/></div></label>
              {error && <p role="alert" className="akbs-access-error border p-3 rounded-xl text-sm">{error}</p>}
              {notice && <p role="status" className="akbs-access-notice p-3 rounded-xl text-sm">{notice}</p>}
              <button disabled={busy} className="akbs-access-submit w-full font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2">{busy?'Sending OTP…':'Send email OTP'}<ArrowRight size={17}/></button>
            </form>
          ) : (
            <form onSubmit={verifyOtp} className="space-y-4 mt-5">
              <label className="block text-sm font-medium">6-digit OTP<input inputMode="numeric" required maxLength={6} value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,6))} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-center text-xl tracking-[0.4em] font-mono outline-none " placeholder="••••••"/></label>
              {error && <p role="alert" className="akbs-access-error border p-3 rounded-xl text-sm">{error}</p>}
              {notice && <p role="status" className="akbs-access-notice p-3 rounded-xl text-sm">{notice}</p>}
              <button disabled={busy || otp.length!==6} className="akbs-access-submit w-full font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2">{busy?'Verifying…':'Verify OTP & continue'}<ArrowRight size={17}/></button>
              <div className="flex items-center justify-between text-sm">
                <button type="button" onClick={() => { setOtpSent(false); setOtp(''); setError(''); setNotice(''); }} className="akbs-access-link font-medium">Change email</button>
                <button type="button" disabled={busy} onClick={() => void sendOtp()} className="akbs-access-link font-semibold">Resend OTP</button>
              </div>
            </form>
          )}

          <p className="akbs-access-footer mt-6 pt-4 border-t flex gap-2 justify-center text-xs"><ShieldCheck size={16}/> Your account is protected by email verification.</p>
          {!enroll && !otpSent && <p className="akbs-access-help akbs-access-muted text-sm text-center">Just have a question? <a href="https://www.akbspoultry.com/#contact" className="akbs-access-link font-semibold">Send an inquiry</a></p>}
          </div>
        </section>
      </main>
    </div>
  );
}
