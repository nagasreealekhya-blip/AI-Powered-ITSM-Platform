import { useState } from 'react';
import { Timer, AlertTriangle, BellRing, CalendarClock } from 'lucide-react';
import ResourcePage from '@/resources/ResourcePage';
import { Tabs } from '@/components/ui';

export default function Sla() {
  const [tab, setTab] = useState('policies');
  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight md:text-[28px]"><Timer className="h-7 w-7 text-primary" /> SLA & Escalations</h1>
        <p className="mt-1 text-sm text-muted-foreground">Response/resolution targets, business calendars, breach records and escalation rules.</p>
      </div>
      <Tabs active={tab} onChange={setTab} tabs={[
        { key: 'policies', label: <span className="flex items-center gap-1.5"><Timer className="h-4 w-4" /> Policies</span> },
        { key: 'breaches', label: <span className="flex items-center gap-1.5"><AlertTriangle className="h-4 w-4" /> Breaches</span> },
        { key: 'rules', label: <span className="flex items-center gap-1.5"><BellRing className="h-4 w-4" /> Escalation rules</span> },
        { key: 'calendars', label: <span className="flex items-center gap-1.5"><CalendarClock className="h-4 w-4" /> Calendars</span> },
      ]} />
      {tab === 'policies' && <ResourcePage resourceKey="sla-policies" embedded />}
      {tab === 'breaches' && <ResourcePage resourceKey="sla-breaches" embedded />}
      {tab === 'rules' && <ResourcePage resourceKey="escalation-rules" embedded />}
      {tab === 'calendars' && <ResourcePage resourceKey="calendars" embedded />}
    </div>
  );
}
