import type {
  AvailabilitySlot,
  Booking,
  BookingStatus,
  Course,
  Expense,
  FraudAlert,
  Instructor,
  Learner,
  LeaveRequest,
  LessonType,
  Payment,
  SkillScore,
  Vehicle,
  WeeklyWorkingHours,
} from '../types';

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShortDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export interface ConflictCheckResult {
  hasConflict: boolean;
  reason?: string;
  conflictingBookingId?: string;
}

export function hasBookingConflict(
  bookings: Booking[],
  candidate: Pick<Booking, 'date' | 'startTime' | 'endTime' | 'instructorId' | 'vehicleId'> & {
    learnerId?: string;
  },
  excludeId?: string,
): ConflictCheckResult {
  const candStart = timeToMinutes(candidate.startTime);
  const candEnd = timeToMinutes(candidate.endTime);

  if (candEnd <= candStart) {
    return {
      hasConflict: true,
      reason: 'End time must be after start time.',
    };
  }

  for (const booking of bookings) {
    if (booking.id === excludeId) continue;
    if (booking.status === 'Cancelled' || booking.status === 'No Show') continue;
    if (booking.date !== candidate.date) continue;

    const existingStart = timeToMinutes(booking.startTime);
    const existingEnd = timeToMinutes(booking.endTime);
    const overlaps = candStart < existingEnd && candEnd > existingStart;

    if (!overlaps) continue;

    if (booking.instructorId === candidate.instructorId) {
      return {
        hasConflict: true,
        reason: `Instructor is already booked from ${formatTime12h(booking.startTime)} to ${formatTime12h(booking.endTime)}.`,
        conflictingBookingId: booking.id,
      };
    }

    if (booking.vehicleId === candidate.vehicleId) {
      return {
        hasConflict: true,
        reason: `Vehicle is already reserved from ${formatTime12h(booking.startTime)} to ${formatTime12h(booking.endTime)}.`,
        conflictingBookingId: booking.id,
      };
    }

    if (candidate.learnerId && booking.learnerId === candidate.learnerId) {
      return {
        hasConflict: true,
        reason: `Learner already has a lesson scheduled from ${formatTime12h(booking.startTime)} to ${formatTime12h(booking.endTime)}.`,
        conflictingBookingId: booking.id,
      };
    }
  }

  return { hasConflict: false };
}

export interface LicenceExpiryState {
  daysRemaining: number;
  status: 'expired' | 'critical' | 'warning' | 'valid';
  label: string;
}

export function computeLicenceExpiryState(
  expiryDate: string,
  referenceDateIso = '2026-12-25',
): LicenceExpiryState {
  const expiry = new Date(`${expiryDate}T00:00:00Z`).getTime();
  const ref = new Date(`${referenceDateIso}T00:00:00Z`).getTime();
  const diffDays = Math.ceil((expiry - ref) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      daysRemaining: diffDays,
      status: 'expired',
      label: `Expired ${Math.abs(diffDays)}d ago`,
    };
  }
  if (diffDays <= 7) {
    return {
      daysRemaining: diffDays,
      status: 'critical',
      label: diffDays === 0 ? 'Expires today' : `${diffDays} days remaining`,
    };
  }
  if (diffDays <= 30) {
    return {
      daysRemaining: diffDays,
      status: 'warning',
      label: `${diffDays} days remaining`,
    };
  }
  return {
    daysRemaining: diffDays,
    status: 'valid',
    label: `${diffDays} days valid`,
  };
}

export interface LearnerFinanceSummary {
  totalFee: number;
  paid: number;
  pending: number;
  balance: number;
  status: 'Paid' | 'Partial' | 'Pending';
}

export function computeLearnerFinance(
  payments: Payment[],
  learnerId: string,
  totalFee: number,
): LearnerFinanceSummary {
  const relevant = payments.filter((p) => p.learnerId === learnerId && p.status !== 'Refunded');
  const paid = relevant.filter((p) => p.status === 'Paid').reduce((sum, p) => sum + p.amount, 0);
  const pending = relevant.filter((p) => p.status === 'Pending').reduce((sum, p) => sum + p.amount, 0);
  const balance = Math.max(0, totalFee - paid);
  const status: LearnerFinanceSummary['status'] =
    balance === 0 ? 'Paid' : paid > 0 ? 'Partial' : 'Pending';
  return { totalFee, paid, pending, balance, status };
}

export function computeOverallSkillProgress(skills: SkillScore[]): number {
  if (skills.length === 0) return 0;
  const sum = skills.reduce((acc, s) => acc + s.score, 0);
  return Math.round(sum / skills.length);
}

export interface ReplacementCandidate {
  vehicle: Vehicle;
  compatibility: 'Exact Match' | 'Compatible';
  note: string;
}

export function getCompatibleReplacements(
  vehicles: Vehicle[],
  originalVehicle: Vehicle,
): ReplacementCandidate[] {
  return vehicles
    .filter(
      (v) =>
        v.id !== originalVehicle.id &&
        v.status === 'Available' &&
        v.dualControls,
    )
    .map((v): ReplacementCandidate => {
      const exact = v.transmission === originalVehicle.transmission;
      return {
        vehicle: v,
        compatibility: exact ? 'Exact Match' : 'Compatible',
        note: exact
          ? `${v.transmission} transmission · Dual controls ready`
          : `${v.transmission} alternative (original is ${originalVehicle.transmission}) · Requires learner confirmation`,
      };
    })
    .sort((a, b) => (a.compatibility === 'Exact Match' ? -1 : b.compatibility === 'Exact Match' ? 1 : 0));
}

export function computeRevenueSummary(payments: Payment[], expenses: Expense[]) {
  const totalRevenue = payments
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + p.amount, 0);
  const pendingPayments = payments
    .filter((p) => p.status === 'Pending')
    .reduce((sum, p) => sum + p.amount, 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netProfit = totalRevenue - totalExpenses;
  return { totalRevenue, pendingPayments, totalExpenses, netProfit };
}

