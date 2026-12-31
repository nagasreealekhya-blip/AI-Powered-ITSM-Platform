import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import ReactFlow, { Background, Controls, MiniMap, type Edge, type Node } from 'reactflow';
import 'reactflow/dist/style.css';
import { Network, Package, Cpu, Share2 } from 'lucide-react';
import { api } from '@/lib/api';
import ResourcePage from '@/resources/ResourcePage';
import { Tabs, PageLoader, EmptyState } from '@/components/ui';

export default function Cmdb() {
  const [tab, setTab] = useState('assets');
  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight md:text-[28px]"><Network className="h-7 w-7 text-primary" /> CMDB & Asset Management</h1>
        <p className="mt-1 text-sm text-muted-foreground">Assets, configuration items, lifecycle history and the service dependency graph.</p>
      </div>
      <Tabs active={tab} onChange={setTab} tabs={[
        { key: 'assets', label: <span className="flex items-center gap-1.5"><Package className="h-4 w-4" /> Assets</span> },
        { key: 'cis', label: <span className="flex items-center gap-1.5"><Cpu className="h-4 w-4" /> Configuration Items</span> },
        { key: 'rels', label: <span className="flex items-center gap-1.5"><Share2 className="h-4 w-4" /> Relationships</span> },
        { key: 'graph', label: <span className="flex items-center gap-1.5"><Network className="h-4 w-4" /> Dependency Graph</span> },
      ]} />
      {tab === 'assets' && <ResourcePage resourceKey="assets" embedded />}
      {tab === 'cis' && <ResourcePage resourceKey="configuration-items" embedded />}
      {tab === 'rels' && <ResourcePage resourceKey="relationships" embedded />}
      {tab === 'graph' && <DependencyGraph />}
    </div>
  );
}

function DependencyGraph() {
  const { data: rels, isLoading } = useQuery({
    queryKey: ['cmdb', 'relationships'],
    queryFn: async () => (await api.get('/resources/relationships', { params: { pageSize: 200 } })).data.data as any[],
  });
  const { data: assets } = useQuery({
    queryKey: ['cmdb', 'assets-all'],
    queryFn: async () => (await api.get('/resources/assets', { params: { pageSize: 200 } })).data.data as any[],
  });
  const { data: cis } = useQuery({
    queryKey: ['cmdb', 'cis-all'],
    queryFn: async () => (await api.get('/resources/configuration-items', { params: { pageSize: 200 } })).data.data as any[],
  });

  const { nodes, edges } = useMemo(() => {
    const labelFor = (id: string, type: string) => {
      if (type === 'Asset') return assets?.find((a) => a.id === id)?.name ?? `Asset ${id.slice(-4)}`;
      return cis?.find((c) => c.id === id)?.name ?? `CI ${id.slice(-4)}`;
    };
    const ids = new Set<string>();
    (rels ?? []).forEach((r) => { ids.add(`${r.sourceType}:${r.sourceId}`); ids.add(`${r.targetType}:${r.targetId}`); });
    const list = [...ids];
    const radius = Math.max(220, list.length * 26);
    const nodes: Node[] = list.map((key, i) => {
      const [type, id] = key.split(':');
      const angle = (i / Math.max(list.length, 1)) * Math.PI * 2;
      return {
        id: key,
        position: { x: 420 + radius * Math.cos(angle) - 90, y: 320 + radius * 0.62 * Math.sin(angle) - 24 },
        data: { label: labelFor(id, type) },
        style: {
          borderRadius: 12, padding: '8px 14px', fontSize: 12.5, fontWeight: 700,
          border: `1.5px solid ${type === 'Asset' ? '#6366f1' : '#10b981'}`,
          background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))',
          boxShadow: '0 8px 24px -12px rgba(0,0,0,.35)', width: 180, textAlign: 'center',
        },
      };
    });
    const edges: Edge[] = (rels ?? []).map((r) => ({
      id: r.id,
      source: `${r.sourceType}:${r.sourceId}`,
      target: `${r.targetType}:${r.targetId}`,
      label: r.kind.replace(/_/g, ' '),
      animated: r.kind === 'DEPENDS_ON',
      labelStyle: { fontSize: 10, fontWeight: 700, fill: 'hsl(var(--muted-foreground))' },
      labelBgStyle: { fill: 'hsl(var(--card))' },
      style: { stroke: '#8b5cf6', strokeWidth: 1.6 },
    }));
    return { nodes, edges };
  }, [rels, assets, cis]);

  if (isLoading) return <div className="card p-10"><PageLoader label="Building dependency graph…" /></div>;
  if (!rels?.length) return <div className="card"><EmptyState icon={<Network className="h-6 w-6" />} title="No relationships yet" description="Add CI relationships in the Relationships tab to visualize dependencies." /></div>;

  return (
    <div className="card h-[70vh] overflow-hidden">
      <ReactFlow nodes={nodes} edges={edges} fitView minZoom={0.2} proOptions={{ hideAttribution: true }}>
        <Background gap={22} color="hsl(var(--border))" />
        <Controls className="!overflow-hidden !rounded-xl !border !border-border !shadow-card" />
        <MiniMap pannable zoomable className="!rounded-xl !border !border-border" nodeColor={(n) => (n.id.startsWith('Asset') ? '#6366f1' : '#10b981')} />
      </ReactFlow>
    </div>
  );
}
