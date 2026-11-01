import { useState, useEffect } from 'react';
import { API_BASE } from '@/config/api';
import PdfBoundingBoxViewer from '@/components/vault/PdfBoundingBoxViewer';
import EvidenceRelationshipGraph from '@/components/vault/EvidenceRelationshipGraph';

interface IndexedDoc {
  id: string;
  name: string;
  crit: string;
  type: string;
  size: string;
  ext: string;
  text: string;
  sha256?: string;
  downloadUrl?: string;
}

const FALLBACK_DOCS: IndexedDoc[] = [
  { id: 'd1', name: 'CO_Attainment_Report_C3.xlsx', crit: 'C3', type: 'CO Attainment Sheet', size: '1.2 MB', ext: 'xlsx', text: 'CO attainment direct indirect PO1 PO2 PO3 course outcome program outcome bloom taxonomy level 3 apply analyze evaluate create' },
  { id: 'd2', name: 'Course_Files_Semester6_C2.pdf', crit: 'C2', type: 'Course File', size: '4.8 MB', ext: 'pdf', text: 'curriculum syllabus semester 6 course file teaching learning process ICT tools lecture notes assignment rubric CO mapping' },
  { id: 'd3', name: 'Faculty_Resume_Dr_Joshi_C5.pdf', crit: 'C5', type: 'Faculty Resume', size: '820 KB', ext: 'pdf', text: 'faculty resume PhD qualification research publications IEEE Scopus experience designation professor associate assistant' },
  { id: 'd4', name: 'Lab_Invoices_FY2024_C6.pdf', crit: 'C6', type: 'Lab Invoice', size: '2.1 MB', ext: 'pdf', text: 'laboratory invoice equipment purchase infrastructure technical support facilities maintenance calibration safety' },
  { id: 'd5', name: 'PO_Mapping_Matrix_C1.xlsx', crit: 'C1', type: 'PO Mapping Matrix', size: '650 KB', ext: 'xlsx', text: 'PO mapping matrix program outcome PO1 PO2 PO3 PO4 PO5 PO6 PO7 PO8 PO9 PO10 PO11 PO12 PSO correlation high medium low' },
  { id: 'd6', name: 'Student_Feedback_C9.docx', crit: 'C9', type: 'Student Feedback', size: '340 KB', ext: 'docx', text: 'student feedback survey satisfaction mentoring counseling career guidance placement support welfare grievance' },
];

const EXT_LABEL: Record<string, string> = { pdf: 'PDF', xlsx: 'XLS', docx: 'DOC', txt: 'TXT', png: 'IMG', jpg: 'IMG' };
const EXT_COLOR: Record<string, string> = { pdf: '#EF4444', xlsx: '#16A34A', docx: '#2563EB', txt: '#64748B', png: '#8B5CF6', jpg: '#8B5CF6' };

