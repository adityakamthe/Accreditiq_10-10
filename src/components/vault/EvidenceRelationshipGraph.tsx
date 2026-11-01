import React, { useState, useEffect } from 'react';
import { API_BASE } from '@/config/api';

interface GraphNode {
  id: string;
  label: string;
  type: 'criterion' | 'subcriterion' | 'evidence';
  group?: string;
  fileType?: string;
  marks?: number;
}

interface GraphLink {
  source: string;
  target: string;
  relationship: string;
}

interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
  stats: {
    totalNodes: number;
    totalLinks: number;
    criteriaCount: number;
    evidenceCount: number;
  };
}

export const EvidenceRelationshipGraph: React.FC = () => {
  const [data, setData] = useState<GraphData | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [filterType, setFilterType] = useState<string>('all');

  useEffect(() => {
    setLoading(true);
    const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
    fetch(`${API_BASE}/api/vault/graph`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    })
      .then((res) => res.json())
      .then((res) => {
        if (res.success && res.data) {
          setData(res.data);
        }
      })
      .catch((err) => console.error('Failed to load evidence graph:', err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-500 bg-white rounded-xl border border-slate-200">
        <div className="inline-block animate-spin rounded-full h-7 w-7 border-3 border-blue-600 border-t-transparent mb-3"></div>
        <p className="text-sm font-semibold">Generating Force-Directed Evidence Relationship Graph...</p>
      </div>
    );
  }

  if (!data || !data.nodes || data.nodes.length === 0) {
    return (
      <div className="p-8 text-center text-slate-500 bg-white rounded-xl border border-slate-200">
        No evidence nodes or relationships discovered in this cycle.
      </div>
    );
  }

  const filteredNodes = data.nodes.filter(
    (n) => filterType === 'all' || n.type === filterType
  );

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col h-[650px]">
      {/* Top Bar */}
      <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <span>🌐 Multimodal Evidence Relationship Fabric</span>
            <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-mono">
              {data.stats.evidenceCount} Files • {data.stats.totalLinks} Links
            </span>
          </h3>
          <p className="text-xs text-slate-500">
            Interactive trace linking institutional evidence proofs directly to NBA GAPC sub-criteria.
          </p>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2">
          {['all', 'criterion', 'evidence'].map((ft) => (
            <button
              key={ft}
              onClick={() => setFilterType(ft)}
              className={`px-3 py-1 text-xs rounded-lg font-semibold capitalize transition-colors ${
                filterType === ft
                  ? 'bg-blue-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {ft}
            </button>
          ))}
        </div>
      </div>

      {/* Main Viewport: SVG Canvas & Node Detail Inspector */}
      <div className="flex-1 flex overflow-hidden">
        {/* Canvas */}
        <div className="flex-1 bg-slate-950 p-4 relative overflow-auto flex items-center justify-center">
          <svg className="w-full h-full min-h-[480px]">
            {/* Draw Connecting Links */}
            {data.links.map((link, idx) => {
              // Simple node position approximation for graph rendering
              const srcIdx = data.nodes.findIndex((n) => n.id === link.source);
              const tgtIdx = data.nodes.findIndex((n) => n.id === link.target);
              if (srcIdx === -1 || tgtIdx === -1) return null;

              const total = data.nodes.length;
              const x1 = 200 + Math.cos((srcIdx / total) * 2 * Math.PI) * 160;
              const y1 = 240 + Math.sin((srcIdx / total) * 2 * Math.PI) * 160;
              const x2 = 200 + Math.cos((tgtIdx / total) * 2 * Math.PI) * 160;
              const y2 = 240 + Math.sin((tgtIdx / total) * 2 * Math.PI) * 160;

              return (
                <line
                  key={idx}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#334155"
                  strokeWidth="1.5"
                  strokeDasharray={link.relationship === 'cross_referenced' ? '4 2' : 'none'}
                />
              );
            })}

            {/* Draw Nodes */}
            {filteredNodes.map((node) => {
              const idx = data.nodes.findIndex((n) => n.id === node.id);
              const total = data.nodes.length;
              const cx = 200 + Math.cos((idx / total) * 2 * Math.PI) * 160;
              const cy = 240 + Math.sin((idx / total) * 2 * Math.PI) * 160;

              const isCrit = node.type === 'criterion';
              const isSelected = selectedNode?.id === node.id;
              const color = isCrit ? '#3B82F6' : '#10B981';

              return (
                <g
                  key={node.id}
                  onClick={() => setSelectedNode(node)}
                  className="cursor-pointer transition-transform duration-200 hover:scale-110"
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isCrit ? 18 : 14}
                    fill={color}
                    stroke={isSelected ? '#F8FAFC' : '#1E293B'}
                    strokeWidth={isSelected ? 3 : 1.5}
                  />
                  <text
                    x={cx}
                    y={cy + 4}
                    fill="#FFFFFF"
                    fontSize="9"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    {isCrit ? node.label.slice(0, 3) : 'DOC'}
                  </text>
                  <text
                    x={cx}
                    y={cy + 26}
                    fill="#94A3B8"
                    fontSize="8"
                    textAnchor="middle"
                    className="select-none"
                  >
                    {node.label.length > 15 ? `${node.label.slice(0, 15)}...` : node.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right Inspector Drawer */}
        <div className="w-80 border-l border-slate-200 bg-white p-4 overflow-y-auto space-y-4">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2">
            Node Inspector
          </h4>

          {selectedNode ? (
            <div className="space-y-3 text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500">Node ID</span>
                <p className="font-mono text-slate-900 break-all">{selectedNode.id}</p>
              </div>

              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500">Label</span>
                <p className="font-bold text-slate-900">{selectedNode.label}</p>
              </div>

              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500">Classification</span>
                <span className={`inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-bold ${
                  selectedNode.type === 'criterion'
                    ? 'bg-blue-100 text-blue-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {selectedNode.type.toUpperCase()}
                </span>
              </div>

              {/* Related Connected Edges */}
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500">Connected Links</span>
                <div className="mt-1 space-y-1">
                  {data.links
                    .filter((l) => l.source === selectedNode.id || l.target === selectedNode.id)
                    .map((link, i) => (
                      <div key={i} className="p-2 bg-slate-50 rounded border border-slate-200 text-[11px]">
                        <span className="text-slate-500">Edge: </span>
                        <span className="font-medium text-slate-800">{link.relationship}</span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-slate-400 text-xs text-center py-10">
              Click any node on the graph to inspect its metadata and connected evidence edges.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EvidenceRelationshipGraph;

