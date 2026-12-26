import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Eye,
  FileBadge2,
  FileText,
  GraduationCap,
  MapPin,
  Pencil,
  PhoneCall,
  Plus,
  RefreshCw,
  Search,
  Snowflake,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  computeCourseEffectiveFee,
  computeLearnerFinance,
  computeLicenceExpiryState,
  computeOverallSkillProgress,
  formatCurrency,
  formatShortDate,
  formatTime12h,
} from '../../utils/domain';
import type { Learner, LearnerDocument, PaymentMethod } from '../../types';
import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  type DataTableColumn,
  EmptyState,
  InputField,
  Modal,
  PageHeader,
  ProgressRing,
  SelectField,
  SkeletonRows,
  StatCard,
  StatusLabel,
  Tabs,
  TextareaField,
} from '../../components/common/UI';
import { TODAY_ISO } from '../../services/mockData';
import { LearnerFormModal } from './LearnerFormModal';

const docSchema = z.object({
  name: z.string().trim().min(2, 'Document title is required.'),
  type: z.enum([
    'ID Proof',
    'Medical Certificate',
    'Learner Licence',
    'Address Proof',
    'Agreement',
  ]),
  status: z.enum(['Verified', 'Pending', 'Expired']),
  fileSize: z.string().trim().min(2, 'Enter approximate file size.'),
});

const practiceTestSchema = z.object({
  title: z.string().trim().min(2, 'Test title is required.'),
  date: z.string().min(1, 'Test date is required.'),
  score: z
    .string()
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) >= 0, 'Enter a valid score.'),
  maxScore: z
    .string()
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, 'Max score must be > 0.'),
});

const paymentSchema = z.object({
  amount: z
    .string()
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, 'Amount must be greater than 0.'),
  date: z.string().min(1, 'Date is required.'),
  method: z.enum(['Card', 'UPI', 'Cash']),
  status: z.enum(['Paid', 'Pending']),
  reference: z.string().trim().min(2, 'Reference is required.'),
  notes: z.string().optional(),
});

const freezeSchema = z.object({
  startDate: z.string().min(1, 'Start date required.'),
  expectedResumeDate: z.string().min(1, 'Resume date required.'),
  reason: z.string().trim().min(3, 'Enter a reason for the freeze.'),
});

type DocFormValues = z.infer<typeof docSchema>;
type PracticeTestValues = z.infer<typeof practiceTestSchema>;
type PaymentFormValues = z.infer<typeof paymentSchema>;
type FreezeFormValues = z.infer<typeof freezeSchema>;

