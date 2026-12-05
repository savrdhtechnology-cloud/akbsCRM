import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileSignature, ShieldCheck } from 'lucide-react';
import { SoftQuotationDocument } from './SoftQuotationDocument';
import { SoftQuotation } from './types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://ldffgetuzoeupuhoaubn.supabase.co';
const SUPABASE_ANON = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_KzdI4K0qLXgi3MhA5GXPhg_6f5vB8By';

const rpc = async (name: string, body: Record<string, unknown>) => {
  if (!SUPABASE_URL || !SUPABASE_ANON) {
    throw new Error('This acceptance link is not available on this device yet.');
  }
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON,
      Authorization: `Bearer ${SUPABASE_ANON}`
    },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error('Unable to process quotation request.');
  return res.json();
};

export const SoftQuotationAcceptancePage: React.FC = () => {
  const token = window.location.pathname.split('/').filter(Boolean)[2] || '';
  const [remote, setRemote] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [signature, setSignature] = useState('');

  useEffect(() => {
    rpc('get_soft_quotation_for_acceptance', { p_token: token })
      .then(data => {
        if (data?.error) throw new Error(data.error);
        setRemote(data);
        setName(data?.customer?.customerName || data?.customer?.customer_name || '');
        setEmail(data?.customer?.email || '');
        setMobile(data?.customer?.mobile || '');
      })
      .catch(err => setError(err.message || 'Quotation link is invalid or unavailable.'))
      .finally(() => setLoading(false));
  }, [token]);

  const accept = async () => {
    setError('');
    if (name.trim().length < 2 || signature.trim().length < 2) {
      setError('Customer name and typed signature are required.');
      return;
    }


    try {
      const data = await rpc('accept_soft_quotation', {
        p_token: token,
        p_customer_name: name.trim(),
        p_customer_email: email.trim() || null,
        p_customer_mobile: mobile.trim() || null,
        p_typed_signature: signature.trim()
      });
      if (data?.error) throw new Error(data.error);
      setAccepted(true);
    } catch (err: any) {
      setError(err.message || 'Could not record acceptance.');
    }
  };

  if (loading) return <div className="min-h-screen bg-slate-50 grid place-items-center text-slate-500">Loading quotation…</div>;

  if (!remote?.document) return <main className="p-8 text-slate-700" role="status">
    {error || 'This quotation link is unavailable.'}
  </main>;

  const quotation = remote.document as SoftQuotation;
  const version = quotation.version;

  return (
    <main className="min-h-screen bg-[#ecfeff] p-4 sm:p-8">
      <div className="max-w-[1080px] mx-auto">
        <SoftQuotationDocument quotation={quotation} />
        <section className="mt-5 rounded-2xl border border-cyan-200 bg-white p-6 sm:p-8">
          {error && <div className="mb-5 rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm font-semibold text-rose-700">{error}</div>}

          {accepted ? (
            <div className="py-14 text-center">
              <CheckCircle2 className="w-16 h-16 mx-auto text-emerald-600"/>
              <h2 className="mt-5 text-2xl font-black text-slate-900">Quotation Accepted</h2>
              <p className="mt-2 text-slate-500">Your acceptance has been recorded for Version {version}. AKBS will contact you for the next project/deal workflow.</p>
            </div>
          ) : (
            <>
              <h2 className="text-xl font-bold text-[#071722]">Accept Soft Quotation</h2>
              <div className="mt-6 flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 text-sm text-slate-600">
                <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0"/>
                <p>Acceptance applies only to the quotation number and version shown above. It does not overwrite any previous issued version and does not convert this preliminary estimate into a final commercial contract.</p>
              </div>

              <div className="mt-7 space-y-4">
                <Field label="Customer Name" value={name} onChange={setName}/>
                <Field label="Email" value={email} onChange={setEmail}/>
                <Field label="Mobile" value={mobile} onChange={setMobile}/>
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">Typed Signature / Full Name *</span>
                  <div className="mt-1 relative">
                    <FileSignature className="absolute left-3 top-3 w-5 h-5 text-slate-400"/>
                    <input value={signature} onChange={e=>setSignature(e.target.value)} placeholder="Type your full name as signature" className="w-full h-12 pl-11 pr-3 border border-slate-300 rounded-xl font-display text-lg italic"/>
                  </div>
                </label>
                <button onClick={accept} className="w-full h-12 rounded-xl bg-[#071722] hover:bg-cyan-900 text-white font-black">Accept Quotation</button>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
};

const Field:React.FC<{label:string;value:string;onChange:(v:string)=>void}> = ({label,value,onChange}) => (
  <label className="block"><span className="text-xs font-bold text-slate-600">{label}</span><input value={value} onChange={e=>onChange(e.target.value)} className="mt-1 w-full h-11 px-3 border border-slate-300 rounded-xl"/></label>
);
