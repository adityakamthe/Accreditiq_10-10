import React, { useState, useEffect } from 'react';
import { apiFetch } from '@/utils/apiClient';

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
  pageNumber?: number;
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
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [filterType, setFilterType] = useState<string>('all');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    apiFetch<{ data?: GraphData; graph?: { nodes: GraphNode[]; edges: GraphLink[]; totalNodes: number; totalEdges: number } }>('/api/vault/graph')
      .then((res) => {
        if (cancelled) return;
        if (res.data) {
          setData(res.data);
        } else if (res.graph) {
          const nodes = res.graph.nodes || [];
          const links = res.graph.edges || [];
          setData({
            nodes,
            links,
            stats: {
              totalNodes: res.graph.totalNodes ?? nodes.length,
              totalLinks: res.graph.totalEdges ?? links.length,
              criteriaCount: nodes.filter((n) => n.type === 'criterion').length,
              evidenceCount: nodes.filter((n) => n.type === 'evidence').length,
            },
          });
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err.message || 'Failed to load evidence graph');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div role="status" aria-live="polite" className="p-12 text-center text-slate-600 bg-white rounded-xl border border-slate-200 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-300">
        <span className="inline-block animate-spin rounded-full h-7 w-7 border-2 border-blue-600 border-t-transparent mb-3" aria-hidden="true" />
        <p className="text-sm font-semibold">Generating Evidence Relationship Graph...</p>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div role="alert" className="p-6 bg-rose-50 border border-rose-200 text-rose-800 text-sm rounded-xl dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-200">
        {errorMsg}
      </div>
    );
  }

  if (!data || !data.nodes || data.nodes.length === 0) {
    return (
      <div className="p-8 text-center text-slate-500 bg-white rounded-xl border border-slate-200 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-400">
        No evidence nodes or relationships discovered in this cycle.
      </div>
    );
  }

  const filteredNodes = data.nodes.filter((n) => filterType === 'all' || n.type === filterType);

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-h-[30rem] max-h-[75vh] dark:bg-slate-900 dark:border-slate-800">
      {/* Top Bar */}
      <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 dark:bg-slate-800/60 dark:border-slate-700">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-2 dark:text-white">
            <span>Multimodal Evidence Relationship Fabric</span>
            <span className="text-xs bg-blue-100 text-blue-800 px-2.5 py-0.5 rounded-full font-mono tabular-nums dark:bg-blue-900/50 dark:text-blue-200">
              {data.stats.evidenceCount} Files · {data.stats.totalLinks} Links
            </span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Interactive trace linking institutional evidence proofs directly to NBA GAPC sub-criteria.
          </p>
        </div>

        {/* Filters */}
        <div role="group" aria-label="Filter graph node type" className="flex items-center gap-2">
          {['all', 'criterion', 'evidence'].map((ft) => (
            <button
              key={ft}
              type="button"
              aria-pressed={filterType === ft}
              onClick={() => setFilterType(ft)}
              className={`px-3 py-1.5 text-xs rounded-lg font-semibold capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                filterType === ft
                  ? 'bg-blue-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              {ft}
            </button>
          ))}
        </div>
      </div>

      {/* Main Viewport: SVG Canvas & Accessible Node List Inspector */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden min-h-0">
        {/* SVG Visualization */}
        <div className="lg:col-span-7 bg-slate-950 p-4 relative overflow-auto flex items-center justify-center min-w-0">
          <svg className="w-full h-full min-h-[24rem]" viewBox="0 0 420 440" role="img" aria-label="Evidence to Criteria Relationship Graph">
            {data.links.map((link, idx) => {
              const srcIdx = data.nodes.findIndex((n) => n.id === link.source);
              const tgtIdx = data.nodes.findIndex((n) => n.id === link.target);
              if (srcIdx === -1 || tgtIdx === -1) return null;

              const total = Math.max(1, data.nodes.length);
              const x1 = 210 + Math.cos((srcIdx / total) * 2 * Math.PI) * 155;
              const y1 = 220 + Math.sin((srcIdx / total) * 2 * Math.PI) * 155;
              const x2 = 210 + Math.cos((tgtIdx / total) * 2 * Math.PI) * 155;
              const y2 = 220 + Math.sin((tgtIdx / total) * 2 * Math.PI) * 155;

              return (
                <line
                  key={idx}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#475569"
                  strokeWidth="1.5"
                />
              );
            })}

            {filteredNodes.map((node) => {
              const idx = data.nodes.findIndex((n) => n.id === node.id);
              const total = Math.max(1, data.nodes.length);
              const cx = 210 + Math.cos((idx / total) * 2 * Math.PI) * 155;
              const cy = 220 + Math.sin((idx / total) * 2 * Math.PI) * 155;
              const isCrit = node.type === 'criterion';
              const isSelected = selectedNode?.id === node.id;
              const color = isCrit ? '#3B82F6' : node.type === 'subcriterion' ? '#8B5CF6' : '#10B981';

              return (
                <g
                  key={node.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Select node ${node.label}`}
                  onClick={() => setSelectedNode(node)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedNode(node);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isCrit ? 18 : 13}
                    fill={color}
                    stroke={isSelected ? '#F8FAFC' : '#1E293B'}
                    strokeWidth={isSelected ? 3 : 1.5}
                  />
                  <text x={cx} y={cy + 3} fill="#FFFFFF" fontSize="9" fontWeight="bold" textAnchor="middle">
                    {isCrit ? node.id : node.type === 'subcriterion' ? 'SUB' : 'DOC'}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Keyboard-Accessible Inspector Sidebar */}
        <aside className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-200 p-4 overflow-y-auto space-y-3 dark:border-slate-800" aria-label="Graph nodes and relationships">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            Nodes ({filteredNodes.length})
          </h4>
          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
            {filteredNodes.map((node) => (
              <button
                key={node.id}
                type="button"
                onClick={() => setSelectedNode(node)}
                className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  selectedNode?.id === node.id
                    ? 'border-blue-500 bg-blue-50 text-blue-900 dark:bg-blue-950/40 dark:text-blue-100'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200'
                }`}
              >
                <span className="font-mono uppercase text-xs font-bold mr-2">[{node.type}]</span>
                <span className="font-medium break-all">{node.label}</span>
              </button>
            ))}
          </div>

          {selectedNode && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs space-y-1 dark:border-blue-900 dark:bg-blue-950/30">
              <div className="font-bold text-slate-900 dark:text-white">Selected: {selectedNode.label}</div>
              <div className="text-slate-600 dark:text-slate-300">
                Type: <span className="font-mono uppercase">{selectedNode.type}</span> · ID: <span className="font-mono">{selectedNode.id}</span>
              </div>
              <div className="text-slate-700 dark:text-slate-200">
                Connected links:{' '}
                <span className="font-mono font-bold">
                  {data.links.filter((l) => l.source === selectedNode.id || l.target === selectedNode.id).length}
                </span>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

export default EvidenceRelationshipGraph;
