import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import {
  AlertCircle, AlertTriangle, Award, BarChart3, Bell, BookmarkPlus, Building,
  Building2, Calendar, CalendarClock, CalendarDays, CalendarPlus, Check,
  CheckCheck, CheckCircle, CheckCircle2, Clock, Copy, Crown, Download, Edit3,
  FileDown, FileSpreadsheet, FileText, FlaskConical, KeyRound, LayoutDashboard,
  Lock, LogOut, MapPin, PackageCheck, PackagePlus, Plus, Scale, Search,
  Settings, ShieldAlert, ShieldCheck, ShoppingCart, Sparkles, Trash2, Unlock,
  UserPlus, UserX, Wrench, X, XCircle
} from 'lucide-react';
import './index.css';

// ============================================================================
// 1. SUPABASE CONNECTION
// ============================================================================
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://stvahbcenqelwkialowz.supabase.co';
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_Mp-101QBt8Jbx0I8xKRWUw_fVnv6Ahb';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const createStaffAuthClient = () => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });

// ============================================================================
// 2. ERROR BOUNDARY
// ============================================================================
class AppErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { hasError: false, message: '' }; }
  static getDerivedStateFromError(error) { return { hasError: true, message: error?.message || 'Unexpected rendering error' }; }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl p-6 shadow-xl text-center space-y-3">
            <div className="mx-auto w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center font-extrabold text-lg">M²</div>
            <h2 className="text-base font-extrabold text-slate-900">Something went wrong loading this view</h2>
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5">{this.state.message}</p>
            <button onClick={() => window.location.reload()} className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white cursor-pointer">Reload Application</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// 3. HELPERS & PWA BADGING
// ============================================================================
function generateSchoolCode(schoolName) {
  const prefix = String(schoolName || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) || 'SCH';
  return `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function generateNextStaffId(staffList, role) {
  const prefix = role === 'admin' ? 'ADM' : role === 'main_tech' ? 'MT' : role === 'assistant_tech' ? 'AT' : 'TCH';
  let maxNum = 0;
  staffList.forEach((s) => {
    const sid = String(s.staff_id || '').toUpperCase();
    if (sid.startsWith(`${prefix}-`)) {
      const n = parseInt(sid.split('-')[1], 10);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
  });
  return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
}

function buildStaffAuthEmail(schoolCode, staffId) {
  const sc = String(schoolCode || '').trim().toLowerCase();
  const sid = String(staffId || '').trim().toLowerCase();
  if (sid.includes('@')) return sid;
  if (!sc) return `${sid}@school.m2`;
  return sid.startsWith(`${sc}-`) ? `${sid}@school.m2` : `${sc}-${sid}@school.m2`;
}

function getExpiryTier(expiryDate) {
  if (!expiryDate) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((new Date(expiryDate) - today) / 86400000);
  if (diffDays <= 0) return { key: 'expired', label: 'Expired', color: 'bg-rose-100 text-rose-800 border-rose-200' };
  if (diffDays <= 183) return { key: '6m', label: '< 6 Months', color: 'bg-orange-100 text-orange-800 border-orange-200' };
  if (diffDays <= 365) return { key: '12m', label: '< 1 Year', color: 'bg-amber-100 text-amber-800 border-amber-200' };
  return null;
}

function toMinutes(timeStr) {
  const [h, m] = String(timeStr || '00:00').split(':').map(Number);
  return h * 60 + m;
}

function addDaysToDateStr(baseDateStr, days) {
  const d = baseDateStr ? new Date(baseDateStr) : new Date();
  d.setDate(d.getDate() + Number(days));
  return d.toISOString().split('T')[0];
}

function updateAppBadge(count) {
  try {
    document.title = count > 0 ? `(${count}) M² | Maabara Manager` : 'M² | Maabara Manager';
    if ('setAppBadge' in navigator) {
      if (count > 0) navigator.setAppBadge(count).catch(() => {});
      else if ('clearAppBadge' in navigator) navigator.clearAppBadge().catch(() => {});
    }
  } catch { /* ignore unsupported browsers */ }
}

function downloadSurchargeSlipPdf({ school, record, itemName }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a5', orientation: 'portrait' });
  doc.setFillColor(15, 23, 42); doc.rect(0, 0, 148, 28, 'F');
  doc.setFillColor(8, 145, 178); doc.rect(0, 26, 148, 2, 'F');
  doc.setTextColor(255, 255, 255); doc.setFontSize(14); doc.setFont('helvetica', 'bold');
  doc.text((school?.name || 'Maabara Manager School').toUpperCase(), 74, 12, { align: 'center' });
  doc.setFontSize(8.5); doc.setFont('helvetica', 'normal');
  doc.text(school?.motto_or_address || 'Science Department — Official Breakage Surcharge Slip', 74, 18.5, { align: 'center' });
  doc.text(`Reg: ${school?.reg_number || '-'}  |  Receipt Ref: ${record.receipt_ref}`, 74, 23.5, { align: 'center' });
  doc.setTextColor(15, 23, 42); doc.setFontSize(11); doc.setFont('helvetica', 'bold');
  doc.text('LABORATORY APPARATUS SURCHARGE NOTICE', 12, 38);
  const dueDate = record.extended_due_date || record.original_due_date || 'Immediate';
  const statusLabel = record.liability_status === 'surcharged_cleared' ? 'CLEARED / PAID' : record.liability_status === 'waived' ? 'WAIVED' : record.liability_status === 'accidental' ? 'ACCIDENTAL (NO CHARGE)' : 'SURCHARGED (PENDING PAYMENT)';
  autoTable(doc, {
    startY: 43, margin: { left: 12, right: 12 }, theme: 'grid', styles: { fontSize: 9, cellPadding: 3 }, headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42] }, head: [['Field', 'Details']],
    body: [['Student Name', record.student_name], ['Admission No.', record.admission_number], ['Apparatus Broken', itemName], ['Quantity Broken', String(record.qty_broken)], ['Unit Cost (KES)', Number(record.unit_cost).toFixed(2)], ['Total Surcharge (KES)', String(record.liability_status || '').startsWith('surcharged') ? Number(record.total_cost).toFixed(2) : '0.00'], ['Status', statusLabel], ['Payment Deadline', dueDate], ['Bursar Receipt Ref', record.bursar_ref || 'Pending Bursar Clearance'], ['Notes / Extension', record.extension_reason || record.waiver_or_note || '-']]
  });
  const finalY = doc.lastAutoTable.finalY + 14;
  doc.setFontSize(8.5); doc.setFont('helvetica', 'normal');
  doc.text('Lab Technician Sign: _____________________', 12, finalY); doc.text('Bursar / Accounts Stamp: _________________', 80, finalY);
  doc.setFontSize(7.5); doc.setTextColor(100, 116, 139);
  doc.text(`M² | Maabara Manager by Click & Draft — ${new Date().toLocaleString()}`, 74, 200, { align: 'center' });
  doc.save(`Surcharge_${record.admission_number}_${record.receipt_ref}.pdf`);
}

function downloadReportPdf({ school, title, subtitle, columns, rows, filename }) {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth();
  doc.setFillColor(15, 23, 42); doc.rect(0, 0, pw, 24, 'F');
  doc.setFillColor(8, 145, 178); doc.rect(0, 23, pw, 1.5, 'F');
  doc.setTextColor(255, 255, 255); doc.setFontSize(14); doc.setFont('helvetica', 'bold');
  doc.text(`${school?.name || 'Maabara Manager'} (${school?.school_code || school?.reg_number || ''})`, 14, 11);
  doc.setFontSize(9); doc.setFont('helvetica', 'normal');
  doc.text(`${title}  |  Generated: ${new Date().toLocaleString()}`, 14, 18);
  doc.setTextColor(51, 65, 85); doc.setFontSize(9);
  if (subtitle) doc.text(subtitle, 14, 31);
  autoTable(doc, { startY: subtitle ? 35 : 30, head: [columns], body: rows, styles: { fontSize: 8, cellPadding: 2.5 }, headStyles: { fillColor: [8, 145, 178], textColor: [255, 255, 255] }, alternateRowStyles: { fillColor: [240, 249, 255] } });
  doc.save(`${filename}.pdf`);
}

function downloadCsv({ columns, rows, filename }) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [columns.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.setAttribute('download', `${filename}.csv`);
  document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
}

// ============================================================================
// 4. BRANDING, NOTIFICATION BELL, LEGAL MODALS & FOOTER
// ============================================================================
function AtomLogo({ animate = true, size = 34, darkBg = false }) {
  const s1 = darkBg ? '#22d3ee' : '#0891b2', s2 = darkBg ? '#818cf8' : '#1e3a8a', s3 = darkBg ? '#34d399' : '#0e7490';
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className="shrink-0" aria-hidden="true">
      <circle cx="32" cy="32" r="4.5" fill={darkBg ? '#22d3ee' : '#1e3a8a'} />
      <g className={animate ? 'animate-orbit-slow' : 'hover:animate-spin'}><ellipse cx="32" cy="32" rx="24" ry="9.5" transform="rotate(30 32 32)" stroke={s1} strokeWidth="2.2" /><circle cx="52.5" cy="44" r="2.8" fill={darkBg ? '#f472b6' : '#0891b2'} /></g>
      <g className={animate ? 'animate-orbit-reverse' : ''}><ellipse cx="32" cy="32" rx="24" ry="9.5" transform="rotate(-30 32 32)" stroke={s2} strokeWidth="2.2" /><circle cx="11.5" cy="44" r="2.8" fill={darkBg ? '#34d399' : '#1e3a8a'} /></g>
      <ellipse cx="32" cy="32" rx="24" ry="9.5" transform="rotate(90 32 32)" stroke={s3} strokeWidth="1.8" />
    </svg>
  );
}

function EffervescentFlask({ label = '', darkBg = false, size = 160 }) {
  const gs = darkBg ? '#67e8f9' : '#0f172a', gf = darkBg ? 'rgba(15,23,42,0.4)' : 'rgba(240,249,255,0.85)';
  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <svg width={size} height={Math.round(size * 1.15)} viewBox="0 0 160 184" fill="none" aria-label="Effervescent conical flask">
        <defs>
          <linearGradient id="reagentGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#06b6d4" /><stop offset="50%" stopColor="#3b82f6" /><stop offset="100%" stopColor="#d946ef" /></linearGradient>
          <linearGradient id="foamGrad" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stopColor="#f5d0fe" /><stop offset="100%" stopColor="#22d3ee" /></linearGradient>
          <radialGradient id="puddleGrad" cx="50%" cy="50%" r="50%"><stop offset="0%" stopColor="#22d3ee" stopOpacity="0.65" /><stop offset="60%" stopColor="#d946ef" stopOpacity="0.35" /><stop offset="100%" stopColor="#06b6d4" stopOpacity="0" /></radialGradient>
          <clipPath id="flaskInterior"><path d="M64 46 L96 46 L96 72 L134 152 Q138 162 126 162 L34 162 Q22 162 26 152 L64 72 Z" /></clipPath>
        </defs>
        <ellipse cx="80" cy="164" rx="64" ry="8.5" fill="url(#puddleGrad)" className="animate-puddle" />
        <ellipse cx="80" cy="163" rx="46" ry="3.5" fill="#67e8f9" opacity="0.28" />
        <circle cx="80" cy="116" r="54" fill={darkBg ? '#06b6d4' : '#38bdf8'} opacity={darkBg ? '0.12' : '0.15'} />
        <g clipPath="url(#flaskInterior)">
          <rect x="20" y="88" width="120" height="78" fill="url(#reagentGrad)" className="animate-reagent-glow" />
          <path d="M22 89 Q55 83 80 89 T138 87 L138 166 L22 166 Z" fill="#10b981" opacity="0.35" className="animate-meniscus" />
          <path d="M20 128 Q55 118 85 128 T142 124 L142 166 L20 166 Z" fill="#0891b2" opacity="0.45" />
          <circle cx="48" cy="154" r="3.5" fill="#a5f3fc" className="animate-bubble-1" /><circle cx="64" cy="150" r="4.5" fill="#f5d0fe" className="animate-bubble-2" /><circle cx="80" cy="156" r="3.8" fill="#ffffff" opacity="0.9" className="animate-bubble-3" /><circle cx="96" cy="152" r="4.2" fill="#6ee7b7" className="animate-bubble-4" /><circle cx="110" cy="155" r="3" fill="#a5f3fc" className="animate-bubble-1" /><circle cx="72" cy="136" r="3.2" fill="#f0abfc" className="animate-bubble-3" /><circle cx="88" cy="132" r="2.8" fill="#ffffff" opacity="0.85" className="animate-bubble-2" /><circle cx="78" cy="112" r="3.4" fill="#67e8f9" className="animate-bubble-4" />
        </g>
        <path d="M59 47 L63 49 L63 72 L25 154" stroke="#e879f9" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" className="animate-rivulet-left" />
        <path d="M101 47 L97 49 L97 72 L135 154" stroke="#22d3ee" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" className="animate-rivulet-right" />
        <circle cx="59" cy="47" r="4" fill="#f0abfc" className="animate-bead-left" /><circle cx="101" cy="47" r="4" fill="#22d3ee" className="animate-bead-right" />
        <g className="animate-foam-1"><circle cx="65" cy="42" r="9.5" fill="url(#foamGrad)" /><circle cx="80" cy="36" r="12.5" fill="#f0abfc" /><circle cx="95" cy="42" r="9" fill="#67e8f9" /><circle cx="58" cy="45" r="5" fill="#e879f9" /><circle cx="102" cy="45" r="5" fill="#22d3ee" /></g>
        <g className="animate-foam-2"><circle cx="72" cy="46" r="8" fill="#6ee7b7" opacity="0.92" /><circle cx="88" cy="45" r="8.5" fill="#e879f9" opacity="0.92" /><circle cx="80" cy="24" r="4" fill="#a5f3fc" opacity="0.85" /><circle cx="71" cy="27" r="2.8" fill="#f5d0fe" opacity="0.8" /></g>
        <path d="M64 46 L96 46 L96 72 L134 152 Q138 162 126 162 L34 162 Q22 162 26 152 L64 72 Z" stroke={gs} strokeWidth="3.5" strokeLinejoin="round" fill={gf} fillOpacity="0.16" />
        <rect x="57" y="42" width="46" height="6" rx="3" stroke={gs} strokeWidth="2.8" fill={darkBg ? '#0f172a' : '#ffffff'} />
        <line x1="68" y1="82" x2="40" y2="144" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
        <line x1="88" y1="104" x2="102" y2="104" stroke={gs} strokeWidth="2" strokeLinecap="round" opacity="0.7" /><line x1="93" y1="122" x2="110" y2="122" stroke={gs} strokeWidth="2" strokeLinecap="round" opacity="0.7" /><line x1="98" y1="140" x2="118" y2="140" stroke={gs} strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      </svg>
      {label && <p className={`text-sm font-semibold ${darkBg ? 'text-cyan-200' : 'text-slate-700'}`}>{label}</p>}
    </div>
  );
}

function NotificationBell({ ctx, onNavigate }) {
  const { notifications, reloadNotifications, notify } = ctx;
  const [open, setOpen] = useState(false);
  const unreadCount = useMemo(() => notifications.filter((n) => !n.is_read).length, [notifications]);

  const markReadAndOpen = async (n) => {
    if (!n.is_read) {
      await supabase.from('notifications').update({ is_read: true }).eq('id', n.id);
      await reloadNotifications();
    }
    setOpen(false);
    if (n.target_tab) onNavigate(n.target_tab);
  };

  const markAllRead = async () => {
    const ids = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (ids.length === 0) return;
    await supabase.from('notifications').update({ is_read: true }).in('id', ids);
    await reloadNotifications();
    notify('All notifications marked read');
  };

  const enableOsAlerts = async () => {
    if (!('Notification' in window)) return notify('Browser alerts not supported on this device', 'error');
    const perm = await Notification.requestPermission();
    notify(perm === 'granted' ? 'Device alerts enabled!' : 'Permission denied', perm === 'granted' ? 'success' : 'error');
  };

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="relative p-2 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 cursor-pointer" title="Notifications">
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shadow">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      {open && (
        <div className="fixed sm:absolute right-2 sm:right-0 top-14 sm:top-11 z-50 w-80 max-w-[92vw] bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
            <span className="text-xs font-extrabold">Notifications ({unreadCount} unread)</span>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && <button onClick={markAllRead} className="text-[10px] font-semibold text-cyan-300 hover:underline inline-flex items-center gap-0.5 cursor-pointer"><CheckCheck className="w-3 h-3" /> Read all</button>}
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white cursor-pointer"><X className="w-3.5 h-3.5" /></button>
            </div>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 ? <p className="p-5 text-center text-xs text-slate-500">No notifications yet.</p> : notifications.map((n) => (
              <button key={n.id} onClick={() => markReadAndOpen(n)} className={`w-full text-left px-4 py-3 hover:bg-sky-50 transition cursor-pointer ${n.is_read ? 'bg-white' : 'bg-cyan-50/70'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">{!n.is_read && <span className="w-2 h-2 rounded-full bg-cyan-600 shrink-0" />}{n.title}</span>
                  <span className="text-[10px] text-slate-400 font-mono">{String(n.created_at).slice(5, 10)}</span>
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">{n.body}</p>
              </button>
            ))}
          </div>
          {'Notification' in window && Notification.permission !== 'granted' && (
            <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-center">
              <button onClick={enableOsAlerts} className="text-[11px] font-semibold text-cyan-700 hover:underline cursor-pointer">Enable popup alerts while app runs</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function LegalModal({ docType, onClose }) {
  if (!docType) return null;
  const isTerms = docType === 'terms';
  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/75 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-slate-950 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">{isTerms ? <Scale className="w-4 h-4 text-cyan-400" /> : <FileText className="w-4 h-4 text-cyan-400" />}<h3 className="text-sm font-extrabold">{isTerms ? 'Terms of Service' : 'Privacy Policy'} — M² | Maabara Manager</h3></div>
          <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-5 overflow-y-auto text-xs text-slate-700 space-y-3 leading-relaxed">
          <p className="text-[11px] text-slate-500">Effective: Dec 2026 • Operated by <strong>Click &amp; Draft</strong> (Designed by <strong>Ian Luyali</strong>)</p>
          {isTerms ? (
            <>
              <div><h4 className="font-bold text-slate-900">1. Purpose</h4><p>M² | Maabara Manager is an institutional lab catalogue, booking, repair, breakage, and reporting system provided by Click &amp; Draft.</p></div>
              <div><h4 className="font-bold text-slate-900">2. Approval, Trials &amp; Subscriptions</h4><p>New schools require owner approval before activation. Active Trial, Pro Bono, or paid periods grant full access; expired periods enter a 5-day grace window before automatic suspension.</p></div>
              <div><h4 className="font-bold text-slate-900">3. Institutional Responsibility</h4><p>Schools are responsible for physical lab safety, chemical handling, and financial surcharge collection.</p></div>
              <div><h4 className="font-bold text-slate-900">4. Role-Based Credentials</h4><p>Accounts use School Codes and Staff IDs. School Admins safeguard issued passwords; forgotten passwords can be reset by Click &amp; Draft upon verification.</p></div>
              <div><h4 className="font-bold text-slate-900">5. Intellectual Property</h4><p>Software design, branding, and workflows belong solely to Click &amp; Draft.</p></div>
            </>
          ) : (
            <>
              <div><h4 className="font-bold text-slate-900">1. Minimal Data Collection</h4><p>We do <strong>not</strong> collect staff personal emails or phone numbers during onboarding—accounts use system-generated School Codes and Staff IDs.</p></div>
              <div><h4 className="font-bold text-slate-900">2. Student Breakage Records</h4><p>Student names and admission numbers under Breakages belong solely to the school for surcharge accountability and bursar receipts.</p></div>
              <div><h4 className="font-bold text-slate-900">3. Strict Tenant &amp; Role Isolation</h4><p>PostgreSQL Row-Level Security isolates every school tenant and restricts notifications strictly to their intended account or role. Passwords are never cached.</p></div>
              <div><h4 className="font-bold text-slate-900">4. Data Protection &amp; Contact</h4><p>Aligned with Kenya Data Protection Act, 2019 principles. Requests: <strong>luyashliz@gmail.com</strong> / <strong>+254 727 987 669</strong>.</p></div>
            </>
          )}
        </div>
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end"><button onClick={onClose} className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white cursor-pointer">Close</button></div>
      </div>
    </div>
  );
}

function ClickDraftFooter({ darkBg = false }) {
  const [legalDoc, setLegalDoc] = useState(null);
  return (
    <>
      <footer className={`w-full py-3 px-4 border-t text-[11px] ${darkBg ? 'bg-slate-950 border-slate-800/80 text-slate-400' : 'bg-white border-slate-200 text-slate-500'}`}>
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-2 text-center md:text-left">
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <span><strong className={darkBg ? 'text-slate-300' : 'text-slate-700'}>Click &amp; Draft</strong> • Designed by <strong className={darkBg ? 'text-slate-300' : 'text-slate-700'}>Ian Luyali</strong></span>
            <span>•</span><button type="button" onClick={() => setLegalDoc('terms')} className="underline hover:text-cyan-500 cursor-pointer">Terms of Service</button>
            <span>•</span><button type="button" onClick={() => setLegalDoc('privacy')} className="underline hover:text-cyan-500 cursor-pointer">Privacy Policy</button>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <a href="tel:+254727987669" className="hover:text-cyan-500">Tel: +254 727 987 669</a>
            <a href="mailto:luyashliz@gmail.com" className="hover:text-cyan-500">General: luyashliz@gmail.com</a>
            <a href="mailto:ianlinyali@gmail.com" className="hover:text-cyan-500">Dev: ianlinyali@gmail.com</a>
            <a href="mailto:ianlinyali78@mwalimu.tsc.go.ke" className="hover:text-cyan-500">TSC: ianlinyali78@mwalimu.tsc.go.ke</a>
          </div>
        </div>
      </footer>
      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </>
  );
}

function InstallPwaButton({ darkBg = false }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true);
  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); setDeferredPrompt(e); };
    const onInstalled = () => { setIsInstalled(true); setDeferredPrompt(null); };
    window.addEventListener('beforeinstallprompt', onPrompt); window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);
  if (isInstalled || !deferredPrompt) return null;
  return <button onClick={async () => { deferredPrompt.prompt(); const { outcome } = await deferredPrompt.userChoice; if (outcome === 'accepted') setIsInstalled(true); setDeferredPrompt(null); }} className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-sm active:scale-95 transition cursor-pointer ${darkBg ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400' : 'bg-cyan-600 text-white hover:bg-cyan-700'}`}><Download className="h-3.5 w-3.5" /><span>Install App</span></button>;
}

