import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  ActivityItem,
  BlockedSlotEntry,
  Booking,
  BookingHistoryEntry,
  ChatMessage,
  Course,
  Enquiry,
  EnquiryStatus,
  Expense,
  FraudAlert,
  FraudReviewStatus,
  Instructor,
  InstructorQualification,
  Learner,
  LearnerDocument,
  LeaveRequest,
  MaintenanceStatus,
  NotificationItem,
  Payment,
  PaymentMethod,
  SchoolSettings,
  SkillName,
  UserProfile,
  UserRole,
  Vehicle,
  VehicleDocument,
  VehicleStatus,
  WeeklyWorkingHours,
} from '../types';
import {
  INITIAL_ACTIVITIES,
  INITIAL_BOOKINGS,
  INITIAL_CHAT_MESSAGES,
  INITIAL_COURSES,
  INITIAL_ENQUIRIES,
  INITIAL_EXPENSES,
  INITIAL_FRAUD_ALERTS,
  INITIAL_INSTRUCTORS,
  INITIAL_LEARNERS,
  INITIAL_LEAVE_REQUESTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PAYMENTS,
  INITIAL_SETTINGS,
  INITIAL_VEHICLES,
  ROLE_USERS,
  TODAY_ISO,
} from '../services/mockData';
import {
  canConvertEnquiry,
  canDeleteCourse,
  canDeleteVehicle,
  canEnrollInCourse,
  findConflictingBookingsForLeave,
  findDuplicatePhoneRecord,
  generateBookingCode,
  generateChatbotReply,
  generateInstructorCode,
  generateLearnerCode,
  generateVehicleCode,
  getBookingDurationMinutes,
  hasBookingConflict,
  validateComprehensiveBooking,
  validateWeeklyAvailability,
} from '../utils/domain';

const STORAGE_KEY = 'firstgear_state_v6';

interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'warning' | 'danger' | 'info';
}

interface PersistedState {
  isAuthenticated: boolean;
  role: UserRole;
  courses: Course[];
  vehicles: Vehicle[];
  instructors: Instructor[];
  leaveRequests: LeaveRequest[];
  learners: Learner[];
  bookings: Booking[];
  enquiries: Enquiry[];
  payments: Payment[];
  expenses: Expense[];
  fraudAlerts: FraudAlert[];
  activities: ActivityItem[];
  notifications: NotificationItem[];
  settings: SchoolSettings;
  chatMessages: ChatMessage[];
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.learners && parsed.bookings && parsed.vehicles) {
        return {
          isAuthenticated: parsed.isAuthenticated ?? true,
          role: parsed.role ?? 'owner',
          courses: (parsed.courses ?? INITIAL_COURSES).map((c) => ({
            ...c,
            pricingType: c.pricingType ?? 'Package',
            currency: c.currency ?? 'INR',
            theoryClasses: c.theoryClasses ?? 0,
            simulatorSessions: c.simulatorSessions ?? 0,
            licenceAssistance: c.licenceAssistance ?? false,
            pickupAvailable: c.pickupAvailable ?? false,
            feeHistory: c.feeHistory ?? [],
          })),
          vehicles: (parsed.vehicles ?? INITIAL_VEHICLES).map((v, idx) => ({
            ...v,
            vehicleCode: v.vehicleCode ?? `VEH-${1001 + idx}`,
            blockedSlots: v.blockedSlots ?? [],
          })),
          instructors: (parsed.instructors ?? INITIAL_INSTRUCTORS).map((inst, idx) => ({
            ...inst,
            instructorCode: inst.instructorCode ?? `INS-${1001 + idx}`,
            qualifications: inst.qualifications ?? [],
            blockedSlots: inst.blockedSlots ?? [],
          })),
          leaveRequests: parsed.leaveRequests ?? INITIAL_LEAVE_REQUESTS,
          learners: (parsed.learners ?? INITIAL_LEARNERS).map((l, idx) => {
            const matchedCourse = (parsed.courses ?? INITIAL_COURSES).find((c) => c.id === l.courseId);
            return {
              ...l,
              learnerCode: l.learnerCode ?? `LRN-${1001 + idx}`,
              agreedCourseFee: l.agreedCourseFee ?? matchedCourse?.fee,
              enrolledCourseName: l.enrolledCourseName ?? matchedCourse?.name,
            };
          }),
          bookings: (parsed.bookings ?? INITIAL_BOOKINGS).map((b, idx) => {
            const learnerMatch = (parsed.learners ?? INITIAL_LEARNERS).find((l) => l.id === b.learnerId);
            return {
              ...b,
              bookingCode: b.bookingCode ?? `BKG-${1001 + idx}`,
              courseId: b.courseId ?? learnerMatch?.courseId,
              durationMinutes: b.durationMinutes ?? getBookingDurationMinutes(b.startTime, b.endTime),
              rescheduledCount: b.rescheduledCount ?? 0,
              history: b.history ?? [],
            };
          }),
          enquiries: parsed.enquiries ?? INITIAL_ENQUIRIES,
          payments: parsed.payments ?? INITIAL_PAYMENTS,
          expenses: parsed.expenses ?? INITIAL_EXPENSES,
          fraudAlerts: parsed.fraudAlerts ?? INITIAL_FRAUD_ALERTS,
          activities: parsed.activities ?? INITIAL_ACTIVITIES,
          notifications: parsed.notifications ?? INITIAL_NOTIFICATIONS,
          settings: parsed.settings ?? INITIAL_SETTINGS,
          chatMessages: parsed.chatMessages ?? INITIAL_CHAT_MESSAGES,
        };
      }
    }
  } catch {
    // Fallback to clean seed state if localStorage is unavailable or corrupt
  }
  return {
    isAuthenticated: true,
    role: 'owner',
    courses: INITIAL_COURSES,
    vehicles: INITIAL_VEHICLES,
    instructors: INITIAL_INSTRUCTORS,
    leaveRequests: INITIAL_LEAVE_REQUESTS,
    learners: INITIAL_LEARNERS,
    bookings: INITIAL_BOOKINGS,
    enquiries: INITIAL_ENQUIRIES,
    payments: INITIAL_PAYMENTS,
    expenses: INITIAL_EXPENSES,
    fraudAlerts: INITIAL_FRAUD_ALERTS,
    activities: INITIAL_ACTIVITIES,
    notifications: INITIAL_NOTIFICATIONS,
    settings: INITIAL_SETTINGS,
    chatMessages: INITIAL_CHAT_MESSAGES,
  };
}

interface AppContextValue extends PersistedState {
  currentUser: UserProfile;
  toasts: ToastMessage[];
  quickBookingOpen: boolean;
  setQuickBookingOpen: (open: boolean) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  setRole: (role: UserRole) => void;
  login: (role: UserRole) => void;
  logout: () => void;
  resetDemoData: () => void;

  // Bookings & Lessons
  addBooking: (input: Omit<Booking, 'id' | 'attendance'>) => { ok: boolean; error?: string; booking?: Booking };
  updateBooking: (id: string, patch: Partial<Booking>, auditSummary?: string) => { ok: boolean; error?: string };
  rescheduleBooking: (
    id: string,
    payload: {
      date: string;
      startTime: string;
      endTime: string;
      instructorId?: string;
      vehicleId?: string;
      reason?: string;
    },
  ) => { ok: boolean; error?: string; booking?: Booking };
  cancelBooking: (id: string, reason?: string) => void;
  completeLesson: (id: string, payload: { feedback: string; rating: number; skillsPracticed: SkillName[]; attendance: 'Present' | 'Absent' }) => void;

  // Learners
  addLearner: (input: Omit<Learner, 'id' | 'skills' | 'practiceTests' | 'documents' | 'freezeHistory' | 'shareConfig' | 'completedLessons'>) => Learner;
  updateLearner: (id: string, patch: Partial<Learner>) => void;
  updateLearnerSkill: (learnerId: string, skill: SkillName, score: number, notes: string) => void;
  addPracticeTest: (learnerId: string, test: { title: string; date: string; score: number; maxScore: number }) => void;
  addLearnerDocument: (learnerId: string, doc: Omit<LearnerDocument, 'id' | 'uploadedAt'>) => void;
  updateLearnerDocumentStatus: (learnerId: string, docId: string, status: LearnerDocument['status']) => void;
  deleteLearnerDocument: (learnerId: string, docId: string) => void;
  requestCourseFreeze: (learnerId: string, payload: { startDate: string; expectedResumeDate: string; reason: string }) => void;
  decideCourseFreeze: (learnerId: string, freezeId: string, decision: 'Approved' | 'Rejected', note: string) => void;
  resumeLearnerCourse: (learnerId: string) => void;
  updateShareConfig: (learnerId: string, patch: Partial<Learner['shareConfig']>) => void;

