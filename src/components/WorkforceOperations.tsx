import { useRef, useState, type FormEvent } from 'react';
import { collectionActions, collectionRows } from '../lib/feeCollections';
import { useCrm } from '../lib/crm';

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const indiaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });

function sameDay(value: unknown, day: string) {
  if (!value) return false;
  const date = new Date(String(value));
  return Number.isFinite(date.getTime()) && indiaDay.format(date) === day;
}

export function WorkforceOperations({ openPartner }: { openPartner: (id: string) => void }) {
  const crm = useCrm();
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<string[]>([]);
  const [target, setTarget] = useState<{ leadId: string; reference: string; amount: number } | null>(null);
  const [partners, setPartners] = useState<{ id: string; label: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function readFees() {
    const [fees, transactions] = await Promise.all([crm.fee('snapshot'), crm.feeTransactions('snapshot')]);
    return collectionRows(fees, transactions.rows);
  }

  async function run(event: FormEvent) {
    event.preventDefault();
    const command = query.trim();
    if (!command || lock.current) return;
    lock.current = true;
    setBusy(true);
    setResult([]);
    setTarget(null);
    setPartners([]);
    try {
      if (/partner|पार्टनर|साझेदार/i.test(command)) {
        await crm.refresh();
        const pending = crm.records.filter(record => record.kind === 'partner' && record.data.portalUserId &&
          /^(pending(?: review)?)$/i.test(String(record.data.status)) && !record.data.removedAt);
        setPartners(pending.map(record => ({
          id: record.id,
          label: String(record.data.name || record.data.companyName || 'Partner application'),
        })));
        setResult([pending.length ? 'Review the submitted application and confirm approval in Partners.' : 'No linked partner applications are pending review.']);
        return;
      }
      const rows = await readFees();
      if (/remind|follow[ -]?up|send|भेज|फॉलो|रिमाइंड/i.test(command)) {
        const eligible = rows.filter(row => collectionActions(row, 'ADMIN').reminder && row.email && Number(row.payable) > 0);
        const reference = command.match(/\bAKBS-\d{4}-\d{6}\b/i)?.[0].toUpperCase();
        const matches = eligible.filter(row => row.applicationId === reference);
        if (matches.length === 1) {
          const row = matches[0];
          setTarget({ leadId: row.leadId, reference: row.applicationId, amount: Number(row.payable) });
          setResult(['Review this single payment reminder. The CRM verifies the registered recipient and current fee status before sending.']);
        } else {
          setResult(reference ? ['This reference has no uniquely eligible payment reminder.'] :
            ['Enter one application reference to prepare an email reminder.', ...eligible.slice(0, 10).map(row => String(row.applicationId))]);
        }
        return;
      }
      if (!/update|today|summary|report|fee|payment|आज|अपडेट|फीस|बकाया|रिपोर्ट/i.test(command)) {
        setResult(['Try “आज का अपडेट बताओ”, “Fee follow-up AKBS-2026-000001”, or “Partner approval”.']);
        return;
      }
      const day = indiaDay.format(new Date());
      const verified = rows.filter(row => row.status === 'VERIFIED');
      const verifiedToday = verified.filter(row => sameDay(row.verifiedAt, day));
      const pending = rows.filter(row => row.status === 'PENDING');
      const review = rows.filter(row => ['UNDER_REVIEW', 'PROOF_SUBMITTED', 'PENDING_VERIFICATION'].includes(row.status));
      const sum = (items: typeof rows) => rupees.format(items.reduce((total, row) => total + (Number(row.payable) || 0), 0));
      const newLeads = crm.leads.filter(lead => sameDay(lead.created_at, day));
      const overdue = crm.workflows.filter(work => ['task', 'followup'].includes(work.kind) &&
        !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(work.status) && work.due_at && new Date(work.due_at).getTime() < Date.now());
      setResult([
        `आज सत्यापित फीस (IST) · ${sum(verifiedToday)} · ${verifiedToday.length} payments`,
        `कुल सत्यापित फीस · ${sum(verified)}`,
        `भुगतान बाकी · ${sum(pending)} · ${pending.length} entries`,
        `प्रूफ की जाँच बाकी · ${sum(review)} · ${review.length} entries`,
        `नई leads · ${newLeads.length} | Overdue tasks और follow-ups · ${overdue.length}`,
        ...(verified.some(row => !row.verifiedAt) ? ['Some verified entries have no verification timestamp. Their amounts are included in the total only.'] : []),
      ]);
    } catch {
      setResult(['CRM data is unavailable. Refresh the workspace and try again.']);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function sendReminder() {
    if (!target || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const rows = await readFees();
      const stillEligible = rows.some(row => row.leadId === target.leadId && row.applicationId === target.reference &&
        Number(row.payable) === target.amount && row.email && collectionActions(row, 'ADMIN').reminder);
      if (!stillEligible) {
        setResult(['The payment or application changed. Prepare a fresh reminder.']);
        return;
      }
      const response = await crm.sendFeeReminderEmail(target.leadId);
      setResult([response.emailId ? `Email accepted by the provider for ${target.reference}.` : 'Delivery could not be confirmed. Check the application history before retrying.']);
    } catch (error) {
      setResult([(error as {status?: number}).status === 429 ? 'A recent reminder is already on record.' : 'The reminder could not be confirmed. Check the application history before retrying.']);
    } finally {
      setTarget(null);
      lock.current = false;
      setBusy(false);
    }
  }

  return <section className="pc-card space-y-3 rounded-2xl border border-current/10 p-4">
    <h3 className="font-semibold">Ask AKBS CRM</h3>
    <form onSubmit={run} className="flex flex-wrap gap-2">
      <input className="min-w-48 flex-1 rounded-lg border bg-transparent px-3 py-2" aria-label="Ask AKBS CRM"
        placeholder="आज का अपडेट बताओ" value={query} onChange={event => setQuery(event.target.value)} maxLength={240} />
      <button className="rounded-lg bg-cyan-700 px-4 py-2 text-white disabled:opacity-50" disabled={busy}>Ask CRM</button>
    </form>
    <div role="status" className="space-y-1 text-sm">{result.map(line => <p key={line}>{line}</p>)}</div>
    {target && <div className="flex flex-wrap items-center gap-3 text-sm">
      <span>{target.reference} · {rupees.format(target.amount)}</span>
      <button type="button" className="rounded-lg border px-3 py-2" disabled={busy} onClick={() => void sendReminder()}>Confirm and send fee email</button>
    </div>}
    {partners.map(partner => <button key={partner.id} type="button" className="mr-2 rounded-lg border px-3 py-2 text-sm"
      onClick={() => openPartner(partner.id)}>Review {partner.label}</button>)}
  </section>;
}