// ============================================================================
// 5. LANDING & ROLE-BASED AUTH SCREEN
// ============================================================================
function AuthScreen({ ctx }) {
  const { isOnboardingRef, setSession, setProfile, setSchool, refreshAll, notify } = ctx;
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [schoolQuery, setSchoolQuery] = useState('');
  const [schoolMatches, setSchoolMatches] = useState([]);
  const [selectedSchool, setSelectedSchool] = useState(null);
  const [searchingSchools, setSearchingSchools] = useState(false);
  const [staffIdInput, setStaffIdInput] = useState('');
  const [password, setPassword] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [regPass, setRegPass] = useState('');

  useEffect(() => {
    const q = schoolQuery.trim();
    if (q.length < 2 || selectedSchool) { setSchoolMatches([]); return; }
    const timer = setTimeout(async () => {
      setSearchingSchools(true);
      const { data } = await supabase.rpc('search_schools_for_login', { p_query: q });
      setSchoolMatches(data || []); setSearchingSchools(false);
    }, 220);
    return () => clearTimeout(timer);
  }, [schoolQuery, selectedSchool]);

  const switchMode = (m) => { setMode(m); setError(''); setSchoolQuery(''); setSchoolMatches([]); setSelectedSchool(null); setStaffIdInput(''); setPassword(''); setSchoolName(''); setRegPass(''); };

  const handleLogin = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const cleanId = staffIdInput.trim();
      let loginEmail = cleanId.includes('@') ? cleanId.toLowerCase() : (selectedSchool ? buildStaffAuthEmail(selectedSchool.school_code, cleanId) : '');
      if (!loginEmail) throw new Error('Please search and select your School Name / Code first.');
      let { error: signErr } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
      if (signErr && selectedSchool && !cleanId.includes('@')) {
        const legacy = `${selectedSchool.school_code.toLowerCase()}@school.m2`;
        if (legacy !== loginEmail) { const r = await supabase.auth.signInWithPassword({ email: legacy, password }); if (!r.error) signErr = null; }
      }
      if (signErr) throw signErr;
      setStaffIdInput(''); setPassword(''); setSelectedSchool(null); setSchoolQuery('');
      await refreshAll(); notify('Signed in!');
    } catch (err) { setError(err.message === 'Invalid login credentials' ? 'Invalid School, Staff ID, or Password.' : err.message); } finally { setBusy(false); }
  };

  const handleOnboard = async (e) => {
    e.preventDefault(); setBusy(true); setError(''); isOnboardingRef.current = true;
    try {
      const generatedSchoolCode = generateSchoolCode(schoolName), adminStaffId = 'ADM-001', sysEmail = buildStaffAuthEmail(generatedSchoolCode, adminStaffId);
      const { data: authData, error: signUpErr } = await supabase.auth.signUp({ email: sysEmail, password: regPass });
      if (signUpErr) throw signUpErr;
      if (!authData.session) throw new Error('Turn OFF "Confirm email" in Supabase Auth Settings.');
      const { data: regData, error: rpcErr } = await supabase.rpc('onboard_school', { p_school_name: schoolName.trim(), p_school_code: generatedSchoolCode, p_staff_id: adminStaffId, p_sys_email: sysEmail });
      if (rpcErr) { await supabase.auth.signOut(); throw rpcErr; }
      if (regData?.school_id) {
        setSession(authData.session);
        setProfile({ id: authData.user.id, school_id: regData.school_id, full_name: 'School Administrator', staff_id: adminStaffId, login_id: `${generatedSchoolCode}-${adminStaffId}`, email: sysEmail, role: 'admin', active: true, is_super_admin: false });
        setSchool({ id: regData.school_id, reg_number: regData.reg_number, school_code: regData.school_code || generatedSchoolCode, name: regData.school_name, approval_status: regData.approval_status || 'pending_approval', subscription_plan: 'trial' });
      }
      setSchoolName(''); setRegPass(''); isOnboardingRef.current = false; await refreshAll();
      notify(`Registered! School Code: ${generatedSchoolCode} | Admin ID: ADM-001`);
    } catch (err) { isOnboardingRef.current = false; setError(err.message); } finally { isOnboardingRef.current = false; setBusy(false); }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-950">
      <div className="flex-1 grid lg:grid-cols-12">
        <div className="lg:col-span-7 relative overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-cyan-950 text-white p-6 sm:p-10 lg:p-14 flex flex-col justify-between">
          <div className="absolute inset-0 opacity-15 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #38bdf8 1px, transparent 0)', backgroundSize: '28px 28px' }} />
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3"><div className="bg-slate-900/80 border border-cyan-500/30 rounded-2xl p-2 shadow-lg"><AtomLogo animate={true} size={36} darkBg={true} /></div><div><h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">M² <span className="text-cyan-400">|</span> Maabara Manager</h1><p className="text-xs text-cyan-200/80">Unified Science Laboratory Operations Platform</p></div></div>
            <InstallPwaButton darkBg={true} />
          </div>
          <div className="relative z-10 my-8 lg:my-0 grid md:grid-cols-12 items-center gap-6">
            <div className="md:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 px-3 py-1 text-[11px] font-semibold text-cyan-300"><Sparkles className="w-3.5 h-3.5" /> Chemistry • Biology • Physics</span>
              <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight text-white">Precision Control for Every Bench, Reagent &amp; Practical.</h2>
              <p className="text-sm text-slate-300 leading-relaxed">Shared multi-room catalogues, clash-free 40m reset buffers, FEFO expiry alerts, repair tracking, live role-specific notifications, and student surcharge slips.</p>
              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <div className="rounded-xl bg-white/5 border border-white/10 p-3"><p className="text-xs font-bold text-cyan-300">Live Alerts</p><p className="text-[11px] text-slate-300 mt-0.5">Role-specific notifications &amp; app icon badges.</p></div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3"><p className="text-xs font-bold text-fuchsia-300">Repairs &amp; Bulk</p><p className="text-[11px] text-slate-300 mt-0.5">Unstock damaged gear; auto-restock once fixed.</p></div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3"><p className="text-xs font-bold text-emerald-300">Role Privileges</p><p className="text-[11px] text-slate-300 mt-0.5">Admin, Main Tech, Asst. Tech &amp; Teacher IDs.</p></div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3"><p className="text-xs font-bold text-sky-300">Privacy First</p><p className="text-[11px] text-slate-300 mt-0.5">Zero personal emails; school-coded Staff IDs.</p></div>
              </div>
            </div>
            <div className="md:col-span-5 flex justify-center"><EffervescentFlask darkBg={true} size={185} /></div>
          </div>
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 border-t border-white/10 pt-4"><span>Installable PWA • Desktop, Tablet &amp; Mobile</span><span className="font-mono text-cyan-300/80">M² Scientific Suite</span></div>
        </div>
        <div className="lg:col-span-5 bg-slate-50 flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-6 sm:p-8">
            <div className="mb-5"><h3 className="text-xl font-extrabold text-slate-900">{mode === 'login' ? 'Sign In to Your School Lab' : 'Register Your School'}</h3><p className="text-xs text-slate-500 mt-1">{mode === 'login' ? 'Select your school by name/code, then enter your Staff ID & password.' : 'Zero personal info required—generates School Code & Admin ID (ADM-001).'}</p></div>
            <div className="flex rounded-xl bg-slate-100 p-1 mb-5 gap-1">
              <button type="button" onClick={() => switchMode('login')} className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold rounded-lg cursor-pointer ${mode === 'login' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'}`}><KeyRound className="w-3.5 h-3.5" /> Staff Login</button>
              <button type="button" onClick={() => switchMode('onboard')} className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold rounded-lg cursor-pointer ${mode === 'onboard' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600'}`}><Building2 className="w-3.5 h-3.5" /> Register School</button>
            </div>
            {error && <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">{error}</div>}
            {mode === 'login' ? (
              <form onSubmit={handleLogin} autoComplete="off" className="space-y-4">
                <div className="relative">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">School Name or Code</label>
                  {selectedSchool ? (
                    <div className="flex items-center justify-between rounded-xl border border-cyan-500 bg-cyan-50 px-3.5 py-2.5 text-xs"><div><strong className="text-slate-900 block">{selectedSchool.name}</strong><span className="font-mono text-cyan-800 font-semibold">Code: {selectedSchool.school_code}</span></div><button type="button" onClick={() => { setSelectedSchool(null); setSchoolQuery(''); }} className="text-cyan-800 font-semibold underline cursor-pointer">Change</button></div>
                  ) : (
                    <>
                      <input type="text" name="m2_school_search" autoComplete="off" value={schoolQuery} onChange={(e) => setSchoolQuery(e.target.value)} placeholder="Type 2+ letters of school name or code..." className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-cyan-600 focus:outline-none" />
                      {(schoolMatches.length > 0 || searchingSchools) && (
                        <div className="absolute z-20 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                          {searchingSchools ? <p className="p-3 text-xs text-slate-500">Searching...</p> : schoolMatches.map((s) => (
                            <button key={s.id} type="button" onClick={() => { setSelectedSchool(s); setSchoolQuery(s.name); setSchoolMatches([]); }} className="w-full text-left px-3.5 py-2.5 hover:bg-cyan-50 border-b border-slate-100 last:border-none flex items-center justify-between gap-2 cursor-pointer"><span className="text-xs font-semibold text-slate-900 truncate">{s.name}</span><span className="text-[11px] font-mono bg-slate-100 text-cyan-800 px-2 py-0.5 rounded shrink-0">{s.school_code}</span></button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
                <div><label className="block text-xs font-semibold text-slate-700 mb-1">Staff ID</label><input type="text" name="m2_staff_id" autoComplete="off" required value={staffIdInput} onChange={(e) => setStaffIdInput(e.target.value)} placeholder="e.g. ADM-001, MT-001, TCH-001" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-cyan-600 focus:outline-none" /></div>
                <div><label className="block text-xs font-semibold text-slate-700 mb-1">Password</label><input type="password" name="m2_login_pass" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-cyan-600 focus:outline-none" /></div>
                <button disabled={busy} className="w-full rounded-xl bg-gradient-to-r from-slate-900 via-blue-900 to-cyan-700 py-3 text-sm font-semibold text-white cursor-pointer shadow-md disabled:opacity-60">{busy ? 'Authenticating...' : 'Enter Laboratory Workspace'}</button>
              </form>
            ) : (
              <form onSubmit={handleOnboard} autoComplete="off" className="space-y-4">
                <div><label className="block text-xs font-semibold text-slate-700 mb-1">School Name *</label><input name="m2_reg_school" autoComplete="off" required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="e.g. Nakuru Teachers High School" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" /></div>
                <div><label className="block text-xs font-semibold text-slate-700 mb-1">Create School Admin Password *</label><input type="password" name="m2_reg_pass" autoComplete="new-password" required minLength={6} value={regPass} onChange={(e) => setRegPass(e.target.value)} placeholder="Min 6 characters" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" /></div>
                <p className="text-[11px] text-slate-500">Generates your unique <strong>School Code</strong>, Admin ID (<strong>ADM-001</strong>), and <strong>Reg No.</strong> for owner approval.</p>
                <button disabled={busy} className="w-full rounded-xl bg-gradient-to-r from-slate-900 via-blue-900 to-cyan-700 py-3 text-sm font-semibold text-white cursor-pointer shadow-md disabled:opacity-60">{busy ? 'Generating...' : 'Submit School Registration'}</button>
              </form>
            )}
          </div>
        </div>
      </div>
      <ClickDraftFooter darkBg={true} />
    </div>
  );
}

// ============================================================================
// 6. OWNER CONSOLE
// ============================================================================
function OwnerPortalTab({ ctx }) {
  const { notify } = ctx;
  const [schoolsList, setSchoolsList] = useState([]);
  const [allProfiles, setAllProfiles] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [editingSchool, setEditingSchool] = useState(null);
  const [approvalStatus, setApprovalStatus] = useState('approved');
  const [plan, setPlan] = useState('trial');
  const [endsAt, setEndsAt] = useState('');
  const [locked, setLocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetSchool, setResetSchool] = useState(null);
  const [resetUserId, setResetUserId] = useState('');
  const [newResetPass, setNewResetPass] = useState('');
  const [resetting, setResetting] = useState(false);

  const loadSchools = useCallback(async () => {
    setLoadingList(true); setFetchError('');
    try {
      const [schRes, profRes] = await Promise.all([supabase.from('schools').select('*').order('created_at', { ascending: false }), supabase.from('profiles').select('id, school_id, full_name, staff_id, login_id, email, role')]);
      if (schRes.error) throw schRes.error;
      const profilesData = profRes.data || []; setAllProfiles(profilesData);
      const merged = (schRes.data || []).map((s) => ({ ...s, accounts_count: profilesData.filter((p) => p.school_id === s.id).length }));
      merged.sort((a, b) => (a.approval_status === 'pending_approval' ? -1 : b.approval_status === 'pending_approval' ? 1 : new Date(b.created_at) - new Date(a.created_at)));
      setSchoolsList(merged);
    } catch (err) { setFetchError(err.message); notify(err.message, 'error'); } finally { setLoadingList(false); }
  }, [notify]);

  useEffect(() => { loadSchools(); }, [loadSchools]);

  const counts = useMemo(() => ({
    pending: schoolsList.filter((s) => s.approval_status === 'pending_approval').length,
    trial: schoolsList.filter((s) => s.approval_status === 'approved' && s.subscription_plan === 'trial').length,
    proBono: schoolsList.filter((s) => s.approval_status === 'approved' && s.subscription_plan === 'pro_bono').length,
    paid: schoolsList.filter((s) => s.approval_status === 'approved' && ['monthly', 'termly', 'yearly'].includes(s.subscription_plan)).length
  }), [schoolsList]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return schoolsList.filter((s) => filterStatus === 'all' || s.approval_status === filterStatus || s.subscription_plan === filterStatus).filter((s) => !q || (s.name || '').toLowerCase().includes(q) || (s.reg_number || '').toLowerCase().includes(q) || (s.school_code || '').toLowerCase().includes(q));
  }, [schoolsList, search, filterStatus]);

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-cyan-950 text-white rounded-2xl p-5 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div><div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase text-cyan-300 mb-1"><Crown className="w-3.5 h-3.5" /> Click &amp; Draft Owner Console</div><h2 className="text-lg font-extrabold">School Approvals, Trials, Pro Bono &amp; Password Resets</h2></div>
        <button onClick={loadSchools} className="rounded-xl bg-cyan-500 text-slate-950 px-3.5 py-2 text-xs font-bold cursor-pointer">Refresh List</button>
      </div>
      {fetchError && <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-800"><strong>Error:</strong> {fetchError}</div>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-amber-500 shadow-sm"><p className="text-xs font-semibold text-slate-500">Pending Approval</p><p className="text-2xl font-extrabold mt-1">{counts.pending}</p></div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-cyan-500 shadow-sm"><p className="text-xs font-semibold text-slate-500">Active Trials</p><p className="text-2xl font-extrabold mt-1">{counts.trial}</p></div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-fuchsia-500 shadow-sm"><p className="text-xs font-semibold text-slate-500">Pro Bono Schools</p><p className="text-2xl font-extrabold mt-1">{counts.proBono}</p></div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-emerald-500 shadow-sm"><p className="text-xs font-semibold text-slate-500">Paid Subscriptions</p><p className="text-2xl font-extrabold mt-1">{counts.paid}</p></div>
      </div>
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1"><Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search school name, Reg No., or School Code..." className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm" /></div>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold bg-white"><option value="all">All ({schoolsList.length})</option><option value="pending_approval">Pending Approval</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="trial">Trial</option><option value="pro_bono">Pro Bono</option></select>
      </div>
      {loadingList ? <div className="bg-white rounded-2xl border border-slate-200"><EffervescentFlask label="Loading schools..." size={115} /></div> : (
        <div className="space-y-3">{filtered.length === 0 ? <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">No schools registered yet.</div> : filtered.map((s) => (
          <div key={s.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-4">
            <div><div className="flex items-center gap-2 flex-wrap"><span className="text-[11px] font-mono font-bold bg-slate-900 text-cyan-300 px-2.5 py-0.5 rounded-md">{s.reg_number}</span><span className="text-[11px] font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">Code: {s.school_code}</span><span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${s.approval_status === 'approved' ? 'bg-emerald-100 text-emerald-800' : s.approval_status === 'rejected' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>{String(s.approval_status || '').replace('_', ' ')}</span><span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${s.subscription_plan === 'pro_bono' ? 'bg-fuchsia-100 text-fuchsia-800' : 'bg-cyan-100 text-cyan-800'}`}>{String(s.subscription_plan || 'trial').replace('_', ' ')}</span>{s.is_manually_locked && <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-rose-600 text-white">Locked</span>}</div><h3 className="text-base font-bold text-slate-900 mt-1.5">{s.name}</h3><p className="text-xs text-slate-600">Staff: <strong>{s.accounts_count}</strong> • Ends: <span className="font-mono font-semibold">{s.subscription_ends_at || '-'}</span></p></div>
            <div className="flex flex-wrap gap-2"><button onClick={() => { const accs = allProfiles.filter((p) => p.school_id === s.id); setResetSchool(s); setResetUserId((accs.find((p) => p.role === 'admin') || accs[0])?.id || ''); setNewResetPass(''); }} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white text-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer"><KeyRound className="w-3.5 h-3.5 text-amber-600" /> Reset Password</button><button onClick={() => { setEditingSchool(s); setApprovalStatus(s.approval_status === 'pending_approval' ? 'approved' : s.approval_status); setPlan(s.subscription_plan || 'trial'); setEndsAt(s.subscription_ends_at || addDaysToDateStr(null, 14)); setLocked(Boolean(s.is_manually_locked)); }} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 text-white px-4 py-2 text-xs font-semibold cursor-pointer"><ShieldCheck className="w-4 h-4 text-cyan-400" />{s.approval_status === 'pending_approval' ? 'Review & Approve' : 'Manage Access'}</button></div>
          </div>
        ))}</div>
      )}
      {editingSchool && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={async (e) => { e.preventDefault(); setSaving(true); const { error } = await supabase.from('schools').update({ approval_status: approvalStatus, subscription_plan: plan, subscription_ends_at: endsAt, is_manually_locked: locked }).eq('id', editingSchool.id); setSaving(false); if (error) return notify(error.message, 'error'); setEditingSchool(null); await loadSchools(); notify('Updated!'); }} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl"><div><span className="text-[11px] font-mono bg-slate-100 px-2 py-0.5 rounded">{editingSchool.reg_number}</span><h3 className="text-base font-bold mt-1">Manage: {editingSchool.name}</h3></div><div className="grid grid-cols-2 gap-3"><div><label className="block text-xs font-semibold mb-1">Status</label><select value={approvalStatus} onChange={(e) => setApprovalStatus(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="approved">Approved</option><option value="pending_approval">Pending</option><option value="rejected">Rejected</option></select></div><div><label className="block text-xs font-semibold mb-1">Plan</label><select value={plan} onChange={(e) => setPlan(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="trial">Trial Run</option><option value="pro_bono">Pro Bono</option><option value="monthly">Monthly</option><option value="termly">Termly</option><option value="yearly">Yearly</option></select></div></div><div><label className="block text-xs font-semibold mb-1">End Date</label><input type="date" required value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /><div className="flex flex-wrap gap-1.5 mt-2">{[{ l: '+14d', d: 14 }, { l: '+30d', d: 30 }, { l: '+90d', d: 90 }, { l: '+120d', d: 120 }, { l: '+365d', d: 365 }].map((p) => <button key={p.d} type="button" onClick={() => setEndsAt(addDaysToDateStr(null, p.d))} className="text-[11px] font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200 px-2 py-1 rounded-lg cursor-pointer">{p.l}</button>)}</div></div><label className="flex items-center gap-2 text-xs font-semibold p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer"><input type="checkbox" checked={locked} onChange={(e) => setLocked(e.target.checked)} />{locked ? <Lock className="w-3.5 h-3.5 text-rose-600" /> : <Unlock className="w-3.5 h-3.5 text-emerald-600" />}Manually Lock School Access</label><div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingSchool(null)} className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer">Cancel</button><button disabled={saving} className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-xl cursor-pointer">{saving ? 'Saving...' : 'Save'}</button></div></form></div>}
      {resetSchool && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={async (e) => { e.preventDefault(); setResetting(true); try { const { data, error } = await supabase.functions.invoke('owner-reset-password', { body: { target_user_id: resetUserId, new_password: newResetPass } }); if (error) throw new Error(error.message); if (data?.error) throw new Error(data.error); setResetSchool(null); setNewResetPass(''); notify('Password reset successfully!'); } catch (err) { notify(err.message, 'error'); } finally { setResetting(false); } }} autoComplete="off" className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl"><h3 className="text-base font-bold">Reset Password — {resetSchool.name}</h3><select required value={resetUserId} onChange={(e) => setResetUserId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono">{allProfiles.filter((p) => p.school_id === resetSchool.id).map((a) => <option key={a.id} value={a.id}>{a.staff_id || a.login_id} ({a.role} — {a.full_name})</option>)}</select><input type="text" autoComplete="new-password" required minLength={6} value={newResetPass} onChange={(e) => setNewResetPass(e.target.value)} placeholder="New temp password (min 6 chars)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" /><div className="flex justify-end gap-2"><button type="button" onClick={() => setResetSchool(null)} className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer">Cancel</button><button disabled={resetting} className="px-4 py-2 text-xs font-semibold bg-amber-600 text-white rounded-xl cursor-pointer">{resetting ? 'Updating...' : 'Set New Password'}</button></div></form></div>}
    </div>
  );
}

// ============================================================================
// 7. DASHBOARD TAB
// ============================================================================
function DashboardTab({ ctx, onNavigate }) {
  const { profile, catalogue, batches, bookings, breakages, repairRecords, techLeave, staff, labs, refreshAll, notify } = ctx;
  const todayStr = new Date().toISOString().split('T')[0];

  const lowStockItems = useMemo(() => catalogue.map((item) => ({ ...item, total: batches.filter((b) => b.item_id === item.id).reduce((s, b) => s + Number(item.unit_mode === 'containers_only' ? b.containers_count : b.quantity_base), 0) })).filter((i) => i.total <= Number(i.low_stock_threshold)), [catalogue, batches]);
  const expiryAlerts = useMemo(() => batches.filter((b) => b.expiry_date && Number(b.quantity_base) > 0).map((b) => { const tier = getExpiryTier(b.expiry_date); const item = catalogue.find((c) => c.id === b.item_id); return tier && item ? { ...b, tier, itemName: item.name, unit: item.base_unit } : null; }).filter(Boolean), [batches, catalogue]);
  const overdueSurcharges = useMemo(() => breakages.filter((br) => br.liability_status === 'surcharged_pending' && (br.extended_due_date || br.original_due_date) && (br.extended_due_date || br.original_due_date) < todayStr), [breakages, todayStr]);
  const underRepairCount = useMemo(() => repairRecords.reduce((sum, r) => sum + Math.max(0, Number(r.qty_damaged) - Number(r.qty_repaired) - Number(r.qty_written_off)), 0), [repairRecords]);
  const techAwayToday = useMemo(() => techLeave.filter((l) => l.start_date <= todayStr && l.end_date >= todayStr).map((l) => ({ ...l, techName: staff.find((s) => s.id === l.tech_id)?.full_name || 'Technician' })), [techLeave, staff, todayStr]);
  const upcomingBookings = useMemo(() => bookings.filter((b) => b.booking_date >= todayStr && b.status !== 'rejected').slice(0, 6), [bookings, todayStr]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-amber-500 shadow-sm"><div className="flex justify-between text-slate-500 text-xs font-semibold"><span>Low Stock</span><AlertTriangle className="w-4 h-4 text-amber-500" /></div><p className="text-2xl font-extrabold mt-1">{lowStockItems.length}</p></div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-orange-500 shadow-sm"><div className="flex justify-between text-slate-500 text-xs font-semibold"><span>Under Repair</span><Wrench className="w-4 h-4 text-orange-500" /></div><p className="text-2xl font-extrabold mt-1">{underRepairCount}</p></div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-fuchsia-500 shadow-sm"><div className="flex justify-between text-slate-500 text-xs font-semibold"><span>Expiry Watch</span><FlaskConical className="w-4 h-4 text-fuchsia-600" /></div><p className="text-2xl font-extrabold mt-1">{expiryAlerts.length}</p></div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-rose-500 shadow-sm"><div className="flex justify-between text-slate-500 text-xs font-semibold"><span>Overdue Fees</span><ShieldAlert className="w-4 h-4 text-rose-500" /></div><p className="text-2xl font-extrabold mt-1">{overdueSurcharges.length}</p></div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-cyan-600 shadow-sm"><div className="flex justify-between text-slate-500 text-xs font-semibold"><span>Upcoming Labs</span><CalendarClock className="w-4 h-4 text-cyan-600" /></div><p className="text-2xl font-extrabold mt-1">{upcomingBookings.length}</p></div>
      </div>

      {techAwayToday.length > 0 && <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3"><UserX className="w-5 h-5 text-amber-600 shrink-0" /><div><h3 className="text-sm font-bold text-amber-900">Technician Unavailable Today</h3><p className="text-xs text-amber-800">{techAwayToday.map((t) => `${t.techName} (${t.reason})`).join(' • ')}</p></div></div>}

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4"><h2 className="text-sm font-bold">Low Stock Items</h2><button onClick={() => onNavigate('catalogue')} className="text-xs font-semibold text-cyan-700 cursor-pointer">View Catalogue</button></div>
          {lowStockItems.length === 0 ? <p className="text-xs text-slate-500 py-3">All items well stocked.</p> : <div className="space-y-2 max-h-60 overflow-y-auto">{lowStockItems.map((i) => <div key={i.id} className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/70 border border-amber-200"><div><p className="text-xs font-bold">{i.name}</p><p className="text-[11px] text-amber-800">Usable: <strong>{i.total} {i.base_unit}</strong> (Min: {i.low_stock_threshold})</p></div>{['admin', 'main_tech', 'assistant_tech'].includes(profile.role) && <button onClick={async () => { await supabase.from('procurement_requests').insert({ school_id: profile.school_id, requested_by: profile.id, request_type: 'top_up', catalogue_item_id: i.id, proposed_name: i.name, category: i.category, unit_desc: i.base_unit, quantity_needed: Math.max(Number(i.low_stock_threshold) * 2, 10), justification: 'Low stock alert' }); await refreshAll(); notify('Top-up requested'); }} className="bg-white border border-amber-300 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer">Top-Up</button>}</div>)}</div>}
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4"><h2 className="text-sm font-bold">Reagent Expiry Alerts (1Yr / 6Mo / Expired)</h2><button onClick={() => onNavigate('catalogue')} className="text-xs font-semibold text-cyan-700 cursor-pointer">Manage</button></div>
          {expiryAlerts.length === 0 ? <p className="text-xs text-slate-500 py-3">No reagents expiring within 12 months.</p> : <div className="space-y-2 max-h-60 overflow-y-auto">{expiryAlerts.map((b) => <div key={b.id} className={`flex items-center justify-between p-2.5 rounded-xl border ${b.tier.color}`}><div><p className="text-xs font-bold">{b.itemName}</p><p className="text-[11px]">{b.storage_spot} • Qty: {b.quantity_base} {b.unit}</p></div><span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-white/80">{b.tier.label}</span></div>)}</div>}
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4"><h2 className="text-sm font-bold">Upcoming Lab Schedule</h2><button onClick={() => onNavigate('bookings')} className="text-xs font-semibold text-cyan-700 cursor-pointer">Open Bookings</button></div>
          {upcomingBookings.length === 0 ? <p className="text-xs text-slate-500 py-3">No upcoming sessions.</p> : <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{upcomingBookings.map((bk) => <div key={bk.id} className="p-3 rounded-xl border border-slate-200 bg-sky-50/40"><span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${bk.session_type === 'practical' ? 'bg-cyan-100 text-cyan-900' : 'bg-indigo-100 text-indigo-800'}`}>{bk.session_type === 'practical' ? 'Practical (+40m)' : 'Study Visit'}</span><p className="text-xs font-bold mt-1 truncate">{bk.title}</p><p className="text-[11px] text-slate-600">{labs.find((l) => l.id === bk.lab_id)?.name || 'Lab'} • {bk.booking_date} {String(bk.start_time).slice(0, 5)}</p></div>)}</div>}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 8. CATALOGUE TAB (Shows Usable Stock vs Under Repair + Batch Edit/Delete)
// ============================================================================
function CatalogueTab({ ctx, onNavigate }) {
  const { profile, labs, catalogue, batches, repairRecords, refreshAll, notify } = ctx;
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const canModify = ['admin', 'main_tech', 'assistant_tech'].includes(profile.role);
  const canDelete = ['admin', 'main_tech'].includes(profile.role);

  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState({ item_code: '', name: '', category: 'apparatus', unit_mode: 'pieces', base_unit: 'pcs', container_capacity: '', low_stock_threshold: 5, hazard_tag: 'None', replacement_cost: 0 });
  const [batchModalItem, setBatchModalItem] = useState(null);
  const [editingBatch, setEditingBatch] = useState(null);
  const [batchForm, setBatchForm] = useState({ lab_id: '', storage_spot: '', quantity_base: '', containers_count: 0, expiry_date: '', batch_ref: '' });

  const enriched = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogue.filter((i) => catFilter === 'all' || i.category === catFilter).map((item) => {
      const itemBatches = batches.filter((b) => b.item_id === item.id);
      const underRepair = repairRecords.filter((r) => r.item_id === item.id).reduce((s, r) => s + Math.max(0, Number(r.qty_damaged) - Number(r.qty_repaired) - Number(r.qty_written_off)), 0);
      return { ...item, itemBatches, underRepair, totalBase: itemBatches.reduce((s, b) => s + Number(b.quantity_base), 0), totalContainers: itemBatches.reduce((s, b) => s + Number(b.containers_count), 0) };
    }).filter((i) => !q || i.name.toLowerCase().includes(q) || i.item_code.toLowerCase().includes(q) || i.itemBatches.some((b) => b.storage_spot.toLowerCase().includes(q)));
  }, [catalogue, batches, repairRecords, search, catFilter]);

  const saveItem = async (e) => {
    e.preventDefault();
    const payload = { school_id: profile.school_id, item_code: itemForm.item_code.trim(), name: itemForm.name.trim(), category: itemForm.category, unit_mode: itemForm.unit_mode, base_unit: itemForm.base_unit.trim(), container_capacity: itemForm.unit_mode === 'containers_and_mass_vol' ? Number(itemForm.container_capacity || 0) : null, low_stock_threshold: Number(itemForm.low_stock_threshold), hazard_tag: itemForm.hazard_tag, replacement_cost: Number(itemForm.replacement_cost) };
    const { error } = editingItem ? await supabase.from('catalogue_items').update(payload).eq('id', editingItem.id) : await supabase.from('catalogue_items').insert(payload);
    if (error) return notify(error.message, 'error');
    setShowItemModal(false); await refreshAll(); notify(editingItem ? 'Updated' : 'Added');
  };

  const saveBatch = async (e) => {
    e.preventDefault();
    const cap = Number(batchModalItem.container_capacity || 0);
    let qtyBase = Number(batchForm.quantity_base || 0);
    const contCount = Number(batchForm.containers_count || 0);
    if (batchModalItem.unit_mode === 'containers_and_mass_vol' && !qtyBase && contCount > 0 && cap > 0) qtyBase = contCount * cap;
    const payload = { school_id: profile.school_id, item_id: batchModalItem.id, lab_id: batchForm.lab_id || null, storage_spot: batchForm.storage_spot.trim(), quantity_base: qtyBase, containers_count: contCount, expiry_date: batchForm.expiry_date || null, batch_ref: batchForm.batch_ref.trim() };
    const { error } = editingBatch ? await supabase.from('stock_batches').update(payload).eq('id', editingBatch.id) : await supabase.from('stock_batches').insert(payload);
    if (error) return notify(error.message, 'error');
    setBatchModalItem(null); setEditingBatch(null); await refreshAll(); notify('Batch saved');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3 justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="relative flex-1"><Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search apparatus, reagents, code, or storage shelf..." className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm" /></div>
        <div className="flex gap-2">
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold bg-white"><option value="all">All Categories</option><option value="apparatus">Apparatus</option><option value="reagent">Reagents</option></select>
          {canModify && <button onClick={() => { setEditingItem(null); setItemForm({ item_code: `LAB-${Math.floor(1000 + Math.random() * 9000)}`, name: '', category: 'apparatus', unit_mode: 'pieces', base_unit: 'pcs', container_capacity: '', low_stock_threshold: 5, hazard_tag: 'None', replacement_cost: 0 }); setShowItemModal(true); }} className="inline-flex items-center gap-1 rounded-xl bg-cyan-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"><Plus className="w-4 h-4" /> Add Item</button>}
        </div>
      </div>

      <div className="grid gap-4">{enriched.length === 0 ? <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">No items found.</div> : enriched.map((item) => {
        const displayQty = item.unit_mode === 'containers_only' ? `${item.totalContainers} containers` : item.unit_mode === 'containers_and_mass_vol' ? `${item.totalBase} ${item.base_unit} (${item.totalContainers} cont.)` : `${item.totalBase} ${item.base_unit}`;
        const isLow = (item.unit_mode === 'containers_only' ? item.totalContainers : item.totalBase) <= Number(item.low_stock_threshold);
        return (
          <div key={item.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-mono bg-slate-100 px-2 py-0.5 rounded-md">{item.item_code}</span>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${item.category === 'apparatus' ? 'bg-blue-100 text-blue-800' : 'bg-fuchsia-100 text-fuchsia-800'}`}>{item.category}</span>
                  {item.hazard_tag && item.hazard_tag !== 'None' && <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">{item.hazard_tag}</span>}
                  {isLow && <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Low Stock</span>}
                  {item.underRepair > 0 && <button type="button" onClick={() => onNavigate('breakages')} className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 border border-orange-200 inline-flex items-center gap-1 cursor-pointer"><Wrench className="w-2.5 h-2.5" /> {item.underRepair} Under Repair</button>}
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-1.5">{item.name}</h3>
                <p className="text-xs text-slate-600">Usable Stock: <strong className="text-cyan-700">{displayQty}</strong> • Threshold: {item.low_stock_threshold} • Cost: KES {Number(item.replacement_cost).toFixed(0)}</p>
              </div>
              {canModify && <div className="flex items-center gap-1.5"><button onClick={() => { setEditingBatch(null); setBatchModalItem(item); setBatchForm({ lab_id: labs[0]?.id || '', storage_spot: '', quantity_base: '', containers_count: 1, expiry_date: '', batch_ref: '' }); }} className="inline-flex items-center gap-1 rounded-lg bg-cyan-50 border border-cyan-200 px-2.5 py-1.5 text-xs font-semibold text-cyan-900 cursor-pointer"><PackagePlus className="w-3.5 h-3.5" /> Add Batch</button><button onClick={() => { setEditingItem(item); setItemForm({ item_code: item.item_code, name: item.name, category: item.category, unit_mode: item.unit_mode, base_unit: item.base_unit, container_capacity: item.container_capacity || '', low_stock_threshold: item.low_stock_threshold, hazard_tag: item.hazard_tag || 'None', replacement_cost: item.replacement_cost }); setShowItemModal(true); }} className="p-1.5 rounded-lg border border-slate-200 text-slate-600 cursor-pointer"><Edit3 className="w-4 h-4" /></button>{canDelete && <button onClick={async () => { if (window.confirm(`Delete "${item.name}"?`)) { await supabase.from('catalogue_items').delete().eq('id', item.id); await refreshAll(); } }} className="p-1.5 rounded-lg border border-rose-200 text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>}</div>}
            </div>
            <div className="mt-3 pt-3 border-t border-slate-100 grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {item.itemBatches.length === 0 ? <p className="text-xs text-slate-400 italic">No stock batches yet.</p> : item.itemBatches.map((b) => { const expTier = getExpiryTier(b.expiry_date); return (<div key={b.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 border border-slate-200"><div><div className="flex items-center gap-1 font-semibold"><MapPin className="w-3.5 h-3.5 text-cyan-600 shrink-0" /><span>{labs.find((l) => l.id === b.lab_id)?.name || 'Shared'} — {b.storage_spot}</span></div><p className="text-[11px] text-slate-600">{item.unit_mode === 'containers_only' ? `${b.containers_count} cont.` : `${b.quantity_base} ${item.base_unit}`}{b.expiry_date && ` • Exp: ${b.expiry_date}`}</p>{expTier && <span className={`inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded ${expTier.color}`}>{expTier.label}</span>}</div>{canModify && <div className="flex gap-0.5"><button onClick={() => { setEditingBatch(b); setBatchModalItem(item); setBatchForm({ lab_id: b.lab_id || '', storage_spot: b.storage_spot, quantity_base: b.quantity_base, containers_count: b.containers_count, expiry_date: b.expiry_date || '', batch_ref: b.batch_ref || '' }); }} className="p-1 text-slate-400 hover:text-cyan-700 cursor-pointer"><Edit3 className="w-3.5 h-3.5" /></button>{canDelete && <button onClick={async () => { if (window.confirm('Remove batch?')) { await supabase.from('stock_batches').delete().eq('id', b.id); await refreshAll(); } }} className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}</div>}</div>); })}
            </div>
          </div>
        );
      })}</div>

      {showItemModal && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={saveItem} className="bg-white rounded-2xl max-w-lg w-full p-5 space-y-3 shadow-xl"><h3 className="text-base font-bold">{editingItem ? 'Edit Item' : 'Add Item'}</h3><div className="grid grid-cols-2 gap-3"><input required value={itemForm.item_code} onChange={(e) => setItemForm({ ...itemForm, item_code: e.target.value })} placeholder="Code" className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" /><select value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="apparatus">Apparatus</option><option value="reagent">Reagent</option></select></div><input required value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} placeholder="Item Name *" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /><div className="grid grid-cols-2 gap-3"><select value={itemForm.unit_mode} onChange={(e) => { const m = e.target.value; setItemForm({ ...itemForm, unit_mode: m, base_unit: m === 'pieces' ? 'pcs' : m === 'containers_only' ? 'containers' : 'ml' }); }} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="pieces">Pieces only</option><option value="mass_vol_only">Mass / Vol only</option><option value="containers_only">Containers only</option><option value="containers_and_mass_vol">Containers + Mass/Vol</option></select><input required value={itemForm.base_unit} onChange={(e) => setItemForm({ ...itemForm, base_unit: e.target.value })} placeholder="Unit" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>{itemForm.unit_mode === 'containers_and_mass_vol' && <input type="number" step="0.01" required value={itemForm.container_capacity} onChange={(e) => setItemForm({ ...itemForm, container_capacity: e.target.value })} placeholder={`Capacity per container (${itemForm.base_unit})`} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />}<div className="grid grid-cols-3 gap-2"><input type="number" step="0.01" required value={itemForm.low_stock_threshold} onChange={(e) => setItemForm({ ...itemForm, low_stock_threshold: e.target.value })} placeholder="Min" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" /><select value={itemForm.hazard_tag} onChange={(e) => setItemForm({ ...itemForm, hazard_tag: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="None">None</option><option value="Fragile">Fragile</option><option value="Corrosive">Corrosive</option><option value="Flammable">Flammable</option></select><input type="number" step="0.01" required value={itemForm.replacement_cost} onChange={(e) => setItemForm({ ...itemForm, replacement_cost: e.target.value })} placeholder="KES" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div><div className="flex justify-end gap-2"><button type="button" onClick={() => setShowItemModal(false)} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">Cancel</button><button className="px-4 py-2 text-xs font-semibold bg-cyan-700 text-white rounded-xl cursor-pointer">Save</button></div></form></div>}
      {batchModalItem && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={saveBatch} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl"><h3 className="text-base font-bold">{editingBatch ? 'Edit' : 'Add'} Batch: {batchModalItem.name}</h3><select value={batchForm.lab_id} onChange={(e) => setBatchForm({ ...batchForm, lab_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="">Shared Prep Store</option>{labs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select><input required value={batchForm.storage_spot} onChange={(e) => setBatchForm({ ...batchForm, storage_spot: e.target.value })} placeholder="Shelf / Cabinet *" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /><div className="grid grid-cols-2 gap-2">{batchModalItem.unit_mode !== 'containers_only' && <input type="number" step="0.01" required value={batchForm.quantity_base} onChange={(e) => setBatchForm({ ...batchForm, quantity_base: e.target.value })} placeholder={`Qty (${batchModalItem.base_unit})`} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />}{(batchModalItem.unit_mode === 'containers_only' || batchModalItem.unit_mode === 'containers_and_mass_vol') && <input type="number" required value={batchForm.containers_count} onChange={(e) => setBatchForm({ ...batchForm, containers_count: e.target.value })} placeholder="Containers" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />}</div><div className="grid grid-cols-2 gap-2"><input value={batchForm.batch_ref} onChange={(e) => setBatchForm({ ...batchForm, batch_ref: e.target.value })} placeholder="Batch Ref" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />{batchModalItem.category === 'reagent' && <input type="date" value={batchForm.expiry_date} onChange={(e) => setBatchForm({ ...batchForm, expiry_date: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />}</div><div className="flex justify-end gap-2"><button type="button" onClick={() => { setBatchModalItem(null); setEditingBatch(null); }} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">Cancel</button><button className="px-4 py-2 text-xs font-semibold bg-cyan-700 text-white rounded-xl cursor-pointer">Save Batch</button></div></form></div>}
    </div>
  );
}

// ============================================================================
// 9. BOOKINGS TAB
// ============================================================================
function BookingsTab({ ctx }) {
  const { profile, labs, staff, catalogue, batches, bookings, requisitionItems, templates, techLeave, refreshAll, notify } = ctx;
  const isTechOrAdmin = ['admin', 'main_tech', 'assistant_tech'].includes(profile.role);
  const canApprove = ['admin', 'main_tech'].includes(profile.role);

  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [form, setForm] = useState({ lab_id: labs[0]?.id || '', session_type: 'practical', title: '', experiment_nature: '', student_count: 40, booking_date: selectedDate, start_time: '08:00', end_time: '09:20' });
  const [reqLines, setReqLines] = useState([]);
  const [activeBooking, setActiveBooking] = useState(null);
  const [modalAction, setModalAction] = useState(null);
  const [lineDrafts, setLineDrafts] = useState({});
  const [sessionSummary, setSessionSummary] = useState('');
  const [leaveForm, setLeaveForm] = useState({ start_date: '', end_date: '', reason: 'Off Duty / Workshop' });

  const allTechs = useMemo(() => staff.filter((s) => s.role === 'main_tech' || s.role === 'assistant_tech'), [staff]);
  const unavailableTechsOnFormDate = useMemo(() => techLeave.filter((l) => l.start_date <= form.booking_date && l.end_date >= form.booking_date).map((l) => ({ ...l, name: staff.find((s) => s.id === l.tech_id)?.full_name || 'Tech' })), [techLeave, form.booking_date, staff]);
  const stockSummaryMap = useMemo(() => {
    const map = {}; catalogue.forEach((item) => { map[item.id] = { physical: batches.filter((b) => b.item_id === item.id).reduce((s, b) => s + Number(item.unit_mode === 'containers_only' ? b.containers_count : b.quantity_base), 0), reserved: 0 }; });
    const reqS = toMinutes(form.start_time), reqE = toMinutes(form.end_time) + (form.session_type === 'practical' ? 40 : 0);
    bookings.filter((b) => b.booking_date === form.booking_date && ['pending', 'approved', 'in_progress'].includes(b.status)).forEach((b) => { if (reqS < toMinutes(b.end_time) + Number(b.buffer_minutes || 0) && toMinutes(b.start_time) < reqE) requisitionItems.filter((r) => r.booking_id === b.id).forEach((r) => { if (map[r.item_id]) map[r.item_id].reserved += Number(r.qty_requested); }); });
    return map;
  }, [catalogue, batches, bookings, requisitionItems, form]);

  const submitBooking = async (e) => {
    e.preventDefault();
    const ns = toMinutes(form.start_time), ne = toMinutes(form.end_time) + (form.session_type === 'practical' ? 40 : 0);
    if (toMinutes(form.end_time) <= ns) return notify('End time must be after start time.', 'error');
    for (const ex of bookings.filter((b) => b.lab_id === form.lab_id && b.booking_date === form.booking_date && b.status !== 'rejected')) {
      if (ns < toMinutes(ex.end_time) + Number(ex.buffer_minutes || 0) && toMinutes(ex.start_time) < ne) return notify(`Time clash with "${ex.title}"`, 'error');
    }
    const { data: created, error } = await supabase.from('lab_bookings').insert({ school_id: profile.school_id, lab_id: form.lab_id, teacher_id: profile.id, session_type: form.session_type, title: form.title.trim(), experiment_nature: form.session_type === 'practical' ? form.experiment_nature.trim() : 'Study Visit', student_count: Number(form.student_count), booking_date: form.booking_date, start_time: form.start_time, end_time: form.end_time, buffer_minutes: form.session_type === 'practical' ? 40 : 0, status: 'pending' }).select().single();
    if (error) return notify(error.message, 'error');
    if (form.session_type === 'practical' && reqLines.length > 0) {
      const rows = reqLines.filter((r) => r.item_id && Number(r.qty_requested) > 0).map((r) => ({ school_id: profile.school_id, booking_id: created.id, item_id: r.item_id, qty_requested: Number(r.qty_requested) }));
      if (rows.length > 0) await supabase.from('requisition_items').insert(rows);
    }
    setShowBookingModal(false); setReqLines([]); await refreshAll(); notify('Booking submitted!');
  };

  const openStockFlow = (booking, action) => {
    const drafts = {};
    requisitionItems.filter((r) => r.booking_id === booking.id).forEach((r) => {
      const vb = batches.filter((b) => b.item_id === r.item_id && Number(b.quantity_base) > 0).sort((a, b) => (a.expiry_date || '9999-12-31').localeCompare(b.expiry_date || '9999-12-31'));
      drafts[r.id] = { qty_issued: action === 'issue' ? r.qty_requested : r.qty_issued, qty_returned: action === 'return' ? r.qty_issued : 0, batch_id: r.batch_id || vb[0]?.id || '' };
    });
    setLineDrafts(drafts); setSessionSummary(booking.session_summary || ''); setActiveBooking(booking); setModalAction(action);
  };

  const confirmIssue = async () => {
    for (const r of requisitionItems.filter((x) => x.booking_id === activeBooking.id)) {
      const d = lineDrafts[r.id], issued = Number(d?.qty_issued || 0), cat = catalogue.find((c) => c.id === r.item_id);
      await supabase.from('requisition_items').update({ qty_issued: issued, batch_id: d?.batch_id || null }).eq('id', r.id);
      const batch = batches.find((b) => b.id === d?.batch_id);
      if (batch && issued > 0) await supabase.from('stock_batches').update(cat?.unit_mode === 'containers_only' ? { containers_count: Math.max(0, Number(batch.containers_count) - issued) } : { quantity_base: Math.max(0, Number(batch.quantity_base) - issued) }).eq('id', batch.id);
    }
    await supabase.from('lab_bookings').update({ status: 'in_progress' }).eq('id', activeBooking.id);
    setActiveBooking(null); await refreshAll(); notify('Items distributed!');
  };

  const confirmReturn = async () => {
    for (const r of requisitionItems.filter((x) => x.booking_id === activeBooking.id)) {
      const d = lineDrafts[r.id], ret = Number(d?.qty_returned || 0), cat = catalogue.find((c) => c.id === r.item_id);
      await supabase.from('requisition_items').update({ qty_returned: ret, qty_consumed_or_broken: Math.max(0, Number(r.qty_issued || 0) - ret) }).eq('id', r.id);
      const batch = batches.find((b) => b.id === r.batch_id);
      if (batch && ret > 0) await supabase.from('stock_batches').update(cat?.unit_mode === 'containers_only' ? { containers_count: Number(batch.containers_count) + ret } : { quantity_base: Number(batch.quantity_base) + ret }).eq('id', batch.id);
    }
    await supabase.from('lab_bookings').update({ status: 'completed', session_summary: sessionSummary.trim() }).eq('id', activeBooking.id);
    setActiveBooking(null); await refreshAll(); notify('Session closed!');
  };

  const dayBookings = useMemo(() => bookings.filter((b) => b.booking_date === selectedDate), [bookings, selectedDate]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Calendar className="w-5 h-5 text-cyan-700" /><input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="text-sm font-bold border border-slate-300 rounded-lg px-2.5 py-1" /></div>
        <button onClick={() => { setForm((p) => ({ ...p, lab_id: labs[0]?.id || '', booking_date: selectedDate })); setShowBookingModal(true); }} className="inline-flex items-center gap-1 rounded-xl bg-cyan-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"><Plus className="w-4 h-4" /> Book Lab</button>
      </div>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
        <h2 className="text-sm font-bold">Slots for {selectedDate} (40m buffer for Practicals)</h2>
        {dayBookings.length === 0 ? <p className="text-xs text-slate-500 py-4 text-center">No bookings on this date.</p> : dayBookings.map((bk) => (
          <div key={bk.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
            <div className="flex flex-wrap justify-between gap-2">
              <div><div className="flex gap-2 flex-wrap"><span className="text-xs font-bold bg-cyan-100 text-cyan-900 px-2 py-0.5 rounded">{labs.find((l) => l.id === bk.lab_id)?.name || 'Lab'}</span><span className="text-xs font-mono font-bold inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {String(bk.start_time).slice(0, 5)}–{String(bk.end_time).slice(0, 5)}{bk.buffer_minutes > 0 && ' (+40m)'}</span><span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-200">{String(bk.status).replace('_', ' ')}</span></div><h3 className="text-sm font-bold mt-1">{bk.title}</h3><p className="text-xs text-slate-600">{staff.find((s) => s.id === bk.teacher_id)?.full_name || 'Former Staff'} • {bk.student_count} students</p></div>
              <div className="flex flex-wrap gap-1.5">
                {canApprove && bk.status === 'pending' && (<><button onClick={async () => { await supabase.from('lab_bookings').update({ status: 'approved', approved_by: profile.id }).eq('id', bk.id); await refreshAll(); }} className="bg-emerald-600 text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer">Accept</button><button onClick={async () => { await supabase.from('lab_bookings').update({ status: 'rejected', approved_by: profile.id }).eq('id', bk.id); await refreshAll(); }} className="bg-rose-600 text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer">Reject</button></>)}
                {isTechOrAdmin && bk.status === 'approved' && <button onClick={() => openStockFlow(bk, 'issue')} className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer">Issue</button>}
                {isTechOrAdmin && bk.status === 'in_progress' && <button onClick={() => openStockFlow(bk, 'return')} className="bg-cyan-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer">Return</button>}
                {(canApprove || (bk.teacher_id === profile.id && bk.status === 'pending')) && <button onClick={async () => { if (window.confirm('Delete booking?')) { await supabase.from('lab_bookings').delete().eq('id', bk.id); await refreshAll(); } }} className="p-1.5 border border-rose-200 text-rose-600 rounded-lg cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}
              </div>
            </div>
            {bk.session_summary && <p className="text-xs bg-white p-2 rounded-lg border border-slate-200"><strong>Summary:</strong> {bk.session_summary}</p>}
          </div>
        ))}
      </div>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
        <div className="flex items-center gap-2"><UserX className="w-4 h-4 text-amber-600" /><h2 className="text-sm font-bold">Technician Leave</h2></div>
        {isTechOrAdmin && <form onSubmit={async (e) => { e.preventDefault(); await supabase.from('tech_unavailability').insert({ school_id: profile.school_id, tech_id: profile.id, start_date: leaveForm.start_date, end_date: leaveForm.end_date || leaveForm.start_date, reason: leaveForm.reason }); setLeaveForm({ start_date: '', end_date: '', reason: 'Off Duty' }); await refreshAll(); }} className="grid sm:grid-cols-4 gap-2"><input type="date" required value={leaveForm.start_date} onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs" /><input type="date" value={leaveForm.end_date} onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs" /><input value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} placeholder="Reason" className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs" /><button className="rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer">Mark Away</button></form>}
        <div className="flex flex-wrap gap-2">{techLeave.map((l) => <div key={l.id} className="inline-flex items-center gap-2 text-xs bg-amber-50 border border-amber-200 px-3 py-1 rounded-xl"><span><strong>{staff.find((s) => s.id === l.tech_id)?.full_name || 'Tech'}</strong>: {l.start_date}–{l.end_date}</span>{(l.tech_id === profile.id || profile.role === 'admin') && <button onClick={async () => { await supabase.from('tech_unavailability').delete().eq('id', l.id); await refreshAll(); }} className="text-rose-600 cursor-pointer"><Trash2 className="w-3 h-3" /></button>}</div>)}</div>
      </div>

      {showBookingModal && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={submitBooking} className="bg-white rounded-2xl max-w-2xl w-full p-5 space-y-3 shadow-xl max-h-[90vh] overflow-y-auto"><div className="flex justify-between"><h3 className="text-base font-bold">Schedule Lab &amp; Requisition</h3>{templates.length > 0 && <select onChange={(e) => { const t = templates.find((x) => x.id === e.target.value); if (t) { setForm((p) => ({ ...p, session_type: 'practical', title: t.title, experiment_nature: t.experiment_nature })); setReqLines(t.items_json || []); } }} defaultValue="" className="text-xs border rounded-lg px-2 py-1"><option value="" disabled>Load Template...</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select>}</div>{unavailableTechsOnFormDate.length > 0 && <div className={`p-2.5 rounded-xl border text-xs ${allTechs.length > 0 && unavailableTechsOnFormDate.length >= allTechs.length ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>Tech Away: {unavailableTechsOnFormDate.map((t) => t.name).join(', ')}</div>}<div className="grid grid-cols-2 gap-2"><select required value={form.lab_id} onChange={(e) => setForm({ ...form, lab_id: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">{labs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select><select value={form.session_type} onChange={(e) => setForm({ ...form, session_type: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="practical">Practical (+40m)</option><option value="study">Study Visit (0m)</option></select></div><div className="grid grid-cols-3 gap-2"><input type="date" required value={form.booking_date} onChange={(e) => setForm({ ...form, booking_date: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" /><input type="time" required value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" /><input type="time" required value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div><div className="grid grid-cols-3 gap-2"><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Title *" className="col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm" /><input type="number" min="1" required value={form.student_count} onChange={(e) => setForm({ ...form, student_count: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>{form.session_type === 'practical' && (<><input value={form.experiment_nature} onChange={(e) => setForm({ ...form, experiment_nature: e.target.value })} placeholder="Nature of practical" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /><div className="flex justify-between items-center text-xs"><span className="font-bold">Requisition Items</span><div className="flex gap-2"><button type="button" onClick={async () => { if (!form.title || !reqLines.length) return; await supabase.from('practical_templates').insert({ school_id: profile.school_id, created_by: profile.id, title: form.title.trim(), experiment_nature: form.experiment_nature, items_json: reqLines }); await refreshAll(); notify('Template saved'); }} className="text-slate-600 font-semibold cursor-pointer">Save Template</button><button type="button" onClick={() => { if (!catalogue.length) return notify('Add items first', 'error'); setReqLines([...reqLines, { item_id: catalogue[0].id, qty_requested: 1 }]); }} className="text-cyan-700 font-semibold cursor-pointer">+ Add Item</button></div></div>{reqLines.map((ln, idx) => { const info = stockSummaryMap[ln.item_id]; const avail = info ? Math.max(0, info.physical - info.reserved) : 0; return <div key={idx} className="flex gap-2 items-center"><select value={ln.item_id} onChange={(e) => { const c = [...reqLines]; c[idx].item_id = e.target.value; setReqLines(c); }} className="flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-xs">{catalogue.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.base_unit})</option>)}</select><input type="number" step="0.01" min="0.01" value={ln.qty_requested} onChange={(e) => { const c = [...reqLines]; c[idx].qty_requested = e.target.value; setReqLines(c); }} className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-xs" /><span className={`text-[11px] ${Number(ln.qty_requested) > avail ? 'text-rose-600' : 'text-cyan-700'}`}>Avail: {avail}</span><button type="button" onClick={() => setReqLines(reqLines.filter((_, i) => i !== idx))} className="text-rose-500 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button></div>; })}</>)}<div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setShowBookingModal(false)} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">Cancel</button><button className="px-4 py-2 text-xs font-semibold bg-cyan-700 text-white rounded-xl cursor-pointer">Submit</button></div></form></div>}
      {activeBooking && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><div className="bg-white rounded-2xl max-w-xl w-full p-5 space-y-3 shadow-xl max-h-[90vh] overflow-y-auto"><h3 className="text-base font-bold">{modalAction === 'issue' ? 'Distribute Items' : 'Return & Close'}</h3>{requisitionItems.filter((r) => r.booking_id === activeBooking.id).map((r) => { const cat = catalogue.find((c) => c.id === r.item_id), d = lineDrafts[r.id] || {}; return <div key={r.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap justify-between items-center gap-2"><strong>{cat?.name} (Req: {r.qty_requested})</strong>{modalAction === 'issue' ? <div className="flex gap-2"><select value={d.batch_id} onChange={(e) => setLineDrafts({ ...lineDrafts, [r.id]: { ...d, batch_id: e.target.value } })} className="border rounded px-2 py-1">{batches.filter((b) => b.item_id === r.item_id).map((b) => <option key={b.id} value={b.id}>{b.storage_spot} ({b.quantity_base})</option>)}</select><input type="number" step="0.01" value={d.qty_issued} onChange={(e) => setLineDrafts({ ...lineDrafts, [r.id]: { ...d, qty_issued: e.target.value } })} className="w-20 border rounded px-2 py-1" /></div> : <input type="number" step="0.01" min="0" max={r.qty_issued} value={d.qty_returned} onChange={(e) => setLineDrafts({ ...lineDrafts, [r.id]: { ...d, qty_returned: e.target.value } })} className="w-24 border rounded px-2 py-1" />}</div>; })}{modalAction === 'return' && <textarea rows={2} value={sessionSummary} onChange={(e) => setSessionSummary(e.target.value)} placeholder="Session summary..." className="w-full border border-slate-300 rounded-xl p-2 text-xs" />}<div className="flex justify-end gap-2"><button onClick={() => setActiveBooking(null)} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">Cancel</button><button onClick={modalAction === 'issue' ? confirmIssue : confirmReturn} className="px-4 py-2 text-xs font-semibold bg-cyan-700 text-white rounded-xl cursor-pointer">Confirm</button></div></div></div>}
    </div>
  );
}

// ============================================================================
// 10. BREAKAGES & REPAIRS TAB (Bulk Unstocking + Quantitative Repair Restocking)
// ============================================================================
function BreakagesTab({ ctx }) {
  const { school, profile, labs, catalogue, batches, breakages, repairRecords, refreshAll, notify } = ctx;
  const canLog = ['admin', 'main_tech', 'assistant_tech'].includes(profile.role);
  const isAdmin = profile.role === 'admin';
  const todayStr = new Date().toISOString().split('T')[0];

  const [subTab, setSubTab] = useState('breakages'); // 'breakages' | 'repairs'
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Student Breakages state
  const [showModal, setShowModal] = useState(false);
  const [editingBreakage, setEditingBreakage] = useState(null);
  const [form, setForm] = useState({ item_id: '', batch_id: '', student_name: '', admission_number: '', qty_broken: 1, liability_status: 'surcharged_pending', waiver_or_note: '', original_due_date: addDaysToDateStr(null, 14) });
  const [extendRecord, setExtendRecord] = useState(null);
  const [extDate, setExtDate] = useState('');
  const [extReason, setExtReason] = useState('');
  const [clearRecord, setClearRecord] = useState(null);
  const [bursarRef, setBursarRef] = useState('');

  // Damaged / Under Repair state
  const [showRepairModal, setShowRepairModal] = useState(false);
  const [repairForm, setRepairForm] = useState({ item_id: '', batch_id: '', qty_damaged: 1, damage_reason: '' });
  const [repairActionRec, setRepairActionRec] = useState(null); // { record, mode: 'restock' | 'write_off' }
  const [repairActionQty, setRepairActionQty] = useState(1);

  const apparatusItems = useMemo(() => catalogue.filter((c) => c.category === 'apparatus'), [catalogue]);

  const filteredBreakages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return breakages.filter((br) => {
      if (statusFilter === 'overdue') { const dl = br.extended_due_date || br.original_due_date; if (!(br.liability_status === 'surcharged_pending' && dl && dl < todayStr)) return false; }
      else if (statusFilter !== 'all' && br.liability_status !== statusFilter) return false;
      return !q || (br.student_name || '').toLowerCase().includes(q) || (br.admission_number || '').toLowerCase().includes(q) || (br.receipt_ref || '').toLowerCase().includes(q);
    });
  }, [breakages, search, statusFilter, todayStr]);

  const saveBreakage = async (e) => {
    e.preventDefault();
    const item = catalogue.find((c) => c.id === form.item_id); if (!item) return notify('Select apparatus', 'error');
    const qty = Number(form.qty_broken), totalCost = form.liability_status.startsWith('surcharged') ? qty * Number(item.replacement_cost || 0) : 0;
    if (editingBreakage) {
      const { error } = await supabase.from('breakage_records').update({ student_name: form.student_name.trim(), admission_number: form.admission_number.trim().toUpperCase(), liability_status: form.liability_status, total_cost: totalCost, waiver_or_note: form.waiver_or_note.trim(), original_due_date: form.liability_status === 'surcharged_pending' ? form.original_due_date : editingBreakage.original_due_date }).eq('id', editingBreakage.id);
      if (error) return notify(error.message, 'error');
      setShowModal(false); setEditingBreakage(null); await refreshAll(); return notify('Updated');
    }
    const targetBatch = form.batch_id ? batches.find((b) => b.id === form.batch_id) : batches.find((b) => b.item_id === item.id && Number(b.quantity_base) > 0);
    const { error } = await supabase.from('breakage_records').insert({ school_id: profile.school_id, item_id: item.id, batch_id: targetBatch?.id || null, student_name: form.student_name.trim(), admission_number: form.admission_number.trim().toUpperCase(), qty_broken: qty, unit_cost: Number(item.replacement_cost || 0), total_cost: totalCost, liability_status: form.liability_status, waiver_or_note: form.waiver_or_note.trim(), original_due_date: form.liability_status === 'surcharged_pending' ? form.original_due_date : null, receipt_ref: `M2-BRK-${Date.now().toString().slice(-6)}`, logged_by: profile.id });
    if (error) return notify(error.message, 'error');
    if (targetBatch) await supabase.from('stock_batches').update(item.unit_mode === 'containers_only' ? { containers_count: Math.max(0, Number(targetBatch.containers_count) - qty) } : { quantity_base: Math.max(0, Number(targetBatch.quantity_base) - qty) }).eq('id', targetBatch.id);
    setShowModal(false); await refreshAll(); notify(`Unstocked ${qty} broken item(s)`);
  };

  // Bulk Unstock Damaged / In Need of Repair
  const saveDamageForRepair = async (e) => {
    e.preventDefault();
    const item = catalogue.find((c) => c.id === repairForm.item_id); if (!item) return notify('Select apparatus', 'error');
    const qty = Number(repairForm.qty_damaged);
    const batch = batches.find((b) => b.id === repairForm.batch_id);
    if (batch) {
      const avail = Number(item.unit_mode === 'containers_only' ? batch.containers_count : batch.quantity_base);
      if (qty > avail) return notify(`Only ${avail} available in selected batch to unstock.`, 'error');
    }
    const { error } = await supabase.from('repair_records').insert({ school_id: profile.school_id, item_id: item.id, batch_id: batch?.id || null, qty_damaged: qty, damage_reason: repairForm.damage_reason.trim(), status: 'under_repair', logged_by: profile.id });
    if (error) return notify(error.message, 'error');
    if (batch) await supabase.from('stock_batches').update(item.unit_mode === 'containers_only' ? { containers_count: Math.max(0, Number(batch.containers_count) - qty) } : { quantity_base: Math.max(0, Number(batch.quantity_base) - qty) }).eq('id', batch.id);
    setShowRepairModal(false); await refreshAll(); notify(`Moved ${qty} ${item.name} to Under Repair (unstocked from usable catalogue)`);
  };

  // Quantitative Restock Repaired OR Write-Off Unrepairable
  const executeRepairAction = async (e) => {
    e.preventDefault();
    const { record, mode } = repairActionRec;
    const qty = Number(repairActionQty);
    const remaining = Math.max(0, Number(record.qty_damaged) - Number(record.qty_repaired) - Number(record.qty_written_off));
    if (qty <= 0 || qty > remaining) return notify(`Enter a quantity between 1 and ${remaining}.`, 'error');

    const newRepaired = Number(record.qty_repaired) + (mode === 'restock' ? qty : 0);
    const newWrittenOff = Number(record.qty_written_off) + (mode === 'write_off' ? qty : 0);
    const newRem = Number(record.qty_damaged) - newRepaired - newWrittenOff;
    const nextStatus = newRem <= 0 ? (newRepaired > 0 ? 'repaired' : 'written_off') : 'partially_repaired';

    const { error } = await supabase.from('repair_records').update({ qty_repaired: newRepaired, qty_written_off: newWrittenOff, status: nextStatus }).eq('id', record.id);
    if (error) return notify(error.message, 'error');

    // Automatically return repaired quantity back to the catalogue stock batch!
    if (mode === 'restock') {
      const item = catalogue.find((c) => c.id === record.item_id);
      const batch = batches.find((b) => b.id === record.batch_id) || batches.find((b) => b.item_id === record.item_id);
      if (batch) {
        await supabase.from('stock_batches').update(item?.unit_mode === 'containers_only' ? { containers_count: Number(batch.containers_count) + qty } : { quantity_base: Number(batch.quantity_base) + qty }).eq('id', batch.id);
      } else {
        await supabase.from('stock_batches').insert({ school_id: profile.school_id, item_id: record.item_id, storage_spot: 'Returned From Repair', quantity_base: qty, containers_count: item?.unit_mode === 'containers_only' ? qty : 0, batch_ref: `REP-${todayStr}` });
      }
    }
    setRepairActionRec(null); await refreshAll();
    notify(mode === 'restock' ? `Restocked ${qty} repaired item(s) back to Catalogue!` : `Wrote off ${qty} unrepairable item(s)`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
        <button onClick={() => setSubTab('breakages')} className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${subTab === 'breakages' ? 'bg-slate-900 text-cyan-300' : 'text-slate-600 hover:bg-slate-100'}`}><ShieldAlert className="w-3.5 h-3.5" /> Student Breakages &amp; Surcharges</button>
        <button onClick={() => setSubTab('repairs')} className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${subTab === 'repairs' ? 'bg-slate-900 text-cyan-300' : 'text-slate-600 hover:bg-slate-100'}`}><Wrench className="w-3.5 h-3.5" /> Damaged &amp; Under Repair ({repairRecords.filter((r) => Number(r.qty_damaged) - Number(r.qty_repaired) - Number(r.qty_written_off) > 0).length})</button>
      </div>

      {subTab === 'breakages' ? (
        <>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1"><Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search Student, Adm No., or Receipt Ref..." className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm" /></div>
            <div className="flex gap-2">
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold bg-white"><option value="all">All</option><option value="surcharged_pending">Pending</option><option value="overdue">Overdue</option><option value="surcharged_cleared">Cleared</option><option value="waived">Waived</option><option value="accidental">Accidental</option></select>
              {canLog && <button onClick={() => { setEditingBreakage(null); const fid = apparatusItems[0]?.id || ''; setForm({ item_id: fid, batch_id: batches.find((b) => b.item_id === fid)?.id || '', student_name: '', admission_number: '', qty_broken: 1, liability_status: 'surcharged_pending', waiver_or_note: '', original_due_date: addDaysToDateStr(null, 14) }); setShowModal(true); }} className="inline-flex items-center gap-1 rounded-xl bg-cyan-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"><Plus className="w-4 h-4" /> Log Breakage</button>}
            </div>
          </div>
          <div className="space-y-3">{filteredBreakages.length === 0 ? <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">No breakage records.</div> : filteredBreakages.map((br) => { const itemName = catalogue.find((c) => c.id === br.item_id)?.name || 'Apparatus'; const dl = br.extended_due_date || br.original_due_date; const isOverdue = br.liability_status === 'surcharged_pending' && dl && dl < todayStr; return (<div key={br.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3"><div><div className="flex gap-2 flex-wrap"><span className="text-[11px] font-mono bg-slate-100 px-2 py-0.5 rounded">{br.receipt_ref}</span><span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${isOverdue ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>{isOverdue ? 'OVERDUE' : String(br.liability_status).replace('_', ' ')}</span></div><h3 className="text-sm font-bold mt-1">{br.student_name} <span className="font-mono text-cyan-700">({br.admission_number})</span></h3><p className="text-xs text-slate-600">{br.qty_broken} × {itemName} • KES {Number(br.total_cost).toFixed(2)}{dl && ` • Due: ${dl}`}</p></div><div className="flex gap-1.5 flex-wrap"><button onClick={() => downloadSurchargeSlipPdf({ school, record: br, itemName })} className="border border-slate-300 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer">PDF</button>{canLog && br.liability_status === 'surcharged_pending' && (<><button onClick={() => { setExtendRecord(br); setExtDate(dl || todayStr); setExtReason(br.extension_reason || ''); }} className="bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer">Extend</button><button onClick={() => { setClearRecord(br); setBursarRef(''); }} className="bg-emerald-600 text-white px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer">Paid</button></>)}{isAdmin && (<><button onClick={() => { setEditingBreakage(br); setForm({ item_id: br.item_id, batch_id: br.batch_id || '', student_name: br.student_name, admission_number: br.admission_number, qty_broken: br.qty_broken, liability_status: br.liability_status, waiver_or_note: br.waiver_or_note || '', original_due_date: br.original_due_date || todayStr }); setShowModal(true); }} className="p-1.5 border rounded-xl cursor-pointer"><Edit3 className="w-3.5 h-3.5" /></button><button onClick={async () => { if (window.confirm('Delete breakage?')) { await supabase.from('breakage_records').delete().eq('id', br.id); await refreshAll(); } }} className="p-1.5 border border-rose-200 text-rose-600 rounded-xl cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button></>)}</div></div>); })}</div>
        </>
      ) : (
        <>
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-sm font-bold text-slate-900">Damaged Apparatus &amp; Repair Queue (Supports Bulk Quantities)</h2><p className="text-xs text-slate-500">Unstocks damaged gear immediately from usable catalogue; restocking repaired items returns them automatically.</p></div>
            {canLog && <button onClick={() => { const fid = apparatusItems[0]?.id || ''; setRepairForm({ item_id: fid, batch_id: batches.find((b) => b.item_id === fid)?.id || '', qty_damaged: 1, damage_reason: '' }); setShowRepairModal(true); }} className="inline-flex items-center gap-1 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-700 cursor-pointer"><Wrench className="w-3.5 h-3.5" /> Unstock Damaged / Repair</button>}
          </div>
          <div className="space-y-3">{repairRecords.length === 0 ? <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">No apparatus currently marked as damaged or under repair.</div> : repairRecords.map((r) => {
            const item = catalogue.find((c) => c.id === r.item_id);
            const batch = batches.find((b) => b.id === r.batch_id);
            const remaining = Math.max(0, Number(r.qty_damaged) - Number(r.qty_repaired) - Number(r.qty_written_off));
            return (
              <div key={r.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${r.status === 'repaired' ? 'bg-emerald-100 text-emerald-800' : r.status === 'written_off' ? 'bg-slate-200 text-slate-700' : 'bg-orange-100 text-orange-800'}`}>{String(r.status).replace('_', ' ')}</span>
                    <span className="text-[11px] text-slate-500 font-mono">{String(r.created_at).slice(0, 10)}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-1">{item?.name || 'Apparatus'} {batch && <span className="font-normal text-xs text-slate-500">({batch.storage_spot})</span>}</h3>
                  <p className="text-xs text-slate-600">Damaged: <strong>{r.qty_damaged}</strong> • Repaired &amp; Restocked: <strong className="text-emerald-700">{r.qty_repaired}</strong> • Written Off: <strong className="text-rose-700">{r.qty_written_off}</strong> • Pending: <strong className="text-orange-700">{remaining}</strong></p>
                  {r.damage_reason && <p className="text-[11px] text-slate-500 mt-0.5">Issue: {r.damage_reason}</p>}
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {canLog && remaining > 0 && (
                    <>
                      <button onClick={() => { setRepairActionRec({ record: r, mode: 'restock' }); setRepairActionQty(remaining); }} className="bg-emerald-600 text-white px-3 py-1.5 rounded-xl text-xs font-semibold hover:bg-emerald-700 cursor-pointer">Restock Repaired</button>
                      <button onClick={() => { setRepairActionRec({ record: r, mode: 'write_off' }); setRepairActionQty(remaining); }} className="border border-rose-200 bg-rose-50 text-rose-700 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer">Write Off</button>
                    </>
                  )}
                  {isAdmin && <button onClick={async () => { if (window.confirm('Delete this repair log?')) { await supabase.from('repair_records').delete().eq('id', r.id); await refreshAll(); } }} className="p-1.5 border border-rose-200 text-rose-600 rounded-xl cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}
                </div>
              </div>
            );
          })}</div>
        </>
      )}

      {showModal && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={saveBreakage} autoComplete="off" className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl"><h3 className="text-base font-bold">{editingBreakage ? 'Edit' : 'Log'} Student Breakage</h3><div className="grid grid-cols-2 gap-2"><input required value={form.student_name} onChange={(e) => setForm({ ...form, student_name: e.target.value })} placeholder="Student Name *" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" /><input required value={form.admission_number} onChange={(e) => setForm({ ...form, admission_number: e.target.value })} placeholder="Adm No. *" className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono uppercase" /></div>{!editingBreakage && (<><select required value={form.item_id} onChange={(e) => { const nid = e.target.value; setForm({ ...form, item_id: nid, batch_id: batches.find((b) => b.item_id === nid)?.id || '' }); }} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">{apparatusItems.map((a) => <option key={a.id} value={a.id}>{a.name} (KES {a.replacement_cost})</option>)}</select><select value={form.batch_id} onChange={(e) => setForm({ ...form, batch_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">{batches.filter((b) => b.item_id === form.item_id).map((b) => <option key={b.id} value={b.id}>{b.storage_spot} ({b.quantity_base} left)</option>)}</select></>)}<div className="grid grid-cols-2 gap-2">{!editingBreakage && <input type="number" min="1" required value={form.qty_broken} onChange={(e) => setForm({ ...form, qty_broken: e.target.value })} placeholder="Qty" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />}<select value={form.liability_status} onChange={(e) => setForm({ ...form, liability_status: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="surcharged_pending">Surcharged</option>{editingBreakage && <option value="surcharged_cleared">Cleared</option>}<option value="accidental">Accidental</option><option value="waived">Waived</option></select></div>{form.liability_status === 'surcharged_pending' && <input type="date" required value={form.original_due_date} onChange={(e) => setForm({ ...form, original_due_date: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />}<input value={form.waiver_or_note} onChange={(e) => setForm({ ...form, waiver_or_note: e.target.value })} placeholder="Note" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /><div className="flex justify-end gap-2"><button type="button" onClick={() => { setShowModal(false); setEditingBreakage(null); }} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">Cancel</button><button className="px-4 py-2 text-xs font-semibold bg-cyan-700 text-white rounded-xl cursor-pointer">Save</button></div></form></div>}
      {showRepairModal && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={saveDamageForRepair} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl"><h3 className="text-base font-bold">Unstock Damaged Apparatus for Repair</h3><p className="text-xs text-slate-500">Enter single or bulk quantities (e.g., 100 test tubes).</p><select required value={repairForm.item_id} onChange={(e) => { const nid = e.target.value; setRepairForm({ ...repairForm, item_id: nid, batch_id: batches.find((b) => b.item_id === nid)?.id || '' }); }} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">{apparatusItems.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select><select value={repairForm.batch_id} onChange={(e) => setRepairForm({ ...repairForm, batch_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">{batches.filter((b) => b.item_id === repairForm.item_id).map((b) => <option key={b.id} value={b.id}>{labs.find((l) => l.id === b.lab_id)?.name || 'Shared'} — {b.storage_spot} ({b.quantity_base} usable)</option>)}</select><div><label className="block text-xs font-semibold mb-1">Quantity Damaged (Bulk Supported) *</label><input type="number" min="1" required value={repairForm.qty_damaged} onChange={(e) => setRepairForm({ ...repairForm, qty_damaged: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div><input value={repairForm.damage_reason} onChange={(e) => setRepairForm({ ...repairForm, damage_reason: e.target.value })} placeholder="Damage description (e.g. Chipped rims, loose wires)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /><div className="flex justify-end gap-2"><button type="button" onClick={() => setShowRepairModal(false)} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">Cancel</button><button className="px-4 py-2 text-xs font-semibold bg-orange-600 text-white rounded-xl cursor-pointer">Move to Under Repair</button></div></form></div>}
      {repairActionRec && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={executeRepairAction} className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-3 shadow-xl"><h3 className="text-base font-bold">{repairActionRec.mode === 'restock' ? 'Restock Repaired Items' : 'Write Off Unrepairable Items'}</h3><p className="text-xs text-slate-600">Remaining under repair: <strong>{Math.max(0, Number(repairActionRec.record.qty_damaged) - Number(repairActionRec.record.qty_repaired) - Number(repairActionRec.record.qty_written_off))}</strong></p><input type="number" min="1" required value={repairActionQty} onChange={(e) => setRepairActionQty(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /><div className="flex justify-end gap-2"><button type="button" onClick={() => setRepairActionRec(null)} className="px-3 py-2 text-xs text-slate-600 cursor-pointer">Cancel</button><button className={`px-4 py-2 text-xs font-semibold text-white rounded-xl cursor-pointer ${repairActionRec.mode === 'restock' ? 'bg-emerald-600' : 'bg-rose-600'}`}>{repairActionRec.mode === 'restock' ? 'Return to Catalogue' : 'Write Off'}</button></div></form></div>}
      {extendRecord && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={async (e) => { e.preventDefault(); await supabase.from('breakage_records').update({ extended_due_date: extDate, extension_reason: extReason }).eq('id', extendRecord.id); setExtendRecord(null); await refreshAll(); }} className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-3 shadow-xl"><h3 className="text-base font-bold">Extend Deadline</h3><input type="date" required value={extDate} onChange={(e) => setExtDate(e.target.value)} className="w-full rounded-xl border px-3 py-2 text-sm" /><input required value={extReason} onChange={(e) => setExtReason(e.target.value)} placeholder="Reason" className="w-full rounded-xl border px-3 py-2 text-sm" /><div className="flex justify-end gap-2"><button type="button" onClick={() => setExtendRecord(null)} className="px-3 py-2 text-xs text-slate-600 cursor-pointer">Cancel</button><button className="px-4 py-2 text-xs bg-amber-600 text-white rounded-xl cursor-pointer">Save</button></div></form></div>}
      {clearRecord && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={async (e) => { e.preventDefault(); await supabase.from('breakage_records').update({ liability_status: 'surcharged_cleared', bursar_ref: bursarRef.trim() }).eq('id', clearRecord.id); setClearRecord(null); await refreshAll(); }} className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-3 shadow-xl"><h3 className="text-base font-bold">Confirm Payment</h3><input required value={bursarRef} onChange={(e) => setBursarRef(e.target.value)} placeholder="Bursar Receipt Ref" className="w-full rounded-xl border px-3 py-2 text-sm font-mono" /><div className="flex justify-end gap-2"><button type="button" onClick={() => setClearRecord(null)} className="px-3 py-2 text-xs text-slate-600 cursor-pointer">Cancel</button><button className="px-4 py-2 text-xs bg-emerald-600 text-white rounded-xl cursor-pointer">Mark Cleared</button></div></form></div>}
    </div>
  );
}

// ============================================================================
// 11. PROCUREMENT & REPORTS TABS
// ============================================================================
function ProcurementTab({ ctx }) {
  const { profile, catalogue, staff, procurement, refreshAll, notify } = ctx;
  const isAdmin = profile.role === 'admin';
  const canRequest = ['admin', 'main_tech', 'assistant_tech'].includes(profile.role);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ request_type: 'top_up', catalogue_item_id: '', proposed_name: '', category: 'apparatus', unit_desc: 'pcs', quantity_needed: 10, estimated_cost: 0, justification: '' });

  const submitRequest = async (e) => {
    e.preventDefault();
    const existing = catalogue.find((c) => c.id === form.catalogue_item_id);
    const { error } = await supabase.from('procurement_requests').insert({ school_id: profile.school_id, requested_by: profile.id, request_type: form.request_type, catalogue_item_id: form.request_type === 'top_up' ? form.catalogue_item_id : null, proposed_name: form.request_type === 'top_up' ? (existing?.name || 'Top-up Item') : form.proposed_name.trim(), category: form.request_type === 'top_up' ? (existing?.category || 'apparatus') : form.category, unit_desc: form.request_type === 'top_up' ? (existing?.base_unit || 'pcs') : form.unit_desc.trim(), quantity_needed: Number(form.quantity_needed), estimated_cost: Number(form.estimated_cost), justification: form.justification.trim(), status: 'submitted' });
    if (error) return notify(error.message, 'error');
    setShowModal(false); await refreshAll(); notify('Sent to Admin');
  };

  const updateStatus = async (req, status) => {
    await supabase.from('procurement_requests').update({ status, reviewed_by: profile.id }).eq('id', req.id);
    if (status === 'purchased' && req.request_type === 'top_up' && req.catalogue_item_id) {
      await supabase.from('stock_batches').insert({ school_id: profile.school_id, item_id: req.catalogue_item_id, storage_spot: 'New Delivery — Prep Store', quantity_base: Number(req.quantity_needed), containers_count: 1, batch_ref: `PO-${new Date().toISOString().slice(0, 10)}` });
    }
    await refreshAll(); notify(`Marked ${status}`);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between"><div><h2 className="text-sm font-bold">Technician Procurement Requisitions</h2><p className="text-xs text-slate-500">Top-ups or new purchases.</p></div>{canRequest && <button onClick={() => { setForm((f) => ({ ...f, request_type: catalogue.length ? 'top_up' : 'new_item', catalogue_item_id: catalogue[0]?.id || '' })); setShowModal(true); }} className="inline-flex items-center gap-1 rounded-xl bg-cyan-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"><Plus className="w-4 h-4" /> New Request</button>}</div>
      <div className="space-y-3">{procurement.map((req) => (<div key={req.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-wrap justify-between items-center gap-3"><div><span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 mr-2">{req.status}</span><strong className="text-sm">{req.proposed_name} — {req.quantity_needed} {req.unit_desc}</strong><p className="text-xs text-slate-600">By {staff.find((s) => s.id === req.requested_by)?.full_name || 'Former Staff'} • Est. KES {Number(req.estimated_cost).toFixed(0)}</p></div><div className="flex gap-1.5">{isAdmin && req.status === 'submitted' && (<><button onClick={() => updateStatus(req, 'approved')} className="bg-emerald-600 text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer">Approve</button><button onClick={() => updateStatus(req, 'rejected')} className="bg-rose-600 text-white px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer">Reject</button></>)}{canRequest && req.status === 'approved' && <button onClick={() => updateStatus(req, 'purchased')} className="bg-cyan-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer">Received &amp; Stocked</button>}{isAdmin && <button onClick={async () => { if (window.confirm('Delete request?')) { await supabase.from('procurement_requests').delete().eq('id', req.id); await refreshAll(); } }} className="p-1.5 border border-rose-200 text-rose-600 rounded-lg cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}</div></div>))}</div>
      {showModal && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={submitRequest} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl"><h3 className="text-base font-bold">New Procurement Request</h3><select value={form.request_type} onChange={(e) => setForm({ ...form, request_type: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-sm">{catalogue.length > 0 && <option value="top_up">Top-Up Existing</option>}<option value="new_item">New Item</option></select>{form.request_type === 'top_up' ? <select value={form.catalogue_item_id} onChange={(e) => setForm({ ...form, catalogue_item_id: e.target.value })} className="w-full rounded-xl border px-3 py-2 text-sm">{catalogue.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select> : <><input required value={form.proposed_name} onChange={(e) => setForm({ ...form, proposed_name: e.target.value })} placeholder="New Item Name" className="w-full rounded-xl border px-3 py-2 text-sm" /><div className="grid grid-cols-2 gap-2"><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border px-3 py-2 text-sm"><option value="apparatus">Apparatus</option><option value="reagent">Reagent</option></select><input required value={form.unit_desc} onChange={(e) => setForm({ ...form, unit_desc: e.target.value })} placeholder="Unit" className="rounded-xl border px-3 py-2 text-sm" /></div></>}<div className="grid grid-cols-2 gap-2"><input type="number" step="0.01" required value={form.quantity_needed} onChange={(e) => setForm({ ...form, quantity_needed: e.target.value })} placeholder="Qty" className="rounded-xl border px-3 py-2 text-sm" /><input type="number" step="0.01" value={form.estimated_cost} onChange={(e) => setForm({ ...form, estimated_cost: e.target.value })} placeholder="KES" className="rounded-xl border px-3 py-2 text-sm" /></div><textarea rows={2} value={form.justification} onChange={(e) => setForm({ ...form, justification: e.target.value })} placeholder="Justification" className="w-full rounded-xl border px-3 py-2 text-xs" /><div className="flex justify-end gap-2"><button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-xs cursor-pointer">Cancel</button><button className="px-4 py-2 text-xs font-semibold bg-cyan-700 text-white rounded-xl cursor-pointer">Submit</button></div></form></div>}
    </div>
  );
}

function ReportsTab({ ctx }) {
  const { school, labs, staff, catalogue, batches, bookings, breakages, repairRecords } = ctx;
  const [reportType, setReportType] = useState('sessions');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [labFilter, setLabFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [exporting, setExporting] = useState(false);

  const reportData = useMemo(() => {
    if (reportType === 'inventory') return { title: 'Master Inventory & Storage Report', columns: ['Code', 'Name', 'Category', 'Usable Stock', 'Under Repair', 'Unit', 'Locations'], rows: catalogue.filter((c) => statusFilter === 'all' || c.category === statusFilter).map((c) => { const bs = batches.filter((b) => b.item_id === c.id && (labFilter === 'all' || b.lab_id === labFilter)); const rep = repairRecords.filter((r) => r.item_id === c.id).reduce((s, r) => s + Math.max(0, Number(r.qty_damaged) - Number(r.qty_repaired) - Number(r.qty_written_off)), 0); return [c.item_code, c.name, c.category, String(bs.reduce((s, b) => s + Number(c.unit_mode === 'containers_only' ? b.containers_count : b.quantity_base), 0)), String(rep), c.base_unit, bs.map((b) => `${labs.find((l) => l.id === b.lab_id)?.name || 'Shared'}: ${b.storage_spot}`).join(' | ') || 'None']; }) };
    if (reportType === 'breakages') return { title: 'Breakages & Surcharges Report', columns: ['Ref', 'Date', 'Student', 'Adm No.', 'Apparatus', 'Qty', 'KES', 'Status', 'Due'], rows: breakages.filter((b) => (!dateFrom || String(b.created_at).slice(0, 10) >= dateFrom) && (!dateTo || String(b.created_at).slice(0, 10) <= dateTo)).filter((b) => statusFilter === 'all' || b.liability_status === statusFilter).map((b) => [b.receipt_ref, String(b.created_at).slice(0, 10), b.student_name, b.admission_number, catalogue.find((c) => c.id === b.item_id)?.name || 'Apparatus', String(b.qty_broken), Number(b.total_cost).toFixed(2), String(b.liability_status).replace('_', ' '), b.extended_due_date || b.original_due_date || '-']) };
    return { title: 'Laboratory Sessions & Practicals Report', columns: ['Date', 'Time', 'Lab', 'Teacher', 'Type', 'Title', 'Students', 'Status', 'Summary'], rows: bookings.filter((b) => (!dateFrom || b.booking_date >= dateFrom) && (!dateTo || b.booking_date <= dateTo)).filter((b) => labFilter === 'all' || b.lab_id === labFilter).filter((b) => statusFilter === 'all' || b.status === statusFilter).map((b) => [b.booking_date, `${String(b.start_time).slice(0, 5)}-${String(b.end_time).slice(0, 5)}`, labs.find((l) => l.id === b.lab_id)?.name || 'Lab', staff.find((s) => s.id === b.teacher_id)?.full_name || 'Former Staff', b.session_type, b.title, String(b.student_count), b.status, b.session_summary || '-']) };
  }, [reportType, dateFrom, dateTo, labFilter, statusFilter, catalogue, batches, labs, breakages, bookings, staff, repairRecords]);

  return (
    <div className="space-y-5">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap justify-between gap-2"><h2 className="text-sm font-bold">Filtered School Reports</h2><div className="flex gap-2"><button onClick={() => { setExporting(true); setTimeout(() => { downloadReportPdf({ school, title: reportData.title, subtitle: `From: ${dateFrom || 'Start'} To: ${dateTo || 'Present'}`, columns: reportData.columns, rows: reportData.rows, filename: `${(school?.name || 'Maabara').replace(/\s+/g, '_')}_${reportType}` }); setExporting(false); }, 600); }} className="inline-flex items-center gap-1 rounded-xl bg-cyan-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"><FileDown className="w-4 h-4" /> PDF</button><button onClick={() => downloadCsv({ columns: reportData.columns, rows: reportData.rows, filename: `${reportType}_report` })} className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold cursor-pointer"><FileSpreadsheet className="w-4 h-4" /> CSV</button></div></div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select value={reportType} onChange={(e) => { setReportType(e.target.value); setStatusFilter('all'); }} className="rounded-xl border px-3 py-2 text-xs font-semibold bg-white"><option value="sessions">Lab Sessions</option><option value="inventory">Inventory &amp; Repairs</option><option value="breakages">Breakages</option></select>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="rounded-xl border px-3 py-2 text-xs" /><input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="rounded-xl border px-3 py-2 text-xs" />
          <select value={labFilter} onChange={(e) => setLabFilter(e.target.value)} className="rounded-xl border px-3 py-2 text-xs bg-white"><option value="all">All Labs</option>{labs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border px-3 py-2 text-xs bg-white"><option value="all">All</option>{reportType === 'inventory' && <><option value="apparatus">Apparatus</option><option value="reagent">Reagents</option></>}{reportType === 'sessions' && <><option value="completed">Completed</option><option value="approved">Approved</option><option value="pending">Pending</option></>}{reportType === 'breakages' && <><option value="surcharged_pending">Pending</option><option value="surcharged_cleared">Cleared</option><option value="waived">Waived</option></>}</select>
        </div>
      </div>
      {exporting ? <div className="bg-white rounded-2xl border border-slate-200"><EffervescentFlask label="Generating PDF..." size={125} /></div> : <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto"><table className="w-full text-left border-collapse text-xs"><thead><tr className="bg-sky-50">{reportData.columns.map((c, i) => <th key={i} className="px-3.5 py-2.5 font-bold border-b whitespace-nowrap">{c}</th>)}</tr></thead><tbody>{reportData.rows.length === 0 ? <tr><td colSpan={reportData.columns.length} className="p-6 text-center text-slate-400">No records.</td></tr> : reportData.rows.map((r, i) => <tr key={i} className="border-b border-slate-100">{r.map((cell, j) => <td key={j} className="px-3.5 py-2">{cell}</td>)}</tr>)}</tbody></table></div>}
    </div>
  );
}

// ============================================================================
// 12. ADMIN SCHOOL SETUP TAB (Full Edit, Suspend, Delete Controls)
// ============================================================================
function AdminSettingsTab({ ctx }) {
  const { school, profile, labs, staff, templates, refreshAll, notify } = ctx;
  const [schoolName, setSchoolName] = useState(school?.name || '');
  const [motto, setMotto] = useState(school?.motto_or_address || '');
  const [newLabName, setNewLabName] = useState('');
  const [editingLabId, setEditingLabId] = useState(null);
  const [editLabName, setEditLabName] = useState('');
  const [staffForm, setStaffForm] = useState({ full_name: '', password: '', role: 'teacher' });
  const [creatingStaff, setCreatingStaff] = useState(false);
  const [lastCreatedLogin, setLastCreatedLogin] = useState(null);
  const [editingStaffId, setEditingStaffId] = useState(null);
  const [editStaffName, setEditStaffName] = useState('');
  const [editStaffRole, setEditStaffRole] = useState('teacher');
  const [editingTplId, setEditingTplId] = useState(null);
  const [editTplTitle, setEditTplTitle] = useState('');
  const [editTplNature, setEditTplNature] = useState('');

  useEffect(() => { setSchoolName(school?.name || ''); setMotto(school?.motto_or_address || ''); }, [school]);

  const createStaff = async (e) => {
    e.preventDefault(); setCreatingStaff(true);
    try {
      const nextStaffId = generateNextStaffId(staff, staffForm.role), schoolCode = school?.school_code || 'M2', sysEmail = buildStaffAuthEmail(schoolCode, nextStaffId);
      const { data, error } = await createStaffAuthClient().auth.signUp({ email: sysEmail, password: staffForm.password });
      if (error) throw error;
      const { error: rpcErr } = await supabase.rpc('admin_create_staff_profile', { p_user_id: data.user.id, p_full_name: staffForm.full_name.trim(), p_staff_id: nextStaffId, p_login_id: `${schoolCode}-${nextStaffId}`, p_email: sysEmail, p_role: staffForm.role });
      if (rpcErr) throw rpcErr;
      setLastCreatedLogin({ label: staffForm.full_name.trim(), staffId: nextStaffId, schoolCode, role: staffForm.role });
      setStaffForm({ full_name: '', password: '', role: 'teacher' }); await refreshAll(); notify(`Created Staff ID: ${nextStaffId}`);
    } catch (err) { notify(err.message, 'error'); } finally { setCreatingStaff(false); }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <form onSubmit={async (e) => { e.preventDefault(); await supabase.from('schools').update({ name: schoolName.trim(), motto_or_address: motto.trim() }).eq('id', school.id); await refreshAll(); notify('Saved!'); }} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
        <div className="flex items-center gap-2 font-bold text-sm"><Building className="w-4 h-4 text-cyan-700" /><h2>School Details</h2></div>
        <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl border text-xs"><div><span className="text-slate-500 block">Reg No.</span><strong className="font-mono">{school?.reg_number}</strong></div><div><span className="text-slate-500 block">Code</span><strong className="font-mono text-cyan-800">{school?.school_code}</strong></div><div><span className="text-slate-500 block">Your ID</span><strong className="font-mono">{profile?.staff_id}</strong></div></div>
        <input required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} className="w-full rounded-xl border px-3 py-2 text-sm" placeholder="School Name" />
        <input value={motto} onChange={(e) => setMotto(e.target.value)} className="w-full rounded-xl border px-3 py-2 text-sm" placeholder="Motto / Address" />
        <button className="rounded-xl bg-cyan-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer">Save School Info</button>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
        <h2 className="text-sm font-bold">Laboratories &amp; Prep Rooms ({labs.length})</h2>
        <form onSubmit={async (e) => { e.preventDefault(); if (!newLabName.trim()) return; await supabase.from('labs').insert({ school_id: school.id, name: newLabName.trim(), room_code: newLabName.trim().slice(0, 6).toUpperCase() }); setNewLabName(''); await refreshAll(); }} className="flex gap-2"><input value={newLabName} onChange={(e) => setNewLabName(e.target.value)} placeholder="New Lab Name" className="flex-1 rounded-xl border px-3 py-2 text-sm" /><button className="rounded-xl bg-cyan-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer">Add</button></form>
        <div className="space-y-2 max-h-56 overflow-y-auto">{labs.map((l) => <div key={l.id} className="flex justify-between items-center p-2.5 rounded-xl bg-slate-50 border text-xs">{editingLabId === l.id ? <div className="flex-1 flex gap-1.5"><input value={editLabName} onChange={(e) => setEditLabName(e.target.value)} className="flex-1 rounded border px-2 py-1" /><button onClick={async () => { await supabase.from('labs').update({ name: editLabName.trim(), room_code: editLabName.trim().slice(0, 6).toUpperCase() }).eq('id', l.id); setEditingLabId(null); await refreshAll(); }} className="bg-emerald-600 text-white px-2 rounded cursor-pointer">Save</button></div> : <><span className="font-semibold">{l.name}</span><div className="flex gap-1"><button onClick={() => { setEditingLabId(l.id); setEditLabName(l.name); }} className="p-1 text-slate-500 cursor-pointer"><Edit3 className="w-3.5 h-3.5" /></button><button onClick={async () => { if (window.confirm(`Delete "${l.name}"?`)) { await supabase.from('labs').delete().eq('id', l.id); await refreshAll(); } }} className="p-1 text-rose-500 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button></div></>}</div>)}</div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 lg:col-span-2 space-y-4">
        <div className="flex items-center gap-2 font-bold text-sm"><UserPlus className="w-4 h-4 text-cyan-700" /><h2>Register &amp; Manage Staff Accounts ({staff.length})</h2></div>
        <form onSubmit={createStaff} autoComplete="off" className="grid sm:grid-cols-4 gap-2 p-3 rounded-xl bg-slate-50 border"><input required value={staffForm.full_name} onChange={(e) => setStaffForm({ ...staffForm, full_name: e.target.value })} placeholder="Staff Label" className="rounded-lg border px-2.5 py-2 text-xs bg-white" /><input type="password" autoComplete="new-password" required minLength={6} value={staffForm.password} onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} placeholder="Password (6+)" className="rounded-lg border px-2.5 py-2 text-xs bg-white" /><select value={staffForm.role} onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })} className="rounded-lg border px-2.5 py-2 text-xs bg-white"><option value="teacher">Teacher</option><option value="main_tech">Main Lab Tech</option><option value="assistant_tech">Asst. Lab Tech</option><option value="admin">School Admin</option></select><button disabled={creatingStaff} className="rounded-lg bg-cyan-700 text-white text-xs font-semibold cursor-pointer">{creatingStaff ? 'Creating...' : 'Create Staff ID'}</button></form>
        {lastCreatedLogin && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs flex justify-between items-center"><span>Created <strong>{lastCreatedLogin.label}</strong> — Code: <strong className="font-mono">{lastCreatedLogin.schoolCode}</strong> | Staff ID: <strong className="font-mono">{lastCreatedLogin.staffId}</strong></span><button onClick={() => { navigator.clipboard?.writeText(`School Code: ${lastCreatedLogin.schoolCode} | Staff ID: ${lastCreatedLogin.staffId}`); notify('Copied!'); }} className="text-emerald-800 font-semibold cursor-pointer">Copy</button></div>}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{staff.map((st) => { const isSelf = st.id === profile.id, susp = st.active === false; return (<div key={st.id} className={`p-3 rounded-xl border space-y-2 ${susp ? 'bg-rose-50 border-rose-200' : 'bg-white border-slate-200'}`}>{editingStaffId === st.id ? <div className="space-y-1.5"><input value={editStaffName} onChange={(e) => setEditStaffName(e.target.value)} className="w-full rounded border px-2 py-1 text-xs" /><select value={editStaffRole} onChange={(e) => setEditStaffRole(e.target.value)} disabled={isSelf} className="w-full rounded border px-2 py-1 text-xs"><option value="teacher">Teacher</option><option value="assistant_tech">Asst. Tech</option><option value="main_tech">Main Tech</option><option value="admin">Admin</option></select><div className="flex justify-end gap-1"><button onClick={() => setEditingStaffId(null)} className="text-xs px-2 cursor-pointer">Cancel</button><button onClick={async () => { await supabase.from('profiles').update({ full_name: editStaffName.trim(), role: editStaffRole }).eq('id', st.id); setEditingStaffId(null); await refreshAll(); }} className="text-xs px-2 py-0.5 bg-emerald-600 text-white rounded cursor-pointer">Save</button></div></div> : <><div className="flex gap-1.5 flex-wrap"><span className="text-[10px] font-mono font-bold bg-slate-900 text-cyan-300 px-1.5 py-0.5 rounded">{st.staff_id || st.login_id}</span><span className="text-[10px] uppercase bg-slate-100 px-1.5 py-0.5 rounded">{String(st.role).replace('_', ' ')}</span>{susp && <span className="text-[10px] uppercase bg-rose-600 text-white px-1.5 py-0.5 rounded">Suspended</span>}</div><p className="text-xs font-bold truncate">{st.full_name}</p><div className="flex justify-end gap-1 pt-1 border-t"><button onClick={() => { setEditingStaffId(st.id); setEditStaffName(st.full_name); setEditStaffRole(st.role); }} className="px-2 py-1 border rounded text-[11px] cursor-pointer">Edit</button>{!isSelf && (<><button onClick={async () => { await supabase.from('profiles').update({ active: susp }).eq('id', st.id); await refreshAll(); }} className="px-2 py-1 border rounded text-[11px] cursor-pointer">{susp ? 'Activate' : 'Suspend'}</button><button onClick={async () => { if (window.confirm(`Delete ${st.full_name}?`)) { await supabase.from('profiles').delete().eq('id', st.id); await refreshAll(); } }} className="p-1 border border-rose-200 text-rose-600 rounded cursor-pointer"><Trash2 className="w-3 h-3" /></button></>)}</div></>}</div>); })}</div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 lg:col-span-2 space-y-3">
        <h2 className="text-sm font-bold">Saved Practical Templates ({templates.length})</h2>
        {templates.length === 0 ? <p className="text-xs text-slate-500">No templates saved yet.</p> : <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{templates.map((t) => <div key={t.id} className="p-3 rounded-xl border bg-slate-50">{editingTplId === t.id ? <div className="space-y-1.5"><input value={editTplTitle} onChange={(e) => setEditTplTitle(e.target.value)} className="w-full rounded border px-2 py-1 text-xs" /><input value={editTplNature} onChange={(e) => setEditTplNature(e.target.value)} className="w-full rounded border px-2 py-1 text-xs" /><div className="flex justify-end gap-1"><button onClick={() => setEditingTplId(null)} className="text-xs px-2 cursor-pointer">Cancel</button><button onClick={async () => { await supabase.from('practical_templates').update({ title: editTplTitle.trim(), experiment_nature: editTplNature.trim() }).eq('id', t.id); setEditingTplId(null); await refreshAll(); }} className="text-xs px-2 bg-emerald-600 text-white rounded cursor-pointer">Save</button></div></div> : <div className="flex justify-between"><div><p className="text-xs font-bold">{t.title}</p><p className="text-[11px] text-slate-500">{t.experiment_nature}</p></div><div className="flex gap-1"><button onClick={() => { setEditingTplId(t.id); setEditTplTitle(t.title); setEditTplNature(t.experiment_nature || ''); }} className="p-1 text-slate-500 cursor-pointer"><Edit3 className="w-3.5 h-3.5" /></button><button onClick={async () => { if (window.confirm('Delete template?')) { await supabase.from('practical_templates').delete().eq('id', t.id); await refreshAll(); } }} className="p-1 text-rose-500 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button></div></div>}</div>)}</div>}
      </div>
    </div>
  );
}

// ============================================================================
// 13. MAIN APPLICATION SHELL (Realtime Notifications + App Icon Badge)
// ============================================================================
function MainApp() {
  const [loading, setLoading] = useState(true);
  const [school, setSchool] = useState(null);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const [labs, setLabs] = useState([]);
  const [staff, setStaff] = useState([]);
  const [catalogue, setCatalogue] = useState([]);
  const [batches, setBatches] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [requisitionItems, setRequisitionItems] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [procurement, setProcurement] = useState([]);
  const [techLeave, setTechLeave] = useState([]);
  const [breakages, setBreakages] = useState([]);
  const [repairRecords, setRepairRecords] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [toast, setToast] = useState(null);
  const [tab, setTab] = useState('dashboard');

  const isOnboardingRef = useRef(false);
  const notify = useCallback((message, type = 'success') => { setToast({ message, type, id: Date.now() }); setTimeout(() => setToast(null), 4500); }, []);

  const reloadNotifications = useCallback(async () => {
    const { data } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(40);
    const list = data || [];
    setNotifications(list);
    updateAppBadge(list.filter((n) => !n.is_read).length);
  }, []);

  const loadWorkspaceData = useCallback(async (activeSession) => {
    if (!activeSession?.user) { setProfile(null); setSchool(null); setIsSuperAdmin(false); updateAppBadge(0); return; }
    try {
      const [ownerRes, profRes] = await Promise.all([supabase.rpc('is_super_admin'), supabase.from('profiles').select('*').eq('id', activeSession.user.id).maybeSingle()]);
      setIsSuperAdmin(Boolean(ownerRes.data));
      if (profRes.error) { notify(profRes.error.message, 'error'); return; }
      const prof = profRes.data;
      if (!prof || !prof.school_id) { setProfile(prof || null); setSchool(null); return; }
      setProfile(prof);
      if (prof.active === false) return;

      const [schRes, lRes, sRes, cRes, baRes, bkRes, rqRes, tpRes, prRes, lvRes, brRes, repRes, notifRes] = await Promise.all([
        supabase.from('schools').select('*').eq('id', prof.school_id).maybeSingle(),
        supabase.from('labs').select('*').order('name'),
        supabase.from('profiles').select('*').order('full_name'),
        supabase.from('catalogue_items').select('*').order('name'),
        supabase.from('stock_batches').select('*').order('expiry_date', { ascending: true, nullsFirst: false }),
        supabase.from('lab_bookings').select('*').order('booking_date', { ascending: false }).order('start_time', { ascending: true }),
        supabase.from('requisition_items').select('*'),
        supabase.from('practical_templates').select('*').order('title'),
        supabase.from('procurement_requests').select('*').order('created_at', { ascending: false }),
        supabase.from('tech_unavailability').select('*').order('start_date', { ascending: true }),
        supabase.from('breakage_records').select('*').order('created_at', { ascending: false }),
        supabase.from('repair_records').select('*').order('created_at', { ascending: false }),
        supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(40)
      ]);

      if (schRes.data) setSchool(schRes.data);
      setLabs(lRes.data || []); setStaff(sRes.data || []); setCatalogue(cRes.data || []);
      setBatches(baRes.data || []); setBookings(bkRes.data || []); setRequisitionItems(rqRes.data || []);
      setTemplates(tpRes.data || []); setProcurement(prRes.data || []); setTechLeave(lvRes.data || []);
      setBreakages(brRes.data || []); setRepairRecords(repRes.data || []);
      const notifList = notifRes.data || []; setNotifications(notifList);
      updateAppBadge(notifList.filter((n) => !n.is_read).length);
    } catch (err) { notify(err.message || 'Error loading workspace', 'error'); }
  }, [notify]);

  const refreshAll = useCallback(async () => {
    const { data: { session: active } } = await supabase.auth.getSession();
    if (active) { setSession(active); await loadWorkspaceData(active); }
  }, [loadWorkspaceData]);

  // Live Realtime Notifications + 45s fallback poll for App Icon Badge
  useEffect(() => {
    if (!profile?.id || !profile?.school_id || profile.active === false) return;
    const channel = supabase.channel(`m2-notif-${profile.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `school_id=eq.${profile.school_id}` }, (payload) => {
        const n = payload.new;
        const isMine = n.recipient_user_id === profile.id || (!n.recipient_user_id && n.recipient_role === profile.role);
        if (isMine) {
          reloadNotifications();
          notify(`${n.title}: ${n.body}`);
          try { if ('Notification' in window && Notification.permission === 'granted') new Notification(n.title, { body: n.body, icon: '/icon.svg' }); } catch { /* ignore */ }
        }
      }).subscribe();
    const poll = setInterval(reloadNotifications, 45000);
    return () => { supabase.removeChannel(channel); clearInterval(poll); };
  }, [profile, reloadNotifications, notify]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try { const { data: { session: cur } } = await supabase.auth.getSession(); if (!mounted) return; setSession(cur); if (cur) await loadWorkspaceData(cur); }
      finally { if (mounted) setLoading(false); }
    })();
    const { data: sub } = supabase.auth.onAuthStateChange(async (_e, s) => {
      if (isOnboardingRef.current) return;
      setSession(s);
      if (s) await loadWorkspaceData(s);
      else { setProfile(null); setSchool(null); setIsSuperAdmin(false); setNotifications([]); updateAppBadge(0); }
    });
    return () => { mounted = false; sub?.subscription?.unsubscribe(); };
  }, [loadWorkspaceData]);

  const signOut = async () => {
    await supabase.auth.signOut();
    try { Object.keys(localStorage).forEach((k) => { if (k.startsWith('sb-') || k.startsWith('m2_')) localStorage.removeItem(k); }); sessionStorage.clear(); } catch { /* ignore */ }
    setProfile(null); setSchool(null); setSession(null); setIsSuperAdmin(false); setNotifications([]); setTab('dashboard'); updateAppBadge(0); notify('Signed out safely');
  };

  const ctx = { isOnboardingRef, setSession, setProfile, setSchool, setTab, school, session, profile, labs, staff, catalogue, batches, bookings, requisitionItems, templates, procurement, techLeave, breakages, repairRecords, notifications, reloadNotifications, refreshAll, signOut, notify };

  let screenContent = null;
  if (loading) screenContent = <div className="min-h-screen flex flex-col justify-between bg-slate-950"><div className="flex-1 flex items-center justify-center"><EffervescentFlask label="Loading M² | Maabara Manager..." darkBg={true} size={145} /></div><ClickDraftFooter darkBg={true} /></div>;
  else if (!session) screenContent = <AuthScreen ctx={ctx} />;
  else if (isSuperAdmin && (!profile || !school)) screenContent = <div className="min-h-screen bg-slate-50 flex flex-col"><header className="sticky top-0 z-30 bg-slate-950 text-white border-b border-cyan-900/50 px-4 py-2.5"><div className="max-w-7xl mx-auto flex justify-between items-center"><div className="flex items-center gap-2.5"><AtomLogo animate={false} size={32} darkBg={true} /><div><span className="text-base font-extrabold">M² <span className="text-cyan-400">|</span> Owner Platform</span></div></div><button onClick={signOut} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer"><LogOut className="w-3.5 h-3.5" /> Sign Out</button></div></header><main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6"><OwnerPortalTab ctx={ctx} /></main><ClickDraftFooter /></div>;
  else if (profile && profile.active === false) screenContent = <div className="min-h-screen bg-slate-950 flex flex-col justify-between"><div className="flex-1 flex items-center justify-center p-4"><div className="max-w-md w-full bg-white rounded-2xl p-6 text-center space-y-4"><div className="mx-auto w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center font-extrabold text-lg">M²</div><h2 className="text-base font-extrabold">Account Suspended</h2><p className="text-xs text-slate-600">Your staff account ({profile.staff_id}) has been deactivated by your School Admin.</p><button onClick={signOut} className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white cursor-pointer">Sign Out</button></div></div><ClickDraftFooter darkBg={true} /></div>;
  else if (!profile || !school) screenContent = <div className="min-h-screen bg-slate-950 flex flex-col justify-between"><div className="flex-1 flex items-center justify-center p-4"><div className="max-w-md w-full bg-white rounded-2xl p-6 text-center space-y-4"><div className="mx-auto w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-extrabold text-lg">M²</div><h2 className="text-base font-extrabold">Account Not Linked to a School</h2><p className="text-xs text-slate-600">Sign out and register your school or ask your Admin to generate your Staff ID.</p><button onClick={signOut} className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white cursor-pointer">Sign Out</button></div></div><ClickDraftFooter darkBg={true} /></div>;
  else if (school.approval_status !== 'approved' && !isSuperAdmin) {
    const isRej = school.approval_status === 'rejected', myId = profile?.staff_id || 'ADM-001';
    screenContent = <div className="min-h-screen bg-slate-950 flex flex-col justify-between"><div className="flex-1 flex items-center justify-center p-4"><div className="max-w-md w-full bg-white rounded-2xl p-6 text-center space-y-4"><div className={`mx-auto w-12 h-12 rounded-full flex items-center justify-center font-extrabold text-lg ${isRej ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-700'}`}>M²</div><h1 className="text-lg font-extrabold">{isRej ? 'Registration Declined' : 'Pending Owner Approval'}</h1><p className="text-xs text-slate-600">{isRej ? 'Contact Click & Draft.' : `Save your School Code & Staff ID below for login once approved.`}</p><div className="bg-slate-50 border rounded-xl p-3.5 text-left text-xs space-y-1.5"><div className="flex justify-between"><span><strong>School Code:</strong> <span className="font-mono text-cyan-800 font-bold">{school.school_code}</span></span><button onClick={() => { navigator.clipboard?.writeText(`School Code: ${school.school_code} | Staff ID: ${myId}`); notify('Copied!'); }} className="text-cyan-700 font-semibold cursor-pointer">Copy</button></div><p><strong>Admin Staff ID:</strong> <span className="font-mono font-bold">{myId}</span></p><p><strong>Reg No.:</strong> <span className="font-mono font-bold">{school.reg_number}</span></p></div><div className="flex gap-2"><button onClick={refreshAll} className="flex-1 rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white cursor-pointer">Check Status</button><button onClick={signOut} className="flex-1 rounded-xl border py-2 text-xs font-semibold cursor-pointer">Sign Out</button></div></div></div><ClickDraftFooter darkBg={true} /></div>;
  } else {
    const planLabel = String(school?.subscription_plan || 'trial').replace('_', ' ');
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const daysPastExpiry = school?.subscription_ends_at ? Math.floor((today - new Date(school.subscription_ends_at)) / 86400000) : 0;
    const isLocked = !isSuperAdmin && (school?.is_manually_locked || daysPastExpiry > 5);
    const inGrace = !isLocked && daysPastExpiry > 0, expSoon = !isLocked && !inGrace && daysPastExpiry >= -7;

    if (isLocked) screenContent = <div className="min-h-screen bg-slate-950 flex flex-col justify-between"><div className="flex-1 flex items-center justify-center p-4"><div className="max-w-md w-full bg-white rounded-2xl p-6 text-center space-y-4"><div className="mx-auto w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center font-extrabold text-lg">M²</div><h1 className="text-lg font-extrabold">Access Period Ended</h1><p className="text-xs text-slate-600"><strong>{school.name}</strong> ({school.reg_number}) {planLabel} period ended on {school.subscription_ends_at}.</p><button onClick={signOut} className="w-full rounded-xl border py-2 text-xs font-semibold cursor-pointer">Sign Out</button></div></div><ClickDraftFooter darkBg={true} /></div>;
    else {
      const navItems = [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'main_tech', 'assistant_tech', 'teacher'] },
        { id: 'catalogue', label: 'Catalogue', icon: FlaskConical, roles: ['admin', 'main_tech', 'assistant_tech', 'teacher'] },
        { id: 'bookings', label: 'Bookings', icon: CalendarDays, roles: ['admin', 'main_tech', 'assistant_tech', 'teacher'] },
        { id: 'breakages', label: 'Breakages & Repairs', icon: Wrench, roles: ['admin', 'main_tech', 'assistant_tech', 'teacher'] },
        { id: 'procurement', label: 'Procurement', icon: ShoppingCart, roles: ['admin', 'main_tech', 'assistant_tech'] },
        { id: 'reports', label: 'Reports', icon: BarChart3, roles: ['admin', 'main_tech', 'assistant_tech', 'teacher'] },
        { id: 'admin', label: 'School Setup', icon: Settings, roles: ['admin'] }
      ].filter((i) => i.roles.includes(profile.role));
      if (isSuperAdmin) navItems.push({ id: 'owner', label: 'Owner Console', icon: Crown, roles: ['admin', 'main_tech', 'assistant_tech', 'teacher'] });

      screenContent = (
        <div className="min-h-screen bg-slate-50 flex flex-col">
          <header className="sticky top-0 z-30 bg-slate-950 text-white border-b border-cyan-900/50 px-4 py-2.5 shadow-sm">
            <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <AtomLogo animate={false} size={32} darkBg={true} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><span className="text-sm sm:text-base font-extrabold">M² <span className="text-cyan-400">|</span> Maabara Manager</span><span className="hidden sm:inline-block text-[10px] font-bold uppercase bg-cyan-500/20 border border-cyan-400/30 text-cyan-200 px-2 py-0.5 rounded-full">{String(profile.role).replace('_', ' ')}</span>{school?.subscription_plan === 'pro_bono' && <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-bold uppercase bg-fuchsia-500/20 border border-fuchsia-400/30 text-fuchsia-200 px-2 py-0.5 rounded-full"><Award className="w-3 h-3" /> Pro Bono</span>}</div>
                  <p className="text-[11px] text-slate-300 truncate">{school?.name} • <span className="font-mono text-cyan-300">{school?.school_code}</span></p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <InstallPwaButton darkBg={true} />
                <NotificationBell ctx={ctx} onNavigate={setTab} />
                <span className="hidden md:inline text-xs font-mono text-cyan-200">{profile.staff_id}</span>
                <button onClick={signOut} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer"><LogOut className="w-3.5 h-3.5" /><span className="hidden sm:inline">Sign Out</span></button>
              </div>
            </div>
          </header>
          {(expSoon || inGrace) && <div className={`px-4 py-2 text-xs font-semibold text-center ${inGrace ? 'bg-rose-600 text-white' : 'bg-amber-100 text-amber-900 border-b border-amber-200'}`}>{inGrace ? `Grace Period: ended ${school.subscription_ends_at}. Locks in ${5 - daysPastExpiry} day(s).` : `Reminder: ${planLabel} ends ${school.subscription_ends_at}.`}</div>}
          <nav className="bg-white border-b border-slate-200 px-4 overflow-x-auto"><div className="max-w-7xl mx-auto flex gap-1 py-1.5">{navItems.map((item) => { const Icon = item.icon; return <button key={item.id} onClick={() => setTab(item.id)} className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${tab === item.id ? 'bg-slate-900 text-cyan-300 shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}><Icon className="w-3.5 h-3.5" />{item.label}</button>; })}</div></nav>
          <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
            {tab === 'dashboard' && <DashboardTab ctx={ctx} onNavigate={setTab} />}
            {tab === 'catalogue' && <CatalogueTab ctx={ctx} onNavigate={setTab} />}
            {tab === 'bookings' && <BookingsTab ctx={ctx} />}
            {tab === 'breakages' && <BreakagesTab ctx={ctx} />}
            {tab === 'procurement' && <ProcurementTab ctx={ctx} />}
            {tab === 'reports' && <ReportsTab ctx={ctx} />}
            {tab === 'admin' && profile.role === 'admin' && <AdminSettingsTab ctx={ctx} />}
            {tab === 'owner' && isSuperAdmin && <OwnerPortalTab ctx={ctx} />}
          </main>
          <ClickDraftFooter />
        </div>
      );
    }
  }

  return (<>{screenContent}{toast && <div className={`fixed bottom-4 right-4 z-[100] px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg text-white ${toast.type === 'error' ? 'bg-rose-600' : 'bg-cyan-700'}`}>{toast.message}</div>}</>);
}

ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><AppErrorBoundary><MainApp /></AppErrorBoundary></React.StrictMode>);