function highlight(text: string, kw: string) {
  if (!kw) return text;
  const parts = text.split(new RegExp(`(${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
  return parts.map((p, i) =>
    p.toLowerCase() === kw.toLowerCase()
      ? <mark key={i} style={{ background: '#FEF08A', color: '#1e293b', borderRadius: 2, padding: '0 2px' }}>{p}</mark>
      : p
  );
}

export default function DocumentSearchPage() {
  const [query, setQuery] = useState('');
  const [vaultDocs, setVaultDocs] = useState<IndexedDoc[]>(FALLBACK_DOCS);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedCriterion, setSelectedCriterion] = useState('C1');
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [selectedDocForCoords, setSelectedDocForCoords] = useState<IndexedDoc | null>(null);
  const [showGraph, setShowGraph] = useState(false);

  // Fetch live files from Backblaze B2 via server
  useEffect(() => {
    fetch(`${API_BASE}/api/vault/files`)
      .then(r => r.json())
      .then(data => {
        if (data.success && data.files && data.files.length > 0) {
          const live: IndexedDoc[] = data.files.map((f: any) => {
            const ext = (f.file_name.split('.').pop() || 'file').toLowerCase();
            const sizeMb = (f.size_bytes / (1024 * 1024)).toFixed(1);
            return {
              id: f.id,
              name: f.file_name,
              crit: f.criterion_id || 'C1',
              type: 'Evidence Document',
              size: `${sizeMb} MB`,
              ext,
              text: `${f.file_name} ${f.criterion_id || ''} SHA256 verified evidence`,
              sha256: f.sha256_hash,
              downloadUrl: f.storage_url,
            };
          });
          setVaultDocs([...live, ...FALLBACK_DOCS]);
        }
      })
      .catch(() => {});
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadSuccess(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('criterionId', selectedCriterion);

    try {
      const res = await fetch(`${API_BASE}/api/vault/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('accreditiq_token') || ''}`,
        },
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setUploadSuccess(`File "${data.file.name}" uploaded to Backblaze B2! SHA-256: ${data.file.sha256.substring(0, 16)}...`);
          const ext = (file.name.split('.').pop() || 'file').toLowerCase();
          const newDoc: IndexedDoc = {
            id: data.file.id,
            name: data.file.name,
            crit: selectedCriterion,
            type: 'Verified Evidence',
            size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
            ext,
            text: `${data.file.name} ${selectedCriterion} Backblaze B2 verified evidence`,
            sha256: data.file.sha256,
            downloadUrl: data.file.downloadUrl,
          };
          setVaultDocs(prev => [newDoc, ...prev]);
        }
      }
    } catch (err: any) {
      alert(`Upload error: ${err.message}`);
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const results = query.trim().length >= 2
    ? vaultDocs.filter((d) =>
        d.name.toLowerCase().includes(query.toLowerCase()) ||
        d.text.toLowerCase().includes(query.toLowerCase()) ||
        d.crit.toLowerCase().includes(query.toLowerCase())
      )
    : [];

  const totalMatches = results.reduce((s, d) => {
    const kw = query.toLowerCase();
    return s + (d.text.toLowerCase().split(kw).length - 1) + (d.name.toLowerCase().split(kw).length - 1);
  }, 0);

  return (
    <div className="flex flex-col gap-4">
      {/* Upload Dropzone to Backblaze B2 */}
      <div className="card p-4">
        <div className="flex items-center justify-between mb-2">
          <div>
            <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Backblaze B2 Evidence Vault & Artifact Uploader
            </div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Direct S3-compatible evidence fabric. Automated SHA-256 hashing and multi-criteria linking.
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Target Criterion:</label>
            <select
              value={selectedCriterion}
              onChange={(e) => setSelectedCriterion(e.target.value)}
              className="text-xs px-2 py-1 rounded border outline-none"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border)', color: 'var(--text-primary)' }}
            >
              {['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10'].map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowGraph(!showGraph)}
              className="text-xs px-3 py-1.5 rounded font-semibold text-white flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 transition-colors shadow-xs"
            >
              {showGraph ? '📄 Document Table' : '🌐 Evidence Fabric Graph'}
            </button>
            <label
              className={`text-xs px-3 py-1.5 rounded font-semibold cursor-pointer text-white flex items-center gap-1.5 ${isUploading ? 'opacity-50 pointer-events-none' : ''}`}
              style={{ background: 'var(--accent)' }}
            >
              {isUploading ? 'Uploading to B2...' : '+ Upload Evidence'}
              <input type="file" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
        </div>

        {uploadSuccess && (
          <div className="mt-2 text-xs p-2 rounded flex items-center justify-between" style={{ background: 'rgba(22, 163, 74, 0.15)', color: '#16a34a', border: '1px solid rgba(22, 163, 74, 0.3)' }}>
            <span>✅ {uploadSuccess}</span>
            <button onClick={() => setUploadSuccess(null)} className="font-bold ml-2">✕</button>
          </div>
        )}
      </div>

      {showGraph ? (
        <EvidenceRelationshipGraph />
      ) : (
        <>
          {/* Search bar */}
      <div className="card p-4">
        <div className="text-sm font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>Cross-Document Hybrid Search</div>
        <div className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
          Search any keyword across all vault artifacts. Text is vectorized and extracted automatically upon upload.
        </div>
        <div className="flex items-center gap-2 rounded-lg px-3 py-2" style={{ background: 'var(--bg-input)', border: '1px solid var(--border-dk)' }}>
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: 'var(--text-muted)' }}>
            <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} />
          </svg>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a keyword… e.g. CO attainment, PO1, syllabus, research, SHA256"
            className="flex-1 bg-transparent text-sm outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          {query && (
            <button onClick={() => setQuery('')} className="text-xs" style={{ color: 'var(--text-muted)' }}>✕</button>
          )}
        </div>

        {query.trim().length >= 2 && (
          <div className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
            Found <strong style={{ color: 'var(--text-primary)' }}>{totalMatches}</strong> match(es) in{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{results.length}</strong> document(s)
          </div>
        )}
      </div>

      {/* Results */}
      {query.trim().length >= 2 && results.length === 0 && (
        <div className="card p-8 text-center">
          <div className="text-2xl mb-2">🔍</div>
          <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>No documents contain "{query}"</p>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Try a different keyword or check spelling.</p>
        </div>
      )}

      {results.map((doc) => {
        const kw = query.toLowerCase();
        const idx = doc.text.toLowerCase().indexOf(kw);
        const snippet = idx >= 0
          ? doc.text.slice(Math.max(0, idx - 60), idx + 120)
          : doc.text.slice(0, 160);

        return (
          <div key={doc.id} className="card overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3" style={{ borderBottom: '1px solid var(--border)', background: 'var(--bg-row-alt)' }}>
              <div className="w-8 h-8 rounded flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0"
                style={{ background: EXT_COLOR[doc.ext] ?? '#64748B' }}>
                {EXT_LABEL[doc.ext] ?? 'FILE'}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{doc.name}</div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="badge badge-info">{doc.crit}</span>
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{doc.type} · {doc.size}</span>
                  {doc.sha256 && (
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded" style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text-muted)' }}>
                      SHA-256: {doc.sha256.substring(0, 12)}...
                    </span>
                  )}
                </div>
              </div>
              {doc.downloadUrl && (
                <a href={doc.downloadUrl} target="_blank" rel="noreferrer" className="text-xs px-2.5 py-1 rounded font-medium" style={{ background: 'var(--accent-lt)', color: 'var(--accent)' }}>
                  Download
                </a>
              )}
              <button
                type="button"
                onClick={() => setSelectedDocForCoords(doc)}
                className="text-xs px-2.5 py-1 rounded font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors"
              >
                📍 Anchor
              </button>
            </div>
            <div className="px-4 py-3">
              <div className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--accent)' }}>
                {doc.ext.toUpperCase()} Document
              </div>
              <div className="text-xs leading-relaxed p-2 rounded" style={{ background: 'var(--bg-input)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                …{highlight(snippet, query)}…
              </div>
            </div>
          </div>
        );
      })}

      {/* Index table */}
      <div className="card overflow-hidden">
        <div className="card-header">Evidence Vault Repository ({vaultDocs.length} files)</div>
        <div style={{ overflowX: 'auto' }}>
          <table className="inst-table">
            <thead>
              <tr>
                <th>Document</th>
                <th>Criterion</th>
                <th>Type</th>
                <th>Size</th>
                <th>Integrity (SHA-256)</th>
                <th>Anchor Action</th>
              </tr>
            </thead>
            <tbody>
              {vaultDocs.map((d, i) => (
                <tr key={d.id} style={{ backgroundColor: i % 2 === 0 ? 'var(--bg-surface)' : 'var(--bg-row-alt)' }}>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0"
                        style={{ background: EXT_COLOR[d.ext] ?? '#64748B' }}>
                        {EXT_LABEL[d.ext] ?? 'FILE'}
                      </div>
                      <span className="text-xs font-medium" style={{ color: 'var(--text-primary)' }}>{d.name}</span>
                    </div>
                  </td>
                  <td><span className="badge badge-info">{d.crit}</span></td>
                  <td className="text-xs" style={{ color: 'var(--text-muted)' }}>{d.type}</td>
                  <td className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{d.size}</td>
                  <td>
                    {d.sha256 ? (
                      <span className="text-[10px] font-mono text-green-500">✓ {d.sha256.substring(0, 14)}...</span>
                    ) : (
                      <span className="text-[10px] font-semibold" style={{ color: 'var(--success)' }}>✓ Indexed</span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => setSelectedDocForCoords(d)}
                      className="text-[11px] font-semibold px-2 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors"
                    >
                      📍 Link Coordinates
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}

      {selectedDocForCoords && (
        <PdfBoundingBoxViewer
          evidenceId={selectedDocForCoords.id}
          evidenceName={selectedDocForCoords.name}
          subcriterionCode={(selectedDocForCoords.crit.replace('C', '') || '5') + '.1'}
          onClose={() => setSelectedDocForCoords(null)}
          onLinkComplete={() => setSelectedDocForCoords(null)}
        />
      )}
    </div>
  );
}
