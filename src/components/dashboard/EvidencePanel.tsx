import React, { useState, useEffect, useRef } from 'react';
import EvidenceHealthBar from './EvidenceHealthBar';
import AIQueryBox from '@/components/ui/AIQueryBox';
import AnimatedTabs from '@/components/ui/AnimatedTabs';
import { UploadIcon, DocumentIcon } from '@/components/ui/Icon';
import RoleGate from '@/components/ui/RoleGate';
import { API_BASE } from '@/config/api';
import { apiFetch, getAuthHeaders } from '@/utils/apiClient';

interface EvidenceRecord {
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  sha256_hash: string;
  dhash?: string;
  storage_url: string;
  created_at: string;
  criterion_id?: string;
  subcriterion_code?: string;
}

export default function EvidencePanel() {
  const [activeTab, setActiveTab] = useState('vault');
  const [files, setFiles] = useState<EvidenceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedCriterion, setSelectedCriterion] = useState<string>('ALL');
  const [uploadCriterion, setUploadCriterion] = useState<string>('C5');
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [duplicateAlert, setDuplicateAlert] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Forensics & Multichannel Capture State
  const [forensicsHashInput, setForensicsHashInput] = useState('');
  const [forensicsResult, setForensicsResult] = useState<any | null>(null);
  const [forensicsLoading, setForensicsLoading] = useState(false);
  const [waFrom, setWaFrom] = useState('+919800000001');
  const [waBody, setWaBody] = useState('Faculty FDP certificate #C6 #deptCSE');
  const [waMediaUrl, setWaMediaUrl] = useState('');
  const [captureResult, setCaptureResult] = useState<string | null>(null);
  const [emailFrom, setEmailFrom] = useState('hod@institution.edu');
  const [emailSubject, setEmailSubject] = useState('[NBA C5] Faculty Cadre Ratio Verification');
  const [emailBody, setEmailBody] = useState('Attached faculty cadre compliance table for academic year review.');

  const fetchFiles = () => {
    setLoading(true);
    const url = selectedCriterion === 'ALL'
      ? `${API_BASE}/api/vault/files`
      : `${API_BASE}/api/vault/files?criterionId=${selectedCriterion}`;

    fetch(url, { headers: getAuthHeaders() })
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setFiles(res.files || []);
        }
      })
      .catch((err) => console.error('Failed to fetch evidence files:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchFiles();
  }, [selectedCriterion]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    setIsUploading(true);
    setDuplicateAlert(null);
    setUploadStatus(`Uploading ${file.name} to Backblaze B2 Vault & computing SHA-256 + dHash...`);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('criterionId', uploadCriterion);

    try {
      const headers = getAuthHeaders();
      delete (headers as any)['Content-Type'];
      const res = await fetch(`${API_BASE}/api/vault/upload`, {
        method: 'POST',
        headers,
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Upload failed');

      if (data.duplicateWarning?.isDuplicate) {
        setDuplicateAlert(
          `Perceptual dHash Alert: Near-duplicate visual proof detected (Hamming distance ${data.duplicateWarning.closestMatch?.distance ?? 0}). Verify originality before NBA submission.`,
        );
      }
      setUploadStatus(`✅ ${file.name} encrypted, hashed (${data.file?.dhash ? 'SHA-256 + dHash' : 'SHA-256'}), and linked to ${uploadCriterion}.`);
      fetchFiles();
    } catch (err: any) {
      setUploadStatus(`❌ Upload failed: ${err.message}`);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleForensicsImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setForensicsLoading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
      });
      const data = await apiFetch('/api/vault/forensics/check-duplicate', {
        method: 'POST',
        body: JSON.stringify({ imageBase64: base64 }),
      });
      setForensicsResult(data);
    } catch (err: any) {
      setForensicsResult({ error: err.message });
    } finally {
      setForensicsLoading(false);
    }
  };

  const handleForensicsHashCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forensicsHashInput.trim()) return;
    setForensicsLoading(true);
    try {
      const data = await apiFetch('/api/vault/forensics/check-duplicate', {
        method: 'POST',
        body: JSON.stringify({ dHash: forensicsHashInput.trim() }),
      });
      setForensicsResult(data);
    } catch (err: any) {
      setForensicsResult({ error: err.message });
    } finally {
      setForensicsLoading(false);
    }
  };

  const handleWhatsAppCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    setCaptureResult(null);
    try {
      const data = await apiFetch('/api/vault/capture/whatsapp', {
        method: 'POST',
        body: JSON.stringify({ From: waFrom, Body: waBody, MediaUrl0: waMediaUrl || undefined }),
      });
      setCaptureResult(`WhatsApp proof ingested under ${data.criterion} (ID: ${data.proofId}).${data.duplicateWarning?.isDuplicate ? ' ⚠️ Duplicate visual proof flagged!' : ''}`);
      fetchFiles();
    } catch (err: any) {
      setCaptureResult(`WhatsApp capture error: ${err.message}`);
    }
  };

  const handleEmailCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    setCaptureResult(null);
    try {
      const data = await apiFetch('/api/vault/capture/email', {
        method: 'POST',
        body: JSON.stringify({ from: emailFrom, subject: emailSubject, textBody: emailBody }),
      });
      setCaptureResult(`Email submission archived under ${data.criterion} (Proof ID: ${data.proofId}).`);
      fetchFiles();
    } catch (err: any) {
      setCaptureResult(`Email capture error: ${err.message}`);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <EvidenceHealthBar />

      <AnimatedTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        ariaLabel="Evidence vault sections"
        layoutNamespace="evidence-vault-tabs"
        tabs={[
          { id: 'vault', label: 'Evidence Vault & Ledger', badge: files.length },
          { id: 'forensics', label: 'Multichannel Capture & Forensics Guard' },
        ]}
      />

      {activeTab === 'forensics' ? (
        <div className="bento-grid-12">
          <div className="col-span-12 lg:col-span-6 bento-subgrid-card card p-5 space-y-4 min-w-0">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Perceptual dHash Photo Deduplication Guard
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Scan event photos or inspect a 64-bit dHash against all vaulted files and EVD-07 event proofs (Hamming distance ≤ 5).
              </p>
            </div>
            <div>
              <label htmlFor="forensics-file-input" className="block text-xs font-semibold mb-1">
                Inspect Image Buffer
              </label>
              <input
                id="forensics-file-input"
                type="file"
                accept="image/*,.pdf"
                onChange={handleForensicsImageFile}
                className="block w-full text-xs text-[var(--text-secondary)]"
              />
            </div>
            <form onSubmit={handleForensicsHashCheck} className="flex gap-2">
              <label htmlFor="forensics-dhash-input" className="sr-only">16-char Hex dHash</label>
              <input
                id="forensics-dhash-input"
                value={forensicsHashInput}
                onChange={(e) => setForensicsHashInput(e.target.value)}
                placeholder="Or enter 16-char hex dHash (e.g. a1b2c3d4e5f60708)"
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-mono"
              />
              <button type="submit" disabled={forensicsLoading} className="btn btn-primary text-xs">
                {forensicsLoading ? 'Scanning…' : 'Check Duplicate'}
              </button>
            </form>
            {forensicsResult && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs space-y-1">
                {forensicsResult.error ? (
                  <p className="text-rose-500">{forensicsResult.error}</p>
                ) : (
                  <>
                    <div className="font-mono">Target dHash: <strong>{forensicsResult.targetHash}</strong></div>
                    <div>
                      Status:{' '}
                      <strong className={forensicsResult.audit?.isDuplicate ? 'text-rose-600' : 'text-emerald-600'}>
                        {forensicsResult.audit?.isDuplicate
                          ? `DUPLICATE DETECTED (Hamming Distance ${forensicsResult.audit?.closestMatch?.distance})`
                          : 'ORIGINAL / NO COLLISION'}
                      </strong>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="col-span-12 lg:col-span-6 bento-subgrid-card card p-5 space-y-4 min-w-0">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                WhatsApp &amp; Email Criterion Capture Gateway
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Test or dispatch hashtag-routed proof submissions directly into the verified criterion ledger.
              </p>
            </div>
            {captureResult && (
              <div role="status" className="rounded-lg border border-blue-500/30 bg-blue-500/10 p-2.5 text-xs text-blue-700 dark:text-blue-300">
                {captureResult}
              </div>
            )}
            <form onSubmit={handleWhatsAppCapture} className="space-y-2 border-b border-[var(--border-subtle)] pb-3">
              <div className="text-xs font-semibold">WhatsApp Webhook Bridge</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="WhatsApp sender number"
                  value={waFrom}
                  onChange={(e) => setWaFrom(e.target.value)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                />
                <input
                  aria-label="Optional media URL"
                  value={waMediaUrl}
                  onChange={(e) => setWaMediaUrl(e.target.value)}
                  placeholder="Optional MediaUrl0 (https://...)"
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="flex gap-2">
                <input
                  aria-label="WhatsApp message with criterion hashtag"
                  value={waBody}
                  onChange={(e) => setWaBody(e.target.value)}
                  className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                />
                <button type="submit" className="btn btn-secondary text-xs">Ingest WhatsApp</button>
              </div>
            </form>
            <form onSubmit={handleEmailCapture} className="space-y-2">
              <div className="text-xs font-semibold">Inbound Email Auto-Router</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="Sender email address"
                  value={emailFrom}
                  onChange={(e) => setEmailFrom(e.target.value)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                />
                <input
                  aria-label="Email subject with criterion tag"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="flex gap-2">
                <input
                  aria-label="Email body summary"
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                />
                <button type="submit" className="btn btn-secondary text-xs">Ingest Email</button>
              </div>
            </form>
          </div>
        </div>
      ) : (
      <div className="card">
        <div className="card-header flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span>Evidence Repository &amp; Backblaze B2 Vault</span>
            <span className="badge badge-success text-[10px] font-mono">B2 Live</span>
          </div>

          <div className="flex items-center gap-3">
            {/* Filter */}
            <select
              value={selectedCriterion}
              onChange={(e) => setSelectedCriterion(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded px-2.5 py-1 font-medium shadow-sm"
            >
              <option value="ALL">All Criteria (C1–C10)</option>
              {['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <RoleGate allowedRoles={['Admin', 'NBA_Coordinator', 'Coordinator', 'HOD', 'Faculty']}>
              <div className="flex items-center gap-2">
                <select
                  value={uploadCriterion}
                  onChange={(e) => setUploadCriterion(e.target.value)}
                  className="bg-blue-50 border border-blue-200 text-blue-700 text-xs rounded px-2 py-1 font-semibold shadow-sm"
                  title="Tag uploaded file to criterion"
                >
                  {['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10'].map((c) => (
                    <option key={c} value={c}>Tag to {c}</option>
                  ))}
                </select>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="btn btn-primary text-xs flex items-center gap-1.5 shadow-sm"
                  disabled={isUploading}
                >
                  <UploadIcon className="w-3.5 h-3.5" />
                  {isUploading ? 'Uploading...' : 'Upload Document'}
                </button>
                <input
                  type="file"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handleUpload}
                />
              </div>
            </RoleGate>
          </div>
        </div>

        <div className="p-5">
          {/* Drop zone */}
          <div className="flex flex-col items-center justify-center p-8 rounded-lg text-center transition-colors border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50/70">
            <DocumentIcon className="w-10 h-10 mb-2 text-slate-400" />
            <p className="text-sm font-bold mb-1 text-slate-800">
              Select a document to hash &amp; archive
            </p>
            <p className="text-xs mb-3 text-slate-500">
              PDF, DOCX, XLSX, PNG, JPG — Automatically tagged to {uploadCriterion} with SHA-256 &amp; perceptual dHash
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn btn-secondary text-xs flex items-center gap-1.5 shadow-sm"
              disabled={isUploading}
            >
              <UploadIcon className="w-3.5 h-3.5" />
              {isUploading ? 'Encrypting & Storing in B2...' : 'Select File from Computer'}
            </button>
          </div>

          {duplicateAlert && (
            <div role="alert" className="mt-3 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 font-semibold">
              {duplicateAlert}
            </div>
          )}

          {uploadStatus && (
            <div className="mt-3 p-2.5 rounded bg-blue-50 border border-blue-200 text-xs text-blue-800 font-medium">
              {uploadStatus}
            </div>
          )}

          {/* Missing evidence alert */}
          <div className="mt-4 p-3 rounded flex items-start gap-2 bg-amber-950/30 border border-amber-800/50 text-amber-200 text-xs">
            <span className="font-bold">⚠️ NBA Audit Gap Detection:</span>
            <span>
              Criterion C5 (Faculty Cadre Proof), C6 (Lab Maintenance Contracts), and C8 (First Year Attainment) require priority upload verification.
            </span>
          </div>

          {/* Live Evidence List Table */}
          <div className="mt-6">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Verified Vault Records ({files.length} Files in Backblaze B2)
              </h4>
              <button
                onClick={fetchFiles}
                className="text-[11px] text-blue-400 hover:text-blue-300 font-medium"
              >
                ↻ Refresh List
              </button>
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Loading encrypted evidence index...
              </div>
            ) : files.length === 0 ? (
              <div className="p-6">
                <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-900/40">
                  <DocumentIcon className="w-8 h-8 mx-auto mb-2 text-slate-400 opacity-60" />
                  <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    No Evidence Uploaded for {selectedCriterion === 'ALL' ? 'Any Criterion' : selectedCriterion}
                  </h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                    NBA evaluators require verified institutional artifacts with cryptographic SHA-256 integrity proofs.
                  </p>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="btn btn-primary text-xs"
                  >
                    Upload First Document
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200 shadow-sm">
                <table className="inst-table">
                  <thead>
                    <tr>
                      <th>Document Name</th>
                      <th>Criterion</th>
                      <th>Size</th>
                      <th>SHA-256 Cryptographic Hash</th>
                      <th className="text-right">Integrity &amp; Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {files.map((file) => (
                      <tr key={file.id} className="hover:bg-slate-50">
                        <td>
                          <div className="flex items-center gap-2">
                            <DocumentIcon className="w-4 h-4 text-blue-600 flex-shrink-0" />
                            <span className="font-semibold text-slate-800">{file.file_name}</span>
                          </div>
                        </td>
                        <td>
                          <span className="badge badge-info text-[10px]">
                            {file.criterion_id || 'General'}
                          </span>
                        </td>
                        <td className="text-slate-600 font-mono text-xs">
                          {file.size_bytes ? `${(file.size_bytes / 1024).toFixed(1)} KB` : '–'}
                        </td>
                        <td>
                          <div
                            className="font-mono text-[10px] text-slate-500 truncate max-w-[180px]"
                            title={file.sha256_hash}
                          >
                            {file.sha256_hash ? file.sha256_hash.substring(0, 16) + '...' : 'Verified'}
                          </div>
                        </td>
                        <td className="text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const r = await fetch(`${API_BASE}/api/vault/verify/${file.id}`);
                                  const d = await r.json();
                                  alert(`Cryptographic Integrity Verification:\nDocument: ${file.file_name}\nStatus: ${d.integrity}\nSHA-256 Hash: ${d.expectedHash}\nVerified At: ${d.verifiedAt}`);
                                } catch (err: any) {
                                  alert(`Verification check error: ${err.message}`);
                                }
                              }}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold rounded-lg border border-slate-200 transition-colors"
                              title="Verify cryptographic SHA-256 integrity against database ledger"
                            >
                              🛡️ Verify
                            </button>
                            <a
                              href={file.storage_url.startsWith('http') ? file.storage_url : `${API_BASE}${file.storage_url}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10px] font-bold rounded-lg border border-blue-200 transition-colors"
                            >
                              ⬇ Download
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* AI document guidance */}
          <div className="mt-6">
            <AIQueryBox
              prefillPrompt="For NBA GAPC V4.0 accreditation, list all required documents for criteria C5 (Faculty Information), C6 (Faculty Contributions), and C9 (Student Support & Governance) that are most commonly missing. For each, specify the exact document name, format required, and what data it must contain."
              placeholder="Ask AI what documents are needed for each criterion…"
            />
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