  // Enquiries
  addEnquiry: (input: Omit<Enquiry, 'id' | 'createdAt' | 'followUps'>) => Enquiry;
  updateEnquiry: (id: string, patch: Partial<Enquiry>) => void;
  updateEnquiryStatus: (id: string, status: EnquiryStatus, trialDate?: string) => void;
  addEnquiryFollowUp: (id: string, followUp: { channel: 'Phone' | 'WhatsApp' | 'Email' | 'Walk-in'; note: string; followUpDate?: string }) => void;
  scheduleEnquiryTrial: (
    id: string,
    payload: { trialDate: string; trialTime: string; instructorId: string; vehicleId: string; note?: string },
  ) => { ok: boolean; error?: string };
  convertEnquiryToLearner: (
    enquiryId: string,
    options: {
      courseId?: string;
      instructorId: string;
      vehicleId: string;
      pickupLocation?: string;
      dateOfBirth?: string;
      emergencyContact?: Learner['emergencyContact'];
      createInitialInvoice?: boolean;
      initialPaymentAmount?: number;
      initialPaymentMethod?: PaymentMethod;
      initialPaymentStatus?: 'Paid' | 'Pending';
    },
  ) => { ok: boolean; learner?: Learner; error?: string; existingLearnerId?: string };

  // Courses
  addCourse: (course: Omit<Course, 'id' | 'enrolledCount' | 'feeHistory'>) => Course;
  updateCourse: (id: string, patch: Partial<Course>, feeChangeNote?: string) => void;
  toggleCourseStatus: (id: string, status: Course['status']) => void;
  deleteCourse: (id: string) => { ok: boolean; error?: string };

  // Instructors & Availability
  addInstructor: (
    instructor: Omit<Instructor, 'id' | 'blockedSlots' | 'workingHours' | 'qualifications'> & {
      workingHours?: WeeklyWorkingHours[];
      qualifications?: InstructorQualification[];
    },
  ) => Instructor;
  updateInstructor: (id: string, patch: Partial<Instructor>) => void;
  toggleInstructorStatus: (id: string, status: Instructor['status']) => void;
  addInstructorQualification: (
    instructorId: string,
    qual: Omit<InstructorQualification, 'id'>,
  ) => void;
  removeInstructorQualification: (instructorId: string, qualId: string) => void;
  updateInstructorHours: (
    id: string,
    workingHours: WeeklyWorkingHours[],
  ) => { ok: boolean; error?: string };
  addBlockedSlot: (
    instructorId: string,
    slot: Omit<BlockedSlotEntry, 'id'>,
  ) => { ok: boolean; error?: string };
  removeBlockedSlot: (instructorId: string, slotId: string) => void;
  updateLeaveStatus: (
    leaveId: string,
    status: LeaveRequest['status'],
    adminNote?: string,
  ) => { ok: boolean; error?: string; conflicts?: Booking[] };
  addLeaveRequest: (
    req: Omit<LeaveRequest, 'id' | 'status' | 'appliedAt'>,
  ) => { ok: boolean; error?: string; conflicts?: Booking[] };

  // Vehicles & Replacement
  addVehicle: (vehicle: Omit<Vehicle, 'id' | 'documents' | 'maintenanceHistory' | 'breakdownHistory' | 'blockedSlots'>) => Vehicle;
  updateVehicle: (id: string, patch: Partial<Vehicle>) => void;
  updateVehicleStatus: (id: string, status: VehicleStatus) => void;
  deleteVehicle: (id: string) => { ok: boolean; error?: string };
  addVehicleDocument: (vehicleId: string, doc: Omit<VehicleDocument, 'id'>) => void;
  removeVehicleDocument: (vehicleId: string, docId: string) => void;
  addMaintenanceRecord: (
    vehicleId: string,
    record: {
      date: string;
      type: Vehicle['maintenanceHistory'][number]['type'];
      status?: MaintenanceStatus;
      cost: number;
      odometerKm: number;
      vendor: string;
      notes: string;
      nextServiceDate?: string;
    },
  ) => void;
  updateMaintenanceStatus: (vehicleId: string, maintenanceId: string, status: MaintenanceStatus) => void;
  addVehicleBlockedSlot: (
    vehicleId: string,
    slot: Omit<BlockedSlotEntry, 'id'>,
  ) => { ok: boolean; error?: string };
  removeVehicleBlockedSlot: (vehicleId: string, slotId: string) => void;
  resolveBreakdown: (
    vehicleId: string,
    breakdownId: string,
    payload?: { maintenanceAction?: string; repairCost?: number; returnToAvailable?: boolean },
  ) => void;
  reportBreakdownAndReplace: (payload: {
    originalVehicleId: string;
    issue: string;
    location: string;
    maintenanceAction?: string;
    repairCost?: number;
    affectedLessonId?: string;
    replacementVehicleId?: string;
  }) => void;

  // Finance
  addPayment: (payment: Omit<Payment, 'id' | 'invoiceNumber'>) => Payment;
  markPaymentPaid: (id: string) => void;
  addExpense: (expense: Omit<Expense, 'id'>) => Expense;

  // Fraud
  reviewFraudAlert: (id: string, status: FraudReviewStatus, note?: string) => void;

