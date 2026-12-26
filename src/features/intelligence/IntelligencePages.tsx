import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Bot, Send, ShieldAlert, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeRevenueSummary, formatCurrency } from '../../utils/domain';
import { MONTHLY_REVENUE_SERIES } from '../../services/mockData';
import type { FraudReviewStatus } from '../../types';
import { Button, Card, PageHeader, StatCard, StatusLabel } from '../../components/common/UI';

/* ---------- Fraud Alerts Page ---------- */
export const FraudAlertsPage: React.FC = () => {
  const { fraudAlerts, learners, reviewFraudAlert } = useApp();
  const [filter, setFilter] = useState<'all' | FraudReviewStatus>('all');

  const visible = fraudAlerts.filter((a) => filter === 'all' || a.reviewStatus === filter);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Fraud & Anomaly Review Queue"
        subtitle="Rule-based signals flag unusual entries for calm manual verification — alerts do not confirm misconduct."
      />

      <div className="flex flex-wrap gap-2">
        {(['all', 'Pending Review', 'Flagged', 'Valid', 'Resolved'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              filter === s
                ? 'bg-[#49365F] text-white'
                : 'bg-white border border-[#EAE5DC] text-[#5B5560] hover:bg-[#FAF7ED]'
            }`}
          >
            {s === 'all' ? `All (${fraudAlerts.length})` : s}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {visible.map((alert) => {
          const learner = learners.find((l) => l.id === alert.learnerId);
          return (
            <Card key={alert.id} className="space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      alert.severity === 'High'
                        ? 'bg-[#FAE2E0] text-[#9C3B36]'
                        : alert.severity === 'Medium'
                          ? 'bg-[#FCECD2] text-[#8F5B0F]'
                          : 'bg-[#DFECF6] text-[#2C5B7D]'
                    }`}
                  >
                    <ShieldAlert className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-[#29242F]">{alert.alertType}</h3>
                      <StatusLabel
                        label={`${alert.severity} Severity`}
                        tone={alert.severity === 'High' ? 'danger' : alert.severity === 'Medium' ? 'warning' : 'info'}
                      />
                      <StatusLabel
                        label={alert.reviewStatus}
                        tone={
                          alert.reviewStatus === 'Resolved' || alert.reviewStatus === 'Valid'
                            ? 'success'
                            : alert.reviewStatus === 'Flagged'
                              ? 'danger'
                              : 'warning'
                        }
                      />
                    </div>
                    <p className="mt-1 text-xs text-[#77717B]">
                      Learner: <strong className="text-[#29242F]">{learner?.name ?? '—'}</strong> · Date: {alert.date} · Rule: <span className="font-mono">{alert.ruleTriggered}</span>
                    </p>
                    <p className="mt-1.5 text-xs text-[#4B4552]">{alert.description}</p>
                    {alert.reviewNote && (
                      <p className="mt-1 text-[11px] italic text-[#77717B]">Note: {alert.reviewNote}</p>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-[#F1ECE2] pt-3">
                <Button size="sm" variant="secondary" onClick={() => reviewFraudAlert(alert.id, 'Valid', 'Checked and confirmed valid entry.')}>
                  Mark Valid
                </Button>
                <Button size="sm" variant="danger" onClick={() => reviewFraudAlert(alert.id, 'Flagged', 'Escalated for instructor check.')}>
                  Flag
                </Button>
                <Button size="sm" variant="primary" onClick={() => reviewFraudAlert(alert.id, 'Resolved', 'Reviewed and closed.')}>
                  Resolve
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

/* ---------- Reports & Analytics Page ---------- */
export const ReportsPage: React.FC = () => {
  const { payments, expenses, courses, instructors, bookings, vehicles, enquiries, learners } = useApp();
  const rev = computeRevenueSummary(payments, expenses);

  const courseRevenueData = useMemo(
    () =>
      courses.map((c) => ({
        name: c.code,
        revenue: payments.filter((p) => p.courseId === c.id && p.status === 'Paid').reduce((s, p) => s + p.amount, 0),
      })),
    [courses, payments],
  );

  const instructorUtilData = useMemo(
    () =>
      instructors.map((i) => ({
        name: i.name.split(' ')[0],
        lessons: bookings.filter((b) => b.instructorId === i.id && b.status !== 'Cancelled').length,
      })),
    [instructors, bookings],
  );

  const vehicleCostData = useMemo(
    () =>
      vehicles.map((v) => ({
        name: v.name.split(' ')[1] || v.name,
        cost:
          v.maintenanceHistory.reduce((s, m) => s + m.cost, 0) +
          expenses.filter((e) => e.vehicleId === v.id).reduce((s, e) => s + e.amount, 0),
      })),
    [vehicles, expenses],
  );

  const enrolledEnq = enquiries.filter((e) => e.status === 'Enrolled').length;
  const conversionRate = enquiries.length ? Math.round(((enrolledEnq + 1) / (enquiries.length + 1)) * 100) : 0;
  const tested = learners.filter((l) => l.licence.rtoResult === 'Passed' || l.licence.rtoResult === 'Failed');
  const passRate = tested.length ? Math.round((tested.filter((l) => l.licence.rtoResult === 'Passed').length / tested.length) * 100) : 82;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Revenue vs expenses, course performance, instructor utilization, fleet upkeep, and pass outcomes."
      />

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <StatCard label="Collected Revenue" value={rev.totalRevenue} format={(n) => formatCurrency(n)} icon={<span className="text-xs font-bold">$</span>} accentBg="bg-[#DFF2EB]" accentColor="text-[#22664E]" />
        <StatCard label="Total Expenses" value={rev.totalExpenses} format={(n) => formatCurrency(n)} icon={<span className="text-xs font-bold">-</span>} accentBg="bg-[#FAE2E0]" accentColor="text-[#9C3B36]" />
        <StatCard label="Enquiry Conversion" value={conversionRate} format={(n) => `${Math.round(n)}%`} icon={<span className="text-xs font-bold">%</span>} accentBg="bg-[#F8EBC7]" accentColor="text-[#8F5B0F]" />
        <StatCard label="RTO Pass Rate" value={passRate} format={(n) => `${Math.round(n)}%`} icon={<span className="text-xs font-bold">✓</span>} accentBg="bg-[#DFECF6]" accentColor="text-[#2C5B7D]" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-display text-base font-bold text-[#29242F] mb-3">Revenue vs Expenses (6 Months)</h2>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={MONTHLY_REVENUE_SERIES}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#77717B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#77717B' }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }} />
                <Legend />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#3D9877" fill="#DFF2EB" strokeWidth={2.5} />
                <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#D66B65" fill="#FAE2E0" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-base font-bold text-[#29242F] mb-3">Course-wise Revenue</h2>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={courseRevenueData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#77717B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#77717B' }} />
                <Tooltip formatter={(v: unknown) => [formatCurrency(Number(v)), 'Revenue']} contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }} />
                <Bar dataKey="revenue" radius={[8, 8, 0, 0]} maxBarSize={44}>
                  {courseRevenueData.map((entry, idx) => (
                    <Cell key={entry.name} fill={['#49365F', '#3D9877', '#E8B94F', '#5D91B7', '#705987'][idx % 5]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-base font-bold text-[#29242F] mb-3">Instructor Utilization (Lessons)</h2>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={instructorUtilData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#77717B' }} />
                <YAxis dataKey="name" type="category" width={70} tick={{ fontSize: 11, fill: '#29242F' }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }} />
                <Bar dataKey="lessons" fill="#49365F" radius={[0, 8, 8, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-base font-bold text-[#29242F] mb-3">Vehicle Maintenance Cost</h2>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={vehicleCostData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DC" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#77717B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#77717B' }} />
                <Tooltip formatter={(v: unknown) => [formatCurrency(Number(v)), 'Cost']} contentStyle={{ borderRadius: 12, border: '1px solid #EAE5DC' }} />
                <Bar dataKey="cost" fill="#E7A943" radius={[8, 8, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
};

/* ---------- AI Chatbot Assistant Page (Ready for backend endpoint) ---------- */
const SUGGESTED_QUESTIONS = [
  'How much did I earn this month?',
  'What are my total expenses?',
  'Which course generated the highest revenue?',
  'Who has pending payments?',
  'Which licences expire this month?',
  'Which vehicles have the highest maintenance cost?',
];

export const ChatbotPage: React.FC = () => {
  const { chatMessages, sendChatQuery, clearChat } = useApp();
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);

  const submit = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setInput('');
    setThinking(true);
    window.setTimeout(() => {
      sendChatQuery(trimmed);
      setThinking(false);
    }, 280);
  };

  return (
    <div className="flex flex-col gap-4 max-w-4xl">
      <PageHeader
        title="FirstGear AI Assistant"
        subtitle="Query live revenue, pending payments, expiring licences, and fleet upkeep — ready for Spring Boot API integration."
        actions={
          <Button variant="secondary" size="sm" onClick={clearChat}>
            <Trash2 className="h-3.5 w-3.5" /> Clear History
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => submit(q)}
            className="rounded-full border border-[#EAE5DC] bg-white px-3.5 py-1.5 text-xs font-medium text-[#49365F] hover:bg-[#F8EBC7]/60 transition-colors cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      <Card className="flex min-h-[420px] flex-col justify-between gap-4">
        <div className="space-y-4 overflow-y-auto max-h-[500px] pr-1">
          {chatMessages.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#49365F] text-white'
                    : 'bg-[#FAF7ED] border border-[#EAE5DC] text-[#29242F]'
                }`}
              >
                {m.role === 'assistant' && (
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-[#49365F]">
                    <Bot className="h-3.5 w-3.5" /> FirstGear Assistant · {m.timestamp}
                  </div>
                )}
                <p>{m.content}</p>
                {m.card && (
                  <div className="mt-3 rounded-xl border border-[#EAE5DC] bg-white p-3 space-y-2.5">
                    <div className="font-display text-xs font-bold text-[#29242F]">{m.card.title}</div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {m.card.metrics.map((metric) => (
                        <div key={metric.label} className="rounded-lg bg-[#FAF7ED] p-2">
                          <div className="text-[10px] text-[#77717B]">{metric.label}</div>
                          <div className="text-sm font-bold tabular-nums text-[#29242F]">{metric.value}</div>
                        </div>
                      ))}
                    </div>
                    {m.card.listItems && m.card.listItems.length > 0 && (
                      <ul className="space-y-1 border-t border-[#F1ECE2] pt-2 text-[11px] text-[#5B5560]">
                        {m.card.listItems.map((line) => (
                          <li key={line}>· {line}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
          {thinking && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-[#FAF7ED] border border-[#EAE5DC] px-4 py-2.5 text-xs text-[#77717B]">
                Checking live school records...
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(input);
          }}
          className="flex gap-2 border-t border-[#F1ECE2] pt-3"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about revenue, expenses, pending fees, or fleet costs..."
            aria-label="Ask FirstGear assistant"
            className="h-11 flex-1 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] px-4 text-sm focus:border-[#49365F] focus:outline-none"
          />
          <Button type="submit" variant="primary" className="h-11 px-5">
            <Send className="h-4 w-4" /> Send
          </Button>
        </form>
      </Card>
    </div>
  );
};
