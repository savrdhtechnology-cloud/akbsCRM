import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useCrm } from '../lib/crm';
import { secureRequest } from '../lib/secureRequest';

export function DeleteAccountButton({ id, name }: { id: string; name: string }) {
  const crm = useCrm();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (crm.user.role !== 'ADMIN' || crm.user.id === id) return null;

  async function removeAccount() {
    if (!window.confirm(`Delete the account for ${name}? This permanently revokes its login and signs it out. Business records are retained.`)) return;
    setBusy(true);
    setError('');
    try {
      await secureRequest('akbs_delete_portal_account', { p_user_id: id });
      await crm.refresh().catch(() => setError('Account deleted. Refresh the page to update the list.'));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not delete account.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" disabled={busy} onClick={removeAccount}
        className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 px-2.5 py-1.5 text-xs font-semibold text-rose-700">
        <Trash2 size={14} /> {busy ? 'Deleting…' : 'Delete Account'}
      </button>
      {error && <p role="alert" className="mt-1 text-xs text-rose-700">{error}</p>}
    </div>
  );
}
