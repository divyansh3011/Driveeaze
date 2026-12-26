import React, { useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, Plus, Printer, Receipt } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeRevenueSummary, formatCurrency } from '../../utils/domain';
import type { ExpenseCategory, Payment, PaymentMethod } from '../../types';
import {
  Button,
  Card,
  DataTable,
  type DataTableColumn,
  InputField,
  Modal,
  PageHeader,
  SelectField,
  StatCard,
  StatusLabel,
  Tabs,
} from '../../components/common/UI';
import { TODAY_ISO } from '../../services/mockData';

/* ---------- Payments & Invoices Page ---------- */
export const PaymentsPage: React.FC = () => {
  const { payments, expenses, learners, courses, addPayment, markPaymentPaid, role } = useApp();
  const [filter, setFilter] = useState<'all' | 'Paid' | 'Pending'>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [receipt, setReceipt] = useState<Payment | null>(null);

  const [form, setForm] = useState({
    learnerId: learners[0]?.id ?? '',
    amount: 400,
    date: TODAY_ISO,
    method: 'UPI' as PaymentMethod,
    status: 'Paid' as 'Paid' | 'Pending',
    reference: `TXN-${Math.floor(10000 + Math.random() * 89999)}`,
    notes: '',
  });

  const rev = computeRevenueSummary(payments, expenses);

  const visiblePayments = useMemo(() => {
    const base = role === 'learner' ? payments.filter((p) => p.learnerId === learners[0]?.id) : payments;
    return base.filter((p) => filter === 'all' || p.status === filter);
  }, [payments, filter, role, learners]);

  const columns = useMemo<DataTableColumn<Payment>[]>(
    () => [
      {
        header: 'Invoice',
        accessorKey: 'invoiceNumber',
        cell: (p) => <span className="font-mono text-xs font-semibold text-[#49365F]">{p.invoiceNumber}</span>,
      },
      {
        header: 'Learner',
        accessorKey: 'learnerId',
        cell: (p) => learners.find((l) => l.id === p.learnerId)?.name ?? '—',
      },
      {
        header: 'Method',
        accessorKey: 'method',
        cell: (p) => <span className="text-xs font-medium">{p.method}</span>,
      },
      {
        header: 'Date',
        accessorKey: 'date',
        cell: (p) => <span className="text-xs tabular-nums text-[#77717B]">{p.date}</span>,
      },
      {
        header: 'Amount',
        accessorKey: 'amount',
        cell: (p) => <span className="font-bold tabular-nums">{formatCurrency(p.amount)}</span>,
      },
      {
        header: 'Status',
        accessorKey: 'status',
        cell: (p) => (
          <StatusLabel
            label={p.status}
            tone={p.status === 'Paid' ? 'success' : 'warning'}
          />
        ),
      },
      {
        header: 'Actions',
        id: 'actions',
        cell: (p) => (
          <div className="flex items-center gap-1.5">
            {p.status === 'Pending' && role !== 'learner' && (
              <Button size="sm" variant="soft" onClick={() => markPaymentPaid(p.id)}>
                Mark Paid
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setReceipt(p)}>
              Receipt
            </Button>
          </div>
        ),
      },
    ],
    [learners, role, markPaymentPaid],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payments & Invoices"
        subtitle="Track collected fees, pending balances, and downloadable receipts across Cash, Card, and UPI."
        actions={
          role !== 'learner' ? (
            <Button variant="primary" onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" /> Record Payment
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <StatCard label="Collected Revenue" value={rev.totalRevenue} format={(n) => formatCurrency(n)} icon={<CheckCircle2 className="h-4 w-4" />} accentBg="bg-[#DFF2EB]" accentColor="text-[#22664E]" />
        <StatCard label="Pending Balance" value={rev.pendingPayments} format={(n) => formatCurrency(n)} icon={<CreditCard className="h-4 w-4" />} accentBg="bg-[#FCECD2]" accentColor="text-[#8F5B0F]" />
        <StatCard label="Invoices Issued" value={visiblePayments.length} icon={<Receipt className="h-4 w-4" />} />
      </div>

      <Tabs
        active={filter}
        onChange={(id) => setFilter(id as typeof filter)}
        tabs={[
          { id: 'all', label: 'All Invoices', count: payments.length },
          { id: 'Paid', label: 'Paid', count: payments.filter((p) => p.status === 'Paid').length },
          { id: 'Pending', label: 'Outstanding', count: payments.filter((p) => p.status === 'Pending').length },
        ]}
      />

      <DataTable data={visiblePayments} columns={columns} />

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Record Payment">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const learner = learners.find((l) => l.id === form.learnerId) ?? learners[0];
            addPayment({
              ...form,
              courseId: learner.courseId,
            });
            setAddOpen(false);
          }}
          className="space-y-3.5"
        >
          <SelectField label="Learner" value={form.learnerId} onChange={(e) => setForm({ ...form, learnerId: e.target.value })} options={learners.map((l) => ({ label: l.name, value: l.id }))} />
          <div className="grid grid-cols-2 gap-3">
            <InputField label="Amount (USD)" type="number" min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
            <InputField label="Date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <SelectField label="Payment Method" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as PaymentMethod })} options={['UPI', 'Card', 'Cash'].map((m) => ({ label: m, value: m }))} />
            <SelectField label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'Paid' | 'Pending' })} options={['Paid', 'Pending'].map((s) => ({ label: s, value: s }))} />
          </div>
          <InputField label="Reference ID" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Payment</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(receipt)} onClose={() => setReceipt(null)} title={`Receipt · ${receipt?.invoiceNumber ?? ''}`}>
        {receipt && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#EAE5DC] bg-white p-5 space-y-3 text-xs">
              <div className="flex justify-between items-start border-b border-[#F1ECE2] pb-3">
                <div>
                  <div className="font-display text-base font-bold text-[#49365F]">FirstGear Driving School</div>
                  <div className="text-[#77717B]">450 Meridian Parkway, Westside</div>
                </div>
                <StatusLabel label={receipt.status} tone={receipt.status === 'Paid' ? 'success' : 'warning'} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div><span className="text-[#77717B]">Billed To:</span> <strong className="block text-[#29242F]">{learners.find((l) => l.id === receipt.learnerId)?.name}</strong></div>
                <div><span className="text-[#77717B]">Course:</span> <strong className="block text-[#29242F]">{courses.find((c) => c.id === receipt.courseId)?.name}</strong></div>
                <div><span className="text-[#77717B]">Payment Method:</span> <strong className="block text-[#29242F]">{receipt.method}</strong></div>
                <div><span className="text-[#77717B]">Reference:</span> <strong className="block font-mono text-[#29242F]">{receipt.reference}</strong></div>
              </div>
              <div className="flex items-center justify-between border-t border-[#F1ECE2] pt-3">
                <span className="font-semibold text-[#5B5560]">Total Amount</span>
                <span className="font-display text-xl font-bold tabular-nums text-[#29242F]">{formatCurrency(receipt.amount)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setReceipt(null)}>Close</Button>
              <Button variant="primary" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Print Receipt
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

/* ---------- Expense Management Page ---------- */
export const ExpensesPage: React.FC = () => {
  const { expenses, vehicles, addExpense } = useApp();
  const [catFilter, setCatFilter] = useState<'all' | ExpenseCategory>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    date: TODAY_ISO,
    category: 'Fuel' as ExpenseCategory,
    description: '',
    amount: 120,
    vendor: '',
    vehicleId: vehicles[0]?.id ?? '',
    paymentMethod: 'Card' as PaymentMethod,
  });

  const filtered = expenses.filter((e) => catFilter === 'all' || e.category === catFilter);
  const total = filtered.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Expenses"
        subtitle="Monitor fuel, vehicle repairs, maintenance, insurance, and instructor payouts."
        actions={
          <Button variant="primary" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Log Expense
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'Fuel', 'Maintenance', 'Repairs', 'Instructor Payments', 'Insurance', 'Other'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                catFilter === cat
                  ? 'bg-[#49365F] text-white'
                  : 'bg-white border border-[#EAE5DC] text-[#5B5560] hover:bg-[#FAF7ED]'
              }`}
            >
              {cat === 'all' ? 'All Categories' : cat}
            </button>
          ))}
        </div>
        <div className="rounded-xl bg-[#F8EBC7] px-3.5 py-1.5 text-xs font-bold tabular-nums text-[#382747]">
          Total: {formatCurrency(total)}
        </div>
      </div>

      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead className="border-b border-[#EAE5DC] bg-[#FAF7ED] text-[#6E6774]">
              <tr>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3 font-semibold">Vendor</th>
                <th className="px-4 py-3 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1ECE2]">
              {filtered.map((e) => (
                <tr key={e.id} className="hover:bg-[#FAF7ED]/70">
                  <td className="px-4 py-3 tabular-nums text-[#77717B]">{e.date}</td>
                  <td className="px-4 py-3"><StatusLabel label={e.category} tone="purple" /></td>
                  <td className="px-4 py-3 font-medium text-[#29242F]">{e.description}</td>
                  <td className="px-4 py-3 text-[#77717B]">{e.vendor}</td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-[#9C3B36]">{formatCurrency(e.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Log Operating Expense">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.description.trim()) return;
            addExpense(form);
            setAddOpen(false);
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <InputField label="Date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <SelectField label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })} options={['Fuel', 'Maintenance', 'Repairs', 'Instructor Payments', 'Insurance', 'Other'].map((c) => ({ label: c, value: c }))} />
            <InputField label="Amount (USD)" type="number" min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
            <SelectField label="Payment Method" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })} options={['Card', 'UPI', 'Cash'].map((m) => ({ label: m, value: m }))} />
          </div>
          <InputField label="Description" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <InputField label="Vendor" value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Expense</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