export function getWeekDates(anchorIso: string): string[] {
  const anchor = new Date(`${anchorIso}T00:00:00Z`);
  const day = anchor.getUTCDay(); // 0 = Sun, 1 = Mon
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(anchor);
  monday.setUTCDate(anchor.getUTCDate() + diffToMonday);
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setUTCDate(monday.getUTCDate() + i);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

export function shiftIsoDate(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export interface ChatbotDataSnapshot {
  learners: Learner[];
  courses: Course[];
  instructors: Instructor[];
  vehicles: Vehicle[];
  payments: Payment[];
  expenses: Expense[];
  fraudAlerts: FraudAlert[];
}

export function generateChatbotReply(
  query: string,
  data: ChatbotDataSnapshot,
): {
  text: string;
  card: {
    title: string;
    metrics: { label: string; value: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' }[];
    listItems?: string[];
  };
} {
  const q = query.toLowerCase();
  const rev = computeRevenueSummary(data.payments, data.expenses);

  if (q.includes('earn') || q.includes('revenue') || q.includes('income')) {
    const courseTotals = data.courses
      .map((c) => ({
        name: c.name,
        total: data.payments
          .filter((p) => p.courseId === c.id && p.status === 'Paid')
          .reduce((s, p) => s + p.amount, 0),
      }))
      .sort((a, b) => b.total - a.total);
    return {
      text: `You have collected ${formatCurrency(rev.totalRevenue)} in paid course fees, with ${formatCurrency(rev.pendingPayments)} currently pending collection. Net operating profit after expenses stands at ${formatCurrency(rev.netProfit)}.`,
      card: {
        title: 'Revenue Summary',
        metrics: [
          { label: 'Collected Revenue', value: formatCurrency(rev.totalRevenue), tone: 'success' },
          { label: 'Pending Payments', value: formatCurrency(rev.pendingPayments), tone: 'warning' },
          { label: 'Net Profit', value: formatCurrency(rev.netProfit), tone: rev.netProfit >= 0 ? 'success' : 'danger' },
        ],
        listItems: courseTotals.slice(0, 3).map((c) => `${c.name}: ${formatCurrency(c.total)}`),
      },
    };
  }

  if (q.includes('expense') || q.includes('cost') || q.includes('spend')) {
    const byCategory = new Map<string, number>();
    for (const e of data.expenses) {
      byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount);
    }
    const sorted = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
    return {
      text: `Total recorded expenses are ${formatCurrency(rev.totalExpenses)} across ${data.expenses.length} entries. Your largest spend category is ${sorted[0]?.[0] ?? 'N/A'} (${formatCurrency(sorted[0]?.[1] ?? 0)}).`,
      card: {
        title: 'Expense Breakdown',
        metrics: [
          { label: 'Total Expenses', value: formatCurrency(rev.totalExpenses), tone: 'danger' },
          { label: 'Entries Logged', value: String(data.expenses.length), tone: 'neutral' },
          { label: 'Top Category', value: sorted[0]?.[0] ?? '—', tone: 'warning' },
        ],
        listItems: sorted.slice(0, 4).map(([cat, amt]) => `${cat}: ${formatCurrency(amt)}`),
      },
    };
  }

  if (q.includes('course') && (q.includes('highest') || q.includes('top') || q.includes('best'))) {
    const ranked = data.courses
      .map((c) => ({
        course: c,
        revenue: data.payments
          .filter((p) => p.courseId === c.id && p.status === 'Paid')
          .reduce((s, p) => s + p.amount, 0),
      }))
      .sort((a, b) => b.revenue - a.revenue);
    const top = ranked[0];
    return {
      text: `${top?.course.name ?? 'N/A'} leads all courses with ${formatCurrency(top?.revenue ?? 0)} in paid fees across ${top?.course.enrolledCount ?? 0} enrolled learners.`,
      card: {
        title: 'Top Courses by Revenue',
        metrics: [
          { label: 'Leading Course', value: top?.course.code ?? '—', tone: 'success' },
          { label: 'Top Revenue', value: formatCurrency(top?.revenue ?? 0), tone: 'success' },
          { label: 'Active Courses', value: String(data.courses.filter((c) => c.status === 'Active').length) },
        ],
        listItems: ranked.map((r) => `${r.course.name} — ${formatCurrency(r.revenue)}`),
      },
    };
  }

  if (q.includes('pending') || q.includes('owe') || q.includes('due')) {
    const owing = data.learners
      .map((l) => {
        const course = data.courses.find((c) => c.id === l.courseId);
        const fin = computeLearnerFinance(data.payments, l.id, course?.fee ?? 0);
        return { learner: l, fin };
      })
      .filter((x) => x.fin.balance > 0)
      .sort((a, b) => b.fin.balance - a.fin.balance);
    const totalBalance = owing.reduce((s, x) => s + x.fin.balance, 0);
    return {
      text: `${owing.length} learners have outstanding balances totaling ${formatCurrency(totalBalance)}. Follow up with the highest-balance accounts first to keep cash flow steady.`,
      card: {
        title: 'Outstanding Balances',
        metrics: [
          { label: 'Learners Owing', value: String(owing.length), tone: 'warning' },
          { label: 'Total Balance', value: formatCurrency(totalBalance), tone: 'danger' },
        ],
        listItems: owing.slice(0, 5).map((x) => `${x.learner.name} — ${formatCurrency(x.fin.balance)} remaining`),
      },
    };
  }

  if (q.includes('licence') || q.includes('license') || q.includes('expir')) {
    const expiring = data.learners
      .map((l) => ({ learner: l, state: computeLicenceExpiryState(l.licence.expiryDate) }))
      .filter((x) => x.state.status !== 'valid')
      .sort((a, b) => a.state.daysRemaining - b.state.daysRemaining);
    return {
      text: `${expiring.length} learner licences are expired or expiring within 30 days. Prioritizing test scheduling for critical cases will prevent lesson delays.`,
      card: {
        title: 'Licence Expiry Watchlist',
        metrics: [
          { label: 'Attention Needed', value: String(expiring.length), tone: expiring.length > 0 ? 'warning' : 'success' },
          {
            label: 'Expired / ≤7 Days',
            value: String(expiring.filter((e) => e.state.status === 'expired' || e.state.status === 'critical').length),
            tone: 'danger',
          },
        ],
        listItems: expiring.slice(0, 5).map((x) => `${x.learner.name} (${x.learner.licence.licenceNumber}) — ${x.state.label}`),
      },
    };
  }

  if (q.includes('vehicle') || q.includes('maintenance') || q.includes('breakdown') || q.includes('car')) {
    const ranked = data.vehicles
      .map((v) => ({
        vehicle: v,
        cost:
          v.maintenanceHistory.reduce((s, m) => s + m.cost, 0) +
          data.expenses.filter((e) => e.vehicleId === v.id).reduce((s, e) => s + e.amount, 0),
      }))
      .sort((a, b) => b.cost - a.cost);
    const unavailable = data.vehicles.filter((v) => v.status === 'Maintenance' || v.status === 'Breakdown').length;
    return {
      text: `${ranked[0]?.vehicle.name ?? 'N/A'} has the highest total upkeep cost at ${formatCurrency(ranked[0]?.cost ?? 0)}. Currently ${unavailable} vehicle(s) are offline for maintenance or breakdown.`,
      card: {
        title: 'Fleet Cost & Health',
        metrics: [
          { label: 'Total Fleet', value: String(data.vehicles.length) },
          { label: 'Unavailable', value: String(unavailable), tone: unavailable > 0 ? 'warning' : 'success' },
          { label: 'Top Cost', value: formatCurrency(ranked[0]?.cost ?? 0), tone: 'danger' },
        ],
        listItems: ranked.slice(0, 4).map((r) => `${r.vehicle.name} (${r.vehicle.registrationNumber}) — ${formatCurrency(r.cost)}`),
      },
    };
  }

  if (q.includes('fraud') || q.includes('alert') || q.includes('flag')) {
    const open = data.fraudAlerts.filter((a) => a.reviewStatus === 'Pending Review' || a.reviewStatus === 'Flagged');
    return {
      text: `There are ${open.length} open fraud review alerts awaiting decision. Remember that alerts highlight anomalies for manual review rather than confirmed violations.`,
      card: {
        title: 'Fraud Review Queue',
        metrics: [
          { label: 'Open Alerts', value: String(open.length), tone: open.length > 0 ? 'warning' : 'success' },
          { label: 'High Severity', value: String(open.filter((a) => a.severity === 'High').length), tone: 'danger' },
        ],
        listItems: open.slice(0, 3).map((a) => `${a.alertType} (${a.severity}) — ${a.reviewStatus}`),
      },
    };
  }

  return {
    text: `Here is a live snapshot of FirstGear: ${data.learners.length} learners enrolled, ${data.instructors.filter((i) => i.status === 'Active').length} active instructors, ${formatCurrency(rev.totalRevenue)} collected revenue, and ${data.vehicles.filter((v) => v.status === 'Available').length} vehicles ready for dispatch. Ask about revenue, expenses, pending payments, licences, courses, or fleet upkeep for deeper breakdowns.`,
      card: {
        title: 'Operations Snapshot',
        metrics: [
          { label: 'Learners', value: String(data.learners.length) },
          { label: 'Collected Revenue', value: formatCurrency(rev.totalRevenue), tone: 'success' },
          { label: 'Pending Fees', value: formatCurrency(rev.pendingPayments), tone: 'warning' },
        ],
      },
    };
}

/* ---------- Enquiry & Learner Business Rules ---------- */
export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function isValidPhone(phone: string): boolean {
  const digits = normalizePhone(phone);
  return digits.length >= 7 && digits.length <= 15;
}

export function findDuplicatePhoneRecord<T extends { id: string; phone: string; name: string }>(
  phone: string,
  records: T[],
  excludeId?: string,
): T | null {
  const normalized = normalizePhone(phone);
  if (!normalized || normalized.length < 7) return null;
  return (
    records.find((r) => r.id !== excludeId && normalizePhone(r.phone) === normalized) ?? null
  );
}

export interface ConversionCheckResult {
  allowed: boolean;
  reason?: string;
  existingLearnerId?: string;
  existingLearnerName?: string;
}

export function canConvertEnquiry(
  enquiry: { id: string; phone: string; status: string; convertedLearnerId?: string },
  learners: Pick<Learner, 'id' | 'phone' | 'name' | 'sourceEnquiryId'>[],
): ConversionCheckResult {
  if (enquiry.convertedLearnerId) {
    const linked = learners.find((l) => l.id === enquiry.convertedLearnerId);
    if (linked) {
      return {
        allowed: false,
        reason: `This enquiry was already converted to learner ${linked.name}.`,
        existingLearnerId: linked.id,
        existingLearnerName: linked.name,
      };
    }
  }

  const bySource = learners.find((l) => l.sourceEnquiryId === enquiry.id);
  if (bySource) {
    return {
      allowed: false,
      reason: `A learner record (${bySource.name}) is already linked to this enquiry.`,
      existingLearnerId: bySource.id,
      existingLearnerName: bySource.name,
    };
  }

  if (enquiry.status === 'Enrolled') {
    const byPhone = findDuplicatePhoneRecord(enquiry.phone, learners);
    return {
      allowed: false,
      reason: byPhone
        ? `This enquiry is already marked Enrolled and matches learner ${byPhone.name}.`
        : 'This enquiry is already marked Enrolled.',
      existingLearnerId: byPhone?.id,
      existingLearnerName: byPhone?.name,
    };
  }

  const dupPhone = findDuplicatePhoneRecord(enquiry.phone, learners);
  if (dupPhone) {
    return {
      allowed: false,
      reason: `A learner with phone ${dupPhone.phone} already exists (${dupPhone.name}). Prevented duplicate enrollment.`,
      existingLearnerId: dupPhone.id,
      existingLearnerName: dupPhone.name,
    };
  }

  return { allowed: true };
}

export function generateLearnerCode(learners: Pick<Learner, 'learnerCode'>[]): string {
  let maxNum = 1000;
  for (const l of learners) {
    const match = l.learnerCode?.match(/LRN-(\d+)/i);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `LRN-${maxNum + 1}`;
}

export function getFollowUpUrgency(
  followUpDate: string | undefined,
  referenceDateIso = '2026-12-25',
): 'overdue' | 'today' | 'upcoming' | 'none' {
  if (!followUpDate) return 'none';
  if (followUpDate < referenceDateIso) return 'overdue';
  if (followUpDate === referenceDateIso) return 'today';
  return 'upcoming';
}

/* ---------- Course Management Business Rules ---------- */
export function formatCourseFee(
  amount: number,
  options?: { currency?: 'INR' | 'USD'; pricingType?: Course['pricingType'] },
): string {
  const currency = options?.currency ?? 'INR';
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  const formatted = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
  return options?.pricingType === 'Per Lesson' ? `${formatted} / lesson` : formatted;
}

export function isCourseActive(course: Pick<Course, 'status'>): boolean {
  return course.status === 'Active';
}

export function canEnrollInCourse(
  course: Pick<Course, 'name' | 'status'> | undefined,
): { allowed: boolean; reason?: string } {
  if (!course) {
    return { allowed: false, reason: 'Selected course does not exist.' };
  }
  if (course.status !== 'Active') {
    return {
      allowed: false,
      reason: `Cannot enroll in "${course.name}" because it is currently ${course.status}. Activate the course before creating new enrollments.`,
    };
  }
  return { allowed: true };
}

export function getCourseEnrollmentBreakdown(
  courseId: string,
  learners: Pick<Learner, 'courseId' | 'courseStatus'>[],
): { total: number; active: number; completed: number; frozen: number } {
  const enrolled = learners.filter((l) => l.courseId === courseId);
  return {
    total: enrolled.length,
    active: enrolled.filter((l) => l.courseStatus === 'Active' || l.courseStatus === 'Freeze Requested').length,
    completed: enrolled.filter((l) => l.courseStatus === 'Completed').length,
    frozen: enrolled.filter((l) => l.courseStatus === 'Frozen').length,
  };
}

export function canDeleteCourse(
  courseId: string,
  learners: Pick<Learner, 'courseId' | 'courseStatus'>[],
): { allowed: boolean; activeCount: number; totalCount: number; reason?: string } {
  const stats = getCourseEnrollmentBreakdown(courseId, learners);
  if (stats.active > 0 || stats.frozen > 0) {
    const ongoing = stats.active + stats.frozen;
    return {
      allowed: false,
      activeCount: ongoing,
      totalCount: stats.total,
      reason: `Cannot delete this course because ${ongoing} active or frozen learner enrollment(s) depend on it. Deactivate the course instead to stop new enrollments while preserving records.`,
    };
  }
  return { allowed: true, activeCount: 0, totalCount: stats.total };
}

export function computeCourseEffectiveFee(
  course: Pick<Course, 'fee'> | undefined,
  learner: Pick<Learner, 'agreedCourseFee'> | undefined,
): number {
  if (typeof learner?.agreedCourseFee === 'number') {
    return learner.agreedCourseFee;
  }
  return course?.fee ?? 0;
}

/* ---------- Instructor Management Business Rules ---------- */
const WEEKDAY_NAMES: WeeklyWorkingHours['day'][] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function generateInstructorCode(instructors: Pick<Instructor, 'instructorCode'>[]): string {
  let maxNum = 1000;
  for (const inst of instructors) {
    const match = inst.instructorCode?.match(/INS-(\d+)/i);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `INS-${maxNum + 1}`;
}

export function isInstructorActive(instructor: Pick<Instructor, 'status'>): boolean {
  return instructor.status === 'Active';
}

export function getInstructorVehicleCategories(
  instructor: Pick<Instructor, 'vehicleSkills'>,
): ('Car' | 'Two-Wheeler')[] {
  const categories: ('Car' | 'Two-Wheeler')[] = [];
  if (
    instructor.vehicleSkills.some(
      (s) => s === 'Manual' || s === 'Automatic' || s === 'Dual-Control EV',
    )
  ) {
    categories.push('Car');
  }
  if (instructor.vehicleSkills.includes('Two-Wheeler')) {
    categories.push('Two-Wheeler');
  }
  return categories;
}

export function getDayAvailabilitySlots(dayConfig: WeeklyWorkingHours): AvailabilitySlot[] {
  if (dayConfig.slots && dayConfig.slots.length > 0) {
    return dayConfig.slots;
  }
  return [{ id: `default-${dayConfig.day}`, start: dayConfig.start, end: dayConfig.end }];
}

export function hasAvailabilitySlotOverlap(
  slots: AvailabilitySlot[],
  candidate: Pick<AvailabilitySlot, 'start' | 'end'>,
  excludeId?: string,
): { hasOverlap: boolean; reason?: string } {
  const candStart = timeToMinutes(candidate.start);
  const candEnd = timeToMinutes(candidate.end);
  if (candEnd <= candStart) {
    return { hasOverlap: true, reason: 'End time must be after start time.' };
  }
  for (const slot of slots) {
    if (slot.id === excludeId) continue;
    const s = timeToMinutes(slot.start);
    const e = timeToMinutes(slot.end);
    if (candStart < e && candEnd > s) {
      return {
        hasOverlap: true,
        reason: `Overlaps with existing slot ${slot.start} – ${slot.end}.`,
      };
    }
  }
  return { hasOverlap: false };
}

export function validateWeeklyAvailability(
  workingHours: WeeklyWorkingHours[],
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  for (const day of workingHours) {
    if (!day.enabled) continue;
    const slots = getDayAvailabilitySlots(day);
    if (slots.length === 0) {
      errors.push(`${day.day} is enabled but has no shift slots.`);
      continue;
    }
    const sorted = [...slots].sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
    for (let i = 0; i < sorted.length; i++) {
      const cur = sorted[i];
      if (timeToMinutes(cur.end) <= timeToMinutes(cur.start)) {
        errors.push(`${day.day}: slot ${cur.start} – ${cur.end} has an invalid time range.`);
      }
      if (i > 0) {
        const prev = sorted[i - 1];
        if (timeToMinutes(cur.start) < timeToMinutes(prev.end)) {
          errors.push(
            `${day.day}: overlapping slots ${prev.start}–${prev.end} and ${cur.start}–${cur.end}.`,
          );
        }
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

export function summarizeWorkingShift(workingHours: WeeklyWorkingHours[]): string {
  const active = workingHours.filter((d) => d.enabled);
  if (active.length === 0) return 'No shifts set';
  const short = (d: string) => d.slice(0, 3);
  const first = active[0];
  const slots = getDayAvailabilitySlots(first);
  const primary = slots.length > 1 ? `${slots.length} slots/day` : `${slots[0].start}–${slots[0].end}`;
  const daysLabel =
    active.length === 1
      ? short(active[0].day)
      : `${short(active[0].day)}–${short(active[active.length - 1].day)}`;
  return `${daysLabel} · ${primary}`;
}

export function getWeekdayName(isoDate: string): WeeklyWorkingHours['day'] {
  const d = new Date(`${isoDate}T00:00:00Z`);
  return WEEKDAY_NAMES[d.getUTCDay()] ?? 'Monday';
}

export function isInstructorOnApprovedLeave(
  instructorId: string,
  isoDate: string,
  leaveRequests: LeaveRequest[],
): LeaveRequest | null {
  return (
    leaveRequests.find(
      (lv) =>
        lv.instructorId === instructorId &&
        lv.status === 'Approved' &&
        isoDate >= lv.startDate &&
        isoDate <= lv.endDate,
    ) ?? null
  );
}

export function isInstructorAvailableForSlot(
  instructor: Instructor,
  isoDate: string,
  startTime: string,
  endTime: string,
  leaveRequests: LeaveRequest[] = [],
): { available: boolean; reason?: string } {
  if (!isInstructorActive(instructor)) {
    return {
      available: false,
      reason: `${instructor.name} is currently ${instructor.status} and cannot receive new bookings.`,
    };
  }

  const leave = isInstructorOnApprovedLeave(instructor.id, isoDate, leaveRequests);
  if (leave) {
    return {
      available: false,
      reason: `${instructor.name} is on approved leave (${leave.startDate} to ${leave.endDate}).`,
    };
  }

  const weekday = getWeekdayName(isoDate);
  const dayConfig = instructor.workingHours.find((d) => d.day === weekday);
  if (!dayConfig || !dayConfig.enabled) {
    return {
      available: false,
      reason: `${instructor.name} is marked unavailable on ${weekday}s.`,
    };
  }

  const candStart = timeToMinutes(startTime);
  const candEnd = timeToMinutes(endTime);
  if (candEnd <= candStart) {
    return { available: false, reason: 'End time must be after start time.' };
  }

  const slots = getDayAvailabilitySlots(dayConfig);
  const fitsShift = slots.some(
    (s) => candStart >= timeToMinutes(s.start) && candEnd <= timeToMinutes(s.end),
  );
  if (!fitsShift) {
    const label = slots.map((s) => `${s.start}–${s.end}`).join(', ');
    return {
      available: false,
      reason: `${startTime}–${endTime} is outside ${instructor.name}'s ${weekday} shift (${label}).`,
    };
  }

  for (const blk of instructor.blockedSlots) {
    const rangeEnd = blk.endDate || blk.date;
    if (isoDate < blk.date || isoDate > rangeEnd) continue;
    if (blk.allDay) {
      return {
        available: false,
        reason: `${instructor.name} is unavailable on ${isoDate} (${blk.reason}).`,
      };
    }
    const bStart = timeToMinutes(blk.startTime);
    const bEnd = timeToMinutes(blk.endTime);
    if (candStart < bEnd && candEnd > bStart) {
      return {
        available: false,
        reason: `${instructor.name} has a blocked slot (${blk.startTime}–${blk.endTime}: ${blk.reason}).`,
      };
    }
  }

  return { available: true };
}

export function checkInstructorVehicleQualification(
  instructor: Pick<Instructor, 'name' | 'vehicleSkills'>,
  vehicle: Pick<Vehicle, 'name' | 'transmission'> | undefined,
): { qualified: boolean; reason?: string } {
  if (!vehicle) return { qualified: true };
  if (!instructor.vehicleSkills.includes(vehicle.transmission)) {
    return {
      qualified: false,
      reason: `${instructor.name} is not qualified for ${vehicle.transmission} vehicles (${vehicle.name}). Qualified for: ${instructor.vehicleSkills.join(', ')}.`,
    };
  }
  return { qualified: true };
}

export function findConflictingBookingsForLeave(
  bookings: Booking[],
  instructorId: string,
  startDate: string,
  endDate: string,
): Booking[] {
  return bookings.filter(
    (b) =>
      b.instructorId === instructorId &&
      b.status !== 'Cancelled' &&
      b.status !== 'Completed' &&
      b.status !== 'No Show' &&
      b.date >= startDate &&
      b.date <= endDate,
  );
}

export function validateInstructorBookingAssignment(
  instructor: Instructor | undefined,
  vehicle: Vehicle | undefined,
  candidate: Pick<Booking, 'date' | 'startTime' | 'endTime' | 'instructorId' | 'vehicleId'>,
  bookings: Booking[],
  leaveRequests: LeaveRequest[],
  excludeBookingId?: string,
): ConflictCheckResult {
  if (!instructor) {
    return { hasConflict: true, reason: 'Selected instructor was not found.' };
  }

  const availability = isInstructorAvailableForSlot(
    instructor,
    candidate.date,
    candidate.startTime,
    candidate.endTime,
    leaveRequests,
  );
  if (!availability.available) {
    return { hasConflict: true, reason: availability.reason };
  }

  const qual = checkInstructorVehicleQualification(instructor, vehicle);
  if (!qual.qualified) {
    return { hasConflict: true, reason: qual.reason };
  }

  return hasBookingConflict(bookings, candidate, excludeBookingId);
}

/* ---------- Vehicle Management Business Rules ---------- */
export function generateVehicleCode(vehicles: Pick<Vehicle, 'vehicleCode'>[]): string {
  let maxNum = 1000;
  for (const v of vehicles) {
    const match = v.vehicleCode?.match(/VEH-(\d+)/i);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `VEH-${maxNum + 1}`;
}

export function isVehicleBookable(
  vehicle: Pick<Vehicle, 'name' | 'status'> | undefined,
): { bookable: boolean; reason?: string } {
  if (!vehicle) {
    return { bookable: false, reason: 'Selected vehicle was not found.' };
  }
  if (vehicle.status === 'Maintenance') {
    return {
      bookable: false,
      reason: `${vehicle.name} is currently under Maintenance and cannot be booked.`,
    };
  }
  if (vehicle.status === 'Breakdown') {
    return {
      bookable: false,
      reason: `${vehicle.name} is flagged for Breakdown and is unavailable for lessons.`,
    };
  }
  if (vehicle.status === 'Inactive') {
    return {
      bookable: false,
      reason: `${vehicle.name} is Inactive and cannot receive new bookings.`,
    };
  }
  return { bookable: true };
}

export interface VehicleDocumentAlertItem {
  id: string;
  label: string;
  type: string;
  expiryDate: string;
  status: 'expired' | 'critical' | 'warning';
  daysRemaining: number;
  message: string;
}

export function getVehicleDocumentAlerts(
  vehicle: Pick<Vehicle, 'documents' | 'insuranceExpiry' | 'fitnessCertificateExpiry'>,
  referenceDateIso = '2026-12-25',
): {
  expired: number;
  expiringSoon: number;
  total: number;
  items: VehicleDocumentAlertItem[];
} {
  const items: VehicleDocumentAlertItem[] = [];
  const seenKeys = new Set<string>();

  const checkDate = (id: string, label: string, type: string, expiryDate?: string) => {
    if (!expiryDate) return;
    const key = `${type.toLowerCase()}:${expiryDate}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    const state = computeLicenceExpiryState(expiryDate, referenceDateIso);
    if (state.status !== 'valid') {
      items.push({
        id,
        label,
        type,
        expiryDate,
        status: state.status,
        daysRemaining: state.daysRemaining,
        message: state.label,
      });
    }
  };

  for (const doc of vehicle.documents) {
    checkDate(doc.id, doc.name, doc.type, doc.expiryDate);
  }
  checkDate('ins-core', 'Insurance Policy', 'Insurance', vehicle.insuranceExpiry);
  checkDate('fit-core', 'Fitness Certificate', 'Fitness Certificate', vehicle.fitnessCertificateExpiry);

  items.sort((a, b) => a.daysRemaining - b.daysRemaining);
  const expired = items.filter((i) => i.status === 'expired').length;
  const expiringSoon = items.length - expired;
  return { expired, expiringSoon, total: items.length, items };
}

export function canDeleteVehicle(
  vehicle: Pick<Vehicle, 'id' | 'maintenanceHistory' | 'breakdownHistory'>,
  bookings: Pick<Booking, 'vehicleId' | 'originalVehicleId'>[],
  expenses: Pick<Expense, 'vehicleId'>[],
): { allowed: boolean; recordCount: number; reason?: string } {
  const bookingCount = bookings.filter(
    (b) => b.vehicleId === vehicle.id || b.originalVehicleId === vehicle.id,
  ).length;
  const expenseCount = expenses.filter((e) => e.vehicleId === vehicle.id).length;
  const maintCount = vehicle.maintenanceHistory.length;
  const breakdownCount = vehicle.breakdownHistory.length;
  const recordCount = bookingCount + expenseCount + maintCount + breakdownCount;

  if (recordCount > 0) {
    const parts: string[] = [];
    if (bookingCount > 0) parts.push(`${bookingCount} booking(s)`);
    if (maintCount > 0) parts.push(`${maintCount} maintenance log(s)`);
    if (breakdownCount > 0) parts.push(`${breakdownCount} breakdown(s)`);
    if (expenseCount > 0) parts.push(`${expenseCount} expense(s)`);
    return {
      allowed: false,
      recordCount,
      reason: `Cannot delete this vehicle because historical records exist (${parts.join(', ')}). Mark it Inactive instead to preserve audit history.`,
    };
  }
  return { allowed: true, recordCount: 0 };
}

export function computeVehicleExpensesSummary(
  vehicle: Pick<Vehicle, 'id' | 'breakdownHistory'>,
  expenses: Expense[],
): {
  total: number;
  byCategory: Record<'Fuel' | 'Maintenance' | 'Repairs' | 'Insurance' | 'Other', number>;
  entries: Expense[];
} {
  const entries = expenses.filter((e) => e.vehicleId === vehicle.id);
  const byCategory = {
    Fuel: 0,
    Maintenance: 0,
    Repairs: 0,
    Insurance: 0,
    Other: 0,
  };
  for (const e of entries) {
    if (e.category === 'Fuel') byCategory.Fuel += e.amount;
    else if (e.category === 'Maintenance') byCategory.Maintenance += e.amount;
    else if (e.category === 'Repairs') byCategory.Repairs += e.amount;
    else if (e.category === 'Insurance') byCategory.Insurance += e.amount;
    else byCategory.Other += e.amount;
  }
  const total =
    byCategory.Fuel +
    byCategory.Maintenance +
    byCategory.Repairs +
    byCategory.Insurance +
    byCategory.Other;
  return { total, byCategory, entries };
}

export function isVehicleAvailableForSlot(
  vehicle: Vehicle | undefined,
  isoDate: string,
  startTime: string,
  endTime: string,
  bookings: Booking[],
  excludeBookingId?: string,
): { available: boolean; reason?: string } {
  const bookability = isVehicleBookable(vehicle);
  if (!bookability.bookable || !vehicle) {
    return { available: false, reason: bookability.reason };
  }

  const candStart = timeToMinutes(startTime);
  const candEnd = timeToMinutes(endTime);
  if (candEnd <= candStart) {
    return { available: false, reason: 'End time must be after start time.' };
  }

  for (const blk of vehicle.blockedSlots ?? []) {
    const rangeEnd = blk.endDate || blk.date;
    if (isoDate < blk.date || isoDate > rangeEnd) continue;
    if (blk.allDay) {
      return {
        available: false,
        reason: `${vehicle.name} is blocked on ${isoDate} (${blk.reason}).`,
      };
    }
    const bStart = timeToMinutes(blk.startTime);
    const bEnd = timeToMinutes(blk.endTime);
    if (candStart < bEnd && candEnd > bStart) {
      return {
        available: false,
        reason: `${vehicle.name} is blocked from ${blk.startTime} to ${blk.endTime} (${blk.reason}).`,
      };
    }
  }

  for (const b of bookings) {
    if (b.id === excludeBookingId) continue;
    if (b.status === 'Cancelled') continue;
    if (b.vehicleId !== vehicle.id) continue;
    if (b.date !== isoDate) continue;
    const bStart = timeToMinutes(b.startTime);
    const bEnd = timeToMinutes(b.endTime);
    if (candStart < bEnd && candEnd > bStart) {
      return {
        available: false,
        reason: `${vehicle.name} is already booked from ${formatTime12h(b.startTime)} to ${formatTime12h(b.endTime)}.`,
      };
    }
  }

  return { available: true };
}

export function validateVehicleBookingAssignment(
  instructor: Instructor | undefined,
  vehicle: Vehicle | undefined,
  candidate: Pick<Booking, 'date' | 'startTime' | 'endTime' | 'instructorId' | 'vehicleId'>,
  bookings: Booking[],
  leaveRequests: LeaveRequest[],
  excludeBookingId?: string,
): ConflictCheckResult {
  const vehicleCheck = isVehicleAvailableForSlot(
    vehicle,
    candidate.date,
    candidate.startTime,
    candidate.endTime,
    bookings,
    excludeBookingId,
  );
  if (!vehicleCheck.available) {
    return { hasConflict: true, reason: vehicleCheck.reason };
  }
  return validateInstructorBookingAssignment(
    instructor,
    vehicle,
    candidate,
    bookings,
    leaveRequests,
    excludeBookingId,
  );
}

/* ---------- Comprehensive Booking & Scheduling Rules ---------- */
export function generateBookingCode(bookings: Pick<Booking, 'bookingCode'>[]): string {
  let maxNum = 1000;
  for (const b of bookings) {
    const match = b.bookingCode?.match(/BKG-(\d+)/i);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `BKG-${maxNum + 1}`;
}

export function addMinutesToTime(hhmm: string, minutesToAdd: number): string {
  const total = Math.max(0, timeToMinutes(hhmm) + minutesToAdd);
  const clamped = Math.min(total, 23 * 60 + 59);
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getBookingDurationMinutes(startTime: string, endTime: string): number {
  return Math.max(0, timeToMinutes(endTime) - timeToMinutes(startTime));
}

export function getBookingStatusTone(
  status: BookingStatus,
): 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'neutral' {
  switch (status) {
    case 'Completed':
      return 'success';
    case 'Confirmed':
      return 'info';
    case 'Scheduled':
      return 'purple';
    case 'In Progress':
      return 'warning';
    case 'Rescheduled':
      return 'warning';
    case 'Cancelled':
      return 'danger';
    case 'No Show':
      return 'neutral';
    default:
      return 'neutral';
  }
}

export function checkCourseVehicleCompatibility(
  course: Pick<Course, 'name' | 'vehicleType'> | undefined,
  vehicle: Pick<Vehicle, 'name' | 'vehicleCategory' | 'transmission'> | undefined,
  lessonType: LessonType = 'Driving Lesson',
): { compatible: boolean; reason?: string } {
  if (!course || !vehicle) return { compatible: true };
  if (lessonType === 'Theory Class') {
    return { compatible: true };
  }

  const isTwoWheelerVehicle = vehicle.vehicleCategory === 'Two-Wheeler';
  if (course.vehicleType === 'Two-Wheeler') {
    if (!isTwoWheelerVehicle) {
      return {
        compatible: false,
        reason: `${course.name} requires a Two-Wheeler vehicle, but ${vehicle.name} is a car.`,
      };
    }
    return { compatible: true };
  }

  if (isTwoWheelerVehicle) {
    return {
      compatible: false,
      reason: `${course.name} (${course.vehicleType}) requires a four-wheeler vehicle, not ${vehicle.name} (Two-Wheeler).`,
    };
  }

  if (course.vehicleType !== vehicle.transmission) {
    return {
      compatible: false,
      reason: `${vehicle.name} (${vehicle.transmission}) does not match the ${course.name} transmission requirement (${course.vehicleType}).`,
    };
  }

  return { compatible: true };
}

export function checkInstructorCourseVehicleSkill(
  instructor: Pick<Instructor, 'name' | 'vehicleSkills'> | undefined,
  vehicle: Pick<Vehicle, 'name' | 'vehicleCategory' | 'transmission'> | undefined,
  lessonType: LessonType = 'Driving Lesson',
): { qualified: boolean; reason?: string } {
  if (!instructor || !vehicle) return { qualified: true };
  if (lessonType === 'Theory Class') return { qualified: true };

  if (vehicle.vehicleCategory === 'Two-Wheeler') {
    if (!instructor.vehicleSkills.includes('Two-Wheeler')) {
      return {
        qualified: false,
        reason: `${instructor.name} is not certified for Two-Wheeler lessons (${vehicle.name}). Qualified for: ${instructor.vehicleSkills.join(', ')}.`,
      };
    }
    return { qualified: true };
  }

  return checkInstructorVehicleQualification(instructor, vehicle);
}

export interface BookingValidationIssue {
  rule:
    | 'learner'
    | 'enrollment'
    | 'duration'
    | 'instructor'
    | 'availability'
    | 'vehicle'
    | 'compatibility'
    | 'overlap_instructor'
    | 'overlap_vehicle'
    | 'overlap_learner';
  label: string;
  passed: boolean;
  message: string;
}

export interface ComprehensiveBookingValidationResult {
  valid: boolean;
  firstError?: string;
  checks: BookingValidationIssue[];
}

export function validateComprehensiveBooking(
  candidate: {
    learnerId: string;
    courseId: string;
    instructorId: string;
    vehicleId: string;
    date: string;
    startTime: string;
    endTime: string;
    lessonType: LessonType;
  },
  ctx: {
    learners: Learner[];
    courses: Course[];
    instructors: Instructor[];
    vehicles: Vehicle[];
    bookings: Booking[];
    leaveRequests: LeaveRequest[];
    excludeBookingId?: string;
  },
): ComprehensiveBookingValidationResult {
  const checks: BookingValidationIssue[] = [];
  const learner = ctx.learners.find((l) => l.id === candidate.learnerId);
  const course = ctx.courses.find((c) => c.id === candidate.courseId);
  const instructor = ctx.instructors.find((i) => i.id === candidate.instructorId);
  const vehicle = ctx.vehicles.find((v) => v.id === candidate.vehicleId);

  checks.push({
    rule: 'learner',
    label: 'Learner selected',
    passed: Boolean(learner),
    message: learner ? `${learner.name} selected.` : 'Please select a valid learner.',
  });

  let enrollmentPassed = false;
  let enrollmentMsg = 'Select an active enrolled course for this learner.';
  if (learner && course) {
    if (learner.courseId !== course.id) {
      enrollmentMsg = `${learner.name} is not enrolled in ${course.name}. Select their active course instead.`;
    } else if (learner.courseStatus !== 'Active' && learner.courseStatus !== 'Freeze Requested') {
      enrollmentMsg = `${learner.name}'s enrollment in ${course.name} is currently ${learner.courseStatus} and cannot be booked.`;
    } else {
      enrollmentPassed = true;
      enrollmentMsg = `Active enrollment verified in ${course.name}.`;
    }
  }
  checks.push({
    rule: 'enrollment',
    label: 'Active course enrollment',
    passed: enrollmentPassed,
    message: enrollmentMsg,
  });

  const startMin = timeToMinutes(candidate.startTime || '00:00');
  const endMin = timeToMinutes(candidate.endTime || '00:00');
  const durationMin = endMin - startMin;
  let durationPassed = false;
  let durationMsg = 'Pick a valid date and time range.';
  if (!candidate.date) {
    durationMsg = 'Please choose a lesson date.';
  } else if (durationMin <= 0) {
    durationMsg = 'End time must be later than start time.';
  } else if (durationMin < 30 || durationMin > 240) {
    durationMsg = `Lesson duration (${durationMin} min) must be between 30 and 240 minutes.`;
  } else {
    durationPassed = true;
    durationMsg = `${durationMin}-minute slot (${formatTime12h(candidate.startTime)} – ${formatTime12h(candidate.endTime)}).`;
  }
  checks.push({
    rule: 'duration',
    label: 'Lesson duration & time window',
    passed: durationPassed,
    message: durationMsg,
  });

  let instructorPassed = false;
  let instructorMsg = 'Select an active instructor.';
  if (instructor) {
    if (!isInstructorActive(instructor)) {
      instructorMsg = `${instructor.name} is currently ${instructor.status} and cannot be assigned.`;
    } else {
      instructorPassed = true;
      instructorMsg = `${instructor.name} is active and eligible to teach.`;
    }
  }
  checks.push({
    rule: 'instructor',
    label: 'Instructor active status',
    passed: instructorPassed,
    message: instructorMsg,
  });

  let availPassed = false;
  let availMsg = 'Choose date, time, and instructor to check shift availability.';
  if (instructor && candidate.date && durationPassed) {
    const avail = isInstructorAvailableForSlot(
      instructor,
      candidate.date,
      candidate.startTime,
      candidate.endTime,
      ctx.leaveRequests,
    );
    availPassed = avail.available;
    availMsg = avail.available
      ? `Fits within ${instructor.name}'s ${getWeekdayName(candidate.date)} working hours with no leave or blocked slots.`
      : avail.reason ?? 'Instructor is unavailable for this slot.';
  }
  checks.push({
    rule: 'availability',
    label: 'Working hours & approved leave',
    passed: availPassed,
    message: availMsg,
  });

  let vehiclePassed = false;
  let vehicleMsg = 'Select an available vehicle.';
  if (vehicle) {
    const vAvail = isVehicleAvailableForSlot(
      vehicle,
      candidate.date,
      candidate.startTime,
      candidate.endTime,
      [],
      ctx.excludeBookingId,
    );
    if (!vAvail.available) {
      vehicleMsg = vAvail.reason ?? `${vehicle.name} is unavailable.`;
    } else {
      vehiclePassed = true;
      vehicleMsg = `${vehicle.name} (${vehicle.registrationNumber}) is ready for dispatch.`;
    }
  }
  checks.push({
    rule: 'vehicle',
    label: 'Vehicle status & availability',
    passed: vehiclePassed,
    message: vehicleMsg,
  });

  let compatPassed = false;
  let compatMsg = 'Verify vehicle matches the selected course and instructor skill.';
  if (vehicle && course && instructor) {
    const courseCompat = checkCourseVehicleCompatibility(course, vehicle, candidate.lessonType);
    const instSkill = checkInstructorCourseVehicleSkill(instructor, vehicle, candidate.lessonType);
    if (!courseCompat.compatible) {
      compatMsg = courseCompat.reason ?? 'Vehicle is incompatible with this course.';
    } else if (!instSkill.qualified) {
      compatMsg = instSkill.reason ?? 'Instructor is not certified for this vehicle.';
    } else {
      compatPassed = true;
      compatMsg =
        candidate.lessonType === 'Theory Class'
          ? 'Theory class session verified.'
          : `${vehicle.name} matches ${course.name} and ${instructor.name}'s qualifications.`;
    }
  }
  checks.push({
    rule: 'compatibility',
    label: 'Vehicle & instructor compatibility',
    passed: compatPassed,
    message: compatMsg,
  });

  let instOverlap = { passed: true, msg: 'No instructor lesson overlap.' };
  let vehOverlap = { passed: true, msg: 'No vehicle booking overlap.' };
  let lrnOverlap = { passed: true, msg: 'No learner lesson overlap.' };

  if (candidate.date && durationPassed) {
    for (const b of ctx.bookings) {
      if (b.id === ctx.excludeBookingId) continue;
      if (b.status === 'Cancelled' || b.status === 'No Show') continue;
      if (b.date !== candidate.date) continue;
      const bStart = timeToMinutes(b.startTime);
      const bEnd = timeToMinutes(b.endTime);
      const overlaps = startMin < bEnd && endMin > bStart;
      if (!overlaps) continue;

      const range = `${formatTime12h(b.startTime)}–${formatTime12h(b.endTime)}`;
      if (instructor && b.instructorId === instructor.id && instOverlap.passed) {
        instOverlap = {
          passed: false,
          msg: `${instructor.name} already has a ${b.lessonType} from ${range}.`,
        };
      }
      if (vehicle && b.vehicleId === vehicle.id && vehOverlap.passed) {
        vehOverlap = {
          passed: false,
          msg: `${vehicle.name} is already booked from ${range}.`,
        };
      }
      if (learner && b.learnerId === learner.id && lrnOverlap.passed) {
        lrnOverlap = {
          passed: false,
          msg: `${learner.name} already has a ${b.lessonType} from ${range}.`,
        };
      }
    }
  }

  checks.push({
    rule: 'overlap_instructor',
    label: 'No instructor conflict',
    passed: instOverlap.passed,
    message: instOverlap.msg,
  });
  checks.push({
    rule: 'overlap_vehicle',
    label: 'No vehicle conflict',
    passed: vehOverlap.passed,
    message: vehOverlap.msg,
  });
  checks.push({
    rule: 'overlap_learner',
    label: 'No learner conflict',
    passed: lrnOverlap.passed,
    message: lrnOverlap.msg,
  });

  const failed = checks.find((c) => !c.passed);
  return {
    valid: !failed,
    firstError: failed?.message,
    checks,
  };
}

export function getSuggestedTimeSlots(
  date: string,
  durationMinutes: number,
  instructor: Instructor | undefined,
  vehicle: Vehicle | undefined,
  learnerId: string,
  bookings: Booking[],
  leaveRequests: LeaveRequest[],
  excludeBookingId?: string,
): { startTime: string; endTime: string; available: boolean; reason?: string }[] {
  const candidateStarts = [
    '07:00',
    '08:00',
    '08:30',
    '09:00',
    '09:30',
    '10:00',
    '10:30',
    '11:00',
    '11:30',
    '12:00',
    '13:00',
    '13:30',
    '14:00',
    '14:30',
    '15:00',
    '15:30',
    '16:00',
    '16:30',
    '17:00',
    '18:00',
  ];

  return candidateStarts
    .map((startTime) => {
      const endTime = addMinutesToTime(startTime, durationMinutes);
      if (timeToMinutes(endTime) > 21 * 60) return null;

      if (instructor) {
        const instCheck = isInstructorAvailableForSlot(
          instructor,
          date,
          startTime,
          endTime,
          leaveRequests,
        );
        if (!instCheck.available) {
          return { startTime, endTime, available: false, reason: instCheck.reason };
        }
      }

      if (vehicle) {
        const vehCheck = isVehicleAvailableForSlot(
          vehicle,
          date,
          startTime,
          endTime,
          bookings,
          excludeBookingId,
        );
        if (!vehCheck.available) {
          return { startTime, endTime, available: false, reason: vehCheck.reason };
        }
      }

      const overlap = hasBookingConflict(
        bookings,
        {
          date,
          startTime,
          endTime,
          instructorId: instructor?.id ?? '',
          vehicleId: vehicle?.id ?? '',
          learnerId,
        },
        excludeBookingId,
      );
      if (overlap.hasConflict) {
        return { startTime, endTime, available: false, reason: overlap.reason };
      }

      return { startTime, endTime, available: true };
    })
    .filter((item): item is { startTime: string; endTime: string; available: boolean; reason?: string } => Boolean(item));
}