  // Notifications, Settings, Chat
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateSettings: (patch: Partial<SchoolSettings>) => void;
  sendChatQuery: (query: string) => void;
  clearChat: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [quickBookingOpen, setQuickBookingOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const currentUser = useMemo(() => ROLE_USERS[state.role], [state.role]);

  const pushToast = (toast: Omit<ToastMessage, 'id'>) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  const prependActivity = (
    prev: PersistedState,
    type: ActivityItem['type'],
    title: string,
    detail: string,
  ): ActivityItem[] => [
    {
      id: `act-${Date.now()}`,
      type,
      title,
      detail,
      timestamp: 'Just now',
      actor: ROLE_USERS[prev.role].name,
    },
    ...prev.activities.slice(0, 14),
  ];

  const setRole = (role: UserRole) => {
    setState((prev) => ({ ...prev, role }));
    pushToast({
      title: `Switched to ${ROLE_USERS[role].roleLabel}`,
      description: `Viewing FirstGear as ${ROLE_USERS[role].name}.`,
      tone: 'info',
    });
  };

  const login = (role: UserRole) => {
    setState((prev) => ({ ...prev, isAuthenticated: true, role }));
    pushToast({
      title: `Welcome back, ${ROLE_USERS[role].name.split(' ')[0]}!`,
      description: `Signed in as ${ROLE_USERS[role].roleLabel}.`,
      tone: 'success',
    });
  };

  const logout = () => {
    setState((prev) => ({ ...prev, isAuthenticated: false }));
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState({
      isAuthenticated: true,
      role: 'owner',
      courses: INITIAL_COURSES,
      vehicles: INITIAL_VEHICLES,
      instructors: INITIAL_INSTRUCTORS,
      leaveRequests: INITIAL_LEAVE_REQUESTS,
      learners: INITIAL_LEARNERS,
      bookings: INITIAL_BOOKINGS,
      enquiries: INITIAL_ENQUIRIES,
      payments: INITIAL_PAYMENTS,
      expenses: INITIAL_EXPENSES,
      fraudAlerts: INITIAL_FRAUD_ALERTS,
      activities: INITIAL_ACTIVITIES,
      notifications: INITIAL_NOTIFICATIONS,
      settings: INITIAL_SETTINGS,
      chatMessages: INITIAL_CHAT_MESSAGES,
    });
    pushToast({ title: 'Demo data restored', tone: 'info' });
  };

  const formatAuditTimestamp = () => {
    const now = new Date();
    const t = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return `${TODAY_ISO} ${t}`;
  };

  const addBooking: AppContextValue['addBooking'] = (input) => {
    const learner = state.learners.find((l) => l.id === input.learnerId);
    const resolvedCourseId = input.courseId || learner?.courseId || '';
    const validation = validateComprehensiveBooking(
      {
        learnerId: input.learnerId,
        courseId: resolvedCourseId,
        instructorId: input.instructorId,
        vehicleId: input.vehicleId,
        date: input.date,
        startTime: input.startTime,
        endTime: input.endTime,
        lessonType: input.lessonType,
      },
      {
        learners: state.learners,
        courses: state.courses,
        instructors: state.instructors,
        vehicles: state.vehicles,
        bookings: state.bookings,
        leaveRequests: state.leaveRequests,
      },
    );
    if (!validation.valid) {
      return { ok: false, error: validation.firstError ?? 'Booking validation failed.' };
    }
    const actor = ROLE_USERS[state.role].name;
    const bookingCode = input.bookingCode ?? generateBookingCode(state.bookings);
    const durationMinutes =
      input.durationMinutes ?? getBookingDurationMinutes(input.startTime, input.endTime);
    const initialHistory: BookingHistoryEntry[] = [
      {
        id: `bh-${Date.now()}`,
        action: 'Created',
        timestamp: formatAuditTimestamp(),
        actor,
        summary: `Scheduled ${input.lessonType} for ${input.date} (${input.startTime}–${input.endTime}).`,
      },
    ];
    const newBooking: Booking = {
      ...input,
      id: `b-${Date.now()}`,
      bookingCode,
      courseId: resolvedCourseId,
      durationMinutes,
      attendance: 'Pending',
      rescheduledCount: 0,
      history: input.history ?? initialHistory,
    };
    const vehicle = state.vehicles.find((v) => v.id === input.vehicleId);
    setState((prev) => ({
      ...prev,
      bookings: [newBooking, ...prev.bookings],
      activities: prependActivity(
        prev,
        'booking',
        'New booking created',
        `${bookingCode} · ${learner?.name ?? 'Learner'} · ${vehicle?.name ?? 'Vehicle'} · ${input.date}`,
      ),
      notifications: [
        {
          id: `n-${Date.now()}`,
          category: 'booking',
          title: 'New lesson scheduled',
          message: `${input.lessonType} for ${learner?.name ?? 'Learner'} on ${input.date} at ${input.startTime}.`,
          timestamp: 'Just now',
          read: false,
          link: '/bookings',
        },
        ...prev.notifications,
      ],
    }));
    pushToast({
      title: `Booking ${bookingCode} confirmed`,
      description: `${input.lessonType} scheduled for ${learner?.name ?? 'learner'}.`,
      tone: 'success',
    });
    return { ok: true, booking: newBooking };
  };

  const updateBooking: AppContextValue['updateBooking'] = (id, patch, auditSummary) => {
    const existing = state.bookings.find((b) => b.id === id);
    if (!existing) return { ok: false, error: 'Booking not found.' };
    const merged: Booking = { ...existing, ...patch };
    const learner = state.learners.find((l) => l.id === merged.learnerId);
    const resolvedCourseId = merged.courseId || learner?.courseId || '';
    merged.courseId = resolvedCourseId;
    merged.durationMinutes = getBookingDurationMinutes(merged.startTime, merged.endTime);

    const assignmentChanged =
      (patch.learnerId !== undefined && patch.learnerId !== existing.learnerId) ||
      (patch.courseId !== undefined && patch.courseId !== existing.courseId) ||
      (patch.instructorId !== undefined && patch.instructorId !== existing.instructorId) ||
      (patch.vehicleId !== undefined && patch.vehicleId !== existing.vehicleId) ||
      (patch.lessonType !== undefined && patch.lessonType !== existing.lessonType) ||
      (patch.date !== undefined && patch.date !== existing.date) ||
      (patch.startTime !== undefined && patch.startTime !== existing.startTime) ||
      (patch.endTime !== undefined && patch.endTime !== existing.endTime);

    if (patch.status !== 'Cancelled' && patch.status !== 'Completed' && patch.status !== 'No Show') {
      if (assignmentChanged) {
        const validation = validateComprehensiveBooking(
          {
            learnerId: merged.learnerId,
            courseId: resolvedCourseId,
            instructorId: merged.instructorId,
            vehicleId: merged.vehicleId,
            date: merged.date,
            startTime: merged.startTime,
            endTime: merged.endTime,
            lessonType: merged.lessonType,
          },
          {
            learners: state.learners,
            courses: state.courses,
            instructors: state.instructors,
            vehicles: state.vehicles,
            bookings: state.bookings,
            leaveRequests: state.leaveRequests,
            excludeBookingId: id,
          },
        );
        if (!validation.valid) {
          return { ok: false, error: validation.firstError ?? 'Booking conflicts detected.' };
        }
      }
    }

    const historyEntry: BookingHistoryEntry = {
      id: `bh-${Date.now()}`,
      action: patch.status === 'Cancelled' ? 'Cancelled' : 'Updated',
      timestamp: formatAuditTimestamp(),
      actor: ROLE_USERS[state.role].name,
      summary:
        auditSummary ||
        `Updated booking details (${merged.date} · ${merged.startTime}–${merged.endTime}).`,
    };
    merged.history = [...(existing.history ?? []), historyEntry];

    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => (b.id === id ? merged : b)),
      activities: prependActivity(
        prev,
        'booking',
        'Booking updated',
        `${merged.bookingCode ?? id} · ${merged.date} ${merged.startTime}–${merged.endTime}`,
      ),
    }));
    pushToast({ title: 'Booking updated', tone: 'success' });
    return { ok: true };
  };

  const rescheduleBooking: AppContextValue['rescheduleBooking'] = (id, payload) => {
    const existing = state.bookings.find((b) => b.id === id);
    if (!existing) return { ok: false, error: 'Booking not found.' };
    if (existing.status === 'Cancelled' || existing.status === 'Completed') {
      return { ok: false, error: `Cannot reschedule a ${existing.status.toLowerCase()} booking.` };
    }
    const learner = state.learners.find((l) => l.id === existing.learnerId);
    const resolvedCourseId = existing.courseId || learner?.courseId || '';
    const nextInstructorId = payload.instructorId ?? existing.instructorId;
    const nextVehicleId = payload.vehicleId ?? existing.vehicleId;

    const validation = validateComprehensiveBooking(
      {
        learnerId: existing.learnerId,
        courseId: resolvedCourseId,
        instructorId: nextInstructorId,
        vehicleId: nextVehicleId,
        date: payload.date,
        startTime: payload.startTime,
        endTime: payload.endTime,
        lessonType: existing.lessonType,
      },
      {
        learners: state.learners,
        courses: state.courses,
        instructors: state.instructors,
        vehicles: state.vehicles,
        bookings: state.bookings,
        leaveRequests: state.leaveRequests,
        excludeBookingId: id,
      },
    );
    if (!validation.valid) {
      return { ok: false, error: validation.firstError ?? 'Cannot reschedule to selected slot.' };
    }

    const entry: BookingHistoryEntry = {
      id: `bh-${Date.now()}`,
      action: 'Rescheduled',
      timestamp: formatAuditTimestamp(),
      actor: ROLE_USERS[state.role].name,
      summary: `Rescheduled from ${existing.date} (${existing.startTime}–${existing.endTime}) to ${payload.date} (${payload.startTime}–${payload.endTime}).`,
      previousDate: existing.date,
      previousStartTime: existing.startTime,
      previousEndTime: existing.endTime,
      reason: payload.reason?.trim() || undefined,
    };

    const updated: Booking = {
      ...existing,
      date: payload.date,
      startTime: payload.startTime,
      endTime: payload.endTime,
      durationMinutes: getBookingDurationMinutes(payload.startTime, payload.endTime),
      instructorId: nextInstructorId,
      vehicleId: nextVehicleId,
      status: 'Rescheduled',
      rescheduledCount: (existing.rescheduledCount ?? 0) + 1,
      history: [...(existing.history ?? []), entry],
    };

    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => (b.id === id ? updated : b)),
      activities: prependActivity(
        prev,
        'booking',
        'Lesson rescheduled',
        `${updated.bookingCode ?? id} moved to ${payload.date} (${payload.startTime}–${payload.endTime})`,
      ),
      notifications: [
        {
          id: `n-${Date.now()}`,
          category: 'booking',
          title: 'Lesson rescheduled',
          message: `${learner?.name ?? 'Learner'} moved to ${payload.date} at ${payload.startTime}.`,
          timestamp: 'Just now',
          read: false,
          link: '/bookings',
        },
        ...prev.notifications,
      ],
    }));

    pushToast({
      title: `Booking ${updated.bookingCode ?? ''} rescheduled`.trim(),
      description: `Moved to ${payload.date} · ${payload.startTime}–${payload.endTime}.`,
      tone: 'warning',
    });
    return { ok: true, booking: updated };
  };

  const cancelBooking = (id: string, reason?: string) => {
    const target = state.bookings.find((b) => b.id === id);
    const cleanReason = reason?.trim() || 'Cancelled by administrator.';
    const ts = formatAuditTimestamp();
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => {
        if (b.id !== id) return b;
        const entry: BookingHistoryEntry = {
          id: `bh-${Date.now()}`,
          action: 'Cancelled',
          timestamp: ts,
          actor: ROLE_USERS[prev.role].name,
          summary: 'Booking cancelled and time slot released.',
          reason: cleanReason,
        };
        return {
          ...b,
          status: 'Cancelled',
          cancellationReason: cleanReason,
          cancelledAt: ts,
          history: [...(b.history ?? []), entry],
        };
      }),
      activities: prependActivity(
        prev,
        'booking',
        'Booking cancelled',
        `${target?.bookingCode ?? id} cancelled · ${cleanReason}`,
      ),
    }));
    pushToast({
      title: `Booking ${target?.bookingCode ?? ''} cancelled`.trim(),
      description: cleanReason,
      tone: 'warning',
    });
  };

  const completeLesson: AppContextValue['completeLesson'] = (id, payload) => {
    const target = state.bookings.find((b) => b.id === id);
    if (!target) return;
    const ts = formatAuditTimestamp();
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) => {
        if (b.id !== id) return b;
        const entry: BookingHistoryEntry = {
          id: `bh-${Date.now()}`,
          action: 'Completed',
          timestamp: ts,
          actor: ROLE_USERS[prev.role].name,
          summary: `Completed (${payload.attendance}) · Rating ${payload.rating}/5.`,
        };
        return {
          ...b,
          status: 'Completed',
          attendance: payload.attendance,
          feedback: payload.feedback,
          rating: payload.rating,
          skillsPracticed: payload.skillsPracticed,
          history: [...(b.history ?? []), entry],
        };
      }),
      learners: prev.learners.map((l) => {
        if (l.id !== target.learnerId || payload.attendance !== 'Present') return l;
        const completedLessons = Math.min(l.totalLessons, l.completedLessons + 1);
        return {
          ...l,
          completedLessons,
          courseStatus: completedLessons >= l.totalLessons ? 'Completed' : l.courseStatus,
          skills: l.skills.map((s) =>
            payload.skillsPracticed.includes(s.skill)
              ? { ...s, score: Math.min(100, s.score + 3), updatedAt: TODAY_ISO }
              : s,
          ),
        };
      }),
      activities: prependActivity(
        prev,
        'booking',
        'Lesson completed',
        `${target.bookingCode ?? id} · Attendance: ${payload.attendance} · Rating: ${payload.rating}/5`,
      ),
    }));
    pushToast({ title: 'Lesson saved as completed', tone: 'success' });
  };

  const addLearner: AppContextValue['addLearner'] = (input) => {
    const enrolledCourse = state.courses.find((c) => c.id === input.courseId);
    const learner: Learner = {
      ...input,
      id: `l-${Date.now()}`,
      learnerCode: input.learnerCode ?? generateLearnerCode(state.learners),
      agreedCourseFee: input.agreedCourseFee ?? enrolledCourse?.fee,
      enrolledCourseName: input.enrolledCourseName ?? enrolledCourse?.name,
      completedLessons: 0,
      skills: [
        'Steering',
        'Braking',
        'Clutch',
        'Gear shifting',
        'Turning',
        'Reverse parking',
        'Hill start',
        'Traffic awareness',
        'Road signs',
      ].map((skill) => ({
        skill: skill as SkillName,
        score: 35,
        notes: 'Baseline evaluation pending first practical lesson.',
        updatedAt: TODAY_ISO,
      })),
      practiceTests: [],
      documents: [],
      freezeHistory: [],
      shareConfig: {
        enabled: false,
        token: `fg-${Math.random().toString(36).slice(2, 10)}`,
        expiresAt: '2027-03-31',
        views: 0,
      },
    };
    setState((prev) => ({
      ...prev,
      learners: [learner, ...prev.learners],
      courses: prev.courses.map((c) =>
        c.id === input.courseId ? { ...c, enrolledCount: c.enrolledCount + 1 } : c,
      ),
      activities: prependActivity(prev, 'learner', 'New learner enrolled', learner.name),
    }));
    pushToast({ title: `${learner.name} enrolled`, tone: 'success' });
    return learner;
  };

  const updateLearner = (id: string, patch: Partial<Learner>) => {
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
    pushToast({ title: 'Learner record updated', tone: 'success' });
  };

  const updateLearnerSkill = (learnerId: string, skill: SkillName, score: number, notes: string) => {
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? {
              ...l,
              skills: l.skills.map((s) =>
                s.skill === skill ? { ...s, score, notes, updatedAt: TODAY_ISO } : s,
              ),
            }
          : l,
      ),
    }));
    pushToast({ title: `${skill} updated to ${score}%`, tone: 'success' });
  };

  const addPracticeTest: AppContextValue['addPracticeTest'] = (learnerId, test) => {
    const pct = (test.score / test.maxScore) * 100;
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? {
              ...l,
              practiceTests: [
                {
                  id: `pt-${Date.now()}`,
                  ...test,
                  status: pct >= 70 ? 'Passed' : 'Needs Review',
                },
                ...l.practiceTests,
              ],
            }
          : l,
      ),
    }));
    pushToast({ title: 'Practice test recorded', tone: 'success' });
  };

  const addLearnerDocument: AppContextValue['addLearnerDocument'] = (learnerId, doc) => {
    const newDoc: LearnerDocument = {
      ...doc,
      id: `ld-${Date.now()}`,
      uploadedAt: TODAY_ISO,
    };
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId ? { ...l, documents: [newDoc, ...l.documents] } : l,
      ),
      activities: prependActivity(prev, 'learner', 'Document uploaded', `${doc.name} (${doc.type})`),
    }));
    pushToast({ title: 'Document added', tone: 'success' });
  };

  const updateLearnerDocumentStatus: AppContextValue['updateLearnerDocumentStatus'] = (
    learnerId,
    docId,
    status,
  ) => {
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? {
              ...l,
              documents: l.documents.map((d) => (d.id === docId ? { ...d, status } : d)),
            }
          : l,
      ),
    }));
    pushToast({ title: `Document marked ${status}`, tone: 'info' });
  };

  const deleteLearnerDocument: AppContextValue['deleteLearnerDocument'] = (learnerId, docId) => {
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? { ...l, documents: l.documents.filter((d) => d.id !== docId) }
          : l,
      ),
    }));
    pushToast({ title: 'Document removed', tone: 'warning' });
  };

  const requestCourseFreeze: AppContextValue['requestCourseFreeze'] = (learnerId, payload) => {
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? {
              ...l,
              courseStatus: 'Freeze Requested',
              freezeHistory: [
                {
                  id: `fr-${Date.now()}`,
                  requestedAt: TODAY_ISO,
                  ...payload,
                  status: 'Pending',
                },
                ...l.freezeHistory,
              ],
            }
          : l,
      ),
      activities: prependActivity(prev, 'freeze', 'Course freeze requested', `${payload.reason}`),
    }));
    pushToast({ title: 'Freeze request submitted', tone: 'info' });
  };

  const decideCourseFreeze: AppContextValue['decideCourseFreeze'] = (learnerId, freezeId, decision, note) => {
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? {
              ...l,
              courseStatus: decision === 'Approved' ? 'Frozen' : 'Active',
              freezeHistory: l.freezeHistory.map((f) =>
                f.id === freezeId ? { ...f, status: decision, decisionNote: note } : f,
              ),
            }
          : l,
      ),
      activities: prependActivity(prev, 'freeze', `Freeze ${decision.toLowerCase()}`, note || 'Decision recorded.'),
    }));
    pushToast({ title: `Freeze request ${decision.toLowerCase()}`, tone: decision === 'Approved' ? 'warning' : 'info' });
  };

  const resumeLearnerCourse = (learnerId: string) => {
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId
          ? {
              ...l,
              courseStatus: 'Active',
              freezeHistory: l.freezeHistory.map((f, idx) =>
                idx === 0 && f.status === 'Approved' ? { ...f, status: 'Resumed' } : f,
              ),
            }
          : l,
      ),
      activities: prependActivity(prev, 'freeze', 'Course resumed', 'Learner returned to Active status.'),
    }));
    pushToast({ title: 'Course resumed', tone: 'success' });
  };

  const updateShareConfig = (learnerId: string, patch: Partial<Learner['shareConfig']>) => {
    setState((prev) => ({
      ...prev,
      learners: prev.learners.map((l) =>
        l.id === learnerId ? { ...l, shareConfig: { ...l.shareConfig, ...patch } } : l,
      ),
    }));
  };

  const addEnquiry: AppContextValue['addEnquiry'] = (input) => {
    const enquiry: Enquiry = {
      ...input,
      id: `enq-${Date.now()}`,
      createdAt: TODAY_ISO,
      followUps: [],
    };
    setState((prev) => ({ ...prev, enquiries: [enquiry, ...prev.enquiries] }));
    pushToast({ title: `Enquiry added for ${enquiry.name}`, tone: 'success' });
    return enquiry;
  };

  const updateEnquiry: AppContextValue['updateEnquiry'] = (id, patch) => {
    setState((prev) => ({
      ...prev,
      enquiries: prev.enquiries.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      activities: prependActivity(prev, 'booking', 'Enquiry updated', `Updated lead record ${id}.`),
    }));
    pushToast({ title: 'Enquiry updated', tone: 'success' });
  };

  const updateEnquiryStatus = (id: string, status: EnquiryStatus, trialDate?: string) => {
    setState((prev) => ({
      ...prev,
      enquiries: prev.enquiries.map((e) =>
        e.id === id ? { ...e, status, ...(trialDate ? { trialDate } : {}) } : e,
      ),
    }));
    pushToast({ title: `Enquiry moved to ${status}`, tone: 'info' });
  };

  const addEnquiryFollowUp: AppContextValue['addEnquiryFollowUp'] = (id, followUp) => {
    setState((prev) => ({
      ...prev,
      enquiries: prev.enquiries.map((e) =>
        e.id === id
          ? {
              ...e,
              ...(followUp.followUpDate ? { followUpDate: followUp.followUpDate } : {}),
              status: e.status === 'New' ? 'Contacted' : e.status,
              followUps: [
                {
                  id: `fu-${Date.now()}`,
                  date: TODAY_ISO,
                  channel: followUp.channel,
                  note: followUp.note,
                  by: ROLE_USERS[prev.role].name,
                },
                ...e.followUps,
              ],
            }
          : e,
      ),
    }));
    pushToast({ title: 'Follow-up logged', tone: 'success' });
  };

  const scheduleEnquiryTrial: AppContextValue['scheduleEnquiryTrial'] = (id, payload) => {
    const enquiry = state.enquiries.find((e) => e.id === id);
    if (!enquiry) return { ok: false, error: 'Enquiry not found.' };
    const [h, m] = payload.trialTime.split(':').map(Number);
    const endTotal = (h || 9) * 60 + (m || 0) + 60;
    const endTime = `${String(Math.floor(endTotal / 60)).padStart(2, '0')}:${String(endTotal % 60).padStart(2, '0')}`;
    const conflict = hasBookingConflict(state.bookings, {
      date: payload.trialDate,
      startTime: payload.trialTime,
      endTime,
      instructorId: payload.instructorId,
      vehicleId: payload.vehicleId,
    });
    if (conflict.hasConflict) {
      return { ok: false, error: conflict.reason ?? 'Selected trial slot has a conflict.' };
    }

    const instructor = state.instructors.find((i) => i.id === payload.instructorId);
    const vehicle = state.vehicles.find((v) => v.id === payload.vehicleId);
    const noteText =
      payload.note?.trim() ||
      `Trial lesson scheduled with ${instructor?.name ?? 'Instructor'} in ${vehicle?.name ?? 'Vehicle'} on ${payload.trialDate} at ${payload.trialTime}.`;

    setState((prev) => ({
      ...prev,
      enquiries: prev.enquiries.map((e) =>
        e.id === id
          ? {
              ...e,
              status: 'Trial Scheduled',
              trialDate: payload.trialDate,
              trialTime: payload.trialTime,
              trialInstructorId: payload.instructorId,
              trialVehicleId: payload.vehicleId,
              followUpDate: payload.trialDate,
              followUps: [
                {
                  id: `fu-${Date.now()}`,
                  date: TODAY_ISO,
                  channel: 'Phone',
                  note: noteText,
                  by: ROLE_USERS[prev.role].name,
                },
                ...e.followUps,
              ],
            }
          : e,
      ),
      activities: prependActivity(
        prev,
        'booking',
        'Trial lesson scheduled',
        `${enquiry.name} · ${payload.trialDate} at ${payload.trialTime}`,
      ),
    }));
    pushToast({ title: `Trial booked for ${enquiry.name}`, tone: 'success' });
    return { ok: true };
  };

  const convertEnquiryToLearner: AppContextValue['convertEnquiryToLearner'] = (
    enquiryId,
    options,
  ) => {
    const enquiry = state.enquiries.find((e) => e.id === enquiryId);
    if (!enquiry) return { ok: false, error: 'Enquiry not found.' };

    const check = canConvertEnquiry(enquiry, state.learners);
    if (!check.allowed) {
      pushToast({ title: 'Duplicate prevented', description: check.reason, tone: 'warning' });
      return {
        ok: false,
        error: check.reason,
        existingLearnerId: check.existingLearnerId,
      };
    }

    const dupPhone = findDuplicatePhoneRecord(enquiry.phone, state.learners);
    if (dupPhone) {
      const msg = `A learner with phone ${dupPhone.phone} already exists (${dupPhone.name}).`;
      pushToast({ title: 'Duplicate prevented', description: msg, tone: 'warning' });
      return { ok: false, error: msg, existingLearnerId: dupPhone.id };
    }

    const course =
      state.courses.find((c) => c.id === (options.courseId || enquiry.interestedCourseId)) ??
      state.courses[0];
    const courseCheck = canEnrollInCourse(course);
    if (!courseCheck.allowed) {
      pushToast({ title: 'Course unavailable', description: courseCheck.reason, tone: 'warning' });
      return { ok: false, error: courseCheck.reason };
    }
    const vehiclePref =
      enquiry.preferredVehicle === 'Manual' ||
      enquiry.preferredVehicle === 'Automatic' ||
      enquiry.preferredVehicle === 'Dual-Control EV'
        ? enquiry.preferredVehicle
        : course.vehicleType === 'Two-Wheeler'
          ? undefined
          : course.vehicleType;

    const learnerId = `l-${Date.now()}`;
    const learnerCode = generateLearnerCode(state.learners);
    const learner: Learner = {
      id: learnerId,
      learnerCode,
      name: enquiry.name,
      email: enquiry.email || `${enquiry.name.toLowerCase().replace(/[^a-z0-9]/g, '.')}@mail.com`,
      phone: enquiry.phone,
      address: enquiry.address?.trim() || 'Address pending update',
      dateOfBirth: options.dateOfBirth || '2004-01-01',
      emergencyContact: options.emergencyContact,
      courseId: course.id,
      agreedCourseFee: course.fee,
      enrolledCourseName: course.name,
      instructorId: options.instructorId,
      vehicleId: options.vehicleId,
      vehiclePreference: vehiclePref,
      pickupLocation: options.pickupLocation?.trim() || enquiry.address?.trim() || 'Main Branch',
      enrollmentDate: TODAY_ISO,
      completedLessons: 0,
      totalLessons: course.totalLessons,
      courseStatus: 'Active',
      skills: [
        'Steering',
        'Braking',
        'Clutch',
        'Gear shifting',
        'Turning',
        'Reverse parking',
        'Hill start',
        'Traffic awareness',
        'Road signs',
      ].map((skill) => ({
        skill: skill as SkillName,
        score: 35,
        notes: 'Baseline evaluation pending first practical lesson.',
        updatedAt: TODAY_ISO,
      })),
      practiceTests: [],
      documents: [],
      licence: {
        licenceNumber: `LL-2026-${Math.floor(10000 + Math.random() * 89999)}`,
        category: course.vehicleType === 'Manual' ? 'LMV Manual' : 'LMV Non-Transport',
        issueDate: TODAY_ISO,
        expiryDate: '2027-06-25',
        testEligible: false,
        rtoResult: 'Not Scheduled',
      },
      freezeHistory: [],
      shareConfig: {
        enabled: false,
        token: `fg-${Math.random().toString(36).slice(2, 10)}`,
        expiresAt: '2027-03-31',
        views: 0,
      },
      notes: `Converted from enquiry (${enquiry.source}). ${enquiry.notes}`.trim(),
      sourceEnquiryId: enquiry.id,
    };

    const initialInvoice: Payment | null =
      options.createInitialInvoice !== false
        ? {
            id: `pay-${Date.now()}`,
            invoiceNumber: `FG-2026-${1053 + state.payments.length}`,
            learnerId,
            courseId: course.id,
            amount: options.initialPaymentAmount ?? course.fee,
            date: TODAY_ISO,
            method: options.initialPaymentMethod ?? 'Card',
            status: options.initialPaymentStatus ?? 'Pending',
            reference: `ENR-${learnerCode}`,
            notes: `Enrollment fee generated from enquiry conversion (${course.code})`,
          }
        : null;

    setState((prev) => ({
      ...prev,
      learners: [learner, ...prev.learners],
      courses: prev.courses.map((c) =>
        c.id === course.id ? { ...c, enrolledCount: c.enrolledCount + 1 } : c,
      ),
      enquiries: prev.enquiries.map((e) =>
        e.id === enquiryId
          ? {
              ...e,
              status: 'Enrolled',
              convertedLearnerId: learnerId,
              interestedCourseId: course.id,
              followUps: [
                {
                  id: `fu-${Date.now() + 1}`,
                  date: TODAY_ISO,
                  channel: 'Phone',
                  note: `Converted to learner ${learnerCode} (${course.name}).`,
                  by: ROLE_USERS[prev.role].name,
                },
                ...e.followUps,
              ],
            }
          : e,
      ),
      payments: initialInvoice ? [initialInvoice, ...prev.payments] : prev.payments,
      activities: prependActivity(
        prev,
        'learner',
        'Enquiry converted to learner',
        `${learner.name} (${learnerCode}) enrolled in ${course.code}`,
      ),
    }));

    pushToast({
      title: `${learner.name} enrolled`,
      description: `Learner ${learnerCode} created and linked to ${course.name}.`,
      tone: 'success',
    });
    return { ok: true, learner };
  };

  const addCourse: AppContextValue['addCourse'] = (course) => {
    const created: Course = {
      ...course,
      id: `c-${Date.now()}`,
      enrolledCount: 0,
      currency: course.currency ?? 'INR',
      pricingType: course.pricingType ?? 'Package',
      feeHistory: [],
    };
    setState((prev) => ({
      ...prev,
      courses: [created, ...prev.courses],
      activities: prependActivity(prev, 'booking', 'Course created', `${created.name} (${created.code})`),
    }));
    pushToast({ title: `Course "${created.name}" created`, tone: 'success' });
    return created;
  };

  const updateCourse: AppContextValue['updateCourse'] = (id, patch, feeChangeNote) => {
    const existing = state.courses.find((c) => c.id === id);
    if (!existing) return;
    const feeChanged = typeof patch.fee === 'number' && patch.fee !== existing.fee;
    const nextHistory = feeChanged
      ? [
          {
            id: `fh-${Date.now()}`,
            previousFee: existing.fee,
            newFee: patch.fee as number,
            changedAt: TODAY_ISO,
            changedBy: ROLE_USERS[state.role].name,
            note: feeChangeNote?.trim() || 'Price updated — existing learner snapshots preserved.',
          },
          ...(existing.feeHistory ?? []),
        ]
      : existing.feeHistory ?? [];

    setState((prev) => ({
      ...prev,
      // Existing learner agreedCourseFee snapshots are intentionally untouched
      courses: prev.courses.map((c) =>
        c.id === id ? { ...c, ...patch, feeHistory: nextHistory } : c,
      ),
      activities: prependActivity(
        prev,
        'booking',
        feeChanged ? 'Course pricing updated' : 'Course updated',
        `${patch.name ?? existing.name}${feeChanged ? ' · existing enrollments preserved' : ''}`,
      ),
    }));
    pushToast({
      title: 'Course updated',
      description: feeChanged ? 'Existing learner fee snapshots remain unchanged.' : undefined,
      tone: 'success',
    });
  };

  const toggleCourseStatus: AppContextValue['toggleCourseStatus'] = (id, status) => {
    const target = state.courses.find((c) => c.id === id);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => (c.id === id ? { ...c, status } : c)),
      activities: prependActivity(prev, 'booking', `Course marked ${status}`, target.name),
    }));
    pushToast({
      title: `${target.name} marked ${status}`,
      description: status === 'Inactive' ? 'New enrollments are now paused for this course.' : 'Course is open for new enrollments.',
      tone: status === 'Active' ? 'success' : 'warning',
    });
  };

  const deleteCourse: AppContextValue['deleteCourse'] = (id) => {
    const target = state.courses.find((c) => c.id === id);
    if (!target) return { ok: false, error: 'Course not found.' };
    const check = canDeleteCourse(id, state.learners);
    if (!check.allowed) {
      pushToast({ title: 'Deletion blocked', description: check.reason, tone: 'warning' });
      return { ok: false, error: check.reason };
    }
    setState((prev) => ({
      ...prev,
      courses: prev.courses.filter((c) => c.id !== id),
      activities: prependActivity(prev, 'booking', 'Course deleted', target.name),
    }));
    pushToast({ title: `Course "${target.name}" deleted`, tone: 'info' });
    return { ok: true };
  };

  const addInstructor: AppContextValue['addInstructor'] = (input) => {
    const instructorCode = input.instructorCode || generateInstructorCode(state.instructors);
    const created: Instructor = {
      ...input,
      id: `i-${Date.now()}`,
      instructorCode,
      qualifications: input.qualifications ?? [],
      workingHours:
        input.workingHours ??
        INITIAL_INSTRUCTORS[0].workingHours.map((w) => ({
          ...w,
          slots: w.enabled ? [{ id: `s-${Date.now()}-${w.day}`, start: w.start, end: w.end }] : [],
        })),
      blockedSlots: [],
    };
    setState((prev) => ({
      ...prev,
      instructors: [created, ...prev.instructors],
      activities: prependActivity(
        prev,
        'learner',
        'Instructor onboarded',
        `${created.name} (${created.instructorCode}) joined as ${created.status}.`,
      ),
    }));
    pushToast({ title: `${created.name} added to instructors`, tone: 'success' });
    return created;
  };

  const updateInstructor: AppContextValue['updateInstructor'] = (id, patch) => {
    setState((prev) => ({
      ...prev,
      instructors: prev.instructors.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }));
    pushToast({ title: 'Instructor profile updated', tone: 'success' });
  };

  const toggleInstructorStatus: AppContextValue['toggleInstructorStatus'] = (id, status) => {
    const target = state.instructors.find((i) => i.id === id);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      instructors: prev.instructors.map((i) => (i.id === id ? { ...i, status } : i)),
      activities: prependActivity(
        prev,
        'learner',
        `Instructor marked ${status}`,
        `${target.name} status updated to ${status}.`,
      ),
    }));
    pushToast({
      title: `${target.name} marked ${status}`,
      description:
        status !== 'Active'
          ? 'New bookings are blocked while historical lessons remain preserved.'
          : 'Instructor can now receive new lesson bookings.',
      tone: status === 'Active' ? 'success' : 'warning',
    });
  };

  const addInstructorQualification: AppContextValue['addInstructorQualification'] = (
    instructorId,
    qual,
  ) => {
    setState((prev) => ({
      ...prev,
      instructors: prev.instructors.map((i) =>
        i.id === instructorId
          ? {
              ...i,
              qualifications: [
                { id: `q-${Date.now()}`, ...qual },
                ...(i.qualifications ?? []),
              ],
            }
          : i,
      ),
    }));
    pushToast({ title: 'Qualification added', tone: 'success' });
  };

  const removeInstructorQualification: AppContextValue['removeInstructorQualification'] = (
    instructorId,
    qualId,
  ) => {
    setState((prev) => ({
      ...prev,
      instructors: prev.instructors.map((i) =>
        i.id === instructorId
          ? {
              ...i,
              qualifications: (i.qualifications ?? []).filter((q) => q.id !== qualId),
            }
          : i,
      ),
    }));
    pushToast({ title: 'Qualification removed', tone: 'info' });
  };

  const updateInstructorHours: AppContextValue['updateInstructorHours'] = (id, workingHours) => {
    const check = validateWeeklyAvailability(workingHours);
    if (!check.valid) {
      pushToast({
        title: 'Availability conflict',
        description: check.errors[0],
        tone: 'danger',
      });
      return { ok: false, error: check.errors[0] };
    }
    const normalized: WeeklyWorkingHours[] = workingHours.map((day) => {
      const slots = day.slots && day.slots.length > 0
        ? [...day.slots].sort((a, b) => a.start.localeCompare(b.start))
        : [{ id: `s-${day.day}`, start: day.start, end: day.end }];
      return {
        ...day,
        start: slots[0]?.start ?? day.start,
        end: slots[slots.length - 1]?.end ?? day.end,
        slots: day.enabled ? slots : slots,
      };
    });
    setState((prev) => ({
      ...prev,
      instructors: prev.instructors.map((i) =>
        i.id === id ? { ...i, workingHours: normalized } : i,
      ),
    }));
    pushToast({ title: 'Availability hours saved', tone: 'success' });
    return { ok: true };
  };

  const addBlockedSlot: AppContextValue['addBlockedSlot'] = (instructorId, slot) => {
    if (slot.endDate && slot.endDate < slot.date) {
      return { ok: false, error: 'End date cannot be before start date.' };
    }
    if (!slot.allDay && slot.endTime <= slot.startTime) {
      return { ok: false, error: 'End time must be after start time.' };
    }
    setState((prev) => ({
      ...prev,
      instructors: prev.instructors.map((i) =>
        i.id === instructorId
          ? { ...i, blockedSlots: [{ id: `blk-${Date.now()}`, ...slot }, ...i.blockedSlots] }
          : i,
      ),
    }));
    pushToast({ title: slot.allDay ? 'Date blocked' : 'Time slot blocked', tone: 'info' });
    return { ok: true };
  };

  const removeBlockedSlot = (instructorId: string, slotId: string) => {
    setState((prev) => ({
      ...prev,
      instructors: prev.instructors.map((i) =>
        i.id === instructorId
          ? { ...i, blockedSlots: i.blockedSlots.filter((b) => b.id !== slotId) }
          : i,
      ),
    }));
    pushToast({ title: 'Blocked period removed', tone: 'info' });
  };

  const updateLeaveStatus: AppContextValue['updateLeaveStatus'] = (
    leaveId,
    status,
    adminNote,
  ) => {
    const leave = state.leaveRequests.find((l) => l.id === leaveId);
    if (!leave) return { ok: false, error: 'Leave request not found.' };
    if (status === 'Approved') {
      const conflicts = findConflictingBookingsForLeave(
        state.bookings,
        leave.instructorId,
        leave.startDate,
        leave.endDate,
      );
      if (conflicts.length > 0) {
        const msg = `Cannot approve leave: ${conflicts.length} active lesson booking(s) overlap ${leave.startDate} to ${leave.endDate}. Reassign or cancel them first.`;
        pushToast({ title: 'Booking conflict detected', description: msg, tone: 'warning' });
        return { ok: false, error: msg, conflicts };
      }
    }
    setState((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.map((l) =>
        l.id === leaveId
          ? {
              ...l,
              status,
              reviewedAt: TODAY_ISO,
              reviewedBy: prev.role === 'owner' ? 'Alex Morgan' : 'Maya Patel',
              adminNote: adminNote ?? l.adminNote,
            }
          : l,
      ),
    }));
    pushToast({
      title: `Leave request ${status}`,
      tone: status === 'Approved' ? 'success' : status === 'Declined' ? 'warning' : 'info',
    });
    return { ok: true };
  };

  const addLeaveRequest: AppContextValue['addLeaveRequest'] = (req) => {
    if (req.endDate < req.startDate) {
      return { ok: false, error: 'End date cannot be earlier than start date.' };
    }
    const conflicts = findConflictingBookingsForLeave(
      state.bookings,
      req.instructorId,
      req.startDate,
      req.endDate,
    );
    setState((prev) => ({
      ...prev,
      leaveRequests: [
        { ...req, id: `lv-${Date.now()}`, status: 'Pending', appliedAt: TODAY_ISO },
        ...prev.leaveRequests,
      ],
    }));
    pushToast({
      title: 'Leave request submitted',
      description:
        conflicts.length > 0
          ? `Note: ${conflicts.length} existing lesson(s) overlap this date range.`
          : 'Submitted for admin approval.',
      tone: conflicts.length > 0 ? 'warning' : 'success',
    });
    return { ok: true, conflicts };
  };

  const addVehicle: AppContextValue['addVehicle'] = (vehicle) => {
    const vehicleCode = vehicle.vehicleCode || generateVehicleCode(state.vehicles);
    const created: Vehicle = {
      ...vehicle,
      id: `v-${Date.now()}`,
      vehicleCode,
      blockedSlots: [],
      documents: vehicle.insuranceExpiry
        ? [
            {
              id: `vd-${Date.now()}`,
              name: 'Comprehensive Fleet Insurance',
              type: 'Insurance',
              documentNumber: vehicle.insuranceNumber,
              expiryDate: vehicle.insuranceExpiry,
              status: 'Valid',
            },
          ]
        : [],
      maintenanceHistory: [],
      breakdownHistory: [],
    };
    setState((prev) => ({
      ...prev,
      vehicles: [created, ...prev.vehicles],
      activities: prependActivity(
        prev,
        'vehicle',
        'Vehicle added to fleet',
        `${created.name} (${created.registrationNumber}) · ${created.vehicleCode}`,
      ),
    }));
    pushToast({ title: `${created.name} added to fleet`, tone: 'success' });
    return created;
  };

  const updateVehicle: AppContextValue['updateVehicle'] = (id, patch) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => (v.id === id ? { ...v, ...patch } : v)),
      activities: prependActivity(
        prev,
        'vehicle',
        'Vehicle updated',
        `${patch.name ?? prev.vehicles.find((v) => v.id === id)?.name ?? 'Vehicle'} details saved.`,
      ),
    }));
    pushToast({ title: 'Vehicle updated', tone: 'success' });
  };

  const updateVehicleStatus = (id: string, status: VehicleStatus) => {
    const target = state.vehicles.find((v) => v.id === id);
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => (v.id === id ? { ...v, status } : v)),
      activities: prependActivity(
        prev,
        'vehicle',
        `Vehicle marked ${status}`,
        target ? `${target.name} (${target.registrationNumber})` : id,
      ),
    }));
    pushToast({
      title: `Vehicle status set to ${status}`,
      description:
        status === 'Maintenance' || status === 'Breakdown' || status === 'Inactive'
          ? 'Vehicle is now blocked from new lesson bookings.'
          : 'Vehicle is eligible for scheduling.',
      tone: status === 'Available' ? 'success' : status === 'Breakdown' ? 'danger' : 'info',
    });
  };

  const deleteVehicle: AppContextValue['deleteVehicle'] = (id) => {
    const target = state.vehicles.find((v) => v.id === id);
    if (!target) return { ok: false, error: 'Vehicle not found.' };
    const check = canDeleteVehicle(target, state.bookings, state.expenses);
    if (!check.allowed) {
      pushToast({ title: 'Deletion blocked', description: check.reason, tone: 'warning' });
      return { ok: false, error: check.reason };
    }
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.filter((v) => v.id !== id),
      activities: prependActivity(prev, 'vehicle', 'Vehicle deleted', `${target.name} (${target.registrationNumber})`),
    }));
    pushToast({ title: `${target.name} removed from fleet`, tone: 'info' });
    return { ok: true };
  };

  const addVehicleDocument: AppContextValue['addVehicleDocument'] = (vehicleId, doc) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId
          ? {
              ...v,
              documents: [{ id: `vd-${Date.now()}`, ...doc }, ...v.documents],
              ...(doc.type === 'Insurance' ? { insuranceExpiry: doc.expiryDate, insuranceNumber: doc.documentNumber ?? v.insuranceNumber } : {}),
              ...(doc.type === 'Fitness Certificate' ? { fitnessCertificateExpiry: doc.expiryDate } : {}),
            }
          : v,
      ),
    }));
    pushToast({ title: 'Vehicle document saved', tone: 'success' });
  };

  const removeVehicleDocument = (vehicleId: string, docId: string) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId ? { ...v, documents: v.documents.filter((d) => d.id !== docId) } : v,
      ),
    }));
    pushToast({ title: 'Document removed', tone: 'info' });
  };

  const addMaintenanceRecord: AppContextValue['addMaintenanceRecord'] = (vehicleId, record) => {
    const recordStatus: MaintenanceStatus = record.status ?? 'Completed';
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId
          ? {
              ...v,
              mileageKm: Math.max(v.mileageKm, record.odometerKm),
              lastServiceDate: recordStatus === 'Completed' ? record.date : v.lastServiceDate,
              lastServiceKm: recordStatus === 'Completed' ? Math.max(v.lastServiceKm, record.odometerKm) : v.lastServiceKm,
              nextServiceDue: record.nextServiceDate || v.nextServiceDue,
              status: recordStatus === 'In Progress' ? 'Maintenance' : v.status,
              maintenanceHistory: [
                { id: `m-${Date.now()}`, ...record, status: recordStatus },
                ...v.maintenanceHistory,
              ],
            }
          : v,
      ),
      expenses:
        record.cost > 0
          ? [
              {
                id: `exp-${Date.now()}`,
                date: record.date,
                category: record.type === 'Breakdown Repair' ? 'Repairs' : 'Maintenance',
                description: `${record.type}: ${record.notes || record.vendor}`,
                vehicleId,
                amount: record.cost,
                paymentMethod: 'Card',
                vendor: record.vendor,
              },
              ...prev.expenses,
            ]
          : prev.expenses,
    }));
    pushToast({
      title: recordStatus === 'Scheduled' ? 'Maintenance scheduled' : 'Maintenance & expense logged',
      tone: 'success',
    });
  };

  const updateMaintenanceStatus: AppContextValue['updateMaintenanceStatus'] = (
    vehicleId,
    maintenanceId,
    status,
  ) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId
          ? {
              ...v,
              maintenanceHistory: v.maintenanceHistory.map((m) =>
                m.id === maintenanceId ? { ...m, status } : m,
              ),
              ...(status === 'Completed' && v.status === 'Maintenance' ? { status: 'Available' } : {}),
              ...(status === 'In Progress' ? { status: 'Maintenance' } : {}),
            }
          : v,
      ),
    }));
    pushToast({ title: `Maintenance marked ${status}`, tone: 'success' });
  };

  const addVehicleBlockedSlot: AppContextValue['addVehicleBlockedSlot'] = (vehicleId, slot) => {
    if (slot.endDate && slot.endDate < slot.date) {
      return { ok: false, error: 'End date cannot be earlier than start date.' };
    }
    if (!slot.allDay && slot.endTime <= slot.startTime) {
      return { ok: false, error: 'End time must be after start time.' };
    }
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId
          ? {
              ...v,
              blockedSlots: [{ id: `vbs-${Date.now()}`, ...slot }, ...(v.blockedSlots ?? [])],
            }
          : v,
      ),
    }));
    pushToast({ title: 'Vehicle slot blocked', tone: 'info' });
    return { ok: true };
  };

  const removeVehicleBlockedSlot = (vehicleId: string, slotId: string) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) =>
        v.id === vehicleId
          ? { ...v, blockedSlots: (v.blockedSlots ?? []).filter((b) => b.id !== slotId) }
          : v,
      ),
    }));
    pushToast({ title: 'Blocked slot removed', tone: 'info' });
  };

  const resolveBreakdown: AppContextValue['resolveBreakdown'] = (
    vehicleId,
    breakdownId,
    payload,
  ) => {
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => {
        if (v.id !== vehicleId) return v;
        return {
          ...v,
          status: payload?.returnToAvailable ? 'Available' : v.status,
          breakdownHistory: v.breakdownHistory.map((b) =>
            b.id === breakdownId
              ? {
                  ...b,
                  resolved: true,
                  maintenanceAction: payload?.maintenanceAction ?? b.maintenanceAction,
                  repairCost: payload?.repairCost ?? b.repairCost,
                }
              : b,
          ),
        };
      }),
    }));
    pushToast({ title: 'Breakdown marked resolved', tone: 'success' });
  };

  const reportBreakdownAndReplace: AppContextValue['reportBreakdownAndReplace'] = ({
    originalVehicleId,
    issue,
    location,
    maintenanceAction,
    repairCost,
    affectedLessonId,
    replacementVehicleId,
  }) => {
    const original = state.vehicles.find((v) => v.id === originalVehicleId);
    const replacement = state.vehicles.find((v) => v.id === replacementVehicleId);
    const nowTime = new Date().toTimeString().slice(0, 5);
    setState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => {
        if (v.id === originalVehicleId) {
          return {
            ...v,
            status: 'Breakdown',
            breakdownHistory: [
              {
                id: `bd-${Date.now()}`,
                date: TODAY_ISO,
                time: nowTime,
                issue,
                location,
                maintenanceAction,
                repairCost,
                affectedLessonId,
                replacementVehicleId,
                resolved: Boolean(replacementVehicleId),
              },
              ...v.breakdownHistory,
            ],
          };
        }
        if (replacementVehicleId && v.id === replacementVehicleId) {
          return { ...v, status: 'Booked' };
        }
        return v;
      }),
      bookings:
        affectedLessonId && replacementVehicleId
          ? prev.bookings.map((b) =>
              b.id === affectedLessonId
                ? { ...b, originalVehicleId, vehicleId: replacementVehicleId }
                : b,
            )
          : prev.bookings,
      activities: prependActivity(
        prev,
        'vehicle',
        replacement ? 'Breakdown & replacement confirmed' : 'Breakdown reported',
        `${original?.name ?? 'Vehicle'}${replacement ? ` → ${replacement.name}` : ''} · ${issue}`,
      ),
      notifications: [
        {
          id: `n-${Date.now()}`,
          category: 'breakdown',
          title: 'Vehicle breakdown alert',
          message: `${original?.name ?? 'Vehicle'} flagged at ${location}.${replacement ? ` Replaced by ${replacement.name}.` : ''}`,
          timestamp: 'Just now',
          read: false,
          link: `/vehicles/${originalVehicleId}`,
        },
        ...prev.notifications,
      ],
    }));
    pushToast({
      title: replacement ? `Lesson moved to ${replacement.name}` : 'Breakdown recorded',
      description: `${original?.name ?? 'Vehicle'} marked as Breakdown.`,
      tone: 'warning',
    });
  };

  const addPayment: AppContextValue['addPayment'] = (input) => {
    const invoiceNumber = `FG-2026-${1053 + state.payments.length}`;
    const payment: Payment = { ...input, id: `pay-${Date.now()}`, invoiceNumber };
    const learner = state.learners.find((l) => l.id === input.learnerId);
    setState((prev) => ({
      ...prev,
      payments: [payment, ...prev.payments],
      activities: prependActivity(
        prev,
        'payment',
        `Payment recorded (${input.status})`,
        `$${input.amount} via ${input.method} · ${learner?.name ?? 'Learner'}`,
      ),
    }));
    pushToast({ title: `Invoice ${invoiceNumber} saved`, tone: 'success' });
    return payment;
  };

  const markPaymentPaid = (id: string) => {
    setState((prev) => ({
      ...prev,
      payments: prev.payments.map((p) => (p.id === id ? { ...p, status: 'Paid' } : p)),
    }));
    pushToast({ title: 'Payment marked as Paid', tone: 'success' });
  };

  const addExpense: AppContextValue['addExpense'] = (input) => {
    const created: Expense = { ...input, id: `exp-${Date.now()}` };
    setState((prev) => ({ ...prev, expenses: [created, ...prev.expenses] }));
    pushToast({ title: `Expense logged ($${input.amount})`, tone: 'success' });
    return created;
  };

  const reviewFraudAlert = (id: string, status: FraudReviewStatus, note?: string) => {
    setState((prev) => ({
      ...prev,
      fraudAlerts: prev.fraudAlerts.map((a) =>
        a.id === id ? { ...a, reviewStatus: status, ...(note ? { reviewNote: note } : {}) } : a,
      ),
      activities: prependActivity(prev, 'fraud', `Alert marked ${status}`, note || `Alert ${id} reviewed.`),
    }));
    pushToast({ title: `Alert updated to ${status}`, tone: 'info' });
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    pushToast({ title: 'All notifications marked read', tone: 'info' });
  };

  const updateSettings = (patch: Partial<SchoolSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
        notifications: patch.notifications
          ? { ...prev.settings.notifications, ...patch.notifications }
          : prev.settings.notifications,
      },
    }));
    pushToast({ title: 'Settings saved', tone: 'success' });
  };

  const sendChatQuery = (query: string) => {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `cm-u-${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: nowTime,
    };
    const reply = generateChatbotReply(query, {
      learners: state.learners,
      courses: state.courses,
      instructors: state.instructors,
      vehicles: state.vehicles,
      payments: state.payments,
      expenses: state.expenses,
      fraudAlerts: state.fraudAlerts,
    });
    const assistantMsg: ChatMessage = {
      id: `cm-a-${Date.now() + 1}`,
      role: 'assistant',
      content: reply.text,
      timestamp: nowTime,
      card: reply.card,
    };
    setState((prev) => ({
      ...prev,
      chatMessages: [...prev.chatMessages, userMsg, assistantMsg],
    }));
  };

  const clearChat = () => {
    setState((prev) => ({ ...prev, chatMessages: INITIAL_CHAT_MESSAGES }));
  };

  return (
    <AppContext.Provider
      value={{
        ...state,
        currentUser,
        toasts,
        quickBookingOpen,
        setQuickBookingOpen,
        pushToast,
        dismissToast,
        setRole,
        login,
        logout,
        resetDemoData,
        addBooking,
        updateBooking,
        cancelBooking,
        rescheduleBooking,
        completeLesson,
        addLearner,
        updateLearner,
        updateLearnerSkill,
        addPracticeTest,
        addLearnerDocument,
        updateLearnerDocumentStatus,
        deleteLearnerDocument,
        requestCourseFreeze,
        decideCourseFreeze,
        resumeLearnerCourse,
        updateShareConfig,
        addEnquiry,
        updateEnquiry,
        updateEnquiryStatus,
        addEnquiryFollowUp,
        scheduleEnquiryTrial,
        convertEnquiryToLearner,
        addCourse,
        updateCourse,
        toggleCourseStatus,
        deleteCourse,
        addInstructor,
        updateInstructor,
        toggleInstructorStatus,
        addInstructorQualification,
        removeInstructorQualification,
        updateInstructorHours,
        addBlockedSlot,
        removeBlockedSlot,
        updateLeaveStatus,
        addLeaveRequest,
        addVehicle,
        updateVehicle,
        updateVehicleStatus,
        deleteVehicle,
        addVehicleDocument,
        removeVehicleDocument,
        addMaintenanceRecord,
        updateMaintenanceStatus,
        addVehicleBlockedSlot,
        removeVehicleBlockedSlot,
        resolveBreakdown,
        reportBreakdownAndReplace,
        addPayment,
        markPaymentPaid,
        addExpense,
        reviewFraudAlert,
        markNotificationRead,
        markAllNotificationsRead,
        updateSettings,
        sendChatQuery,
        clearChat,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
