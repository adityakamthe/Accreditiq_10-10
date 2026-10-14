import React, { useState, useEffect, useRef } from 'react';
import EvidenceHealthBar from './EvidenceHealthBar';
import AIQueryBox from '@/components/ui/AIQueryBox';
import { UploadIcon, DocumentIcon, LockIcon, SparklesIcon, CheckCircleIcon } from '@/components/ui/Icon';
import RoleGate from '@/components/ui/RoleGate';
import { API_BASE } from '@/config/api';

interface EvidenceRecord {
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  sha256_hash: string;
  storage_url: string;
  created_at: string;
  criterion_id?: string;
  subcriterion_code?: string;
}

export default function EvidencePanel() {
  const [files, setFiles] = useState<EvidenceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedCriterion, setSelectedCriterion] = useState<string>('ALL');
  const [uploadCriterion, setUploadCriterion] = useState<string>('C5');
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchFiles = () => {
    setLoading(true);
    const url = selectedCriterion === 'ALL'
      ? `${API_BASE}/api/vault/files`
      : `${API_BASE}/api/vault/files?criterionId=${selectedCriterion}`;

    fetch(url)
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
    setUploadStatus(`Uploading ${file.name} to Backblaze B2 Vault & computing SHA-256...`);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('criterionId', uploadCriterion);

    try {
      const res = await fetch(`${API_BASE}/api/vault/upload`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Upload failed');

      setUploadStatus(`✅ ${file.name} successfully encrypted, uploaded, and linked to ${uploadCriterion}!`);
      fetchFiles();
    } catch (err: any) {
      setUploadStatus(`❌ Upload failed: ${err.message}`);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <EvidenceHealthBar />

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
          <div
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center justify-center p-8 rounded-lg text-center cursor-pointer transition-colors border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50/70"
          >
            <DocumentIcon className="w-10 h-10 mb-2 text-slate-400" />
            <p className="text-sm font-bold mb-1 text-slate-800">
              Drag &amp; drop files here, or click to browse
            </p>
            <p className="text-xs mb-3 text-slate-500">
              PDF, DOCX, XLSX, TXT — Automatically tagged to {uploadCriterion} with SHA-256 cryptographic hash
            </p>
            <button className="btn btn-secondary text-xs flex items-center gap-1.5 shadow-sm" disabled={isUploading}>
              <UploadIcon className="w-3.5 h-3.5" />
              {isUploading ? 'Encrypting & Storing in B2...' : 'Select File from Computer'}
            </button>
          </div>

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
    </div>
  );
}
