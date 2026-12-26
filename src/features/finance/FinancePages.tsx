import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency } from '../../utils/domain';
import type { ExpenseCategory, PaymentMethod } from '../../types';
import {
  Button,
  Card,
  InputField,
  Modal,
  PageHeader,
  SelectField,
  StatusLabel,
} from '../../components/common/UI';
import { TODAY_ISO } from '../../services/mockData';
import { PaymentsHubPage } from '../payments/PaymentsHubPage';
import { METHOD_OPTIONS } from '../payments/paymentShared';

/* ---------- Payments & Invoices Page (delegates to Phase 10 PaymentsHubPage) ---------- */
export const PaymentsPage: React.FC = () => <PaymentsHubPage />;

/* ---------- Course Freezes Page (delegates to Phase 10 PaymentsHubPage on freeze tab) ---------- */
export const CourseFreezesPage: React.FC = () => <PaymentsHubPage defaultTab="freeze" />;

/* ---------- Expense Management Page ---------- */
export const ExpensesPage: React.FC = () => {
  const { expenses, vehicles, addExpense } = useApp();
  const [catFilter, setCatFilter] = useState<'all' | ExpenseCategory>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    date: TODAY_ISO,
    category: 'Fuel' as ExpenseCategory,
    description: '',
    amount: 1200,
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
        subtitle="Monitor fuel, vehicle repairs, maintenance, insurance, and instructor payouts (INR)."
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
            <InputField label="Amount (INR)" type="number" min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
            <SelectField label="Payment Method" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })} options={METHOD_OPTIONS} />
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