export const LearnersListPage: React.FC = () => {
  const { learners, courses, payments } = useApp();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Learner['courseStatus']>('all');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'Paid' | 'Partial' | 'Pending'>('all');

  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingLearner, setEditingLearner] = useState<Learner | null>(null);

  const handleRefresh = () => {
    setLoadError(null);
    setIsLoading(true);
    window.setTimeout(() => setIsLoading(false), 380);
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setCourseFilter('all');
    setPaymentFilter('all');
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    statusFilter !== 'all' ||
    courseFilter !== 'all' ||
    paymentFilter !== 'all';

  const kpis = useMemo(() => {
    const active = learners.filter((l) => l.courseStatus === 'Active').length;
    const freeze = learners.filter(
      (l) => l.courseStatus === 'Frozen' || l.courseStatus === 'Freeze Requested',
    ).length;
    const completed = learners.filter((l) => l.courseStatus === 'Completed').length;
    const pendingBalance = learners.reduce((sum, l) => {
      const course = courses.find((c) => c.id === l.courseId);
      const fin = computeLearnerFinance(payments, l.id, computeCourseEffectiveFee(course, l));
      return sum + fin.balance;
    }, 0);
    return { total: learners.length, active, freeze, completed, pendingBalance };
  }, [learners, courses, payments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return learners.filter((l) => {
      if (statusFilter !== 'all' && l.courseStatus !== statusFilter) return false;
      if (courseFilter !== 'all' && l.courseId !== courseFilter) return false;
      if (paymentFilter !== 'all') {
        const course = courses.find((c) => c.id === l.courseId);
        const fin = computeLearnerFinance(payments, l.id, computeCourseEffectiveFee(course, l));
        if (fin.status !== paymentFilter) return false;
      }
      if (q) {
        const hay = `${l.learnerCode ?? ''} ${l.name} ${l.email} ${l.phone} ${l.licence.licenceNumber} ${l.pickupLocation ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [learners, courses, payments, search, statusFilter, courseFilter, paymentFilter]);

  const columns = useMemo<DataTableColumn<Learner>[]>(
    () => [
      {
        header: 'Learner ID',
        accessorKey: 'learnerCode',
        cell: (l) => (
          <span className="font-mono text-xs font-semibold text-[#49365F] whitespace-nowrap">
            {l.learnerCode ?? l.id.slice(0, 8).toUpperCase()}
          </span>
        ),
      },
      {
        header: 'Name',
        accessorKey: 'name',
        cell: (l) => (
          <div className="flex items-center gap-2 min-w-[140px] max-w-[190px]">
            <Avatar src={l.avatarUrl} name={l.name} size="sm" />
            <div className="min-w-0">
              <div className="font-semibold text-[#29242F] truncate">{l.name}</div>
              <div className="text-[11px] text-[#77717B] truncate">{l.email}</div>
            </div>
          </div>
        ),
      },
      {
        header: 'Phone',
        accessorKey: 'phone',
        cell: (l) => (
          <span className="text-[11.5px] tabular-nums whitespace-nowrap text-[#4B4552]">
            {l.phone}
          </span>
        ),
      },
      {
        header: 'Course',
        accessorKey: 'courseId',
        cell: (l) => {
          const c = courses.find((x) => x.id === l.courseId);
          return (
            <div className="max-w-[145px]" title={c?.name}>
              <div className="text-xs font-medium text-[#29242F] truncate">{c?.name ?? '—'}</div>
              {c?.code && <div className="text-[10.5px] font-mono text-[#77717B]">{c.code}</div>}
            </div>
          );
        },
      },
      {
        header: 'Enrolled',
        accessorKey: 'enrollmentDate',
        cell: (l) => (
          <span className="text-[11.5px] tabular-nums whitespace-nowrap text-[#77717B]">
            {formatShortDate(l.enrollmentDate)}
          </span>
        ),
      },
      {
        header: 'Progress',
        id: 'progress',
        cell: (l) => {
          const pct =
            l.totalLessons > 0 ? Math.round((l.completedLessons / l.totalLessons) * 100) : 0;
          return (
            <div className="flex items-center gap-1.5 min-w-[82px]">
              <div className="h-1.5 flex-1 rounded-full bg-[#ECE7DA] overflow-hidden">
                <div className="h-full rounded-full bg-[#3D9877]" style={{ width: `${pct}%` }} />
              </div>
              <span className="text-[11px] font-semibold tabular-nums text-[#29242F]">
                {l.completedLessons}/{l.totalLessons}
              </span>
            </div>
          );
        },
      },
      {
        header: 'Payment Status',
        id: 'payment',
        cell: (l) => {
          const course = courses.find((c) => c.id === l.courseId);
          const fin = computeLearnerFinance(payments, l.id, computeCourseEffectiveFee(course, l));
          return (
            <StatusLabel
              label={
                fin.status === 'Paid'
                  ? 'Paid'
                  : `${fin.status} · ${formatCurrency(fin.balance)}`
              }
              tone={
                fin.status === 'Paid'
                  ? 'success'
                  : fin.status === 'Partial'
                    ? 'warning'
                    : 'danger'
              }
            />
          );
        },
      },
      {
        header: 'Account Status',
        accessorKey: 'courseStatus',
        cell: (l) => {
          const s = l.courseStatus;
          return (
            <StatusLabel
              label={s}
              tone={
                s === 'Active'
                  ? 'success'
                  : s === 'Completed'
                    ? 'info'
                    : s === 'Frozen'
                      ? 'purple'
                      : 'warning'
              }
            />
          );
        },
      },
      {
        header: 'Actions',
        id: 'actions',
        cell: (l) => (
          <div className="flex items-center gap-0.5" onClick={(ev) => ev.stopPropagation()}>
            <Button
              size="sm"
              variant="ghost"
              className="px-2"
              onClick={() => navigate(`/learners/${l.id}`)}
              aria-label={`View profile for ${l.name}`}
              title="View profile"
            >
              <Eye className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="px-2"
              onClick={() => {
                setEditingLearner(l);
                setFormOpen(true);
              }}
              aria-label={`Edit learner ${l.name}`}
              title="Edit learner"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    [courses, payments, navigate],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Learner Management"
        subtitle={`${learners.length} total learners enrolled across ${courses.length} driving courses.`}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={handleRefresh}
              disabled={isLoading}
              aria-label="Refresh learners"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setEditingLearner(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Add Learner
            </Button>
          </>
        }
      />

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          label="Total Learners"
          value={kpis.total}
          icon={<Users className="h-4 w-4" />}
          accentBg="bg-[#F2EEF7]"
          accentColor="text-[#49365F]"
        />
        <StatCard
          label="Active"
          value={kpis.active}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accentBg="bg-[#DFF2EB]"
          accentColor="text-[#22664E]"
        />
        <StatCard
          label="Freeze / Req."
          value={kpis.freeze}
          icon={<Snowflake className="h-4 w-4" />}
          accentBg="bg-[#EDE6F5]"
          accentColor="text-[#49365F]"
        />
        <StatCard
          label="Completed"
          value={kpis.completed}
          icon={<GraduationCap className="h-4 w-4" />}
          accentBg="bg-[#DFECF6]"
          accentColor="text-[#2C5B7D]"
        />
        <div className="col-span-2 lg:col-span-1 grid">
          <StatCard
            label="Pending Balance"
            value={kpis.pendingBalance}
            format={(n) => formatCurrency(n)}
            icon={<Wallet className="h-4 w-4" />}
            accentBg="bg-[#FCECD2]"
            accentColor="text-[#8F5B0F]"
          />
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D66B65]/40 bg-[#FAE2E0] px-4 py-3 text-xs text-[#9C3B36]"
        >
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button size="sm" variant="secondary" onClick={handleRefresh}>
            Retry
          </Button>
        </div>
      )}

      {/* Status Tabs */}
      <Tabs
        active={statusFilter}
        onChange={(id) => setStatusFilter(id as typeof statusFilter)}
        tabs={[
          { id: 'all', label: 'All', count: learners.length },
          {
            id: 'Active',
            label: 'Active',
            count: learners.filter((l) => l.courseStatus === 'Active').length,
          },
          {
            id: 'Freeze Requested',
            label: 'Freeze Req.',
            count: learners.filter((l) => l.courseStatus === 'Freeze Requested').length,
          },
          {
            id: 'Frozen',
            label: 'Frozen',
            count: learners.filter((l) => l.courseStatus === 'Frozen').length,
          },
          {
            id: 'Completed',
            label: 'Completed',
            count: learners.filter((l) => l.courseStatus === 'Completed').length,
          },
        ]}
      />

      {/* Search & Multi-Filters */}
      <Card padding="sm">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
          <div className="relative md:col-span-5">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#77717B]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Learner ID, name, phone, email, licence..."
              aria-label="Search learners"
              className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-[#FAF7ED]/60 pl-9 pr-3 text-sm text-[#29242F] focus:border-[#49365F] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              aria-label="Filter by course"
              className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-white px-3 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none"
            >
              <option value="all">All Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as typeof paymentFilter)}
              aria-label="Filter by payment status"
              className="h-10 w-full rounded-xl border border-[#EAE5DC] bg-white px-3 text-xs font-medium text-[#29242F] focus:border-[#49365F] focus:outline-none"
            >
              <option value="all">All Payment Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Partial">Partial</option>
              <option value="Pending">Pending</option>
            </select>
          </div>

          <div className="md:col-span-1 flex justify-end">
            <Button
              size="sm"
              variant="ghost"
              disabled={!hasActiveFilters}
              onClick={resetFilters}
            >
              Clear
            </Button>
          </div>
        </div>
      </Card>

      {isLoading ? (
        <Card>
          <SkeletonRows count={6} />
        </Card>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No learners match these filters"
          description="Try clearing your search or filters, or enroll a new learner."
          action={
            hasActiveFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Reset Filters
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => {
                  setEditingLearner(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Add Learner
              </Button>
            )
          }
        />
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          pageSize={7}
          onRowClick={(l) => navigate(`/learners/${l.id}`)}
        />
      )}

      <LearnerFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingLearner(null);
        }}
        learner={editingLearner}
        onSaved={(saved) => {
          if (!editingLearner) {
            navigate(`/learners/${saved.id}`);
          }
        }}
      />
    </div>
  );
};

/* ---------- Learner Profile (6 required tabs) ---------- */
export const LearnerProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    learners,
    courses,
    instructors,
    vehicles,
    bookings,
    payments,
    enquiries,
    updateLearnerSkill,
    addPracticeTest,
    addLearnerDocument,
    updateLearnerDocumentStatus,
    deleteLearnerDocument,
    requestCourseFreeze,
    decideCourseFreeze,
    resumeLearnerCourse,
    completeLesson,
    addPayment,
    markPaymentPaid,
    setQuickBookingOpen,
  } = useApp();

  const [tab, setTab] = useState<string>('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [lessonFilter, setLessonFilter] = useState<'all' | 'upcoming' | 'completed'>('all');
  const [showLogbook, setShowLogbook] = useState(false);

  const [docModalOpen, setDocModalOpen] = useState(false);
  const [deleteDocTarget, setDeleteDocTarget] = useState<LearnerDocument | null>(null);
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [freezeModalOpen, setFreezeModalOpen] = useState(false);

  const learner = learners.find((l) => l.id === id);

  const docForm = useForm<DocFormValues>({
    resolver: zodResolver(docSchema),
    defaultValues: { name: '', type: 'ID Proof', status: 'Pending', fileSize: '650 KB' },
  });

  const testForm = useForm<PracticeTestValues>({
    resolver: zodResolver(practiceTestSchema),
    defaultValues: { title: '', date: TODAY_ISO, score: '40', maxScore: '50' },
  });

  const paymentForm = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      amount: '400',
      date: TODAY_ISO,
      method: 'Card',
      status: 'Paid',
      reference: `PAY-${Math.floor(10000 + Math.random() * 89999)}`,
      notes: '',
    },
  });

  const freezeForm = useForm<FreezeFormValues>({
    resolver: zodResolver(freezeSchema),
    defaultValues: { startDate: TODAY_ISO, expectedResumeDate: '2027-01-15', reason: '' },
  });

  if (!learner) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/learners')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#49365F] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Learners
        </button>
        <EmptyState
          icon={<AlertTriangle className="h-5 w-5" />}
          title="Learner not found"
          description="This learner profile does not exist or may have been removed."
          action={
            <Button variant="primary" onClick={() => navigate('/learners')}>
              Return to Learner List
            </Button>
          }
        />
      </div>
    );
  }

  const course = courses.find((c) => c.id === learner.courseId);
  const instructor = instructors.find((i) => i.id === learner.instructorId);
  const vehicle = vehicles.find((v) => v.id === learner.vehicleId);
  const sourceEnquiry = learner.sourceEnquiryId
    ? enquiries.find((e) => e.id === learner.sourceEnquiryId)
    : undefined;

  const learnerBookings = bookings.filter((b) => b.learnerId === learner.id);
  const filteredBookings = learnerBookings.filter((b) => {
    if (lessonFilter === 'completed') return b.status === 'Completed';
    if (lessonFilter === 'upcoming') return b.status !== 'Completed' && b.status !== 'Cancelled';
    return true;
  });

  const learnerPayments = payments.filter((p) => p.learnerId === learner.id);
  const fin = computeLearnerFinance(payments, learner.id, computeCourseEffectiveFee(course, learner));
  const licenceState = computeLicenceExpiryState(learner.licence.expiryDate);
  const overallSkill = computeOverallSkillProgress(learner.skills);
  const lessonPct =
    learner.totalLessons > 0
      ? Math.round((learner.completedLessons / learner.totalLessons) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/learners')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#49365F] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Learners
        </button>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}>
            <Pencil className="h-3.5 w-3.5" /> Edit Profile
          </Button>
          <Button size="sm" variant="primary" onClick={() => setQuickBookingOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Book Lesson
          </Button>
          {learner.courseStatus === 'Frozen' && (
            <Button size="sm" variant="purple" onClick={() => resumeLearnerCourse(learner.id)}>
              Resume Course
            </Button>
          )}
        </div>
      </div>

      {/* Hero Summary Card */}
      <Card className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start sm:items-center gap-4">
          <Avatar src={learner.avatarUrl} name={learner.name} size="xl" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold text-[#29242F]">{learner.name}</h1>
              <span className="font-mono text-xs font-semibold text-[#49365F] bg-[#EDE6F5] px-2 py-0.5 rounded-md">
                {learner.learnerCode ?? 'LRN'}
              </span>
              <StatusLabel
                label={learner.courseStatus}
                tone={
                  learner.courseStatus === 'Active'
                    ? 'success'
                    : learner.courseStatus === 'Completed'
                      ? 'info'
                      : learner.courseStatus === 'Frozen'
                        ? 'purple'
                        : 'warning'
                }
              />
            </div>
            <p className="mt-1 text-xs text-[#77717B]">
              {learner.email} · <span className="tabular-nums">{learner.phone}</span> · Enrolled{' '}
              <span className="tabular-nums">{formatShortDate(learner.enrollmentDate)}</span>
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#49365F] font-medium">
              <span>{course?.name}</span>
              <span>·</span>
              <span>Instructor: {instructor?.name}</span>
              <span>·</span>
              <span>{vehicle?.name}</span>
              {learner.pickupLocation && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 text-[#5B5560]">
                    <MapPin className="h-3 w-3" /> {learner.pickupLocation}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <ProgressRing value={overallSkill} size={68} strokeWidth={6} color="#3D9877" />
          <div className="text-xs">
            <div className="font-display text-lg font-bold tabular-nums text-[#29242F]">
              {learner.completedLessons}/{learner.totalLessons}
            </div>
            <div className="text-[#77717B]">Lessons Done</div>
          </div>
        </div>
      </Card>

      {/* Exact 6 Required Profile Tabs */}
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'enrollment', label: 'Enrollment' },
          { id: 'lessons', label: 'Lessons', count: learnerBookings.length },
          { id: 'progress', label: 'Progress' },
          { id: 'documents', label: 'Documents', count: learner.documents.length },
          { id: 'payments', label: 'Payments', count: learnerPayments.length },
        ]}
      />

      {/* Tab 1: Overview */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2 space-y-4">
            <h2 className="font-display text-base font-bold text-[#29242F]">Personal Details</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl bg-[#FAF7ED] p-3">
                <div className="text-[#77717B]">Address</div>
                <div className="font-semibold text-[#29242F] mt-0.5">{learner.address}</div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3">
                <div className="text-[#77717B]">Date of Birth</div>
                <div className="font-semibold text-[#29242F] mt-0.5 tabular-nums">
                  {learner.dateOfBirth}
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3">
                <div className="text-[#77717B]">Pickup Location</div>
                <div className="font-semibold text-[#29242F] mt-0.5">
                  {learner.pickupLocation || learner.address}
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3">
                <div className="text-[#77717B]">Course Balance</div>
                <div className="font-semibold text-[#29242F] mt-0.5 tabular-nums">
                  {formatCurrency(fin.balance)} remaining of {formatCurrency(fin.totalFee)}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#EAE5DC] bg-white p-3.5 text-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <PhoneCall className="h-4 w-4 text-[#49365F] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-[#29242F]">Emergency Contact</div>
                  {learner.emergencyContact ? (
                    <div className="text-[#5B5560] mt-0.5">
                      {learner.emergencyContact.name} ({learner.emergencyContact.relationship}) ·{' '}
                      <span className="tabular-nums">{learner.emergencyContact.phone}</span>
                    </div>
                  ) : (
                    <div className="text-[#77717B] mt-0.5">No emergency contact recorded.</div>
                  )}
                </div>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setEditOpen(true)}>
                Update
              </Button>
            </div>

            <div className="rounded-xl border border-[#EAE5DC] bg-white p-3.5 text-xs text-[#5B5560]">
              <strong className="text-[#29242F]">Instructor Note: </strong>
              {learner.notes || 'No notes recorded.'}
            </div>

            {sourceEnquiry && (
              <div className="rounded-xl bg-[#EDE6F5]/60 border border-[#705987]/20 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#382747]">
                  Converted from enquiry on{' '}
                  <strong className="tabular-nums">
                    {formatShortDate(sourceEnquiry.createdAt)}
                  </strong>{' '}
                  ({sourceEnquiry.source})
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => navigate(`/enquiries/${sourceEnquiry.id}`)}
                >
                  <ExternalLink className="h-3.5 w-3.5" /> View Original Enquiry
                </Button>
              </div>
            )}
          </Card>

          <div className="space-y-4">
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileBadge2 className="h-4 w-4 text-[#49365F]" />
                  <h2 className="font-display text-base font-bold text-[#29242F]">Licence Summary</h2>
                </div>
                <Button size="sm" variant="ghost" onClick={() => navigate('/licences')}>
                  Track
                </Button>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#77717B]">Number</span>
                  <strong className="tabular-nums">{learner.licence.licenceNumber}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#77717B]">Category</span>
                  <strong>{learner.licence.category}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#77717B]">Expiry</span>
                  <StatusLabel
                    label={licenceState.label}
                    tone={licenceState.status === 'valid' ? 'success' : 'danger'}
                  />
                </div>
                <div className="flex justify-between">
                  <span className="text-[#77717B]">RTO Result</span>
                  <strong>{learner.licence.rtoResult ?? 'Not Scheduled'}</strong>
                </div>
              </div>
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center gap-2">
                <Snowflake className="h-4 w-4 text-[#705987]" />
                <h2 className="font-display text-base font-bold text-[#29242F]">Freeze Requests</h2>
              </div>
              {learner.freezeHistory.length === 0 ? (
                <p className="text-xs text-[#77717B]">No course freeze requests recorded.</p>
              ) : (
                learner.freezeHistory.map((fr) => (
                  <div key={fr.id} className="rounded-xl bg-[#FAF7ED] p-3 text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#29242F]">{fr.reason}</span>
                      <StatusLabel
                        label={fr.status}
                        tone={
                          fr.status === 'Pending'
                            ? 'warning'
                            : fr.status === 'Approved'
                              ? 'purple'
                              : 'success'
                        }
                      />
                    </div>
                    <div className="text-[#77717B] tabular-nums">
                      {fr.startDate} → {fr.expectedResumeDate}
                    </div>
                    {fr.status === 'Pending' && (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            decideCourseFreeze(learner.id, fr.id, 'Approved', 'Approved by admin.')
                          }
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            decideCourseFreeze(
                              learner.id,
                              fr.id,
                              'Rejected',
                              'Declined after review.',
                            )
                          }
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Tab 2: Enrollment */}
      {tab === 'enrollment' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-[#49365F]" />
                <h2 className="font-display text-base font-bold text-[#29242F]">
                  Enrollment Details
                </h2>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}>
                <Pencil className="h-3.5 w-3.5" /> Edit Enrollment
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl bg-[#FAF7ED] p-3.5">
                <div className="text-[#77717B]">Enrolled Course</div>
                <div className="font-semibold text-[#29242F] mt-0.5 text-sm">
                  {course?.name ?? '—'}
                </div>
                <div className="text-[11px] text-[#77717B]">
                  {course?.code} · {course?.durationWeeks} weeks · {course?.lessonMinutes} min/lesson
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3.5">
                <div className="text-[#77717B]">Enrollment Date</div>
                <div className="font-semibold text-[#29242F] mt-0.5 tabular-nums text-sm">
                  {formatShortDate(learner.enrollmentDate)}
                </div>
                <div className="text-[11px] text-[#77717B]">
                  Learner ID: <span className="font-mono">{learner.learnerCode}</span>
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3.5">
                <div className="text-[#77717B]">Primary Instructor</div>
                <div className="font-semibold text-[#29242F] mt-0.5 text-sm">
                  {instructor?.name ?? 'Unassigned'}
                </div>
                <div className="text-[11px] text-[#77717B]">{instructor?.phone ?? ''}</div>
              </div>
              <div className="rounded-xl bg-[#FAF7ED] p-3.5">
                <div className="text-[#77717B]">Vehicle Preference & Assigned Car</div>
                <div className="font-semibold text-[#29242F] mt-0.5 text-sm">
                  {learner.vehiclePreference ?? course?.vehicleType ?? 'Automatic'}
                </div>
                <div className="text-[11px] text-[#77717B]">
                  {vehicle ? `${vehicle.name} (${vehicle.registrationNumber})` : 'Not assigned'}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#EAE5DC] bg-white p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#29242F]">Lesson Completion</span>
                <span className="font-bold tabular-nums text-[#49365F]">
                  {learner.completedLessons} / {learner.totalLessons} ({lessonPct}%)
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#ECE7DA] overflow-hidden">
                <div className="h-full rounded-full bg-[#3D9877]" style={{ width: `${lessonPct}%` }} />
              </div>
            </div>
          </Card>

          <Card className="space-y-4">
            <h2 className="font-display text-base font-bold text-[#29242F]">Fee & Status</h2>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#77717B]">Total Course Fee</span>
                <strong className="tabular-nums">{formatCurrency(fin.totalFee)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#77717B]">Paid to Date</span>
                <strong className="tabular-nums text-[#22664E]">{formatCurrency(fin.paid)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#77717B]">Remaining Balance</span>
                <strong className="tabular-nums text-[#9C3B36]">
                  {formatCurrency(fin.balance)}
                </strong>
              </div>
              <div className="flex justify-between items-center pt-1 border-t border-[#F1ECE2]">
                <span className="text-[#77717B]">Account Status</span>
                <StatusLabel
                  label={learner.courseStatus}
                  tone={
                    learner.courseStatus === 'Active'
                      ? 'success'
                      : learner.courseStatus === 'Frozen'
                        ? 'purple'
                        : 'warning'
                  }
                />
              </div>
            </div>

            <div className="space-y-2 pt-2">
              {learner.courseStatus === 'Active' && (
                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  onClick={() => setFreezeModalOpen(true)}
                >
                  <Snowflake className="h-3.5 w-3.5" /> Request Course Freeze
                </Button>
              )}
              {learner.courseStatus === 'Frozen' && (
                <Button
                  size="sm"
                  variant="purple"
                  className="w-full"
                  onClick={() => resumeLearnerCourse(learner.id)}
                >
                  Resume Course
                </Button>
              )}
              <Button
                size="sm"
                variant="primary"
                className="w-full"
                onClick={() => setTab('payments')}
              >
                Manage Payments
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Tab 3: Lessons */}
      {tab === 'lessons' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#49365F]" />
              <h2 className="font-display text-base font-bold text-[#29242F]">
                Lessons & Digital Logbook
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Tabs
                active={lessonFilter}
                onChange={(v) => setLessonFilter(v as typeof lessonFilter)}
                tabs={[
                  { id: 'all', label: 'All', count: learnerBookings.length },
                  {
                    id: 'upcoming',
                    label: 'Upcoming',
                    count: learnerBookings.filter(
                      (b) => b.status !== 'Completed' && b.status !== 'Cancelled',
                    ).length,
                  },
                  {
                    id: 'completed',
                    label: 'Completed',
                    count: learnerBookings.filter((b) => b.status === 'Completed').length,
                  },
                ]}
              />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setShowLogbook((v) => !v)}
              >
                <BookOpen className="h-3.5 w-3.5" />
                {showLogbook ? 'List View' : 'Logbook View'}
              </Button>
            </div>
          </div>

          {filteredBookings.length === 0 ? (
            <EmptyState
              icon={<Calendar className="h-5 w-5" />}
              title="No lessons in this view"
              description="Book a lesson for this learner to populate their training log."
              action={
                <Button size="sm" variant="primary" onClick={() => setQuickBookingOpen(true)}>
                  <Plus className="h-3.5 w-3.5" /> Book Lesson
                </Button>
              }
            />
          ) : showLogbook ? (
            <div className="border-l-2 border-[#EAE5DC] pl-5 space-y-4 ml-2">
              {filteredBookings.map((b) => (
                <div key={b.id} className="relative">
                  <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-[#E8B94F] ring-4 ring-white" />
                  <div className="text-xs font-semibold text-[#29242F]">
                    {b.lessonType} · <span className="tabular-nums">{formatShortDate(b.date)}</span>{' '}
                    at {formatTime12h(b.startTime)}
                  </div>
                  <div className="text-[11px] text-[#77717B]">
                    {b.feedback || `Scheduled at ${b.pickupLocation} (${b.status})`}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredBookings.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAF7ED] p-3.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[#29242F]">
                      {b.lessonType}
                      <span className="font-normal text-[#77717B]">
                        {' '}
                        · {formatShortDate(b.date)} · {formatTime12h(b.startTime)} –{' '}
                        {formatTime12h(b.endTime)}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#5B5560] mt-0.5">
                      Pickup: {b.pickupLocation}
                      {b.feedback ? ` · "${b.feedback}"` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {b.status !== 'Completed' && b.status !== 'Cancelled' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          completeLesson(b.id, {
                            attendance: 'Present',
                            rating: 4,
                            feedback: 'Lesson completed cleanly from learner profile.',
                            skillsPracticed: ['Steering', 'Traffic awareness'],
                          })
                        }
                      >
                        Mark Complete
                      </Button>
                    )}
                    <StatusLabel
                      label={b.status}
                      tone={
                        b.status === 'Completed'
                          ? 'success'
                          : b.status === 'Cancelled'
                            ? 'danger'
                            : 'info'
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Tab 4: Progress */}
      {tab === 'progress' && (
        <div className="space-y-4">
          <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <ProgressRing value={overallSkill} size={72} strokeWidth={6} color="#3D9877" />
              <div>
                <h2 className="font-display text-base font-bold text-[#29242F]">
                  Overall Skill Readiness
                </h2>
                <p className="text-xs text-[#77717B] mt-0.5">
                  Adjust individual skill sliders below to record live instructor evaluations.
                </p>
              </div>
            </div>
            <div className="w-full sm:w-56 space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#77717B]">Lessons</span>
                <span className="font-bold tabular-nums text-[#29242F]">{lessonPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#ECE7DA] overflow-hidden">
                <div className="h-full rounded-full bg-[#49365F]" style={{ width: `${lessonPct}%` }} />
              </div>
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#3D9877]" />
              <h2 className="font-display text-base font-bold text-[#29242F]">
                Skill Scores (Live Adjust)
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {learner.skills.map((s) => (
                <div key={s.skill} className="rounded-xl bg-[#FAF7ED] p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#29242F]">{s.skill}</span>
                    <span className="font-bold tabular-nums text-[#49365F]">{s.score}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={s.score}
                    aria-label={`${s.skill} score`}
                    onChange={(e) =>
                      updateLearnerSkill(learner.id, s.skill, Number(e.target.value), s.notes)
                    }
                    className="w-full accent-[#49365F]"
                  />
                  <p className="text-[11px] text-[#77717B]">{s.notes}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#29242F]">Practice Tests</h2>
              <Button size="sm" variant="primary" onClick={() => setTestModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Add Practice Test
              </Button>
            </div>
            {learner.practiceTests.length === 0 ? (
              <p className="text-xs text-[#77717B]">No practice tests logged yet.</p>
            ) : (
              <div className="space-y-2">
                {learner.practiceTests.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF7ED] p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#29242F]">{t.title}</div>
                      <div className="text-[11px] text-[#77717B] tabular-nums">
                        {formatShortDate(t.date)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold tabular-nums text-[#29242F]">
                        {t.score}/{t.maxScore}
                      </span>
                      <StatusLabel
                        label={t.status}
                        tone={t.status === 'Passed' ? 'success' : 'warning'}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Tab 5: Documents */}
      {tab === 'documents' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#49365F]" />
              <h2 className="font-display text-base font-bold text-[#29242F]">
                Learner Documents
              </h2>
            </div>
            <Button size="sm" variant="primary" onClick={() => setDocModalOpen(true)}>
              <Upload className="h-3.5 w-3.5" /> Add Document
            </Button>
          </div>

          {learner.documents.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="No documents uploaded"
              description="Upload learner permits, ID proofs, or signed enrollment agreements."
              action={
                <Button size="sm" variant="primary" onClick={() => setDocModalOpen(true)}>
                  <Upload className="h-3.5 w-3.5" /> Add Document
                </Button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {learner.documents.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAF7ED] p-3.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#29242F]">{d.name}</div>
                    <div className="text-[#77717B] mt-0.5 tabular-nums">
                      {d.type} · {d.fileSize} · Uploaded {formatShortDate(d.uploadedAt)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusLabel
                      label={d.status}
                      tone={
                        d.status === 'Verified'
                          ? 'success'
                          : d.status === 'Expired'
                            ? 'danger'
                            : 'warning'
                      }
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        updateLearnerDocumentStatus(
                          learner.id,
                          d.id,
                          d.status === 'Verified' ? 'Pending' : 'Verified',
                        )
                      }
                    >
                      {d.status === 'Verified' ? 'Mark Pending' : 'Verify'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove ${d.name}`}
                      onClick={() => setDeleteDocTarget(d)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#9C3B36]" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Tab 6: Payments */}
      {tab === 'payments' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard
              label="Total Course Fee"
              value={fin.totalFee}
              format={(n) => formatCurrency(n)}
              icon={<CreditCard className="h-4 w-4" />}
              accentBg="bg-[#F2EEF7]"
              accentColor="text-[#49365F]"
            />
            <StatCard
              label="Amount Paid"
              value={fin.paid}
              format={(n) => formatCurrency(n)}
              icon={<CheckCircle2 className="h-4 w-4" />}
              accentBg="bg-[#DFF2EB]"
              accentColor="text-[#22664E]"
            />
            <StatCard
              label="Remaining Balance"
              value={fin.balance}
              format={(n) => formatCurrency(n)}
              icon={<Wallet className="h-4 w-4" />}
              accentBg={fin.balance > 0 ? 'bg-[#FCECD2]' : 'bg-[#DFF2EB]'}
              accentColor={fin.balance > 0 ? 'text-[#8F5B0F]' : 'text-[#22664E]'}
            />
          </div>

          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-[#49365F]" />
                <h2 className="font-display text-base font-bold text-[#29242F]">
                  Invoices & Payment History
                </h2>
              </div>
              <Button size="sm" variant="primary" onClick={() => setPaymentModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Record Payment
              </Button>
            </div>

            {learnerPayments.length === 0 ? (
              <p className="text-xs text-[#77717B]">No invoices recorded for this learner yet.</p>
            ) : (
              <div className="space-y-2.5">
                {learnerPayments.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAF7ED] p-3.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#29242F]">
                        {p.invoiceNumber} · {p.method}
                      </div>
                      <div className="text-[#77717B] tabular-nums">
                        {formatShortDate(p.date)} · Ref {p.reference}
                        {p.notes ? ` · ${p.notes}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold tabular-nums text-[#29242F]">
                        {formatCurrency(p.amount)}
                      </span>
                      <StatusLabel
                        label={p.status}
                        tone={
                          p.status === 'Paid'
                            ? 'success'
                            : p.status === 'Refunded'
                              ? 'neutral'
                              : 'warning'
                        }
                      />
                      {p.status === 'Pending' && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => markPaymentPaid(p.id)}
                        >
                          Mark Paid
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Modals */}
      <LearnerFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        learner={learner}
      />

      <Modal
        open={docModalOpen}
        onClose={() => setDocModalOpen(false)}
        title="Add Learner Document"
      >
        <form
          onSubmit={docForm.handleSubmit((vals) => {
            addLearnerDocument(learner.id, vals);
            docForm.reset({ name: '', type: 'ID Proof', status: 'Pending', fileSize: '650 KB' });
            setDocModalOpen(false);
          })}
          className="space-y-3.5"
          noValidate
        >
          <InputField
            label="Select File (Optional)"
            type="file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                docForm.setValue('name', file.name);
                docForm.setValue(
                  'fileSize',
                  file.size >= 1024 * 1024
                    ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
                    : `${Math.max(1, Math.round(file.size / 1024))} KB`,
                );
              }
            }}
          />
          <InputField
            label="Document Name *"
            placeholder="e.g. Learner Permit Copy.pdf"
            error={docForm.formState.errors.name?.message}
            {...docForm.register('name')}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectField
              label="Document Type *"
              options={[
                'ID Proof',
                'Medical Certificate',
                'Learner Licence',
                'Address Proof',
                'Agreement',
              ].map((t) => ({ label: t, value: t }))}
              {...docForm.register('type')}
            />
            <SelectField
              label="Verification Status"
              options={['Pending', 'Verified', 'Expired'].map((s) => ({ label: s, value: s }))}
              {...docForm.register('status')}
            />
          </div>
          <InputField
            label="File Size *"
            placeholder="e.g. 840 KB"
            error={docForm.formState.errors.fileSize?.message}
            {...docForm.register('fileSize')}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setDocModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Document
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={testModalOpen}
        onClose={() => setTestModalOpen(false)}
        title="Add Practice Test Result"
      >
        <form
          onSubmit={testForm.handleSubmit((vals) => {
            addPracticeTest(learner.id, {
              title: vals.title,
              date: vals.date,
              score: Number(vals.score),
              maxScore: Number(vals.maxScore),
            });
            testForm.reset({ title: '', date: TODAY_ISO, score: '40', maxScore: '50' });
            setTestModalOpen(false);
          })}
          className="space-y-3.5"
          noValidate
        >
          <InputField
            label="Test Title *"
            placeholder="e.g. Mock RTO Route B"
            error={testForm.formState.errors.title?.message}
            {...testForm.register('title')}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <InputField
              label="Date *"
              type="date"
              error={testForm.formState.errors.date?.message}
              {...testForm.register('date')}
            />
            <InputField
              label="Score *"
              type="number"
              error={testForm.formState.errors.score?.message}
              {...testForm.register('score')}
            />
            <InputField
              label="Max Score *"
              type="number"
              error={testForm.formState.errors.maxScore?.message}
              {...testForm.register('maxScore')}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setTestModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Result
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title="Record Learner Payment"
      >
        <form
          onSubmit={paymentForm.handleSubmit((vals) => {
            addPayment({
              learnerId: learner.id,
              courseId: learner.courseId,
              amount: Number(vals.amount),
              date: vals.date,
              method: vals.method as PaymentMethod,
              status: vals.status,
              reference: vals.reference,
              notes: vals.notes,
            });
            setPaymentModalOpen(false);
          })}
          className="space-y-3.5"
          noValidate
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InputField
              label="Amount *"
              type="number"
              error={paymentForm.formState.errors.amount?.message}
              {...paymentForm.register('amount')}
            />
            <InputField
              label="Payment Date *"
              type="date"
              error={paymentForm.formState.errors.date?.message}
              {...paymentForm.register('date')}
            />
            <SelectField
              label="Method *"
              options={['Card', 'UPI', 'Cash'].map((m) => ({ label: m, value: m }))}
              {...paymentForm.register('method')}
            />
            <SelectField
              label="Status *"
              options={['Paid', 'Pending'].map((s) => ({ label: s, value: s }))}
              {...paymentForm.register('status')}
            />
          </div>
          <InputField
            label="Reference Number *"
            error={paymentForm.formState.errors.reference?.message}
            {...paymentForm.register('reference')}
          />
          <TextareaField label="Notes" rows={2} {...paymentForm.register('notes')} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setPaymentModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Payment
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={freezeModalOpen}
        onClose={() => setFreezeModalOpen(false)}
        title="Request Course Freeze"
      >
        <form
          onSubmit={freezeForm.handleSubmit((vals) => {
            requestCourseFreeze(learner.id, vals);
            freezeForm.reset({ startDate: TODAY_ISO, expectedResumeDate: '2027-01-15', reason: '' });
            setFreezeModalOpen(false);
          })}
          className="space-y-3.5"
          noValidate
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InputField
              label="Start Date *"
              type="date"
              error={freezeForm.formState.errors.startDate?.message}
              {...freezeForm.register('startDate')}
            />
            <InputField
              label="Expected Resume *"
              type="date"
              error={freezeForm.formState.errors.expectedResumeDate?.message}
              {...freezeForm.register('expectedResumeDate')}
            />
          </div>
          <TextareaField
            label="Reason *"
            placeholder="e.g. Travel, exam schedule, medical recovery..."
            error={freezeForm.formState.errors.reason?.message}
            {...freezeForm.register('reason')}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setFreezeModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteDocTarget)}
        onClose={() => setDeleteDocTarget(null)}
        onConfirm={() => {
          if (deleteDocTarget) {
            deleteLearnerDocument(learner.id, deleteDocTarget.id);
          }
        }}
        title="Remove Document"
        description={`Are you sure you want to remove "${deleteDocTarget?.name ?? ''}" from ${learner.name}'s profile?`}
        confirmLabel="Remove"
        tone="danger"
      />
    </div>
  );
};
