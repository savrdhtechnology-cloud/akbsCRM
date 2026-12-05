import React, { useState } from 'react';
import {
  ShieldCheck,
  Users,
  Briefcase,
  Handshake,
  Lock,
  Key,
  CheckCircle2,
  AlertTriangle,
  Layers,
  ArrowRight,
  Sparkles,
  Settings,
  Plus,
  Eye,
  Sliders,
  Check,
  Link
} from 'lucide-react';
import { PortalRole, PortalUser } from '../../types';
import { DeleteAccountButton } from '../DeleteAccountButton';
import { useCrm } from '../../lib/crm';
import { secureRequest } from '../../lib/secureRequest';

const groups = [
  { label: 'Employees & Managers', roles: ['employee', 'manager', 'finance'] },
  { label: 'Customers', roles: ['customer'] },
  { label: 'Partners', roles: ['partner'] },
  { label: 'Administrators', roles: ['admin'] },
];

const CRM_LOGIN_URL = 'https://crm.akbspoultry.com/';

interface AdminControlViewProps {
  currentRole: PortalRole;
  onSelectRole: (role: PortalRole) => void;
  portalUsers: PortalUser[];
  onOpenSection: (section: any) => void;
}

export const AdminControlView: React.FC<AdminControlViewProps> = ({
  currentRole,
  onSelectRole,
  portalUsers,
  onOpenSection
}) => {
  const crm = useCrm();
  const [group, setGroup] = useState(groups[0]);
  const [query, setQuery] = useState('');
  const users = portalUsers.filter(user => group.roles.includes(user.role) &&
    `${user.name} ${user.email}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((first, second) => first.name.localeCompare(second.name));
  const [target, setTarget] = useState<PortalUser | null>(null);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');

  const copyLoginLink = async () => {
    try {
      await navigator.clipboard.writeText(CRM_LOGIN_URL);
      setNotice('CRM login link copied. Share it privately with the staff member.');
    } catch {
      setNotice(`Copy this CRM login link: ${CRM_LOGIN_URL}`);
    }
  };

  const sendTemporaryPassword = async () => {
    if (!target || sending) return;
    setSending(true);
    setNotice('');
    try {
      await secureRequest('akbs_staff_login_issue', { p_user_id: target.id });
      setNotice(`Login email queued for ${target.email}. The employee must change the temporary password on first sign-in.`);
      setTarget(null);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not queue the login email.');
    } finally {
      setSending(false);
    }
  };

  const portalCards = [
    {
      role: 'admin' as PortalRole,
      title: 'Super Admin Portal',
      tag: 'Full Master Control',
      badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      icon: <ShieldCheck className="w-5 h-5 text-emerald-700" />,
      desc: 'Complete read, write, financial approvals, mandi rates, user access, and system configuration.',
      metrics: 'All 14 Modules • Full DB Access • Master Overrides',
      navTarget: 'dashboard'
    },
    {
      role: 'manager' as PortalRole,
      title: 'Operations Manager Portal',
      tag: 'Branch & Team Head',
      badgeColor: 'bg-amber-100 text-amber-800 border-amber-300',
      icon: <Briefcase className="w-5 h-5 text-amber-700" />,
      desc: 'DPR authorizations, lead re-allocation, supervisor audit checks, and regional targets.',
      metrics: 'Pending Approvals • Lead Assignment • Farm Feasibility',
      navTarget: 'manager-portal'
    },
    {
      role: 'employee' as PortalRole,
      title: 'Employee & Field Staff Portal',
      tag: 'Field Consultant View',
      badgeColor: 'bg-blue-100 text-blue-800 border-blue-300',
      icon: <Users className="w-5 h-5 text-blue-700" />,
      desc: 'GPS check-in, my assigned farmers, farm site inspection log (water TDS, land, power), and commissions.',
      metrics: 'My Leads • Daily Tasks • Site Visit Logger • Incentives',
      navTarget: 'employee-portal'
    },
    {
      role: 'partner' as PortalRole,
      title: 'Partner & Supplier Portal',
      tag: 'Hatchery & Feed Vendor',
      badgeColor: 'bg-purple-100 text-purple-800 border-purple-300',
      icon: <Handshake className="w-5 h-5 text-purple-700" />,
      desc: 'Orders for Day Old Chicks (DOC), Feed bags, equipment dispatches, invoices, and ledger settlements.',
      metrics: 'DOC / Feed Indents • Delivery Challans • Settlements',
      navTarget: 'partner-portal'
    }
  ];

  return (
    <div className="p-4 lg:p-6 space-y-6 max-w-[1300px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl lg:text-2xl font-bold text-slate-900 tracking-tight">
              Portals & Role-Based Access Control (RBAC)
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#0b2818] text-white">
              Admin Exclusive
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Switch between portals, configure permissions, and monitor activity across Management, Staff, and Partners
          </p>
        </div>

        <button
          onClick={() => onOpenSection('team-management')}
          className="px-3.5 py-2 bg-[#0b2818] hover:bg-[#123e27] text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Staff Account</span>
        </button>
      </div>

      {/* Switchboard: 4 Portals */}
      <div>
        <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
          <span>Active Portal Switchboard</span>
          <span className="text-xs font-normal text-slate-500">
            (Select any portal to instantly view and manage)
          </span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {portalCards.map((card) => {
            const isCurrent = currentRole === card.role;
            return (
              <div
                key={card.role}
                className={`bg-white p-5 rounded-2xl border transition-all flex flex-col justify-between relative shadow-xs ${
                  isCurrent
                    ? 'border-emerald-600 ring-2 ring-emerald-600/20 shadow-md'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {isCurrent && (
                  <span className="absolute -top-2.5 right-4 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-700 text-white shadow-xs">
                    Current Active Role
                  </span>
                )}

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center">
                      {card.icon}
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${card.badgeColor}`}>
                      {card.tag}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{card.title}</h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {card.desc}
                    </p>
                  </div>

                  <div className="text-[11px] font-mono text-slate-500 bg-slate-50 p-2 rounded-lg border border-slate-100">
                    {card.metrics}
                  </div>
                </div>

                <div className="pt-4 mt-3 border-t border-slate-100 flex items-center gap-2">
                  <button
                    onClick={() => {
                      onSelectRole(card.role);
                      onOpenSection(card.navTarget);
                    }}
                    className={`w-full py-2 text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                      isCurrent
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                    }`}
                  >
                    <span>{isCurrent ? 'Open Portal' : 'Switch & Open'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Permissions Matrix */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              AKBS Multi-Portal Permissions Matrix
            </h2>
            <p className="text-xs text-slate-500">
              Granular access control defined for each stakeholder tier
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-800 font-bold bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
            Admin Can Manage All
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px] tracking-wider border-y border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Module / Capability</th>
                <th className="py-2.5 px-3 text-center">Super Admin</th>
                <th className="py-2.5 px-3 text-center">Manager Portal</th>
                <th className="py-2.5 px-3 text-center">Employee Portal</th>
                <th className="py-2.5 px-3 text-center">Partner Portal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="py-2.5 px-3 font-semibold text-slate-900">Leads & Inquiries</td>
                <td className="py-2.5 px-3 text-center text-emerald-600 font-bold">Full Control</td>
                <td className="py-2.5 px-3 text-center text-emerald-600 font-medium">Re-allocate & View All</td>
                <td className="py-2.5 px-3 text-center text-blue-600 font-medium">Only Assigned Leads</td>
                <td className="py-2.5 px-3 text-center text-slate-400">Restricted</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-semibold text-slate-900">DPR Proposals & Sanctions</td>
                <td className="py-2.5 px-3 text-center text-emerald-600 font-bold">Full Approval & Edit</td>
                <td className="py-2.5 px-3 text-center text-emerald-600 font-medium">Authorize / Reject</td>
                <td className="py-2.5 px-3 text-center text-blue-600 font-medium">Draft & Generate</td>
                <td className="py-2.5 px-3 text-center text-slate-400">Restricted</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-semibold text-slate-900">Farm Feasibility & Site Visits</td>
                <td className="py-2.5 px-3 text-center text-emerald-600 font-bold">Full Audit Access</td>
                <td className="py-2.5 px-3 text-center text-emerald-600 font-medium">Approve Site Reports</td>
                <td className="py-2.5 px-3 text-center text-emerald-600 font-medium">GPS Log & Water TDS</td>
                <td className="py-2.5 px-3 text-center text-slate-400">Restricted</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-semibold text-slate-900">DOC / Feed Supply Orders</td>
                <td className="py-2.5 px-3 text-center text-emerald-600 font-bold">Payment Clearance</td>
                <td className="py-2.5 px-3 text-center text-emerald-600 font-medium">Authorize Indents</td>
                <td className="py-2.5 px-3 text-center text-blue-600 font-medium">View Delivery Status</td>
                <td className="py-2.5 px-3 text-center text-emerald-600 font-bold">Dispatch & Invoices</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-semibold text-slate-900">Mandi Broiler Daily Rates</td>
                <td className="py-2.5 px-3 text-center text-emerald-600 font-bold">Update & Set Rates</td>
                <td className="py-2.5 px-3 text-center text-emerald-600 font-medium">View Rate Board</td>
                <td className="py-2.5 px-3 text-center text-emerald-600 font-medium">View Rate Board</td>
                <td className="py-2.5 px-3 text-center text-emerald-600 font-medium">Supply Price Catalog</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-semibold text-slate-900">User & Staff Provisioning</td>
                <td className="py-2.5 px-3 text-center text-emerald-600 font-bold">Super Admin Only</td>
                <td className="py-2.5 px-3 text-center text-slate-400">Restricted</td>
                <td className="py-2.5 px-3 text-center text-slate-400">Restricted</td>
                <td className="py-2.5 px-3 text-center text-slate-400">Restricted</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Active Portal Users */}
      <div className="bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900">
          User Accounts ({portalUsers.length})
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={copyLoginLink} className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold">
            <Link size={14} /> Copy CRM Login Link
          </button>
          <p role="status" className="text-xs text-slate-600">{notice}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {groups.map(item => (
            <button key={item.label} type="button" aria-pressed={item === group}
              onClick={() => setGroup(item)}
              className={`rounded-md border px-3 py-2 text-xs font-semibold ${item === group ? 'border-emerald-600 bg-emerald-100 text-emerald-900' : 'border-slate-300 text-slate-700'}`}>
              {item.label} ({portalUsers.filter(user => item.roles.includes(user.role)).length})
            </button>
          ))}
          <input aria-label="Search users" placeholder="Search by name or login" value={query}
            onChange={event => setQuery(event.target.value)}
            className="ml-auto rounded-md border border-slate-300 px-3 py-2 text-xs" />
        </div>
        {!users.length && <p className="text-sm text-slate-500">No matching accounts in {group.label}.</p>}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
          {users.map((u) => (
            <div
              key={u.id}
              className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3 hover:border-slate-300 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0b2818] text-white flex items-center justify-center font-bold text-sm">
                  {u.avatarLetter}
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-xs">{u.name}</div>
                  <div className="text-[11px] text-slate-500">{u.roleTitle}</div>
                  <div className="text-[10px] text-slate-400 font-mono mt-0.5">{u.email}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {crm.user.role === 'ADMIN' &&
                  ['manager', 'employee', 'finance'].includes(u.role) &&
                  crm.users.some(user => user.id === u.id && user.active) &&
                  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.email) && (
                    <button type="button" onClick={() => { setNotice(''); setTarget(u); }} className="rounded-md border border-slate-300 px-2.5 py-1 text-[11px] font-semibold">
                      Send Temporary Password
                    </button>
                  )}
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  u.role === 'admin'
                    ? 'bg-emerald-100 text-emerald-800'
                    : u.role === 'manager'
                    ? 'bg-amber-100 text-amber-800'
                    : u.role === 'employee'
                    ? 'bg-blue-100 text-blue-800'
                    : 'bg-purple-100 text-purple-800'
                }`}>
                  {u.role.toUpperCase()}
                </span>
                <button
                  onClick={() => {
                    onSelectRole(u.role);
                    onOpenSection(
                      u.role === 'admin'
                        ? 'dashboard'
                        : u.role === 'manager'
                        ? 'manager-portal'
                        : u.role === 'employee'
                        ? 'employee-portal'
                        : 'partner-portal'
                    );
                  }}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold rounded-md transition-colors"
                >
                  Preview Portal
                </button>
                {u.role !== 'admin' && <DeleteAccountButton id={u.id} name={u.name} />}
              </div>
            </div>
          ))}
        </div>
      </div>

      {target && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="staff-login-title" className="w-full max-w-md space-y-4 rounded-xl bg-white p-5">
            <h3 id="staff-login-title" className="text-sm font-bold">Send temporary password</h3>
            <p className="text-sm">Email a new temporary password and the CRM login link to <strong>{target.email}</strong>. This replaces the current password and signs {target.name} out of existing sessions.</p>
            <p role="status" className="text-xs">{notice}</p>
            <div className="flex justify-end gap-2">
              <button type="button" disabled={sending} onClick={() => setTarget(null)} className="rounded-md border px-3 py-2 text-xs">Cancel</button>
              <button type="button" disabled={sending} onClick={sendTemporaryPassword} className="rounded-md bg-[#0b2818] px-3 py-2 text-xs font-bold text-white">
                {sending ? 'Queuing email…' : 'Send Login Email'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
