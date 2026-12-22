import React, { useState } from "react";
import { Eye, EyeOff, ShieldCheck, ArrowRight, Users, ClipboardList, ChartNoAxesCombined } from "lucide-react";
import { AkbsLogo } from "./AkbsLogo";


type Mode = "login" | "signup" | "forgot";

type StaffUser = {
  name: string;
  must_change_password: boolean;
};

type Props = {
  user: StaffUser | null;
  busy: boolean;
  error: string;
  onLogin: (login: string, password: string, rememberThisMac?: boolean) => Promise<void>;
  onPasswordChange: (currentPassword: string, newPassword: string) => Promise<void>;
  onSignupRequest: (data: {
    name: string;
    phone: string;
    email: string;
    department: string;
    role: string;
  }) => Promise<void>;
  onResetRequest: (data: {
    login: string;
    email: string;
    phone: string;
  }) => Promise<void>;
};

export function AuthPortal({
  user,
  busy,
  error,
  onLogin,
  onPasswordChange,
  onSignupRequest,
  onResetRequest,
}: Props) {
  const [mode, setMode] = useState<Mode>("login");
  const [notice, setNotice] = useState("");
  const [showPassword,setShowPassword]=useState(false);
  const [attempted,setAttempted]=useState(false);
  const visibleError=error && (attempted || !/^please sign in\.?$/i.test(error.trim())) ? error : "";

  const switchMode = (next: Mode) => {
    setNotice("");
    setMode(next);
    setShowPassword(false);
    setAttempted(false);
  };

  return (
    <div className="crm-login akbs-auth-v3 akbs-auth-v4 akbs-auth-unified">
      <div className="crm-login-shell"><div className="akbs-auth-ambient" aria-hidden="true"/>
        <section
          className="crm-login-visual"
          aria-label="AKBS CRM overview"

        >
          <div className="crm-login-brand"><AkbsLogo size="lg" /></div>
          <div className="akbs-auth-visual-bottom">
            <div className="crm-login-visual-copy">
              <span className="crm-login-kicker"><i/> POULTRY BUSINESS WORKSPACE</span>
              <h2>Better connected.<br/><span>Built for growth.</span></h2>
              <p>Manage your poultry projects, customer relationships and daily operations in one secure workspace.</p>
            </div>
            <div className="akbs-auth-feature-row">
              <span><Users size={15}/> Customers</span><span><ClipboardList size={15}/> Projects</span><span><ChartNoAxesCombined size={15}/> Operations</span>
            </div>
            <div className="akbs-auth-visual-caption">AKBS POULTRY FARMING <span>Healthy Birds · Better Tomorrow</span></div>
          </div>
        </section>

        <section className="crm-login-panel" aria-label="Staff account access">
          <div className="akbs-auth-panel-top"><span><ShieldCheck size={15}/> STAFF WORKSPACE</span><span>AKBS CRM</span></div>
          <div className="crm-login-card">
            <div className="crm-login-mobile-brand"><AkbsLogo size="md" /></div>

            {user ? (
              <form
                key={user ? "password-change" : mode} className="crm-auth-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAttempted(true);
                  const f = new FormData(e.currentTarget);
                  await onPasswordChange(
                    String(f.get("current") || ""),
                    String(f.get("password") || ""),
                  );
                }}
              >
                <div className="crm-login-heading">
                  <span className="crm-eyebrow">SECURE ACCOUNT SETUP</span>
                  <h1>Set your new password</h1>
                  <p>Replace your temporary password before accessing the CRM.</p>
                </div>
                <div className="crm-login-fields">
                  <label><span>Current password</span><input name="current" type="password" required autoComplete="current-password" placeholder="Enter temporary password" /></label>
                  <label><span>New password</span><input name="password" type="password" required minLength={12} maxLength={72} autoComplete="new-password" placeholder="Create a secure new password" /></label>
                </div>
                {visibleError && <p role="alert" className="crm-error">{visibleError}</p>}
                <button className="primary crm-login-submit" disabled={busy}>{busy ? "Please wait…" : "Save password & continue →"}</button>
              </form>
            ) : mode === "login" ? (
              <form
                key={user ? "password-change" : mode} className="crm-auth-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAttempted(true);
                  setNotice("");
                  const f = new FormData(e.currentTarget);
                  await onLogin(
                    String(f.get("login") || ""),
                    String(f.get("password") || ""),
                    f.get("remember_this_mac") === "on",
                  );
                }}
              >
                <div className="crm-login-heading">
                  <span className="crm-eyebrow">ACCOUNT ACCESS</span>
                  <h1>Sign in</h1>
                  <p>Welcome back to your AKBS workspace.</p>
                </div>

                <div className="crm-login-fields">
                  <label><span>Email / Login ID</span><input name="login" required autoComplete="username" type="text" placeholder="Enter your email or login ID" /></label>
                  <label><span>Password</span><div className="akbs-password-field"><input name="password" required type={showPassword?"text":"password"} minLength={1} maxLength={72} autoComplete="current-password" placeholder="Enter your password" /><button type="button" aria-label={showPassword?"Hide password":"Show password"} aria-pressed={showPassword} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>
                </div>

                <div className="crm-auth-row" style={{flexWrap:"wrap",gap:"8px"}}>
                  {typeof navigator !== "undefined" && /Macintosh/.test(navigator.userAgent) && /Chrome\//.test(navigator.userAgent) && !/Mobile|Edg\//.test(navigator.userAgent) && <label style={{display:"flex",alignItems:"center",gap:"6px",fontSize:"12px",cursor:"pointer"}} title="For the AKBS administrator on a private Mac only. Up to 30 days; logout and password changes still revoke access."><input name="remember_this_mac" type="checkbox" style={{width:"16px",height:"16px",minHeight:0,margin:0,flexShrink:0}}/> Keep me signed in on this Mac</label>}
                  <button type="button" className="crm-text-action" onClick={() => switchMode("forgot")}>Forgot password?</button>
                </div>

                {visibleError && <p role="alert" className="crm-error">{visibleError}</p>}
                {notice && <p role="status" className="crm-success">{notice}</p>}

                <button className="primary crm-login-submit" disabled={busy}>{busy ? "Signing in…" : <><span>Sign in securely</span><ArrowRight size={17}/></>}</button>

                <div className="crm-login-divider"><span>New staff member?</span></div>
                <button type="button" className="crm-signup-link" onClick={() => switchMode("signup")}>Request staff access</button>

                <div className="crm-login-footer-note">
                  New accounts require administrator approval.
                </div>
              </form>
            ) : mode === "signup" ? (
              <form
                key={user ? "password-change" : mode} className="crm-auth-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAttempted(true);
                  setNotice("");
                  const form = e.currentTarget;
                  const f = new FormData(form);
                  await onSignupRequest({
                    name: String(f.get("name") || ""),
                    phone: String(f.get("phone") || ""),
                    email: String(f.get("email") || ""),
                    department: String(f.get("department") || ""),
                    role: String(f.get("role") || ""),
                  });
                  setNotice("Sign-up request submitted. An AKBS administrator must approve and create your staff login before you can access the CRM.");
                  form.reset();
                }}
              >
                <div className="crm-login-heading">
                  <span className="crm-eyebrow">NEW STAFF ACCESS</span>
                  <h1>Request an account</h1>
                  <p>Submit your details. Creating this request does not give immediate CRM access.</p>
                </div>

                <div className="crm-login-fields crm-signup-grid">
                  <label><span>Full Name</span><input name="name" required type="text" placeholder="Enter full name" /></label>
                  <label><span>Mobile Number</span><input name="phone" required type="tel" placeholder="+91" /></label>
                  <label className="crm-span-2"><span>Official Email</span><input name="email" required type="email" placeholder="name@akbspoultry.com" /></label>
                  <label><span>Department</span><input name="department" required type="text" placeholder="Sales / Finance / Operations" /></label>
                  <label>
                    <span>Requested Role</span>
                    <select name="role" required defaultValue="">
                      <option value="" disabled>Select role</option>
                      <option value="EMPLOYEE">Employee</option>
                      <option value="MANAGER">Manager</option>
                      <option value="FINANCE">Finance</option>
                    </select>
                  </label>
                </div>

                {visibleError && <p role="alert" className="crm-error">{visibleError}</p>}
                {notice && <p role="status" className="crm-success">{notice}</p>}

                <button className="primary crm-login-submit" disabled={busy}>{busy ? "Submitting…" : "Submit sign-up request →"}</button>
                <button type="button" className="crm-back-login" onClick={() => switchMode("login")}>← Already registered? Back to login</button>
              </form>
            ) : (
              <form
                key={user ? "password-change" : mode} className="crm-auth-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAttempted(true);
                  setNotice("");
                  const form = e.currentTarget;
                  const f = new FormData(form);
                  await onResetRequest({
                    login: String(f.get("login") || ""),
                    email: String(f.get("email") || ""),
                    phone: String(f.get("phone") || ""),
                  });
                  setNotice("Password reset request submitted. AKBS admin will verify your account and help reset your access.");
                  form.reset();
                }}
              >
                <div className="crm-login-heading">
                  <span className="crm-eyebrow">ACCOUNT RECOVERY</span>
                  <h1>Forgot password?</h1>
                  <p>Send a verified reset request. Your CRM password is not changed until AKBS admin confirms your account.</p>
                </div>

                <div className="crm-login-fields">
                  <label><span>Email / Login ID</span><input name="login" required type="text" placeholder="Enter registered login ID" /></label>
                  <label><span>Registered Email</span><input name="email" required type="email" placeholder="Enter registered email" /></label>
                  <label><span>Registered Mobile Number</span><input name="phone" required type="tel" placeholder="+91" /></label>
                </div>

                {visibleError && <p role="alert" className="crm-error">{visibleError}</p>}
                {notice && <p role="status" className="crm-success">{notice}</p>}

                <button className="primary crm-login-submit" disabled={busy}>{busy ? "Submitting…" : "Request password reset →"}</button>
                <button type="button" className="crm-back-login" onClick={() => switchMode("login")}>← Back to login</button>
              </form>
            )}


          </div>
          <div className="akbs-auth-panel-bottom"><ShieldCheck size={14}/> Authorized staff access only <span>·</span> AKBS Poultry Farming</div>
        </section>
      </div>
    </div>
  );
}
