import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import {
  AlertCircle, AlertTriangle, Award, BarChart3, BookmarkPlus, Building,
  Building2, Calendar, CalendarClock, CalendarDays, CalendarPlus, Check,
  CheckCircle, CheckCircle2, Clock, Copy, Crown, Download, Edit3, FileDown,
  FileSpreadsheet, FileText, FlaskConical, KeyRound, LayoutDashboard, Lock,
  LogOut, MapPin, PackageCheck, PackagePlus, Plus, Scale, Search, Settings,
  ShieldAlert, ShieldCheck, ShoppingCart, Sparkles, Trash2, Unlock,
  UserPlus, UserX, X, XCircle
} from 'lucide-react';
import './index.css';

// ============================================================================
// 1. SUPABASE CONNECTION
// ============================================================================
const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://stvahbcenqelwkialowz.supabase.co';
const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_Mp-101QBt8Jbx0I8xKRWUw_fVnv6Ahb';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const createStaffAuthClient = () =>
  createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });

// ============================================================================
// 2. ERROR BOUNDARY
// ============================================================================
class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl p-6 shadow-xl text-center space-y-3">
            <div className="mx-auto w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center font-extrabold text-lg">M²</div>
            <h2 className="text-base font-extrabold text-slate-900">Something went wrong loading this view</h2>
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5">{this.state.message}</p>
            <button onClick={() => window.location.reload()} className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer">
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// 3. HELPERS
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
  if (sid.startsWith(`${sc}-`)) return `${sid}@school.m2`;
  return `${sc}-${sid}@school.m2`;
}

function getExpiryTier(expiryDate) {
  if (!expiryDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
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

function downloadSurchargeSlipPdf({ school, record, itemName }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a5', orientation: 'portrait' });
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 148, 28, 'F');
  doc.setFillColor(8, 145, 178);
  doc.rect(0, 26, 148, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text((school?.name || 'Maabara Manager School').toUpperCase(), 74, 12, { align: 'center' });
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(school?.motto_or_address || 'Science Department — Official Breakage Surcharge Slip', 74, 18.5, { align: 'center' });
  doc.text(`Reg: ${school?.reg_number || '-'}  |  Receipt Ref: ${record.receipt_ref}`, 74, 23.5, { align: 'center' });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('LABORATORY APPARATUS SURCHARGE NOTICE', 12, 38);

  const dueDate = record.extended_due_date || record.original_due_date || 'Immediate';
  const statusLabel =
    record.liability_status === 'surcharged_cleared' ? 'CLEARED / PAID'
    : record.liability_status === 'waived' ? 'WAIVED'
    : record.liability_status === 'accidental' ? 'ACCIDENTAL (NO CHARGE)'
    : 'SURCHARGED (PENDING PAYMENT)';

  autoTable(doc, {
    startY: 43,
    margin: { left: 12, right: 12 },
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42] },
    head: [['Field', 'Details']],
    body: [
      ['Student Name', record.student_name],
      ['Admission No.', record.admission_number],
      ['Apparatus Broken', itemName],
      ['Quantity Broken', String(record.qty_broken)],
      ['Unit Cost (KES)', Number(record.unit_cost).toFixed(2)],
      ['Total Surcharge (KES)', String(record.liability_status || '').startsWith('surcharged') ? Number(record.total_cost).toFixed(2) : '0.00'],
      ['Status', statusLabel],
      ['Payment Deadline', dueDate],
      ['Bursar Receipt Ref', record.bursar_ref || 'Pending Bursar Clearance'],
      ['Notes / Extension', record.extension_reason || record.waiver_or_note || '-']
    ]
  });

  const finalY = doc.lastAutoTable.finalY + 14;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text('Lab Technician Sign: _____________________', 12, finalY);
  doc.text('Bursar / Accounts Stamp: _________________', 80, finalY);
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`M² | Maabara Manager by Click & Draft — ${new Date().toLocaleString()}`, 74, 200, { align: 'center' });
  doc.save(`Surcharge_${record.admission_number}_${record.receipt_ref}.pdf`);
}

function downloadReportPdf({ school, title, subtitle, columns, rows, filename }) {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setFillColor(8, 145, 178);
  doc.rect(0, 23, pageWidth, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`${school?.name || 'Maabara Manager'} (${school?.school_code || school?.reg_number || ''})`, 14, 11);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`${title}  |  Generated: ${new Date().toLocaleString()}`, 14, 18);
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(9);
  if (subtitle) doc.text(subtitle, 14, 31);

  autoTable(doc, {
    startY: subtitle ? 35 : 30,
    head: [columns],
    body: rows,
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [8, 145, 178], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [240, 249, 255] }
  });
  doc.save(`${filename}.pdf`);
}

function downloadCsv({ columns, rows, filename }) {
  const esc = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const csv = [columns.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ============================================================================
// 4. BRANDING, LEGAL MODALS & FOOTER
// ============================================================================
function AtomLogo({ animate = true, size = 34, darkBg = false }) {
  const s1 = darkBg ? '#22d3ee' : '#0891b2';
  const s2 = darkBg ? '#818cf8' : '#1e3a8a';
  const s3 = darkBg ? '#34d399' : '#0e7490';
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className="shrink-0" aria-hidden="true">
      <circle cx="32" cy="32" r="4.5" fill={darkBg ? '#22d3ee' : '#1e3a8a'} />
      <g className={animate ? 'animate-orbit-slow' : 'hover:animate-spin'}>
        <ellipse cx="32" cy="32" rx="24" ry="9.5" transform="rotate(30 32 32)" stroke={s1} strokeWidth="2.2" />
        <circle cx="52.5" cy="44" r="2.8" fill={darkBg ? '#f472b6' : '#0891b2'} />
      </g>
      <g className={animate ? 'animate-orbit-reverse' : ''}>
        <ellipse cx="32" cy="32" rx="24" ry="9.5" transform="rotate(-30 32 32)" stroke={s2} strokeWidth="2.2" />
        <circle cx="11.5" cy="44" r="2.8" fill={darkBg ? '#34d399' : '#1e3a8a'} />
      </g>
      <ellipse cx="32" cy="32" rx="24" ry="9.5" transform="rotate(90 32 32)" stroke={s3} strokeWidth="1.8" />
    </svg>
  );
}

function EffervescentFlask({ label = '', darkBg = false, size = 160 }) {
  const gs = darkBg ? '#67e8f9' : '#0f172a';
  const gf = darkBg ? 'rgba(15, 23, 42, 0.4)' : 'rgba(240, 249, 255, 0.85)';
  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <svg width={size} height={Math.round(size * 1.15)} viewBox="0 0 160 184" fill="none" aria-label="Effervescent conical flask animation">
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
          <circle cx="48" cy="154" r="3.5" fill="#a5f3fc" className="animate-bubble-1" />
          <circle cx="64" cy="150" r="4.5" fill="#f5d0fe" className="animate-bubble-2" />
          <circle cx="80" cy="156" r="3.8" fill="#ffffff" opacity="0.9" className="animate-bubble-3" />
          <circle cx="96" cy="152" r="4.2" fill="#6ee7b7" className="animate-bubble-4" />
          <circle cx="110" cy="155" r="3" fill="#a5f3fc" className="animate-bubble-1" />
          <circle cx="72" cy="136" r="3.2" fill="#f0abfc" className="animate-bubble-3" />
          <circle cx="88" cy="132" r="2.8" fill="#ffffff" opacity="0.85" className="animate-bubble-2" />
          <circle cx="78" cy="112" r="3.4" fill="#67e8f9" className="animate-bubble-4" />
        </g>
        <path d="M59 47 L63 49 L63 72 L25 154" stroke="#e879f9" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" className="animate-rivulet-left" />
        <path d="M101 47 L97 49 L97 72 L135 154" stroke="#22d3ee" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" className="animate-rivulet-right" />
        <circle cx="59" cy="47" r="4" fill="#f0abfc" className="animate-bead-left" />
        <circle cx="101" cy="47" r="4" fill="#22d3ee" className="animate-bead-right" />
        <g className="animate-foam-1"><circle cx="65" cy="42" r="9.5" fill="url(#foamGrad)" /><circle cx="80" cy="36" r="12.5" fill="#f0abfc" /><circle cx="95" cy="42" r="9" fill="#67e8f9" /><circle cx="58" cy="45" r="5" fill="#e879f9" /><circle cx="102" cy="45" r="5" fill="#22d3ee" /></g>
        <g className="animate-foam-2"><circle cx="72" cy="46" r="8" fill="#6ee7b7" opacity="0.92" /><circle cx="88" cy="45" r="8.5" fill="#e879f9" opacity="0.92" /><circle cx="80" cy="24" r="4" fill="#a5f3fc" opacity="0.85" /><circle cx="71" cy="27" r="2.8" fill="#f5d0fe" opacity="0.8" /></g>
        <path d="M64 46 L96 46 L96 72 L134 152 Q138 162 126 162 L34 162 Q22 162 26 152 L64 72 Z" stroke={gs} strokeWidth="3.5" strokeLinejoin="round" fill={gf} fillOpacity="0.16" />
        <rect x="57" y="42" width="46" height="6" rx="3" stroke={gs} strokeWidth="2.8" fill={darkBg ? '#0f172a' : '#ffffff'} />
        <line x1="68" y1="82" x2="40" y2="144" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.35" />
        <line x1="88" y1="104" x2="102" y2="104" stroke={gs} strokeWidth="2" strokeLinecap="round" opacity="0.7" />
        <line x1="93" y1="122" x2="110" y2="122" stroke={gs} strokeWidth="2" strokeLinecap="round" opacity="0.7" />
        <line x1="98" y1="140" x2="118" y2="140" stroke={gs} strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      </svg>
      {label && <p className={`text-sm font-semibold ${darkBg ? 'text-cyan-200' : 'text-slate-700'}`}>{label}</p>}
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
          <div className="flex items-center gap-2">
            {isTerms ? <Scale className="w-4 h-4 text-cyan-400" /> : <FileText className="w-4 h-4 text-cyan-400" />}
            <h3 className="text-sm font-extrabold">{isTerms ? 'Terms of Service — M² | Maabara Manager' : 'Privacy Policy — M² | Maabara Manager'}</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-5 overflow-y-auto text-xs text-slate-700 space-y-3.5 leading-relaxed">
          <p className="text-[11px] text-slate-500">Effective Date: December 2026 • Operated by <strong>Click &amp; Draft</strong> (Designed by <strong>Ian Luyali</strong>)</p>
          {isTerms ? (
            <>
              <div><h4 className="font-bold text-slate-900">1. Platform Purpose &amp; Acceptance</h4><p>M² | Maabara Manager is an institutional laboratory catalogue, practical scheduling, breakage tracking, and reporting platform provided by Click &amp; Draft. By registering a school or signing in, your institution agrees to these terms.</p></div>
              <div><h4 className="font-bold text-slate-900">2. School Registration, Trials &amp; Approval</h4><p>All school registrations are reviewed and approved by Click &amp; Draft before activation. Approved schools may be granted a Trial Run, Pro Bono offer, or paid subscription (Monthly, Termly, or Yearly). Upon expiration of the active period and any 5-day grace window, access is automatically suspended until renewed.</p></div>
              <div><h4 className="font-bold text-slate-900">3. Institutional Responsibility &amp; Safety</h4><p>Schools remain solely responsible for physical laboratory safety, chemical handling, expiry verification, and financial collection of student breakage surcharges. Surcharge slips serve solely as internal school administrative records.</p></div>
              <div><h4 className="font-bold text-slate-900">4. Role-Based Staff IDs &amp; Security</h4><p>Accounts use School Codes and auto-generated Staff IDs with role-restricted permissions. School Admins are solely responsible for safeguarding passwords issued to Teachers and Technicians. Forgotten passwords can be reset by Click &amp; Draft upon institutional verification.</p></div>
              <div><h4 className="font-bold text-slate-900">5. Intellectual Property</h4><p>All software design, branding, and workflows remain the intellectual property of Click &amp; Draft.</p></div>
            </>
          ) : (
            <>
              <div><h4 className="font-bold text-slate-900">1. Privacy-First Design (Zero Personal Email/Phone Collection)</h4><p>We do <strong>not</strong> collect staff personal email addresses or phone numbers during school registration or staff onboarding—accounts operate using system-generated School Codes, Staff IDs, and role labels.</p></div>
              <div><h4 className="font-bold text-slate-900">2. Student Breakage Records</h4><p>Student names and unique admission numbers entered under Breakages are recorded strictly by authorized school staff for internal apparatus accountability, bursar clearance, and surcharge receipts. This data belongs solely to the school.</p></div>
              <div><h4 className="font-bold text-slate-900">3. Strict Tenant Isolation</h4><p>Every school operates inside an isolated workspace enforced by PostgreSQL Row-Level Security (RLS). No passwords are cached by the application.</p></div>
              <div><h4 className="font-bold text-slate-900">4. Data Retention &amp; Deletion</h4><p>If a subscription expires, records are preserved safely for renewal. Institutions may request export or permanent deletion by contacting Click &amp; Draft.</p></div>
              <div><h4 className="font-bold text-slate-900">5. Data Protection &amp; Contact</h4><p>Aligned with the Kenya Data Protection Act, 2019 principles of data minimization. Contact <strong>luyashliz@gmail.com</strong> or <strong>+254 727 987 669</strong>.</p></div>
            </>
          )}
        </div>
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end"><button onClick={onClose} className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer">Close</button></div>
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
            <a href="tel:+254727987669" className="hover:text-cyan-500 transition">Tel: +254 727 987 669</a>
            <a href="mailto:luyashliz@gmail.com" className="hover:text-cyan-500 transition">General: luyashliz@gmail.com</a>
            <a href="mailto:ianlinyali@gmail.com" className="hover:text-cyan-500 transition">Dev: ianlinyali@gmail.com</a>
            <a href="mailto:ianlinyali78@mwalimu.tsc.go.ke" className="hover:text-cyan-500 transition">TSC: ianlinyali78@mwalimu.tsc.go.ke</a>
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
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  if (isInstalled || !deferredPrompt) return null;
  return (
    <button
      onClick={async () => { deferredPrompt.prompt(); const { outcome } = await deferredPrompt.userChoice; if (outcome === 'accepted') setIsInstalled(true); setDeferredPrompt(null); }}
      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-sm active:scale-95 transition cursor-pointer ${darkBg ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400' : 'bg-cyan-600 text-white hover:bg-cyan-700'}`}
    >
      <Download className="h-3.5 w-3.5" /><span>Install App</span>
    </button>
  );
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
      setSchoolMatches(data || []);
      setSearchingSchools(false);
    }, 220);
    return () => clearTimeout(timer);
  }, [schoolQuery, selectedSchool]);

  const switchMode = (newMode) => {
    setMode(newMode); setError(''); setSchoolQuery(''); setSchoolMatches([]);
    setSelectedSchool(null); setStaffIdInput(''); setPassword(''); setSchoolName(''); setRegPass('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const cleanId = staffIdInput.trim();
      let loginEmail = '';
      if (cleanId.includes('@')) loginEmail = cleanId.toLowerCase();
      else {
        if (!selectedSchool) throw new Error('Please search and select your School Name / Code first.');
        loginEmail = buildStaffAuthEmail(selectedSchool.school_code, cleanId);
      }

      let { error: signErr } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
      if (signErr && selectedSchool && !cleanId.includes('@')) {
        const legacyEmail = `${selectedSchool.school_code.toLowerCase()}@school.m2`;
        if (legacyEmail !== loginEmail) {
          const retry = await supabase.auth.signInWithPassword({ email: legacyEmail, password });
          if (!retry.error) signErr = null;
        }
      }
      if (signErr) throw signErr;
      setStaffIdInput(''); setPassword(''); setSelectedSchool(null); setSchoolQuery('');
      await refreshAll();
      notify('Signed in!');
    } catch (err) {
      setError(err.message === 'Invalid login credentials' ? 'Invalid School, Staff ID, or Password.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleOnboard = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    isOnboardingRef.current = true;
    try {
      const generatedSchoolCode = generateSchoolCode(schoolName);
      const adminStaffId = 'ADM-001';
      const sysEmail = buildStaffAuthEmail(generatedSchoolCode, adminStaffId);

      const { data: authData, error: signUpErr } = await supabase.auth.signUp({ email: sysEmail, password: regPass });
      if (signUpErr) throw signUpErr;
      if (!authData.session) throw new Error('Turn OFF "Confirm email" in Supabase Authentication -> Sign In / Providers.');

      const { data: regData, error: rpcErr } = await supabase.rpc('onboard_school', {
        p_school_name: schoolName.trim(), p_school_code: generatedSchoolCode, p_staff_id: adminStaffId, p_sys_email: sysEmail
      });
      if (rpcErr) { await supabase.auth.signOut(); throw rpcErr; }

      if (regData && regData.school_id) {
        setSession(authData.session);
        setProfile({ id: authData.user.id, school_id: regData.school_id, full_name: 'School Administrator', staff_id: adminStaffId, login_id: `${generatedSchoolCode}-${adminStaffId}`, email: sysEmail, role: 'admin', active: true, is_super_admin: false });
        setSchool({ id: regData.school_id, reg_number: regData.reg_number, school_code: regData.school_code || generatedSchoolCode, name: regData.school_name, approval_status: regData.approval_status || 'pending_approval', subscription_plan: 'trial' });
      }
      setSchoolName(''); setRegPass('');
      isOnboardingRef.current = false;
      await refreshAll();
      notify(`Registered! School Code: ${generatedSchoolCode} | Admin ID: ADM-001`);
    } catch (err) {
      isOnboardingRef.current = false;
      setError(err.message);
    } finally {
      isOnboardingRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-950">
      <div className="flex-1 grid lg:grid-cols-12">
        <div className="lg:col-span-7 relative overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-cyan-950 text-white p-6 sm:p-10 lg:p-14 flex flex-col justify-between">
          <div className="absolute inset-0 opacity-15 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #38bdf8 1px, transparent 0)', backgroundSize: '28px 28px' }} />
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="bg-slate-900/80 border border-cyan-500/30 rounded-2xl p-2 shadow-lg"><AtomLogo animate={true} size={36} darkBg={true} /></div>
              <div><h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">M² <span className="text-cyan-400">|</span> Maabara Manager</h1><p className="text-xs text-cyan-200/80">Unified Science Laboratory Operations Platform</p></div>
            </div>
            <InstallPwaButton darkBg={true} />
          </div>

          <div className="relative z-10 my-8 lg:my-0 grid md:grid-cols-12 items-center gap-6">
            <div className="md:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 px-3 py-1 text-[11px] font-semibold text-cyan-300"><Sparkles className="w-3.5 h-3.5" /> Chemistry • Biology • Physics</span>
              <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight text-white">Precision Control for Every Bench, Reagent &amp; Practical.</h2>
              <p className="text-sm text-slate-300 leading-relaxed">Manage shared multi-room catalogues, clash-free lab schedules with smart 40-minute reset buffers, FEFO chemical expiry alerts, and student breakage surcharge receipts—with role-restricted staff IDs.</p>
              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <div className="rounded-xl bg-white/5 border border-white/10 p-3"><p className="text-xs font-bold text-cyan-300">Smart Buffers</p><p className="text-[11px] text-slate-300 mt-0.5">40m prep lock for practicals; 0m for study visits.</p></div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3"><p className="text-xs font-bold text-fuchsia-300">Expiry Watch</p><p className="text-[11px] text-slate-300 mt-0.5">1-year, 6-month &amp; expired batch alerts.</p></div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3"><p className="text-xs font-bold text-emerald-300">Role Privileges</p><p className="text-[11px] text-slate-300 mt-0.5">Separate Admin, Main Tech, Asst. Tech &amp; Teacher access.</p></div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3"><p className="text-xs font-bold text-sky-300">Privacy First</p><p className="text-[11px] text-slate-300 mt-0.5">Zero personal emails; school-coded Staff IDs.</p></div>
              </div>
            </div>
            <div className="md:col-span-5 flex justify-center"><EffervescentFlask darkBg={true} size={185} /></div>
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 border-t border-white/10 pt-4">
            <span>Installable PWA • Desktop, Tablet &amp; Mobile Ready</span>
            <span className="font-mono text-cyan-300/80">M² Scientific Suite</span>
          </div>
        </div>

        <div className="lg:col-span-5 bg-slate-50 flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-6 sm:p-8">
            <div className="mb-5">
              <h3 className="text-xl font-extrabold text-slate-900">{mode === 'login' ? 'Sign In to Your School Lab' : 'Register Your School'}</h3>
              <p className="text-xs text-slate-500 mt-1">{mode === 'login' ? 'Select your school by name/code, then enter your unique Staff ID & password.' : 'Zero personal info required—generates your School Code & Admin ID (ADM-001).'}</p>
            </div>

            <div className="flex rounded-xl bg-slate-100 p-1 mb-5 gap-1">
              <button type="button" onClick={() => switchMode('login')} className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold rounded-lg transition cursor-pointer ${mode === 'login' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}><KeyRound className="w-3.5 h-3.5" /> Staff Login</button>
              <button type="button" onClick={() => switchMode('onboard')} className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold rounded-lg transition cursor-pointer ${mode === 'onboard' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}><Building2 className="w-3.5 h-3.5" /> Register School</button>
            </div>

            {error && <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">{error}</div>}

            {mode === 'login' ? (
              <form onSubmit={handleLogin} autoComplete="off" className="space-y-4">
                <div className="relative">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">School Name or Code</label>
                  {selectedSchool ? (
                    <div className="flex items-center justify-between rounded-xl border border-cyan-500 bg-cyan-50 px-3.5 py-2.5 text-xs">
                      <div><strong className="text-slate-900 block">{selectedSchool.name}</strong><span className="font-mono text-cyan-800 font-semibold">Code: {selectedSchool.school_code}</span></div>
                      <button type="button" onClick={() => { setSelectedSchool(null); setSchoolQuery(''); }} className="text-cyan-800 font-semibold underline cursor-pointer">Change</button>
                    </div>
                  ) : (
                    <>
                      <input type="text" name="m2_school_search" autoComplete="off" value={schoolQuery} onChange={(e) => setSchoolQuery(e.target.value)} placeholder="Type 2+ letters of school name or code..." className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-cyan-600 focus:outline-none" />
                      {(schoolMatches.length > 0 || searchingSchools) && (
                        <div className="absolute z-20 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                          {searchingSchools ? <p className="p-3 text-xs text-slate-500">Searching schools...</p> : schoolMatches.map((s) => (
                            <button key={s.id} type="button" onClick={() => { setSelectedSchool(s); setSchoolQuery(s.name); setSchoolMatches([]); }} className="w-full text-left px-3.5 py-2.5 hover:bg-cyan-50 border-b border-slate-100 last:border-none flex items-center justify-between gap-2 cursor-pointer">
                              <span className="text-xs font-semibold text-slate-900 truncate">{s.name}</span>
                              <span className="text-[11px] font-mono bg-slate-100 text-cyan-800 px-2 py-0.5 rounded shrink-0">{s.school_code}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
                <div><label className="block text-xs font-semibold text-slate-700 mb-1">Staff ID</label><input type="text" name="m2_staff_id" autoComplete="off" required value={staffIdInput} onChange={(e) => setStaffIdInput(e.target.value)} placeholder="e.g. ADM-001, MT-001, TCH-001" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-cyan-600 focus:outline-none" /></div>
                <div><label className="block text-xs font-semibold text-slate-700 mb-1">Password</label><input type="password" name="m2_login_pass" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-cyan-600 focus:outline-none" /></div>
                <button disabled={busy} className="w-full rounded-xl bg-gradient-to-r from-slate-900 via-blue-900 to-cyan-700 py-3 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60 transition cursor-pointer shadow-md">{busy ? 'Authenticating...' : 'Enter Laboratory Workspace'}</button>
                <p className="text-[11px] text-center text-slate-500 pt-1">Forgot a password? Contact your School Admin or Click &amp; Draft.</p>
              </form>
            ) : (
              <form onSubmit={handleOnboard} autoComplete="off" className="space-y-4">
                <div><label className="block text-xs font-semibold text-slate-700 mb-1">School Name *</label><input name="m2_reg_school" autoComplete="off" required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="e.g. Nakuru Teachers High School" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" /></div>
                <div><label className="block text-xs font-semibold text-slate-700 mb-1">Create School Admin Password *</label><input type="password" name="m2_reg_pass" autoComplete="new-password" required minLength={6} value={regPass} onChange={(e) => setRegPass(e.target.value)} placeholder="Min 6 characters" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" /></div>
                <p className="text-[11px] text-slate-500 leading-relaxed">Zero personal info collected. Generates your unique <strong>School Code</strong>, Admin Staff ID (<strong>ADM-001</strong>), and <strong>Reg No.</strong> for owner approval.</p>
                <button disabled={busy} className="w-full rounded-xl bg-gradient-to-r from-slate-900 via-blue-900 to-cyan-700 py-3 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60 transition cursor-pointer shadow-md">{busy ? 'Generating School Workspace...' : 'Submit School Registration'}</button>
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
    setLoadingList(true);
    setFetchError('');
    try {
      const [schRes, profRes] = await Promise.all([
        supabase.from('schools').select('*').order('created_at', { ascending: false }),
        supabase.from('profiles').select('id, school_id, full_name, staff_id, login_id, email, role')
      ]);
      if (schRes.error) throw schRes.error;
      const profilesData = profRes.data || [];
      setAllProfiles(profilesData);
      const merged = (schRes.data || []).map((s) => {
        const schoolAccounts = profilesData.filter((p) => p.school_id === s.id);
        return { ...s, accounts_count: schoolAccounts.length };
      });
      merged.sort((a, b) => (a.approval_status === 'pending_approval' ? -1 : b.approval_status === 'pending_approval' ? 1 : new Date(b.created_at) - new Date(a.created_at)));
      setSchoolsList(merged);
    } catch (err) {
      setFetchError(err.message);
      notify(err.message, 'error');
    } finally {
      setLoadingList(false);
    }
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
    return schoolsList
      .filter((s) => filterStatus === 'all' || s.approval_status === filterStatus || s.subscription_plan === filterStatus)
      .filter((s) => !q || (s.name || '').toLowerCase().includes(q) || (s.reg_number || '').toLowerCase().includes(q) || (s.school_code || '').toLowerCase().includes(q));
  }, [schoolsList, search, filterStatus]);

  const saveSchoolControl = async (e) => {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase.from('schools').update({ approval_status: approvalStatus, subscription_plan: plan, subscription_ends_at: endsAt, is_manually_locked: locked }).eq('id', editingSchool.id);
    setSaving(false);
    if (error) return notify(error.message, 'error');
    setEditingSchool(null);
    await loadSchools();
    notify(`Updated ${editingSchool.name}!`);
  };

  const executePasswordReset = async (e) => {
    e.preventDefault();
    if (!resetUserId) return notify('No account selected', 'error');
    setResetting(true);
    try {
      const { data, error } = await supabase.functions.invoke('owner-reset-password', { body: { target_user_id: resetUserId, new_password: newResetPass } });
      if (error) throw new Error(error.message || 'Failed to invoke reset function');
      if (data?.error) throw new Error(data.error);
      const acc = allProfiles.find((p) => p.id === resetUserId);
      setResetSchool(null);
      setNewResetPass('');
      notify(`Password updated for ${acc?.staff_id || resetSchool.name}!`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-cyan-950 text-white rounded-2xl p-5 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div><div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase text-cyan-300 mb-1"><Crown className="w-3.5 h-3.5" /> Click &amp; Draft Owner Console</div><h2 className="text-lg font-extrabold">School Approvals, Trials, Pro Bono &amp; Password Resets</h2><p className="text-xs text-slate-300">Review schools, assign trials or pro bono periods, lock/unlock tenants, and reset forgotten passwords.</p></div>
        <button onClick={loadSchools} className="rounded-xl bg-cyan-500 text-slate-950 px-3.5 py-2 text-xs font-bold hover:bg-cyan-400 cursor-pointer">Refresh List</button>
      </div>
      {fetchError && <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-800"><strong>Error:</strong> {fetchError}</div>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-amber-500 shadow-sm"><p className="text-xs font-semibold text-slate-500">Pending Approval</p><p className="text-2xl font-extrabold text-slate-900 mt-1">{counts.pending}</p></div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-cyan-500 shadow-sm"><p className="text-xs font-semibold text-slate-500">Active Trials</p><p className="text-2xl font-extrabold text-slate-900 mt-1">{counts.trial}</p></div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-fuchsia-500 shadow-sm"><p className="text-xs font-semibold text-slate-500">Pro Bono Schools</p><p className="text-2xl font-extrabold text-slate-900 mt-1">{counts.proBono}</p></div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 border-l-4 border-l-emerald-500 shadow-sm"><p className="text-xs font-semibold text-slate-500">Paid Subscriptions</p><p className="text-2xl font-extrabold text-slate-900 mt-1">{counts.paid}</p></div>
      </div>
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1"><Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search school name, Reg No. (M2-...), or School Code..." className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm" /></div>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold bg-white"><option value="all">All Schools ({schoolsList.length})</option><option value="pending_approval">Pending Approval</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="trial">Plan: Trial</option><option value="pro_bono">Plan: Pro Bono</option></select>
      </div>
      {loadingList ? <div className="bg-white rounded-2xl border border-slate-200"><EffervescentFlask label="Loading registered schools..." size={115} /></div> : (
        <div className="space-y-3">{filtered.length === 0 ? <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">No schools registered yet.</div> : filtered.map((s) => (
          <div key={s.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-mono font-bold bg-slate-900 text-cyan-300 px-2.5 py-0.5 rounded-md">{s.reg_number || 'NO-REG'}</span>
                <span className="text-[11px] font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">Code: {s.school_code || '-'}</span>
                <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${s.approval_status === 'approved' ? 'bg-emerald-100 text-emerald-800' : s.approval_status === 'rejected' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>{String(s.approval_status || 'pending_approval').replace('_', ' ')}</span>
                <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${s.subscription_plan === 'pro_bono' ? 'bg-fuchsia-100 text-fuchsia-800' : s.subscription_plan === 'trial' ? 'bg-cyan-100 text-cyan-800' : 'bg-blue-100 text-blue-800'}`}>{String(s.subscription_plan || 'trial').replace('_', ' ')}</span>
                {s.is_manually_locked && <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-rose-600 text-white">Locked</span>}
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-1.5">{s.name}</h3>
              <p className="text-xs text-slate-600">Staff Accounts: <strong>{s.accounts_count}</strong> • Ends: <span className="font-mono font-semibold">{s.subscription_ends_at || '-'}</span></p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => { const accs = allProfiles.filter((p) => p.school_id === s.id); setResetSchool(s); setResetUserId((accs.find((p) => p.role === 'admin') || accs[0])?.id || ''); setNewResetPass(''); }} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white text-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-50 cursor-pointer"><KeyRound className="w-3.5 h-3.5 text-amber-600" /> Reset Password</button>
              <button onClick={() => { setEditingSchool(s); setApprovalStatus(s.approval_status === 'pending_approval' ? 'approved' : (s.approval_status || 'approved')); setPlan(s.subscription_plan || 'trial'); setEndsAt(s.subscription_ends_at || addDaysToDateStr(null, 14)); setLocked(Boolean(s.is_manually_locked)); }} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 text-white px-4 py-2 text-xs font-semibold hover:bg-slate-800 cursor-pointer"><ShieldCheck className="w-4 h-4 text-cyan-400" />{s.approval_status === 'pending_approval' ? 'Review & Approve' : 'Manage Access'}</button>
            </div>
          </div>
        ))}</div>
      )}
      {editingSchool && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={saveSchoolControl} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl"><div><span className="text-[11px] font-mono bg-slate-100 px-2 py-0.5 rounded">{editingSchool.reg_number}</span><h3 className="text-base font-bold text-slate-900 mt-1">Manage: {editingSchool.name}</h3><p className="text-xs text-slate-500 font-mono">School Code: {editingSchool.school_code}</p></div><div className="grid grid-cols-2 gap-3"><div><label className="block text-xs font-semibold mb-1">Registration Status</label><select value={approvalStatus} onChange={(e) => setApprovalStatus(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="approved">Approved (Grant Access)</option><option value="pending_approval">Pending Approval</option><option value="rejected">Rejected</option></select></div><div><label className="block text-xs font-semibold mb-1">Access Plan</label><select value={plan} onChange={(e) => setPlan(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="trial">Trial Run (Free)</option><option value="pro_bono">Pro Bono Offer (Free)</option><option value="monthly">Monthly Paid</option><option value="termly">Termly Paid</option><option value="yearly">Yearly Paid</option></select></div></div><div><label className="block text-xs font-semibold mb-1">Access End Date</label><input type="date" required value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /><div className="flex flex-wrap gap-1.5 mt-2">{[{ label: '+14d Trial', days: 14 }, { label: '+30d (1 Mo)', days: 30 }, { label: '+90d (3 Mo)', days: 90 }, { label: '+120d (Term)', days: 120 }, { label: '+365d (1 Yr)', days: 365 }].map((preset) => <button key={preset.days} type="button" onClick={() => setEndsAt(addDaysToDateStr(null, preset.days))} className="text-[11px] font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200 px-2 py-1 rounded-lg hover:bg-cyan-100 cursor-pointer">Set {preset.label}</button>)}</div></div><label className="flex items-center gap-2 text-xs font-semibold text-slate-700 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer"><input type="checkbox" checked={locked} onChange={(e) => setLocked(e.target.checked)} className="rounded" /><span className="inline-flex items-center gap-1">{locked ? <Lock className="w-3.5 h-3.5 text-rose-600" /> : <Unlock className="w-3.5 h-3.5 text-emerald-600" />}Manually Lock School Access</span></label><div className="flex justify-end gap-2 pt-1"><button type="button" onClick={() => setEditingSchool(null)} className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer">Cancel</button><button disabled={saving} className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-xl cursor-pointer">{saving ? 'Saving...' : 'Save Access Settings'}</button></div></form></div>}
      {resetSchool && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={executePasswordReset} autoComplete="off" className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl"><div><h3 className="text-base font-bold text-slate-900">Reset Password — {resetSchool.name}</h3><p className="text-xs text-slate-500">Sets a new temporary password immediately (zero emails).</p></div><div><label className="block text-xs font-semibold mb-1">Select Account</label><select required value={resetUserId} onChange={(e) => setResetUserId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono">{allProfiles.filter((p) => p.school_id === resetSchool.id).map((acc) => <option key={acc.id} value={acc.id}>{acc.staff_id || acc.login_id} ({acc.role} — {acc.full_name})</option>)}</select></div><div><label className="block text-xs font-semibold mb-1">New Temporary Password *</label><input type="text" autoComplete="new-password" required minLength={6} value={newResetPass} onChange={(e) => setNewResetPass(e.target.value)} placeholder="Min 6 characters" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" /></div><div className="flex justify-end gap-2 pt-1"><button type="button" onClick={() => setResetSchool(null)} className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer">Cancel</button><button disabled={resetting} className="px-4 py-2 text-xs font-semibold bg-amber-600 text-white rounded-xl hover:bg-amber-700 cursor-pointer">{resetting ? 'Updating...' : 'Set New Password'}</button></div></form></div>}
    </div>
  );
}

// ============================================================================
// 7. DASHBOARD TAB
// ============================================================================
function DashboardTab({ ctx, onNavigate }) {
  const { profile, catalogue, batches, bookings, breakages, techLeave, staff, labs, refreshAll, notify } = ctx;
  const todayStr = new Date().toISOString().split('T')[0];

  const lowStockItems = useMemo(() => catalogue.map((item) => ({ ...item, total: batches.filter((b) => b.item_id === item.id).reduce((sum, b) => sum + Number(item.unit_mode === 'containers_only' ? b.containers_count : b.quantity_base), 0) })).filter((i) => i.total <= Number(i.low_stock_threshold)), [catalogue, batches]);
  const expiryAlerts = useMemo(() => batches.filter((b) => b.expiry_date && Number(b.quantity_base) > 0).map((b) => { const tier = getExpiryTier(b.expiry_date); const item = catalogue.find((c) => c.id === b.item_id); return tier && item ? { ...b, tier, itemName: item.name, unit: item.base_unit } : null; }).filter(Boolean), [batches, catalogue]);
  const overdueSurcharges = useMemo(() => breakages.filter((br) => br.liability_status === 'surcharged_pending' && (br.extended_due_date || br.original_due_date) && (br.extended_due_date || br.original_due_date) < todayStr), [breakages, todayStr]);
  const techAwayToday = useMemo(() => techLeave.filter((l) => l.start_date <= todayStr && l.end_date >= todayStr).map((l) => ({ ...l, techName: staff.find((s) => s.id === l.tech_id)?.full_name || 'Technician' })), [techLeave, staff, todayStr]);
  const upcomingBookings = useMemo(() => bookings.filter((b) => b.booking_date >= todayStr && b.status !== 'rejected').slice(0, 6), [bookings, todayStr]);

  const quickRequestRestock = async (item) => {
    const { error } = await supabase.from('procurement_requests').insert({ school_id: profile.school_id, requested_by: profile.id, request_type: 'top_up', catalogue_item_id: item.id, proposed_name: item.name, category: item.category, unit_desc: item.base_unit, quantity_needed: Math.max(Number(item.low_stock_threshold) * 2, 10), justification: `Auto-flagged: Current stock (${item.total} ${item.base_unit}) below threshold (${item.low_stock_threshold})` });
    if (error) return notify(error.message, 'error');
    await refreshAll();
    notify(`Procurement top-up requested for ${item.name}`);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm border-l-4 border-l-amber-500"><div className="flex items-center justify-between text-slate-500 text-xs font-semibold"><span>Low Stock Alerts</span><AlertTriangle className="w-4 h-4 text-amber-500" /></div><p className="text-2xl font-extrabold text-slate-900 mt-1">{lowStockItems.length}</p><p className="text-xs text-slate-500 mt-0.5">Items below threshold</p></div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm border-l-4 border-l-fuchsia-500"><div className="flex items-center justify-between text-slate-500 text-xs font-semibold"><span>Expiry Watchlist</span><FlaskConical className="w-4 h-4 text-fuchsia-600" /></div><p className="text-2xl font-extrabold text-slate-900 mt-1">{expiryAlerts.length}</p><p className="text-xs text-slate-500 mt-0.5">Expired, &lt;6m or &lt;1yr</p></div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm border-l-4 border-l-rose-500"><div className="flex items-center justify-between text-slate-500 text-xs font-semibold"><span>Overdue Surcharges</span><ShieldAlert className="w-4 h-4 text-rose-500" /></div><p className="text-2xl font-extrabold text-slate-900 mt-1">{overdueSurcharges.length}</p><p className="text-xs text-slate-500 mt-0.5">Past payment deadline</p></div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm border-l-4 border-l-cyan-600"><div className="flex items-center justify-between text-slate-500 text-xs font-semibold"><span>Upcoming Sessions</span><CalendarClock className="w-4 h-4 text-cyan-600" /></div><p className="text-2xl font-extrabold text-slate-900 mt-1">{upcomingBookings.length}</p><p className="text-xs text-slate-500 mt-0.5">Across {labs.length} labs</p></div>
      </div>

      {techAwayToday.length > 0 && <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3"><UserX className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" /><div><h3 className="text-sm font-bold text-amber-900">Technician Availability Notice Today</h3><p className="text-xs text-amber-800 mt-0.5">{techAwayToday.map((t) => `${t.techName} (${t.reason})`).join(' • ')}</p></div></div>}

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4"><h2 className="text-sm font-bold text-slate-800">Low Stock Items</h2><button onClick={() => onNavigate('catalogue')} className="text-xs font-semibold text-cyan-700 hover:underline cursor-pointer">View Catalogue</button></div>
          {lowStockItems.length === 0 ? <p className="text-xs text-slate-500 py-4">All items are well stocked.</p> : <div className="space-y-2.5 max-h-64 overflow-y-auto">{lowStockItems.map((item) => (<div key={item.id} className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/70"><div><p className="text-xs font-bold text-slate-800">{item.name}</p><p className="text-[11px] text-amber-800">Remaining: <strong>{item.total} {item.base_unit}</strong> (Min: {item.low_stock_threshold})</p></div>{['admin', 'main_tech', 'assistant_tech'].includes(profile.role) && <button onClick={() => quickRequestRestock(item)} className="inline-flex items-center gap-1 rounded-lg bg-white border border-amber-300 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"><ShoppingCart className="w-3 h-3" /> Top-Up</button>}</div>))}</div>}
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4"><h2 className="text-sm font-bold text-slate-800">Reagent Expiry Alerts (1 Yr / 6 Mo / Expired)</h2><button onClick={() => onNavigate('catalogue')} className="text-xs font-semibold text-cyan-700 hover:underline cursor-pointer">Manage Batches</button></div>
          {expiryAlerts.length === 0 ? <p className="text-xs text-slate-500 py-4">No reagents expiring within 12 months.</p> : <div className="space-y-2.5 max-h-64 overflow-y-auto">{expiryAlerts.map((b) => (<div key={b.id} className={`flex items-center justify-between p-2.5 rounded-xl border ${b.tier.color}`}><div><p className="text-xs font-bold">{b.itemName}</p><p className="text-[11px]">Batch: {b.batch_ref || 'N/A'} • Spot: {b.storage_spot} • Qty: {b.quantity_base} {b.unit}</p></div><div className="text-right shrink-0 ml-2"><span className="inline-block text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-white/80">{b.tier.label}</span><p className="text-[10px] mt-0.5 font-mono">{b.expiry_date}</p></div></div>))}</div>}
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4"><h2 className="text-sm font-bold text-slate-800">Upcoming Lab Schedule</h2><button onClick={() => onNavigate('bookings')} className="text-xs font-semibold text-cyan-700 hover:underline cursor-pointer">Open Bookings</button></div>
          {upcomingBookings.length === 0 ? <p className="text-xs text-slate-500 py-4">No upcoming sessions scheduled.</p> : <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{upcomingBookings.map((bk) => (<div key={bk.id} className="p-3 rounded-xl border border-slate-200 bg-sky-50/40"><div className="flex items-center justify-between mb-1"><span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${bk.session_type === 'practical' ? 'bg-cyan-100 text-cyan-900' : 'bg-indigo-100 text-indigo-800'}`}>{bk.session_type === 'practical' ? 'Practical (+40m buffer)' : 'Study Visit'}</span><span className="text-[10px] font-semibold uppercase text-slate-500">{bk.status}</span></div><p className="text-xs font-bold text-slate-900 truncate">{bk.title}</p><p className="text-[11px] text-slate-600">{labs.find((l) => l.id === bk.lab_id)?.name || 'Lab'} • {staff.find((s) => s.id === bk.teacher_id)?.full_name || 'Former Staff'}</p><p className="text-[11px] text-slate-500 mt-1 font-mono">{bk.booking_date} | {String(bk.start_time).slice(0, 5)}–{String(bk.end_time).slice(0, 5)}</p></div>))}</div>}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 8. CATALOGUE TAB (Includes Edit & Delete for Items and Stock Batches)
// ============================================================================
function CatalogueTab({ ctx }) {
  const { profile, labs, catalogue, batches, refreshAll, notify } = ctx;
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
      return { ...item, itemBatches, totalBase: itemBatches.reduce((s, b) => s + Number(b.quantity_base), 0), totalContainers: itemBatches.reduce((s, b) => s + Number(b.containers_count), 0) };
    }).filter((i) => !q || i.name.toLowerCase().includes(q) || i.item_code.toLowerCase().includes(q) || i.itemBatches.some((b) => b.storage_spot.toLowerCase().includes(q)));
  }, [catalogue, batches, search, catFilter]);

  const saveItem = async (e) => {
    e.preventDefault();
    const payload = { school_id: profile.school_id, item_code: itemForm.item_code.trim(), name: itemForm.name.trim(), category: itemForm.category, unit_mode: itemForm.unit_mode, base_unit: itemForm.base_unit.trim(), container_capacity: itemForm.unit_mode === 'containers_and_mass_vol' ? Number(itemForm.container_capacity || 0) : null, low_stock_threshold: Number(itemForm.low_stock_threshold), hazard_tag: itemForm.hazard_tag, replacement_cost: Number(itemForm.replacement_cost) };
    const { error } = editingItem ? await supabase.from('catalogue_items').update(payload).eq('id', editingItem.id) : await supabase.from('catalogue_items').insert(payload);
    if (error) return notify(error.message, 'error');
    setShowItemModal(false);
    await refreshAll();
    notify(editingItem ? 'Catalogue item updated' : 'Catalogue item added');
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
    setBatchModalItem(null);
    setEditingBatch(null);
    await refreshAll();
    notify(editingBatch ? 'Stock batch updated' : 'Stock batch added');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="relative flex-1"><Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search apparatus, reagents, code, or storage shelf..." className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:border-cyan-600 focus:outline-none" /></div>
        <div className="flex gap-2">
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold bg-white"><option value="all">All Categories</option><option value="apparatus">Apparatus</option><option value="reagent">Reagents</option></select>
          {canModify && <button onClick={() => { setEditingItem(null); setItemForm({ item_code: `LAB-${Math.floor(1000 + Math.random() * 9000)}`, name: '', category: 'apparatus', unit_mode: 'pieces', base_unit: 'pcs', container_capacity: '', low_stock_threshold: 5, hazard_tag: 'None', replacement_cost: 0 }); setShowItemModal(true); }} className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-800 cursor-pointer"><Plus className="w-4 h-4" /> Add Item</button>}
        </div>
      </div>

      <div className="grid gap-4">
        {enriched.length === 0 ? <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">No items match your search.</div> : enriched.map((item) => {
          const displayQty = item.unit_mode === 'containers_only' ? `${item.totalContainers} containers` : item.unit_mode === 'containers_and_mass_vol' ? `${item.totalBase} ${item.base_unit} (${item.totalContainers} containers)` : `${item.totalBase} ${item.base_unit}`;
          const isLow = (item.unit_mode === 'containers_only' ? item.totalContainers : item.totalBase) <= Number(item.low_stock_threshold);
          return (
            <div key={item.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap"><span className="text-[11px] font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">{item.item_code}</span><span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${item.category === 'apparatus' ? 'bg-blue-100 text-blue-800' : 'bg-fuchsia-100 text-fuchsia-800'}`}>{item.category}</span>{item.hazard_tag && item.hazard_tag !== 'None' && <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">{item.hazard_tag}</span>}{isLow && <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Low Stock</span>}</div>
                  <h3 className="text-base font-bold text-slate-900 mt-1.5">{item.name}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">Total Available: <strong className="text-cyan-700">{displayQty}</strong> • Threshold: {item.low_stock_threshold} • Cost: KES {Number(item.replacement_cost).toFixed(0)}</p>
                </div>
                {canModify && (
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => { setEditingBatch(null); setBatchModalItem(item); setBatchForm({ lab_id: labs[0]?.id || '', storage_spot: '', quantity_base: '', containers_count: 1, expiry_date: '', batch_ref: '' }); }} className="inline-flex items-center gap-1 rounded-lg bg-cyan-50 border border-cyan-200 px-2.5 py-1.5 text-xs font-semibold text-cyan-900 hover:bg-cyan-100 cursor-pointer"><PackagePlus className="w-3.5 h-3.5" /> Add Stock Batch</button>
                    <button onClick={() => { setEditingItem(item); setItemForm({ item_code: item.item_code, name: item.name, category: item.category, unit_mode: item.unit_mode, base_unit: item.base_unit, container_capacity: item.container_capacity || '', low_stock_threshold: item.low_stock_threshold, hazard_tag: item.hazard_tag || 'None', replacement_cost: item.replacement_cost }); setShowItemModal(true); }} className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"><Edit3 className="w-4 h-4" /></button>
                    {canDelete && <button onClick={async () => { if (window.confirm(`Delete "${item.name}"?`)) { await supabase.from('catalogue_items').delete().eq('id', item.id); await refreshAll(); } }} className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"><Trash2 className="w-4 h-4" /></button>}
                  </div>
                )}
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100">
                <p className="text-[11px] font-bold uppercase text-slate-400 mb-2">Storage Locations &amp; Batches</p>
                {item.itemBatches.length === 0 ? <p className="text-xs text-slate-400 italic">No stock batches recorded yet.</p> : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {item.itemBatches.map((b) => {
                      const labName = labs.find((l) => l.id === b.lab_id)?.name || 'Shared Store';
                      const expTier = getExpiryTier(b.expiry_date);
                      return (
                        <div key={b.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div>
                            <div className="flex items-center gap-1 font-semibold text-slate-800"><MapPin className="w-3.5 h-3.5 text-cyan-600 shrink-0" /><span>{labName} — {b.storage_spot}</span></div>
                            <p className="text-[11px] text-slate-600 mt-0.5">{item.unit_mode === 'containers_only' ? `${b.containers_count} containers` : item.unit_mode === 'containers_and_mass_vol' ? `${b.quantity_base} ${item.base_unit} (${b.containers_count} cont.)` : `${b.quantity_base} ${item.base_unit}`}{b.expiry_date && ` • Exp: ${b.expiry_date}`}</p>
                            {expTier && <span className={`inline-block mt-1 text-[10px] font-bold px-1.5 py-0.5 rounded ${expTier.color}`}>{expTier.label}</span>}
                          </div>
                          {canModify && (
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button onClick={() => { setEditingBatch(b); setBatchModalItem(item); setBatchForm({ lab_id: b.lab_id || '', storage_spot: b.storage_spot, quantity_base: b.quantity_base, containers_count: b.containers_count, expiry_date: b.expiry_date || '', batch_ref: b.batch_ref || '' }); }} className="text-slate-400 hover:text-cyan-700 p-1 cursor-pointer" title="Edit batch"><Edit3 className="w-3.5 h-3.5" /></button>
                              {canDelete && <button onClick={async () => { if (window.confirm('Remove batch?')) { await supabase.from('stock_batches').delete().eq('id', b.id); await refreshAll(); } }} className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer" title="Delete batch"><Trash2 className="w-3.5 h-3.5" /></button>}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {showItemModal && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={saveItem} className="bg-white rounded-2xl max-w-lg w-full p-5 space-y-3.5 shadow-xl max-h-[90vh] overflow-y-auto"><h3 className="text-base font-bold text-slate-900">{editingItem ? 'Edit Catalogue Item' : 'Add Catalogue Item'}</h3><div className="grid grid-cols-2 gap-3"><div><label className="block text-xs font-semibold mb-1">Item Code</label><input required value={itemForm.item_code} onChange={(e) => setItemForm({ ...itemForm, item_code: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" /></div><div><label className="block text-xs font-semibold mb-1">Category</label><select value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="apparatus">Apparatus</option><option value="reagent">Reagent</option></select></div></div><div><label className="block text-xs font-semibold mb-1">Item Name</label><input required value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} placeholder="e.g. 250ml Conical Flask" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div><div className="grid grid-cols-2 gap-3"><div><label className="block text-xs font-semibold mb-1">Quantification Mode</label><select value={itemForm.unit_mode} onChange={(e) => { const m = e.target.value; setItemForm({ ...itemForm, unit_mode: m, base_unit: m === 'pieces' ? 'pcs' : m === 'containers_only' ? 'containers' : 'ml' }); }} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="pieces">Pieces only</option><option value="mass_vol_only">Mass / Volume only (g, ml, L)</option><option value="containers_only">Containers only</option><option value="containers_and_mass_vol">Containers + Mass/Volume</option></select></div><div><label className="block text-xs font-semibold mb-1">Unit Label</label><input required value={itemForm.base_unit} onChange={(e) => setItemForm({ ...itemForm, base_unit: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div></div>{itemForm.unit_mode === 'containers_and_mass_vol' && <div><label className="block text-xs font-semibold mb-1">Capacity per Container ({itemForm.base_unit})</label><input type="number" step="0.01" required value={itemForm.container_capacity} onChange={(e) => setItemForm({ ...itemForm, container_capacity: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>}<div className="grid grid-cols-3 gap-3"><div><label className="block text-xs font-semibold mb-1">Low Threshold</label><input type="number" step="0.01" required value={itemForm.low_stock_threshold} onChange={(e) => setItemForm({ ...itemForm, low_stock_threshold: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div><div><label className="block text-xs font-semibold mb-1">Hazard Tag</label><select value={itemForm.hazard_tag} onChange={(e) => setItemForm({ ...itemForm, hazard_tag: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="None">None</option><option value="Fragile">Fragile</option><option value="Corrosive">Corrosive</option><option value="Flammable">Flammable</option><option value="Toxic">Toxic</option></select></div><div><label className="block text-xs font-semibold mb-1">Unit Cost (KES)</label><input type="number" step="0.01" required value={itemForm.replacement_cost} onChange={(e) => setItemForm({ ...itemForm, replacement_cost: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div></div><div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setShowItemModal(false)} className="px-4 py-2 text-xs font-semibold text-slate-600 rounded-xl cursor-pointer">Cancel</button><button className="px-4 py-2 text-xs font-semibold bg-cyan-700 text-white rounded-xl cursor-pointer">Save Item</button></div></form></div>}
      {batchModalItem && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={saveBatch} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3.5 shadow-xl"><h3 className="text-base font-bold text-slate-900">{editingBatch ? 'Edit' : 'Add'} Stock Batch: {batchModalItem.name}</h3><div><label className="block text-xs font-semibold mb-1">Room / Lab Stored In</label><select value={batchForm.lab_id} onChange={(e) => setBatchForm({ ...batchForm, lab_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="">Shared Prep Store (All Labs)</option>{labs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div><div><label className="block text-xs font-semibold mb-1">Exact Shelf / Cabinet Location *</label><input required value={batchForm.storage_spot} onChange={(e) => setBatchForm({ ...batchForm, storage_spot: e.target.value })} placeholder="e.g. Cabinet B2 - Top Shelf" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div><div className="grid grid-cols-2 gap-3">{batchModalItem.unit_mode !== 'containers_only' && <div><label className="block text-xs font-semibold mb-1">Quantity ({batchModalItem.base_unit}) *</label><input type="number" step="0.01" required value={batchForm.quantity_base} onChange={(e) => setBatchForm({ ...batchForm, quantity_base: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>}{(batchModalItem.unit_mode === 'containers_only' || batchModalItem.unit_mode === 'containers_and_mass_vol') && <div><label className="block text-xs font-semibold mb-1">Containers Count *</label><input type="number" required value={batchForm.containers_count} onChange={(e) => setBatchForm({ ...batchForm, containers_count: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>}</div><div className="grid grid-cols-2 gap-3"><div><label className="block text-xs font-semibold mb-1">Batch Ref</label><input value={batchForm.batch_ref} onChange={(e) => setBatchForm({ ...batchForm, batch_ref: e.target.value })} placeholder="LOT-2026" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>{batchModalItem.category === 'reagent' && <div><label className="block text-xs font-semibold mb-1">Expiry Date</label><input type="date" value={batchForm.expiry_date} onChange={(e) => setBatchForm({ ...batchForm, expiry_date: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>}</div><div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => { setBatchModalItem(null); setEditingBatch(null); }} className="px-4 py-2 text-xs font-semibold text-slate-600 rounded-xl cursor-pointer">Cancel</button><button className="px-4 py-2 text-xs font-semibold bg-cyan-700 text-white rounded-xl cursor-pointer">Save Batch</button></div></form></div>}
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
  const unavailableTechsOnFormDate = useMemo(() => techLeave.filter((l) => l.start_date <= form.booking_date && l.end_date >= form.booking_date).map((l) => ({ ...l, name: staff.find((s) => s.id === l.tech_id)?.full_name || 'Technician' })), [techLeave, form.booking_date, staff]);
  const allTechsUnavailable = allTechs.length > 0 && unavailableTechsOnFormDate.length >= allTechs.length;

  const stockSummaryMap = useMemo(() => {
    const map = {};
    catalogue.forEach((item) => { map[item.id] = { physical: batches.filter((b) => b.item_id === item.id).reduce((s, b) => s + Number(item.unit_mode === 'containers_only' ? b.containers_count : b.quantity_base), 0), reserved: 0 }; });
    const reqStart = toMinutes(form.start_time);
    const reqEnd = toMinutes(form.end_time) + (form.session_type === 'practical' ? 40 : 0);
    bookings.filter((b) => b.booking_date === form.booking_date && ['pending', 'approved', 'in_progress'].includes(b.status)).forEach((b) => {
      if (reqStart < toMinutes(b.end_time) + Number(b.buffer_minutes || 0) && toMinutes(b.start_time) < reqEnd) {
        requisitionItems.filter((r) => r.booking_id === b.id).forEach((r) => { if (map[r.item_id]) map[r.item_id].reserved += Number(r.qty_requested); });
      }
    });
    return map;
  }, [catalogue, batches, bookings, requisitionItems, form]);

  const detectClash = () => {
    const newStart = toMinutes(form.start_time);
    const newEnd = toMinutes(form.end_time) + (form.session_type === 'practical' ? 40 : 0);
    if (toMinutes(form.end_time) <= newStart) return 'End time must be after start time.';
    for (const ex of bookings.filter((b) => b.lab_id === form.lab_id && b.booking_date === form.booking_date && b.status !== 'rejected')) {
      if (newStart < toMinutes(ex.end_time) + Number(ex.buffer_minutes || 0) && toMinutes(ex.start_time) < newEnd) return `Time clash with "${ex.title}" (${String(ex.start_time).slice(0, 5)}–${String(ex.end_time).slice(0, 5)}${ex.buffer_minutes > 0 ? ` +${ex.buffer_minutes}m reset` : ''}).`;
    }
    return null;
  };

  const submitBooking = async (e) => {
    e.preventDefault();
    const clashMsg = detectClash();
    if (clashMsg) return notify(clashMsg, 'error');
    const { data: created, error } = await supabase.from('lab_bookings').insert({ school_id: profile.school_id, lab_id: form.lab_id, teacher_id: profile.id, session_type: form.session_type, title: form.title.trim(), experiment_nature: form.session_type === 'practical' ? form.experiment_nature.trim() : 'Study / Theory Visit', student_count: Number(form.student_count), booking_date: form.booking_date, start_time: form.start_time, end_time: form.end_time, buffer_minutes: form.session_type === 'practical' ? 40 : 0, status: 'pending' }).select().single();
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
      const validBatches = batches.filter((b) => b.item_id === r.item_id && Number(b.quantity_base) > 0).sort((a, b) => (a.expiry_date || '9999-12-31').localeCompare(b.expiry_date || '9999-12-31'));
      drafts[r.id] = { qty_issued: action === 'issue' ? r.qty_requested : r.qty_issued, qty_returned: action === 'return' ? r.qty_issued : 0, batch_id: r.batch_id || validBatches[0]?.id || '' };
    });
    setLineDrafts(drafts); setSessionSummary(booking.session_summary || ''); setActiveBooking(booking); setModalAction(action);
  };

  const confirmIssueStock = async () => {
    for (const r of requisitionItems.filter((x) => x.booking_id === activeBooking.id)) {
      const d = lineDrafts[r.id]; const issued = Number(d?.qty_issued || 0); const batchId = d?.batch_id; const cat = catalogue.find((c) => c.id === r.item_id);
      await supabase.from('requisition_items').update({ qty_issued: issued, batch_id: batchId || null }).eq('id', r.id);
      const batch = batches.find((b) => b.id === batchId);
      if (batch && issued > 0) {
        if (cat?.unit_mode === 'containers_only') await supabase.from('stock_batches').update({ containers_count: Math.max(0, Number(batch.containers_count) - issued) }).eq('id', batch.id);
        else { const newQty = Math.max(0, Number(batch.quantity_base) - issued); const cap = Number(cat?.container_capacity || 0); await supabase.from('stock_batches').update({ quantity_base: newQty, containers_count: cat?.unit_mode === 'containers_and_mass_vol' && cap > 0 ? Math.ceil(newQty / cap) : batch.containers_count }).eq('id', batch.id); }
      }
    }
    await supabase.from('lab_bookings').update({ status: 'in_progress' }).eq('id', activeBooking.id);
    setActiveBooking(null); await refreshAll(); notify('Items distributed!');
  };

  const confirmReturnAndClose = async () => {
    for (const r of requisitionItems.filter((x) => x.booking_id === activeBooking.id)) {
      const d = lineDrafts[r.id]; const returned = Number(d?.qty_returned || 0); const issued = Number(r.qty_issued || 0); const cat = catalogue.find((c) => c.id === r.item_id);
      await supabase.from('requisition_items').update({ qty_returned: returned, qty_consumed_or_broken: Math.max(0, issued - returned) }).eq('id', r.id);
      const batch = batches.find((b) => b.id === r.batch_id);
      if (batch && returned > 0) {
        if (cat?.unit_mode === 'containers_only') await supabase.from('stock_batches').update({ containers_count: Number(batch.containers_count) + returned }).eq('id', batch.id);
        else { const newQty = Number(batch.quantity_base) + returned; const cap = Number(cat?.container_capacity || 0); await supabase.from('stock_batches').update({ quantity_base: newQty, containers_count: cat?.unit_mode === 'containers_and_mass_vol' && cap > 0 ? Math.ceil(newQty / cap) : batch.containers_count }).eq('id', batch.id); }
      }
    }
    await supabase.from('lab_bookings').update({ status: 'completed', session_summary: sessionSummary.trim() }).eq('id', activeBooking.id);
    setActiveBooking(null); await refreshAll(); notify('Session closed!');
  };

  const dayBookings = useMemo(() => bookings.filter((b) => b.booking_date === selectedDate), [bookings, selectedDate]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Calendar className="w-5 h-5 text-cyan-700" /><div><label className="block text-[11px] font-bold uppercase text-slate-400">Viewing Date Schedule</label><input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="text-sm font-bold text-slate-900 border border-slate-300 rounded-lg px-2.5 py-1 mt-0.5" /></div></div>
        <button onClick={() => { setForm((p) => ({ ...p, lab_id: labs[0]?.id || '', booking_date: selectedDate })); setShowBookingModal(true); }} className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-cyan-800 cursor-pointer"><Plus className="w-4 h-4" /> Book Lab &amp; Requisition</button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <h2 className="text-sm font-bold text-slate-800 mb-4">Booked Slots for {selectedDate} (40-min cleanup buffer applies to Practicals only)</h2>
        {dayBookings.length === 0 ? <p className="text-xs text-slate-500 py-6 text-center">No sessions booked on this date.</p> : (
          <div className="space-y-3">{dayBookings.map((bk) => {
            const bkItems = requisitionItems.filter((r) => r.booking_id === bk.id);
            const canDeleteBk = canApprove || (bk.teacher_id === profile.id && bk.status === 'pending');
            return (
              <div key={bk.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap"><span className="text-xs font-bold text-cyan-900 bg-cyan-100 px-2 py-0.5 rounded-md">{labs.find((l) => l.id === bk.lab_id)?.name || 'Lab'}</span><span className="text-xs font-mono font-bold text-slate-700 inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {String(bk.start_time).slice(0, 5)}–{String(bk.end_time).slice(0, 5)}{bk.buffer_minutes > 0 && <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded">+40m buffer</span>}</span><span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${bk.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : bk.status === 'completed' ? 'bg-slate-200 text-slate-700' : bk.status === 'in_progress' ? 'bg-blue-100 text-blue-800' : bk.status === 'rejected' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'}`}>{String(bk.status || '').replace('_', ' ')}</span></div>
                    <h3 className="text-sm font-bold text-slate-900 mt-1">{bk.title}</h3>
                    <p className="text-xs text-slate-600">{staff.find((s) => s.id === bk.teacher_id)?.full_name || 'Former Staff'} • {bk.student_count} students • {bk.experiment_nature}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {canApprove && bk.status === 'pending' && (<><button onClick={async () => { await supabase.from('lab_bookings').update({ status: 'approved', approved_by: profile.id }).eq('id', bk.id); await refreshAll(); }} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"><CheckCircle2 className="w-3.5 h-3.5" /> Accept</button><button onClick={async () => { await supabase.from('lab_bookings').update({ status: 'rejected', approved_by: profile.id }).eq('id', bk.id); await refreshAll(); }} className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"><XCircle className="w-3.5 h-3.5" /> Reject</button></>)}
                    {isTechOrAdmin && bk.status === 'approved' && <button onClick={() => openStockFlow(bk, 'issue')} className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">Distribute Items</button>}
                    {isTechOrAdmin && bk.status === 'in_progress' && <button onClick={() => openStockFlow(bk, 'return')} className="rounded-lg bg-cyan-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer">Return &amp; Close</button>}
                    {canDeleteBk && <button onClick={async () => { if (window.confirm(`Delete booking "${bk.title}"?`)) { await supabase.from('lab_bookings').delete().eq('id', bk.id); await refreshAll(); notify('Booking deleted'); } }} className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer" title="Delete booking"><Trash2 className="w-3.5 h-3.5" /></button>}
                  </div>
                </div>
                {bkItems.length > 0 && <div className="pt-2 border-t border-slate-200/80 flex flex-wrap gap-2">{bkItems.map((r) => { const item = catalogue.find((c) => c.id === r.item_id); return <span key={r.id} className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px]"><strong>{item?.name}</strong>: Req {r.qty_requested} {item?.base_unit}{bk.status === 'in_progress' && ` | Out: ${r.qty_issued}`}{bk.status === 'completed' && ` | Ret: ${r.qty_returned} | Used/Brk: ${r.qty_consumed_or_broken}`}</span>; })}</div>}
                {bk.session_summary && <p className="text-xs bg-white p-2 rounded-lg border border-slate-200 text-slate-700"><strong>Summary:</strong> {bk.session_summary}</p>}
              </div>
            );
          })}</div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <div className="flex items-center gap-2 mb-3"><UserX className="w-4 h-4 text-amber-600" /><h2 className="text-sm font-bold text-slate-800">Technician Availability &amp; Planned Absence</h2></div>
        {isTechOrAdmin && <form onSubmit={async (e) => { e.preventDefault(); await supabase.from('tech_unavailability').insert({ school_id: profile.school_id, tech_id: profile.id, start_date: leaveForm.start_date, end_date: leaveForm.end_date || leaveForm.start_date, reason: leaveForm.reason }); setLeaveForm({ start_date: '', end_date: '', reason: 'Off Duty / Workshop' }); await refreshAll(); notify('Absence published'); }} className="grid sm:grid-cols-4 gap-2.5 mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200"><input type="date" required value={leaveForm.start_date} onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white" /><input type="date" value={leaveForm.end_date} onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white" /><input value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} placeholder="Reason" className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white" /><button className="rounded-lg bg-amber-600 text-white text-xs font-semibold px-3 py-1.5 cursor-pointer">Mark Days Away</button></form>}
        <div className="flex flex-wrap gap-2">{techLeave.length === 0 ? <p className="text-xs text-slate-500">All lab technicians are on duty.</p> : techLeave.map((l) => (<div key={l.id} className="inline-flex items-center gap-2 text-xs bg-amber-50 border border-amber-200 text-amber-900 px-3 py-1.5 rounded-xl"><span><strong>{staff.find((s) => s.id === l.tech_id)?.full_name || 'Technician'}</strong>: {l.start_date} to {l.end_date} ({l.reason})</span>{(l.tech_id === profile.id || profile.role === 'admin') && <button onClick={async () => { await supabase.from('tech_unavailability').delete().eq('id', l.id); await refreshAll(); }} className="text-amber-700 hover:text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>}</div>))}</div>
      </div>

      {showBookingModal && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={submitBooking} className="bg-white rounded-2xl max-w-2xl w-full p-5 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"><div className="flex items-center justify-between"><h3 className="text-base font-bold text-slate-900">Schedule Lab Visit &amp; Practical Requisition</h3>{templates.length > 0 && <select onChange={(e) => { const t = templates.find((x) => x.id === e.target.value); if (t) { setForm((p) => ({ ...p, session_type: 'practical', title: t.title, experiment_nature: t.experiment_nature })); setReqLines(t.items_json || []); } }} defaultValue="" className="text-xs border border-slate-300 rounded-lg px-2 py-1"><option value="" disabled>Load Practical Template...</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select>}</div>{unavailableTechsOnFormDate.length > 0 && <div className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${allTechsUnavailable ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-amber-50 border-amber-200 text-amber-900'}`}><AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><div><strong>{allTechsUnavailable ? 'All Technicians Away:' : 'Technician Absence:'}</strong> {unavailableTechsOnFormDate.map((t) => `${t.name} (${t.reason})`).join(', ')}</div></div>}<div className="grid sm:grid-cols-2 gap-3"><div><label className="block text-xs font-semibold mb-1">Laboratory</label><select required value={form.lab_id} onChange={(e) => setForm({ ...form, lab_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">{labs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div><div><label className="block text-xs font-semibold mb-1">Visit Type</label><select value={form.session_type} onChange={(e) => setForm({ ...form, session_type: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="practical">Practical Experiment (+40m buffer)</option><option value="study">Study / Theory Visit (0m buffer)</option></select></div></div><div className="grid sm:grid-cols-3 gap-3"><div><label className="block text-xs font-semibold mb-1">Date</label><input type="date" required value={form.booking_date} onChange={(e) => setForm({ ...form, booking_date: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div><div><label className="block text-xs font-semibold mb-1">Start</label><input type="time" required value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div><div><label className="block text-xs font-semibold mb-1">End</label><input type="time" required value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div></div><div className="grid sm:grid-cols-3 gap-3"><div className="sm:col-span-2"><label className="block text-xs font-semibold mb-1">Session Title *</label><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Form 3 Acid-Base Titration" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div><div><label className="block text-xs font-semibold mb-1">Students</label><input type="number" min="1" required value={form.student_count} onChange={(e) => setForm({ ...form, student_count: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div></div>{form.session_type === 'practical' && (<><div><label className="block text-xs font-semibold mb-1">Nature of Practical</label><input value={form.experiment_nature} onChange={(e) => setForm({ ...form, experiment_nature: e.target.value })} placeholder="Volumetric analysis / Food tests..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div><div className="border-t border-slate-200 pt-3"><div className="flex items-center justify-between mb-2"><span className="text-xs font-bold text-slate-700">Apparatus &amp; Reagents List</span><div className="flex gap-2"><button type="button" onClick={async () => { if (!form.title.trim() || reqLines.length === 0) return notify('Enter title and items', 'error'); await supabase.from('practical_templates').insert({ school_id: profile.school_id, created_by: profile.id, title: form.title.trim(), experiment_nature: form.experiment_nature.trim(), items_json: reqLines.filter((r) => r.item_id) }); await refreshAll(); notify('Template saved!'); }} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 cursor-pointer"><BookmarkPlus className="w-3.5 h-3.5" /> Save Template</button><button type="button" onClick={() => { if (catalogue.length === 0) return notify('Add items to Catalogue first.', 'error'); setReqLines([...reqLines, { item_id: catalogue[0].id, qty_requested: 1 }]); }} className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 cursor-pointer"><Plus className="w-3.5 h-3.5" /> Add Item</button></div></div><div className="space-y-2">{reqLines.map((line, idx) => { const info = stockSummaryMap[line.item_id]; const cat = catalogue.find((c) => c.id === line.item_id); const avail = info ? Math.max(0, info.physical - info.reserved) : 0; return (<div key={idx} className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200"><select value={line.item_id} onChange={(e) => { const c = [...reqLines]; c[idx].item_id = e.target.value; setReqLines(c); }} className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white">{catalogue.map((c) => <option key={c.id} value={c.id}>[{c.category.toUpperCase()}] {c.name} ({c.base_unit})</option>)}</select><input type="number" step="0.01" min="0.01" value={line.qty_requested} onChange={(e) => { const c = [...reqLines]; c[idx].qty_requested = e.target.value; setReqLines(c); }} className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white" /><span className={`text-[11px] font-semibold px-1.5 ${Number(line.qty_requested) > avail ? 'text-rose-600' : 'text-cyan-700'}`}>Avail: {avail} {cat?.base_unit}</span><button type="button" onClick={() => setReqLines(reqLines.filter((_, i) => i !== idx))} className="text-rose-500 p-1 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button></div>); })}</div></div></>)}<div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setShowBookingModal(false)} className="px-4 py-2 text-xs font-semibold text-slate-600 rounded-xl cursor-pointer">Cancel</button><button className="px-4 py-2 text-xs font-semibold bg-cyan-700 text-white rounded-xl cursor-pointer">Submit Booking</button></div></form></div>}
      {activeBooking && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><div className="bg-white rounded-2xl max-w-xl w-full p-5 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"><h3 className="text-base font-bold text-slate-900">{modalAction === 'issue' ? 'Distribute Items for Practical' : 'Return Items & Close Session'}</h3><p className="text-xs text-slate-600">{activeBooking.title} ({activeBooking.booking_date})</p><div className="space-y-2.5">{requisitionItems.filter((r) => r.booking_id === activeBooking.id).map((r) => { const cat = catalogue.find((c) => c.id === r.item_id); const itemBatches = batches.filter((b) => b.item_id === r.item_id); const draft = lineDrafts[r.id] || {}; return (<div key={r.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2"><p className="text-xs font-bold text-slate-800">{cat?.name} <span className="font-normal text-slate-500">(Requested: {r.qty_requested} {cat?.base_unit})</span></p>{modalAction === 'issue' ? (<div className="grid grid-cols-2 gap-2"><select value={draft.batch_id} onChange={(e) => setLineDrafts({ ...lineDrafts, [r.id]: { ...draft, batch_id: e.target.value } })} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white"><option value="">Select Batch</option>{itemBatches.map((b) => <option key={b.id} value={b.id}>{b.storage_spot} ({b.quantity_base} {cat?.base_unit}{b.expiry_date ? `, Exp ${b.expiry_date}` : ''})</option>)}</select><input type="number" step="0.01" value={draft.qty_issued} onChange={(e) => setLineDrafts({ ...lineDrafts, [r.id]: { ...draft, qty_issued: e.target.value } })} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white" /></div>) : (<div className="flex items-center justify-between gap-3"><span className="text-xs text-slate-600">Distributed: <strong>{r.qty_issued} {cat?.base_unit}</strong></span><div className="flex items-center gap-2"><label className="text-xs font-semibold text-slate-700">Returned:</label><input type="number" step="0.01" min="0" max={r.qty_issued} value={draft.qty_returned} onChange={(e) => setLineDrafts({ ...lineDrafts, [r.id]: { ...draft, qty_returned: e.target.value } })} className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-xs bg-white" /></div></div>)}</div>); })}</div>{modalAction === 'return' && <div><label className="block text-xs font-semibold mb-1">Summarised Experimental Details</label><textarea rows={3} value={sessionSummary} onChange={(e) => setSessionSummary(e.target.value)} placeholder="Summary of experiment performed, observations & breakages..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" /></div>}<div className="flex justify-end gap-2 pt-2"><button onClick={() => setActiveBooking(null)} className="px-4 py-2 text-xs font-semibold text-slate-600 rounded-xl cursor-pointer">Cancel</button><button onClick={modalAction === 'issue' ? confirmIssueStock : confirmReturnAndClose} className="px-4 py-2 text-xs font-semibold bg-cyan-700 text-white rounded-xl cursor-pointer">{modalAction === 'issue' ? 'Confirm Distribution' : 'Close Session & Update Stock'}</button></div></div></div>}
    </div>
  );
}

// ============================================================================
// 10. BREAKAGES TAB (With Admin Edit & Delete)
// ============================================================================
function BreakagesTab({ ctx }) {
  const { school, profile, labs, catalogue, batches, breakages, refreshAll, notify } = ctx;
  const canLog = ['admin', 'main_tech', 'assistant_tech'].includes(profile.role);
  const isAdmin = profile.role === 'admin';
  const todayStr = new Date().toISOString().split('T')[0];

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [editingBreakage, setEditingBreakage] = useState(null);
  const [form, setForm] = useState({ item_id: '', batch_id: '', student_name: '', admission_number: '', qty_broken: 1, liability_status: 'surcharged_pending', waiver_or_note: '', original_due_date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0] });
  const [extendRecord, setExtendRecord] = useState(null);
  const [extDate, setExtDate] = useState('');
  const [extReason, setExtReason] = useState('');
  const [clearRecord, setClearRecord] = useState(null);
  const [bursarRef, setBursarRef] = useState('');

  const apparatusItems = useMemo(() => catalogue.filter((c) => c.category === 'apparatus'), [catalogue]);
  const selectedItemBatches = useMemo(() => batches.filter((b) => b.item_id === form.item_id), [batches, form.item_id]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return breakages.filter((br) => {
      if (statusFilter === 'overdue') {
        const dl = br.extended_due_date || br.original_due_date;
        if (!(br.liability_status === 'surcharged_pending' && dl && dl < todayStr)) return false;
      } else if (statusFilter !== 'all' && br.liability_status !== statusFilter) return false;
      return !q || (br.student_name || '').toLowerCase().includes(q) || (br.admission_number || '').toLowerCase().includes(q) || (br.receipt_ref || '').toLowerCase().includes(q);
    });
  }, [breakages, search, statusFilter, todayStr]);

  const saveBreakage = async (e) => {
    e.preventDefault();
    const item = catalogue.find((c) => c.id === form.item_id);
    if (!item) return notify('Select an apparatus item', 'error');
    const qty = Number(form.qty_broken);
    const unitCost = Number(item.replacement_cost || 0);
    const totalCost = form.liability_status.startsWith('surcharged') ? qty * unitCost : 0;

    if (editingBreakage) {
      const { error } = await supabase.from('breakage_records').update({
        student_name: form.student_name.trim(),
        admission_number: form.admission_number.trim().toUpperCase(),
        liability_status: form.liability_status,
        total_cost: totalCost,
        waiver_or_note: form.waiver_or_note.trim(),
        original_due_date: form.liability_status === 'surcharged_pending' ? form.original_due_date : editingBreakage.original_due_date
      }).eq('id', editingBreakage.id);
      if (error) return notify(error.message, 'error');
      setShowModal(false); setEditingBreakage(null); await refreshAll(); notify('Breakage record updated');
      return;
    }

    const targetBatch = form.batch_id ? batches.find((b) => b.id === form.batch_id) : batches.find((b) => b.item_id === item.id && Number(b.quantity_base) > 0);
    const { error } = await supabase.from('breakage_records').insert({ school_id: profile.school_id, item_id: item.id, batch_id: targetBatch?.id || null, student_name: form.student_name.trim(), admission_number: form.admission_number.trim().toUpperCase(), qty_broken: qty, unit_cost: unitCost, total_cost: totalCost, liability_status: form.liability_status, waiver_or_note: form.waiver_or_note.trim(), original_due_date: form.liability_status === 'surcharged_pending' ? form.original_due_date : null, receipt_ref: `M2-BRK-${Date.now().toString().slice(-6)}`, logged_by: profile.id });
    if (error) return notify(error.message, 'error');
    if (targetBatch) {
      if (item.unit_mode === 'containers_only') await supabase.from('stock_batches').update({ containers_count: Math.max(0, Number(targetBatch.containers_count) - qty) }).eq('id', targetBatch.id);
      else await supabase.from('stock_batches').update({ quantity_base: Math.max(0, Number(targetBatch.quantity_base) - qty) }).eq('id', targetBatch.id);
    }
    setShowModal(false); await refreshAll(); notify('Breakage logged & catalogue updated');
  };

  return (
    <div className="space-y-5">
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center">
        <div className="relative flex-1"><Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search Student Name, Admission No., or Receipt Ref..." className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm" /></div>
        <div className="flex gap-2">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold bg-white"><option value="all">All Records</option><option value="surcharged_pending">Surcharged (Pending)</option><option value="overdue">Overdue Surcharges</option><option value="surcharged_cleared">Cleared / Paid</option><option value="waived">Waived</option><option value="accidental">Accidental (No Charge)</option></select>
          {canLog && <button onClick={() => { setEditingBreakage(null); const firstId = apparatusItems[0]?.id || ''; setForm({ item_id: firstId, batch_id: batches.find((b) => b.item_id === firstId)?.id || '', student_name: '', admission_number: '', qty_broken: 1, liability_status: 'surcharged_pending', waiver_or_note: '', original_due_date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0] }); setShowModal(true); }} className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"><Plus className="w-4 h-4" /> Log Breakage</button>}
        </div>
      </div>

      <div className="space-y-3">{filtered.length === 0 ? <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">No breakage records found.</div> : filtered.map((br) => { const itemName = catalogue.find((c) => c.id === br.item_id)?.name || 'Apparatus'; const deadline = br.extended_due_date || br.original_due_date; const isOverdue = br.liability_status === 'surcharged_pending' && deadline && deadline < todayStr; return (<div key={br.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-4"><div><div className="flex items-center gap-2 flex-wrap"><span className="text-[11px] font-mono bg-slate-100 px-2 py-0.5 rounded">{br.receipt_ref}</span><span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${br.liability_status === 'surcharged_cleared' ? 'bg-emerald-100 text-emerald-800' : br.liability_status === 'waived' ? 'bg-slate-200 text-slate-700' : br.liability_status === 'accidental' ? 'bg-blue-100 text-blue-800' : isOverdue ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>{isOverdue ? 'OVERDUE SURCHARGE' : String(br.liability_status || '').replace('_', ' ')}</span></div><h3 className="text-sm font-bold text-slate-900 mt-1">{br.student_name} <span className="text-cyan-700 font-mono">({br.admission_number})</span></h3><p className="text-xs text-slate-600">Broken: <strong>{br.qty_broken} × {itemName}</strong> • Charge: <strong>KES {Number(br.total_cost).toFixed(2)}</strong>{deadline && ` • Deadline: ${deadline}`}{br.bursar_ref && ` • Bursar Ref: ${br.bursar_ref}`}</p>{(br.extension_reason || br.waiver_or_note) && <p className="text-[11px] text-slate-500 mt-0.5">Note: {br.extension_reason || br.waiver_or_note}</p>}</div><div className="flex flex-wrap gap-1.5"><button onClick={() => downloadSurchargeSlipPdf({ school, record: br, itemName })} className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"><Download className="w-3.5 h-3.5" /> Receipt PDF</button>{canLog && br.liability_status === 'surcharged_pending' && (<><button onClick={() => { setExtendRecord(br); setExtDate(br.extended_due_date || br.original_due_date || todayStr); setExtReason(br.extension_reason || ''); }} className="inline-flex items-center gap-1 rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-800 cursor-pointer"><CalendarPlus className="w-3.5 h-3.5" /> Extend</button><button onClick={() => { setClearRecord(br); setBursarRef(''); }} className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"><CheckCircle className="w-3.5 h-3.5" /> Mark Paid</button></>)}{isAdmin && (<><button onClick={() => { setEditingBreakage(br); setForm({ item_id: br.item_id, batch_id: br.batch_id || '', student_name: br.student_name, admission_number: br.admission_number, qty_broken: br.qty_broken, liability_status: br.liability_status, waiver_or_note: br.waiver_or_note || '', original_due_date: br.original_due_date || todayStr }); setShowModal(true); }} className="p-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer" title="Edit record"><Edit3 className="w-3.5 h-3.5" /></button><button onClick={async () => { if (window.confirm(`Delete breakage record ${br.receipt_ref}?`)) { await supabase.from('breakage_records').delete().eq('id', br.id); await refreshAll(); notify('Record deleted'); } }} className="p-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer" title="Delete record"><Trash2 className="w-3.5 h-3.5" /></button></>)}</div></div>); })}</div>

      {showModal && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={saveBreakage} autoComplete="off" className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl"><h3 className="text-base font-bold text-slate-900">{editingBreakage ? 'Edit Breakage Record' : 'Record Apparatus Breakage'}</h3><div className="grid grid-cols-2 gap-3"><div><label className="block text-xs font-semibold mb-1">Student Name *</label><input required value={form.student_name} onChange={(e) => setForm({ ...form, student_name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div><div><label className="block text-xs font-semibold mb-1">Admission No. *</label><input required value={form.admission_number} onChange={(e) => setForm({ ...form, admission_number: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono uppercase" /></div></div>{!editingBreakage && (<><div><label className="block text-xs font-semibold mb-1">Apparatus Broken *</label><select required value={form.item_id} onChange={(e) => { const nid = e.target.value; setForm({ ...form, item_id: nid, batch_id: batches.find((b) => b.item_id === nid)?.id || '' }); }} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">{apparatusItems.map((a) => <option key={a.id} value={a.id}>{a.name} (KES {a.replacement_cost})</option>)}</select></div>{selectedItemBatches.length > 0 && <div><label className="block text-xs font-semibold mb-1">Deduct From Storage Location</label><select value={form.batch_id} onChange={(e) => setForm({ ...form, batch_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">{selectedItemBatches.map((b) => <option key={b.id} value={b.id}>{labs.find((l) => l.id === b.lab_id)?.name || 'Shared Store'} — {b.storage_spot} ({b.quantity_base} left)</option>)}</select></div>}</>)}<div className="grid grid-cols-2 gap-3">{!editingBreakage && <div><label className="block text-xs font-semibold mb-1">Qty Broken</label><input type="number" min="1" required value={form.qty_broken} onChange={(e) => setForm({ ...form, qty_broken: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>}<div className={editingBreakage ? 'col-span-2' : ''}><label className="block text-xs font-semibold mb-1">Status</label><select value={form.liability_status} onChange={(e) => setForm({ ...form, liability_status: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="surcharged_pending">Surcharged (Student Pays)</option>{editingBreakage && <option value="surcharged_cleared">Surcharged (Cleared)</option>}<option value="accidental">Accidental (No Surcharge)</option><option value="waived">Waived (Record Only)</option></select></div></div>{form.liability_status === 'surcharged_pending' && <div><label className="block text-xs font-semibold mb-1">Payment Due Date</label><input type="date" required value={form.original_due_date} onChange={(e) => setForm({ ...form, original_due_date: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>}<div><label className="block text-xs font-semibold mb-1">Note / Waiver Reason</label><input value={form.waiver_or_note} onChange={(e) => setForm({ ...form, waiver_or_note: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div><div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => { setShowModal(false); setEditingBreakage(null); }} className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer">Cancel</button><button className="px-4 py-2 text-xs font-semibold bg-cyan-700 text-white rounded-xl cursor-pointer">Save</button></div></form></div>}
      {extendRecord && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={async (e) => { e.preventDefault(); await supabase.from('breakage_records').update({ extended_due_date: extDate, extension_reason: extReason }).eq('id', extendRecord.id); setExtendRecord(null); await refreshAll(); notify('Deadline extended'); }} className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-3 shadow-xl"><h3 className="text-base font-bold">Extend Surcharge Deadline</h3><input type="date" required value={extDate} onChange={(e) => setExtDate(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /><input required value={extReason} onChange={(e) => setExtReason(e.target.value)} placeholder="Extension reason" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /><div className="flex justify-end gap-2"><button type="button" onClick={() => setExtendRecord(null)} className="px-3 py-2 text-xs font-semibold text-slate-600 cursor-pointer">Cancel</button><button className="px-4 py-2 text-xs font-semibold bg-amber-600 text-white rounded-xl cursor-pointer">Save</button></div></form></div>}
      {clearRecord && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={async (e) => { e.preventDefault(); await supabase.from('breakage_records').update({ liability_status: 'surcharged_cleared', bursar_ref: bursarRef.trim() }).eq('id', clearRecord.id); setClearRecord(null); await refreshAll(); notify('Marked cleared!'); }} className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-3 shadow-xl"><h3 className="text-base font-bold">Confirm Surcharge Payment</h3><input required value={bursarRef} onChange={(e) => setBursarRef(e.target.value)} placeholder="Bursar Receipt Ref (e.g. BUR-889)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" /><div className="flex justify-end gap-2"><button type="button" onClick={() => setClearRecord(null)} className="px-3 py-2 text-xs font-semibold text-slate-600 cursor-pointer">Cancel</button><button className="px-4 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-xl cursor-pointer">Mark Cleared</button></div></form></div>}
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
    setShowModal(false); await refreshAll(); notify('Procurement request sent');
  };

  const updateStatus = async (req, status) => {
    const { error } = await supabase.from('procurement_requests').update({ status, reviewed_by: profile.id }).eq('id', req.id);
    if (error) return notify(error.message, 'error');
    if (status === 'purchased' && req.request_type === 'top_up' && req.catalogue_item_id) {
      await supabase.from('stock_batches').insert({ school_id: profile.school_id, item_id: req.catalogue_item_id, storage_spot: 'New Delivery — Prep Store', quantity_base: Number(req.quantity_needed), containers_count: 1, batch_ref: `PO-${new Date().toISOString().slice(0, 10)}` });
    }
    await refreshAll(); notify(`Procurement marked ${status}`);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between"><div><h2 className="text-sm font-bold text-slate-900">Technician Procurement Requisitions (To School Admin)</h2><p className="text-xs text-slate-500">Top-ups for existing stock or purchases of completely new items.</p></div>{canRequest && <button onClick={() => { setForm((f) => ({ ...f, request_type: catalogue.length ? 'top_up' : 'new_item', catalogue_item_id: catalogue[0]?.id || '' })); setShowModal(true); }} className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"><Plus className="w-4 h-4" /> New Purchase Request</button>}</div>
      <div className="space-y-3">{procurement.length === 0 ? <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">No procurement requests yet.</div> : procurement.map((req) => (<div key={req.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3"><div><div className="flex items-center gap-2"><span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${req.request_type === 'top_up' ? 'bg-blue-100 text-blue-800' : 'bg-fuchsia-100 text-fuchsia-800'}`}>{req.request_type === 'top_up' ? 'Top-Up' : 'New Item'}</span><span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">{req.status}</span></div><h3 className="text-sm font-bold text-slate-900 mt-1">{req.proposed_name} — {req.quantity_needed} {req.unit_desc}</h3><p className="text-xs text-slate-600">By {staff.find((s) => s.id === req.requested_by)?.full_name || 'Former Staff'} • Est. KES {Number(req.estimated_cost).toFixed(0)} {req.justification && `• "${req.justification}"`}</p></div><div className="flex gap-1.5">{isAdmin && req.status === 'submitted' && (<><button onClick={() => updateStatus(req, 'approved')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"><Check className="w-3.5 h-3.5" /> Approve</button><button onClick={() => updateStatus(req, 'rejected')} className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"><X className="w-3.5 h-3.5" /> Reject</button></>)}{canRequest && req.status === 'approved' && <button onClick={() => updateStatus(req, 'purchased')} className="inline-flex items-center gap-1 rounded-lg bg-cyan-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"><PackageCheck className="w-3.5 h-3.5" /> Received &amp; Stocked</button>}{isAdmin && <button onClick={async () => { if (window.confirm('Delete this procurement request?')) { await supabase.from('procurement_requests').delete().eq('id', req.id); await refreshAll(); notify('Deleted'); } }} className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer" title="Delete request"><Trash2 className="w-3.5 h-3.5" /></button>}</div></div>))}</div>
      {showModal && <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"><form onSubmit={submitRequest} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3.5 shadow-xl"><h3 className="text-base font-bold">Request Top-Up or New Purchase</h3><select value={form.request_type} onChange={(e) => setForm({ ...form, request_type: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">{catalogue.length > 0 && <option value="top_up">Top-Up Existing Catalogue Item</option>}<option value="new_item">Purchase Completely New Item</option></select>{form.request_type === 'top_up' ? <select value={form.catalogue_item_id} onChange={(e) => setForm({ ...form, catalogue_item_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">{catalogue.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.base_unit})</option>)}</select> : (<><input required value={form.proposed_name} onChange={(e) => setForm({ ...form, proposed_name: e.target.value })} placeholder="New Item Name *" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /><div className="grid grid-cols-2 gap-3"><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-slate-300 px-3 py-2 text-sm"><option value="apparatus">Apparatus</option><option value="reagent">Reagent</option></select><input required value={form.unit_desc} onChange={(e) => setForm({ ...form, unit_desc: e.target.value })} placeholder="Unit (pcs, L, kg)" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div></>)}<div className="grid grid-cols-2 gap-3"><div><label className="block text-xs font-semibold mb-1">Qty Needed</label><input type="number" step="0.01" required value={form.quantity_needed} onChange={(e) => setForm({ ...form, quantity_needed: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div><div><label className="block text-xs font-semibold mb-1">Est. Cost (KES)</label><input type="number" step="0.01" value={form.estimated_cost} onChange={(e) => setForm({ ...form, estimated_cost: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div></div><textarea rows={2} value={form.justification} onChange={(e) => setForm({ ...form, justification: e.target.value })} placeholder="Justification..." className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" /><div className="flex justify-end gap-2"><button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer">Cancel</button><button className="px-4 py-2 text-xs font-semibold bg-cyan-700 text-white rounded-xl cursor-pointer">Submit Request</button></div></form></div>}
    </div>
  );
}

function ReportsTab({ ctx }) {
  const { school, labs, staff, catalogue, batches, bookings, breakages } = ctx;
  const [reportType, setReportType] = useState('sessions');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [labFilter, setLabFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [exporting, setExporting] = useState(false);

  const reportData = useMemo(() => {
    if (reportType === 'inventory') {
      const columns = ['Code', 'Item Name', 'Category', 'Total Stock', 'Unit', 'Storage Locations', 'Earliest Expiry'];
      const rows = catalogue.filter((c) => statusFilter === 'all' || c.category === statusFilter).map((c) => { const bs = batches.filter((b) => b.item_id === c.id && (labFilter === 'all' || b.lab_id === labFilter)); return [c.item_code, c.name, c.category, String(bs.reduce((s, b) => s + Number(c.unit_mode === 'containers_only' ? b.containers_count : b.quantity_base), 0)), c.base_unit, bs.map((b) => `${labs.find((l) => l.id === b.lab_id)?.name || 'Shared'}: ${b.storage_spot}`).join(' | ') || 'None', bs.map((b) => b.expiry_date).filter(Boolean).sort()[0] || '-']; });
      return { title: 'Master Inventory & Storage Report', columns, rows };
    }
    if (reportType === 'breakages') {
      const columns = ['Receipt Ref', 'Date', 'Student Name', 'Adm No.', 'Apparatus', 'Qty', 'Cost (KES)', 'Status', 'Deadline'];
      const rows = breakages.filter((b) => (!dateFrom || String(b.created_at).slice(0, 10) >= dateFrom) && (!dateTo || String(b.created_at).slice(0, 10) <= dateTo)).filter((b) => statusFilter === 'all' || b.liability_status === statusFilter).map((b) => [b.receipt_ref, String(b.created_at).slice(0, 10), b.student_name, b.admission_number, catalogue.find((c) => c.id === b.item_id)?.name || 'Apparatus', String(b.qty_broken), Number(b.total_cost).toFixed(2), String(b.liability_status || '').replace('_', ' '), b.extended_due_date || b.original_due_date || '-']);
      return { title: 'Breakages, Waivers & Surcharges Report', columns, rows };
    }
    const columns = ['Date', 'Time', 'Lab Room', 'Teacher', 'Type', 'Title / Nature', 'Students', 'Status', 'Session Summary'];
    const rows = bookings.filter((b) => (!dateFrom || b.booking_date >= dateFrom) && (!dateTo || b.booking_date <= dateTo)).filter((b) => labFilter === 'all' || b.lab_id === labFilter).filter((b) => statusFilter === 'all' || b.status === statusFilter).map((b) => [b.booking_date, `${String(b.start_time).slice(0, 5)}-${String(b.end_time).slice(0, 5)}`, labs.find((l) => l.id === b.lab_id)?.name || 'Lab', staff.find((s) => s.id === b.teacher_id)?.full_name || 'Former Staff', b.session_type, `${b.title}${b.experiment_nature ? ` (${b.experiment_nature})` : ''}`, String(b.student_count), b.status, b.session_summary || '-']);
    return { title: 'Laboratory Sessions & Practicals Report', columns, rows };
  }, [reportType, dateFrom, dateTo, labFilter, statusFilter, catalogue, batches, labs, breakages, bookings, staff]);

  return (
    <div className="space-y-5">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-sm font-bold text-slate-900">Generate Filtered School Reports</h2><div className="flex gap-2"><button onClick={() => { setExporting(true); setTimeout(() => { downloadReportPdf({ school, title: reportData.title, subtitle: `Filters — From: ${dateFrom || 'Start'} To: ${dateTo || 'Present'} | Rows: ${reportData.rows.length}`, columns: reportData.columns, rows: reportData.rows, filename: `${(school?.name || 'Maabara').replace(/\s+/g, '_')}_${reportType}_report` }); setExporting(false); }, 600); }} className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"><FileDown className="w-4 h-4" /> Download PDF</button><button onClick={() => downloadCsv({ columns: reportData.columns, rows: reportData.rows, filename: `${reportType}_report` })} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"><FileSpreadsheet className="w-4 h-4" /> Export CSV</button></div></div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select value={reportType} onChange={(e) => { setReportType(e.target.value); setStatusFilter('all'); }} className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold bg-white"><option value="sessions">Lab Visits &amp; Practical Summaries</option><option value="inventory">Master Inventory &amp; Locations</option><option value="breakages">Breakages &amp; Surcharges</option></select>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" /><input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-xs" />
          <select value={labFilter} onChange={(e) => setLabFilter(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"><option value="all">All Labs / Rooms</option>{labs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"><option value="all">All Statuses / Categories</option>{reportType === 'sessions' && <><option value="completed">Completed</option><option value="approved">Approved</option><option value="pending">Pending</option></>}{reportType === 'inventory' && <><option value="apparatus">Apparatus</option><option value="reagent">Reagents</option></>}{reportType === 'breakages' && <><option value="surcharged_pending">Pending Surcharge</option><option value="surcharged_cleared">Cleared</option><option value="waived">Waived</option><option value="accidental">Accidental</option></>}</select>
        </div>
      </div>
      {exporting ? <div className="bg-white rounded-2xl border border-slate-200"><EffervescentFlask label={`Preparing ${school?.name || ''} PDF Report...`} size={135} /></div> : <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"><div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex justify-between items-center"><span className="text-xs font-bold text-slate-700">{school?.name} — {reportData.title}</span><span className="text-xs text-slate-500">{reportData.rows.length} rows</span></div><div className="overflow-x-auto"><table className="w-full text-left border-collapse text-xs"><thead><tr className="bg-sky-50 text-slate-800">{reportData.columns.map((c, i) => <th key={i} className="px-3.5 py-2.5 font-bold border-b border-slate-200 whitespace-nowrap">{c}</th>)}</tr></thead><tbody>{reportData.rows.length === 0 ? <tr><td colSpan={reportData.columns.length} className="px-4 py-8 text-center text-slate-400">No matching records.</td></tr> : reportData.rows.map((r, i) => <tr key={i} className="hover:bg-slate-50 border-b border-slate-100">{r.map((cell, j) => <td key={j} className="px-3.5 py-2.5 text-slate-700">{cell}</td>)}</tr>)}</tbody></table></div></div>}
    </div>
  );
}

// ============================================================================
// 12. ADMIN SCHOOL SETUP: FULL EDIT, SUSPEND & DELETE CONTROLS (ADMIN ONLY)
// ============================================================================
function AdminSettingsTab({ ctx }) {
  const { school, profile, labs, staff, templates, refreshAll, notify } = ctx;
  const [schoolName, setSchoolName] = useState(school?.name || '');
  const [motto, setMotto] = useState(school?.motto_or_address || '');

  // Labs Edit/Add
  const [newLabName, setNewLabName] = useState('');
  const [editingLabId, setEditingLabId] = useState(null);
  const [editLabName, setEditLabName] = useState('');

  // Staff Create/Edit
  const [staffForm, setStaffForm] = useState({ full_name: '', password: '', role: 'teacher' });
  const [creatingStaff, setCreatingStaff] = useState(false);
  const [lastCreatedLogin, setLastCreatedLogin] = useState(null);
  const [editingStaffId, setEditingStaffId] = useState(null);
  const [editStaffName, setEditStaffName] = useState('');
  const [editStaffRole, setEditStaffRole] = useState('teacher');

  // Saved Practical Templates Edit/Delete
  const [editingTplId, setEditingTplId] = useState(null);
  const [editTplTitle, setEditTplTitle] = useState('');
  const [editTplNature, setEditTplNature] = useState('');

  useEffect(() => { setSchoolName(school?.name || ''); setMotto(school?.motto_or_address || ''); }, [school]);

  const updateSchool = async (e) => {
    e.preventDefault();
    const { error } = await supabase.from('schools').update({ name: schoolName.trim(), motto_or_address: motto.trim() }).eq('id', school.id);
    if (error) return notify(error.message, 'error');
    await refreshAll(); notify('School details updated!');
  };

  const addLab = async (e) => {
    e.preventDefault();
    if (!newLabName.trim()) return;
    const { error } = await supabase.from('labs').insert({ school_id: school.id, name: newLabName.trim(), room_code: newLabName.trim().slice(0, 6).toUpperCase() });
    if (error) return notify(error.message, 'error');
    setNewLabName(''); await refreshAll(); notify('Laboratory room added');
  };

  const saveLabEdit = async (labId) => {
    if (!editLabName.trim()) return;
    const { error } = await supabase.from('labs').update({ name: editLabName.trim(), room_code: editLabName.trim().slice(0, 6).toUpperCase() }).eq('id', labId);
    if (error) return notify(error.message, 'error');
    setEditingLabId(null); await refreshAll(); notify('Lab room updated');
  };

  const createStaff = async (e) => {
    e.preventDefault();
    setCreatingStaff(true);
    try {
      const nextStaffId = generateNextStaffId(staff, staffForm.role);
      const schoolCode = school?.school_code || 'M2';
      const sysEmail = buildStaffAuthEmail(schoolCode, nextStaffId);
      const tempClient = createStaffAuthClient();
      const { data, error } = await tempClient.auth.signUp({ email: sysEmail, password: staffForm.password });
      if (error) throw error;
      if (!data.user) throw new Error('Could not create staff login.');
      const { error: rpcErr } = await supabase.rpc('admin_create_staff_profile', { p_user_id: data.user.id, p_full_name: staffForm.full_name.trim(), p_staff_id: nextStaffId, p_login_id: `${schoolCode}-${nextStaffId}`, p_email: sysEmail, p_role: staffForm.role });
      if (rpcErr) throw rpcErr;
      setLastCreatedLogin({ label: staffForm.full_name.trim(), staffId: nextStaffId, schoolCode, role: staffForm.role });
      setStaffForm({ full_name: '', password: '', role: 'teacher' });
      await refreshAll(); notify(`Created Staff ID: ${nextStaffId}`);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setCreatingStaff(false);
    }
  };

  const saveStaffEdit = async (stId) => {
    if (!editStaffName.trim()) return;
    const { error } = await supabase.from('profiles').update({ full_name: editStaffName.trim(), role: editStaffRole }).eq('id', stId);
    if (error) return notify(error.message, 'error');
    setEditingStaffId(null); await refreshAll(); notify('Staff details updated');
  };

  const toggleStaffActive = async (st) => {
    if (st.id === profile.id) return notify('You cannot suspend your own active admin account.', 'error');
    const nextActive = st.active === false;
    const { error } = await supabase.from('profiles').update({ active: nextActive }).eq('id', st.id);
    if (error) return notify(error.message, 'error');
    await refreshAll(); notify(nextActive ? `${st.full_name} reactivated` : `${st.full_name} suspended`);
  };

  const deleteStaff = async (st) => {
    if (st.id === profile.id) return notify('You cannot delete your own active admin account.', 'error');
    if (!window.confirm(`Delete staff account "${st.full_name}" (${st.staff_id})? Historical session logs will be preserved.`)) return;
    const { error } = await supabase.from('profiles').delete().eq('id', st.id);
    if (error) return notify(error.message, 'error');
    await refreshAll(); notify('Staff account removed');
  };

  const saveTemplateEdit = async (tplId) => {
    if (!editTplTitle.trim()) return;
    const { error } = await supabase.from('practical_templates').update({ title: editTplTitle.trim(), experiment_nature: editTplNature.trim() }).eq('id', tplId);
    if (error) return notify(error.message, 'error');
    setEditingTplId(null); await refreshAll(); notify('Template updated');
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* 1. School Info */}
      <form onSubmit={updateSchool} autoComplete="off" className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5">
        <div className="flex items-center gap-2 font-bold text-sm"><Building className="w-4 h-4 text-cyan-700" /><h2>School Details &amp; Registration Info</h2></div>
        <div className="grid grid-cols-3 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
          <div><span className="text-slate-500 block">Reg No.</span><strong className="font-mono text-slate-900">{school?.reg_number}</strong></div>
          <div><span className="text-slate-500 block">School Code</span><strong className="font-mono text-cyan-800">{school?.school_code}</strong></div>
          <div><span className="text-slate-500 block">Your Staff ID</span><strong className="font-mono text-slate-900">{profile?.staff_id || 'ADM-001'}</strong></div>
        </div>
        <div><label className="block text-xs font-semibold mb-1">School Name (Shown on Reports)</label><input required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>
        <div><label className="block text-xs font-semibold mb-1">Motto / Address</label><input value={motto} onChange={(e) => setMotto(e.target.value)} placeholder="P.O. Box 123 — Motto" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" /></div>
        <button className="rounded-xl bg-cyan-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer">Save School Info</button>
      </form>

      {/* 2. Labs & Prep Rooms (Add, Edit, Delete) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3.5">
        <h2 className="text-sm font-bold">Laboratories &amp; Prep Rooms ({labs.length})</h2>
        <form onSubmit={addLab} autoComplete="off" className="flex gap-2">
          <input value={newLabName} onChange={(e) => setNewLabName(e.target.value)} placeholder="e.g. Senior Chemistry Lab" className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <button className="inline-flex items-center gap-1 rounded-xl bg-cyan-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"><Plus className="w-4 h-4" /> Add</button>
        </form>
        <div className="space-y-2 max-h-60 overflow-y-auto">
          {labs.map((l) => (
            <div key={l.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              {editingLabId === l.id ? (
                <div className="flex-1 flex gap-1.5">
                  <input value={editLabName} onChange={(e) => setEditLabName(e.target.value)} className="flex-1 rounded-lg border border-slate-300 px-2 py-1 text-xs bg-white" />
                  <button type="button" onClick={() => saveLabEdit(l.id)} className="rounded-lg bg-emerald-600 text-white px-2.5 py-1 font-semibold cursor-pointer">Save</button>
                  <button type="button" onClick={() => setEditingLabId(null)} className="rounded-lg border border-slate-300 px-2 py-1 text-slate-600 cursor-pointer">Cancel</button>
                </div>
              ) : (
                <>
                  <span className="font-semibold">{l.name} <span className="font-mono text-[10px] text-slate-400">({l.room_code})</span></span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => { setEditingLabId(l.id); setEditLabName(l.name); }} className="p-1 text-slate-500 hover:text-cyan-700 cursor-pointer" title="Edit lab"><Edit3 className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={async () => { if (window.confirm(`Delete lab "${l.name}"?`)) { const { error } = await supabase.from('labs').delete().eq('id', l.id); if (error) return notify(error.message, 'error'); await refreshAll(); notify('Lab removed'); } }} className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer" title="Delete lab"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 3. Staff Registry (Create, Edit Label/Role, Suspend/Activate, Delete) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 lg:col-span-2 space-y-4">
        <div className="flex items-center gap-2 font-bold text-sm"><UserPlus className="w-4 h-4 text-cyan-700" /><h2>Register &amp; Manage Staff Accounts ({staff.length})</h2></div>
        <form onSubmit={createStaff} autoComplete="off" className="grid sm:grid-cols-4 gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <input autoComplete="off" name="m2_staff_label" required value={staffForm.full_name} onChange={(e) => setStaffForm({ ...staffForm, full_name: e.target.value })} placeholder="Staff Label (e.g. Chemistry Teacher 1)" className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white" />
          <input type="password" autoComplete="new-password" name="m2_staff_pass_new" required minLength={6} value={staffForm.password} onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} placeholder="Password (min 6 chars)" className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white" />
          <select value={staffForm.role} onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"><option value="teacher">Teacher (TCH-xxx)</option><option value="main_tech">Main Lab Tech (MT-xxx)</option><option value="assistant_tech">Asst. Lab Tech (AT-xxx)</option><option value="admin">School Admin (ADM-xxx)</option></select>
          <button disabled={creatingStaff} className="rounded-lg bg-cyan-700 text-white text-xs font-semibold px-3 py-2 cursor-pointer">{creatingStaff ? 'Generating...' : 'Create Staff ID'}</button>
        </form>

        {lastCreatedLogin && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs flex flex-wrap items-center justify-between gap-2">
            <span>Created <strong>{lastCreatedLogin.label}</strong> ({lastCreatedLogin.role}) — School Code: <strong className="font-mono">{lastCreatedLogin.schoolCode}</strong> • Staff ID: <strong className="font-mono text-emerald-900 bg-white px-2 py-0.5 rounded border border-emerald-300">{lastCreatedLogin.staffId}</strong></span>
            <button type="button" onClick={() => { navigator.clipboard?.writeText(`School Code: ${lastCreatedLogin.schoolCode} | Staff ID: ${lastCreatedLogin.staffId}`); notify('Credentials copied!'); }} className="inline-flex items-center gap-1 text-emerald-800 font-semibold cursor-pointer"><Copy className="w-3.5 h-3.5" /> Copy Login Info</button>
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {staff.map((st) => {
            const isSelf = st.id === profile.id;
            const isSuspended = st.active === false;
            return (
              <div key={st.id} className={`p-3 rounded-xl border space-y-2.5 ${isSuspended ? 'bg-rose-50/50 border-rose-200' : 'bg-white border-slate-200'}`}>
                {editingStaffId === st.id ? (
                  <div className="space-y-2">
                    <input value={editStaffName} onChange={(e) => setEditStaffName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" placeholder="Staff Label" />
                    <select value={editStaffRole} onChange={(e) => setEditStaffRole(e.target.value)} disabled={isSelf} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-slate-50">
                      <option value="teacher">Teacher</option><option value="assistant_tech">Asst. Lab Tech</option><option value="main_tech">Main Lab Tech</option><option value="admin">School Admin</option>
                    </select>
                    <div className="flex gap-1.5 justify-end">
                      <button type="button" onClick={() => setEditingStaffId(null)} className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 cursor-pointer">Cancel</button>
                      <button type="button" onClick={() => saveStaffEdit(st.id)} className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-600 text-white rounded-lg cursor-pointer">Save</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-mono font-bold bg-slate-900 text-cyan-300 px-1.5 py-0.5 rounded">{st.staff_id || st.login_id}</span>
                          <span className="text-[10px] font-bold uppercase bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">{String(st.role).replace('_', ' ')}</span>
                          {isSuspended && <span className="text-[10px] font-bold uppercase bg-rose-600 text-white px-1.5 py-0.5 rounded">Suspended</span>}
                        </div>
                        <p className="text-xs font-bold text-slate-900 truncate mt-1">{st.full_name} {isSelf && '(You)'}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-slate-100">
                      <button type="button" onClick={() => { setEditingStaffId(st.id); setEditStaffName(st.full_name); setEditStaffRole(st.role); }} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"><Edit3 className="w-3 h-3" /> Edit</button>
                      {!isSelf && (
                        <>
                          <button type="button" onClick={() => toggleStaffActive(st)} className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${isSuspended ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
                            {isSuspended ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />} {isSuspended ? 'Activate' : 'Suspend'}
                          </button>
                          <button type="button" onClick={() => deleteStaff(st)} className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer" title="Delete staff"><Trash2 className="w-3 h-3" /></button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Saved Practical Templates Management */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 lg:col-span-2 space-y-3.5">
        <h2 className="text-sm font-bold">Saved Practical Templates ({templates.length})</h2>
        {templates.length === 0 ? <p className="text-xs text-slate-500">No practical templates saved yet. Teachers can save templates from the Bookings modal.</p> : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {templates.map((t) => (
              <div key={t.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                {editingTplId === t.id ? (
                  <div className="space-y-2">
                    <input value={editTplTitle} onChange={(e) => setEditTplTitle(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white" placeholder="Template Title" />
                    <input value={editTplNature} onChange={(e) => setEditTplNature(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white" placeholder="Nature of Practical" />
                    <div className="flex justify-end gap-1.5"><button type="button" onClick={() => setEditingTplId(null)} className="px-2 py-1 text-[11px] text-slate-600 cursor-pointer">Cancel</button><button type="button" onClick={() => saveTemplateEdit(t.id)} className="px-2.5 py-1 text-[11px] bg-emerald-600 text-white rounded-lg font-semibold cursor-pointer">Save</button></div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-900">{t.title}</p>
                      <p className="text-[11px] text-slate-600">{t.experiment_nature || 'Practical Template'} • {(t.items_json || []).length} item(s)</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button type="button" onClick={() => { setEditingTplId(t.id); setEditTplTitle(t.title); setEditTplNature(t.experiment_nature || ''); }} className="p-1 text-slate-500 hover:text-cyan-700 cursor-pointer" title="Edit template"><Edit3 className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={async () => { if (window.confirm(`Delete template "${t.title}"?`)) { await supabase.from('practical_templates').delete().eq('id', t.id); await refreshAll(); notify('Template deleted'); } }} className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer" title="Delete template"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 13. MAIN APPLICATION SHELL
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
  const [toast, setToast] = useState(null);
  const [tab, setTab] = useState('dashboard');

  const isOnboardingRef = useRef(false);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => setToast(null), 4500);
  }, []);

  const loadWorkspaceData = useCallback(async (activeSession) => {
    if (!activeSession?.user) { setProfile(null); setSchool(null); setIsSuperAdmin(false); return; }
    try {
      const [ownerRes, profRes] = await Promise.all([
        supabase.rpc('is_super_admin'),
        supabase.from('profiles').select('*').eq('id', activeSession.user.id).maybeSingle()
      ]);

      setIsSuperAdmin(Boolean(ownerRes.data));
      if (profRes.error) { notify(profRes.error.message, 'error'); return; }

      const prof = profRes.data;
      if (!prof || !prof.school_id) { setProfile(prof || null); setSchool(null); return; }
      setProfile(prof);
      if (prof.active === false) return;

      const [schRes, lRes, sRes, cRes, baRes, bkRes, rqRes, tpRes, prRes, lvRes, brRes] = await Promise.all([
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
        supabase.from('breakage_records').select('*').order('created_at', { ascending: false })
      ]);

      if (schRes.error) notify(schRes.error.message, 'error');
      if (schRes.data) setSchool(schRes.data);
      setLabs(lRes.data || []); setStaff(sRes.data || []); setCatalogue(cRes.data || []);
      setBatches(baRes.data || []); setBookings(bkRes.data || []); setRequisitionItems(rqRes.data || []);
      setTemplates(tpRes.data || []); setProcurement(prRes.data || []); setTechLeave(lvRes.data || []);
      setBreakages(brRes.data || []);
    } catch (err) {
      notify(err.message || 'Error loading workspace', 'error');
    }
  }, [notify]);

  const refreshAll = useCallback(async () => {
    const { data: { session: active } } = await supabase.auth.getSession();
    if (active) { setSession(active); await loadWorkspaceData(active); }
  }, [loadWorkspaceData]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { data: { session: cur } } = await supabase.auth.getSession();
        if (!mounted) return;
        setSession(cur);
        if (cur) await loadWorkspaceData(cur);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    const { data: sub } = supabase.auth.onAuthStateChange(async (_e, s) => {
      if (isOnboardingRef.current) return;
      setSession(s);
      if (s) await loadWorkspaceData(s);
      else { setProfile(null); setSchool(null); setIsSuperAdmin(false); }
    });
    return () => { mounted = false; sub?.subscription?.unsubscribe(); };
  }, [loadWorkspaceData]);

  const signOut = async () => {
    await supabase.auth.signOut();
    try {
      Object.keys(localStorage).forEach((k) => { if (k.startsWith('sb-') || k.startsWith('m2_')) localStorage.removeItem(k); });
      sessionStorage.clear();
    } catch { /* ignore */ }
    setProfile(null); setSchool(null); setSession(null); setIsSuperAdmin(false); setTab('dashboard');
    notify('Signed out safely');
  };

  const ctx = {
    isOnboardingRef, setSession, setProfile, setSchool, setTab,
    school, session, profile, labs, staff, catalogue, batches, bookings,
    requisitionItems, templates, procurement, techLeave, breakages,
    refreshAll, signOut, notify
  };

  let screenContent = null;

  if (loading) {
    screenContent = (
      <div className="min-h-screen flex flex-col justify-between bg-slate-950">
        <div className="flex-1 flex items-center justify-center"><EffervescentFlask label="Loading M² | Maabara Manager..." darkBg={true} size={145} /></div>
        <ClickDraftFooter darkBg={true} />
      </div>
    );
  } else if (!session) {
    screenContent = <AuthScreen ctx={ctx} />;
  } else if (isSuperAdmin && (!profile || !school)) {
    screenContent = (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="sticky top-0 z-30 bg-slate-950 text-white border-b border-cyan-900/50 px-4 py-2.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-2.5"><AtomLogo animate={false} size={32} darkBg={true} /><div><span className="text-base font-extrabold">M² <span className="text-cyan-400">|</span> Owner Platform</span><p className="text-[11px] text-cyan-300">Platform Administrator</p></div></div>
            <button onClick={signOut} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"><LogOut className="w-3.5 h-3.5" /> Sign Out</button>
          </div>
        </header>
        <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6"><OwnerPortalTab ctx={ctx} /></main>
        <ClickDraftFooter />
      </div>
    );
  } else if (profile && profile.active === false) {
    screenContent = (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-between">
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-rose-200 p-6 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center font-extrabold text-lg">M²</div>
            <h2 className="text-base font-extrabold text-slate-900">Account Suspended</h2>
            <p className="text-xs text-slate-600 leading-relaxed">Your staff account (<strong>{profile.staff_id || profile.full_name}</strong>) has been deactivated by your School Administrator. Contact your Admin for reactivation.</p>
            <button onClick={signOut} className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer">Sign Out</button>
          </div>
        </div>
        <ClickDraftFooter darkBg={true} />
      </div>
    );
  } else if (!profile || !school) {
    screenContent = (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-between">
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-200 p-6 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-extrabold text-lg">M²</div>
            <h2 className="text-base font-extrabold text-slate-900">Account Not Linked to a School</h2>
            <p className="text-xs text-slate-600 leading-relaxed">This login does not have an active school workspace yet. Sign out and register your school via <strong>Register School</strong>, or ask your School Admin to generate your Staff ID.</p>
            <button onClick={signOut} className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer">Sign Out &amp; Return to Home</button>
          </div>
        </div>
        <ClickDraftFooter darkBg={true} />
      </div>
    );
  } else if (school.approval_status !== 'approved' && !isSuperAdmin) {
    const isRejected = school.approval_status === 'rejected';
    const myStaffId = profile?.staff_id || 'ADM-001';
    screenContent = (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-between">
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-200 p-6 text-center space-y-4">
            <div className={`mx-auto w-12 h-12 rounded-full flex items-center justify-center font-extrabold text-lg ${isRejected ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-700'}`}>M²</div>
            <h1 className="text-lg font-extrabold text-slate-900">{isRejected ? 'Registration Declined' : 'Pending Owner Approval'}</h1>
            <p className="text-xs text-slate-600 leading-relaxed">{isRejected ? `The registration for ${school.name} was not approved. Contact Click & Draft for assistance.` : `${school.name} is registered and awaiting owner approval. Save your School Code & Staff ID below to log in once activated!`}</p>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left text-xs space-y-1.5">
              <div className="flex items-center justify-between"><span><strong>School Code:</strong> <span className="font-mono text-cyan-800 font-bold">{school.school_code}</span></span><button type="button" onClick={() => { navigator.clipboard?.writeText(`School Code: ${school.school_code} | Staff ID: ${myStaffId}`); notify('Login info copied!'); }} className="text-cyan-700 font-semibold inline-flex items-center gap-1 cursor-pointer"><Copy className="w-3.5 h-3.5" /> Copy</button></div>
              <p><strong>Admin Staff ID:</strong> <span className="font-mono font-bold">{myStaffId}</span></p>
              <p><strong>School Reg No.:</strong> <span className="font-mono font-bold">{school.reg_number}</span></p>
              <p className="pt-1 text-slate-500">For activation, share your Reg No. with Click &amp; Draft (+254 727 987 669 / luyashliz@gmail.com).</p>
            </div>
            <div className="flex gap-2"><button onClick={refreshAll} className="flex-1 rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white cursor-pointer">Check Status</button><button onClick={signOut} className="flex-1 rounded-xl border border-slate-300 py-2 text-xs font-semibold text-slate-700 cursor-pointer">Sign Out</button></div>
          </div>
        </div>
        <ClickDraftFooter darkBg={true} />
      </div>
    );
  } else {
    const planLabel = String(school?.subscription_plan || 'trial').replace('_', ' ');
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const expDate = school?.subscription_ends_at ? new Date(school.subscription_ends_at) : null;
    const daysPastExpiry = expDate ? Math.floor((today - expDate) / 86400000) : 0;
    const isLocked = !isSuperAdmin && (school?.is_manually_locked || daysPastExpiry > 5);
    const inGracePeriod = !isLocked && daysPastExpiry > 0;
    const expiringSoon = !isLocked && !inGracePeriod && daysPastExpiry >= -7;

    if (isLocked) {
      screenContent = (
        <div className="min-h-screen bg-slate-950 flex flex-col justify-between">
          <div className="flex-1 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-rose-200 p-6 text-center space-y-4">
              <div className="mx-auto w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center font-extrabold text-lg">M²</div>
              <h1 className="text-lg font-extrabold text-slate-900">Access Period Ended</h1>
              <p className="text-xs text-slate-600">Access for <strong>{school?.name}</strong> is paused because the <strong>{planLabel}</strong> period ended on <span className="font-mono font-bold">{school?.subscription_ends_at}</span>. All records remain safely preserved.</p>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-left text-xs space-y-1"><p className="font-bold text-slate-800">Renewal / Extension Details:</p><p className="text-slate-600">• School Reg No.: <strong className="font-mono text-cyan-800">{school?.reg_number}</strong></p><p className="text-slate-600">• School Code: <strong className="font-mono">{school?.school_code}</strong></p><p className="text-slate-600">• Contact Click &amp; Draft (+254 727 987 669) to renew or extend.</p></div>
              <button onClick={signOut} className="w-full rounded-xl border border-slate-300 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">Sign Out</button>
            </div>
          </div>
          <ClickDraftFooter darkBg={true} />
        </div>
      );
    } else {
      const navItems = [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'main_tech', 'assistant_tech', 'teacher'] },
        { id: 'catalogue', label: 'Catalogue', icon: FlaskConical, roles: ['admin', 'main_tech', 'assistant_tech', 'teacher'] },
        { id: 'bookings', label: 'Bookings', icon: CalendarDays, roles: ['admin', 'main_tech', 'assistant_tech', 'teacher'] },
        { id: 'breakages', label: 'Breakages', icon: ShieldAlert, roles: ['admin', 'main_tech', 'assistant_tech', 'teacher'] },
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
                  <div className="flex items-center gap-2"><span className="text-sm sm:text-base font-extrabold text-white tracking-tight">M² <span className="text-cyan-400">|</span> Maabara Manager</span><span className="hidden sm:inline-block text-[10px] font-bold uppercase bg-cyan-500/20 border border-cyan-400/30 text-cyan-200 px-2 py-0.5 rounded-full">{String(profile.role || '').replace('_', ' ')}</span>{school?.subscription_plan === 'pro_bono' && <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-bold uppercase bg-fuchsia-500/20 border border-fuchsia-400/30 text-fuchsia-200 px-2 py-0.5 rounded-full"><Award className="w-3 h-3" /> Pro Bono</span>}</div>
                  <p className="text-[11px] text-slate-300 truncate">{school?.name} • <span className="font-mono text-cyan-300">{school?.school_code}</span></p>
                </div>
              </div>
              <div className="flex items-center gap-2"><InstallPwaButton darkBg={true} /><span className="hidden md:inline text-xs font-mono text-cyan-200 mr-1">{profile.staff_id || profile.full_name}</span><button onClick={signOut} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"><LogOut className="w-3.5 h-3.5" /><span className="hidden sm:inline">Sign Out</span></button></div>
            </div>
          </header>

          {(expiringSoon || inGracePeriod) && <div className={`px-4 py-2 text-xs font-semibold text-center ${inGracePeriod ? 'bg-rose-600 text-white' : 'bg-amber-100 text-amber-900 border-b border-amber-200'}`}>{inGracePeriod ? `Grace Period Active: ${planLabel} access ended on ${school.subscription_ends_at}. System locks in ${5 - daysPastExpiry} day(s).` : `Reminder: ${school.name}'s ${planLabel} access ends on ${school.subscription_ends_at}.`}</div>}

          <nav className="bg-white border-b border-slate-200 px-4 overflow-x-auto"><div className="max-w-7xl mx-auto flex gap-1 py-1.5">{navItems.map((item) => { const Icon = item.icon; return <button key={item.id} onClick={() => setTab(item.id)} className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${tab === item.id ? 'bg-slate-900 text-cyan-300 shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}><Icon className="w-3.5 h-3.5" />{item.label}</button>; })}</div></nav>

          <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
            {tab === 'dashboard' && <DashboardTab ctx={ctx} onNavigate={setTab} />}
            {tab === 'catalogue' && <CatalogueTab ctx={ctx} />}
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

  return (
    <>
      {screenContent}
      {toast && <div className={`fixed bottom-4 right-4 z-[100] px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg text-white ${toast.type === 'error' ? 'bg-rose-600' : 'bg-cyan-700'}`}>{toast.message}</div>}
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <MainApp />
    </AppErrorBoundary>
  </React.StrictMode>
);
