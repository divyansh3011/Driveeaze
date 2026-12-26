import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addMinutesToTime,
  canConvertEnquiry,
  canDeleteCourse,
  canDeleteVehicle,
  canEnrollInCourse,
  checkCourseVehicleCompatibility,
  checkInstructorVehicleQualification,
  computeCourseEffectiveFee,
  computeLearnerFinance,
  computeLicenceExpiryState,
  computeOverallSkillProgress,
  computeRevenueSummary,
  computeVehicleExpensesSummary,
  findConflictingBookingsForLeave,
  findDuplicatePhoneRecord,
  formatCourseFee,
  generateBookingCode,
  generateInstructorCode,
  generateLearnerCode,
  generateVehicleCode,
  getCompatibleReplacements,
  getCourseEnrollmentBreakdown,
  getFollowUpUrgency,
  getVehicleDocumentAlerts,
  hasAvailabilitySlotOverlap,
  hasBookingConflict,
  isCourseActive,
  isInstructorAvailableForSlot,
  isValidPhone,
  isVehicleAvailableForSlot,
  isVehicleBookable,
  normalizePhone,
  validateComprehensiveBooking,
  validateInstructorBookingAssignment,
  validateVehicleBookingAssignment,
  validateWeeklyAvailability,
} from './domain';
import type {
  Booking,
  Course,
  Expense,
  Instructor,
  Learner,
  LeaveRequest,
  Payment,
  SkillScore,
  Vehicle,
} from '../types';

const sampleBooking: Booking = {
  id: 'b1',
  learnerId: 'l1',
  instructorId: 'i1',
  vehicleId: 'v1',
  date: '2026-12-28',
  startTime: '09:00',
  endTime: '10:30',
  lessonType: 'Driving Lesson',
  status: 'Confirmed',
  attendance: 'Pending',
  pickupLocation: 'Main Branch',
};

test('hasBookingConflict detects instructor overlap', () => {
  const result = hasBookingConflict([sampleBooking], {
    date: '2026-12-28',
    startTime: '10:00',
    endTime: '11:00',
    instructorId: 'i1',
    vehicleId: 'v2',
  });
  assert.equal(result.hasConflict, true);
  assert.match(result.reason ?? '', /Instructor/);
});

test('hasBookingConflict detects vehicle overlap', () => {
  const result = hasBookingConflict([sampleBooking], {
    date: '2026-12-28',
    startTime: '09:30',
    endTime: '10:00',
    instructorId: 'i2',
    vehicleId: 'v1',
  });
  assert.equal(result.hasConflict, true);
  assert.match(result.reason ?? '', /Vehicle/);
});

test('hasBookingConflict allows adjacent non-overlapping slots and ignores cancelled bookings', () => {
  const adjacent = hasBookingConflict([sampleBooking], {
    date: '2026-12-28',
    startTime: '10:30',
    endTime: '11:30',
    instructorId: 'i1',
    vehicleId: 'v1',
  });
  assert.equal(adjacent.hasConflict, false);

  const cancelled: Booking = { ...sampleBooking, status: 'Cancelled' };
  const overlapWithCancelled = hasBookingConflict([cancelled], {
    date: '2026-12-28',
    startTime: '09:00',
    endTime: '10:30',
    instructorId: 'i1',
    vehicleId: 'v1',
  });
  assert.equal(overlapWithCancelled.hasConflict, false);
});

test('computeLicenceExpiryState classifies expired, critical, warning, and valid', () => {
  assert.equal(computeLicenceExpiryState('2026-12-20', '2026-12-25').status, 'expired');
  assert.equal(computeLicenceExpiryState('2026-12-30', '2026-12-25').status, 'critical');
  assert.equal(computeLicenceExpiryState('2027-01-15', '2026-12-25').status, 'warning');
  assert.equal(computeLicenceExpiryState('2027-06-01', '2026-12-25').status, 'valid');
});

test('computeLearnerFinance computes paid, pending, and balance', () => {
  const payments: Payment[] = [
    { id: 'p1', invoiceNumber: 'INV-1', learnerId: 'l1', courseId: 'c1', amount: 400, date: '2026-12-01', method: 'UPI', status: 'Paid', reference: 'REF1' },
    { id: 'p2', invoiceNumber: 'INV-2', learnerId: 'l1', courseId: 'c1', amount: 200, date: '2026-12-10', method: 'Card', status: 'Pending', reference: 'REF2' },
    { id: 'p3', invoiceNumber: 'INV-3', learnerId: 'l1', courseId: 'c1', amount: 100, date: '2026-12-11', method: 'Cash', status: 'Refunded', reference: 'REF3' },
  ];
  const fin = computeLearnerFinance(payments, 'l1', 800);
  assert.equal(fin.paid, 400);
  assert.equal(fin.pending, 200);
  assert.equal(fin.balance, 400);
  assert.equal(fin.status, 'Partial');
});

test('getCompatibleReplacements prioritizes exact transmission match and excludes unavailable vehicles', () => {
  const baseVehicle = (overrides: Partial<Vehicle>): Vehicle => ({
    id: 'v0',
    name: 'Test',
    make: 'Toyota',
    model: 'Corolla',
    year: 2024,
    registrationNumber: 'ABC-123',
    transmission: 'Automatic',
    fuelType: 'Hybrid',
    mileageKm: 10000,
    status: 'Available',
    insuranceExpiry: '2027-05-01',
    nextServiceDue: '2027-02-01',
    lastServiceKm: 8000,
    dualControls: true,
    documents: [],
    maintenanceHistory: [],
    breakdownHistory: [],
    ...overrides,
  });

  const original = baseVehicle({ id: 'v1', transmission: 'Automatic', status: 'Breakdown' });
  const manualAvail = baseVehicle({ id: 'v2', transmission: 'Manual', status: 'Available' });
  const autoAvail = baseVehicle({ id: 'v3', transmission: 'Automatic', status: 'Available' });
  const maint = baseVehicle({ id: 'v4', transmission: 'Automatic', status: 'Maintenance' });

  const candidates = getCompatibleReplacements([original, manualAvail, autoAvail, maint], original);
  assert.equal(candidates.length, 2);
  assert.equal(candidates[0].vehicle.id, 'v3');
  assert.equal(candidates[0].compatibility, 'Exact Match');
  assert.equal(candidates[1].vehicle.id, 'v2');
  assert.equal(candidates[1].compatibility, 'Compatible');
});

test('computeOverallSkillProgress and computeRevenueSummary calculate accurately', () => {
  const skills: SkillScore[] = [
    { skill: 'Steering', score: 80, notes: '', updatedAt: '2026-12-20' },
    { skill: 'Braking', score: 60, notes: '', updatedAt: '2026-12-20' },
  ];
  assert.equal(computeOverallSkillProgress(skills), 70);

  const payments: Payment[] = [
    { id: 'p1', invoiceNumber: 'INV-1', learnerId: 'l1', courseId: 'c1', amount: 1200, date: '2026-12-01', method: 'Card', status: 'Paid', reference: 'R1' },
    { id: 'p2', invoiceNumber: 'INV-2', learnerId: 'l2', courseId: 'c1', amount: 300, date: '2026-12-02', method: 'UPI', status: 'Pending', reference: 'R2' },
  ];
  const expenses: Expense[] = [
    { id: 'e1', date: '2026-12-05', category: 'Fuel', description: 'Fuel refill', amount: 250, paymentMethod: 'Card', vendor: 'Shell' },
  ];
  const rev = computeRevenueSummary(payments, expenses);
  assert.equal(rev.totalRevenue, 1200);
  assert.equal(rev.pendingPayments, 300);
  assert.equal(rev.totalExpenses, 250);
  assert.equal(rev.netProfit, 950);
});

test('normalizePhone and isValidPhone handle formatted numbers', () => {
  assert.equal(normalizePhone('+1 (555) 812-3044'), '15558123044');
  assert.equal(isValidPhone('+1 (555) 812-3044'), true);
  assert.equal(isValidPhone('12345'), false);
});

test('findDuplicatePhoneRecord matches formatted duplicates and respects excludeId', () => {
  const records = [
    { id: 'l-1', name: 'Emily White', phone: '+1 (555) 709-3312' },
    { id: 'l-2', name: 'James Peterson', phone: '+1 (555) 218-6490' },
  ];
  assert.equal(findDuplicatePhoneRecord('1-555-709-3312', records)?.id, 'l-1');
  assert.equal(findDuplicatePhoneRecord('1-555-709-3312', records, 'l-1'), null);
  assert.equal(findDuplicatePhoneRecord('1-555-999-8888', records), null);
});

test('canConvertEnquiry blocks already-converted, Enrolled, and duplicate-phone leads', () => {
  const learners = [
    { id: 'l-1', name: 'Emily White', phone: '+1 (555) 709-3312', sourceEnquiryId: 'enq-99' },
  ];

  // Already converted by ID
  const byId = canConvertEnquiry(
    { id: 'enq-1', phone: '+1 (555) 111-2222', status: 'Enrolled', convertedLearnerId: 'l-1' },
    learners,
  );
  assert.equal(byId.allowed, false);
  assert.equal(byId.existingLearnerId, 'l-1');

  // Linked via sourceEnquiryId
  const bySource = canConvertEnquiry(
    { id: 'enq-99', phone: '+1 (555) 111-2222', status: 'Contacted' },
    learners,
  );
  assert.equal(bySource.allowed, false);

  // Duplicate phone
  const dup = canConvertEnquiry(
    { id: 'enq-2', phone: '15557093312', status: 'Trial Completed' },
    learners,
  );
  assert.equal(dup.allowed, false);
  assert.equal(dup.existingLearnerId, 'l-1');

  // Valid new lead
  const ok = canConvertEnquiry(
    { id: 'enq-3', phone: '+1 (555) 493-1182', status: 'Trial Completed' },
    learners,
  );
  assert.equal(ok.allowed, true);
});

test('generateLearnerCode increments sequentially and getFollowUpUrgency classifies dates', () => {
  assert.equal(
    generateLearnerCode([{ learnerCode: 'LRN-1001' }, { learnerCode: 'LRN-1007' }]),
    'LRN-1008',
  );
  assert.equal(getFollowUpUrgency('2026-12-20', '2026-12-25'), 'overdue');
  assert.equal(getFollowUpUrgency('2026-12-25', '2026-12-25'), 'today');
  assert.equal(getFollowUpUrgency('2026-12-28', '2026-12-25'), 'upcoming');
  assert.equal(getFollowUpUrgency(undefined, '2026-12-25'), 'none');
});

test('formatCourseFee formats INR packages and per-lesson refresher rates', () => {
  assert.equal(formatCourseFee(3500, { currency: 'INR', pricingType: 'Package' }), '₹3,500');
  assert.equal(formatCourseFee(10500, { currency: 'INR', pricingType: 'Package' }), '₹10,500');
  assert.equal(formatCourseFee(700, { currency: 'INR', pricingType: 'Per Lesson' }), '₹700 / lesson');
});

test('canEnrollInCourse blocks inactive, paused, and archived courses', () => {
  assert.equal(isCourseActive({ status: 'Active' }), true);
  assert.equal(canEnrollInCourse({ name: 'Car Learner', status: 'Active' }).allowed, true);
  const blocked = canEnrollInCourse({ name: 'EV Dual-Control', status: 'Inactive' });
  assert.equal(blocked.allowed, false);
  assert.match(blocked.reason ?? '', /Inactive/);
});

test('canDeleteCourse prevents deletion when active or frozen enrollments exist', () => {
  const learners = [
    { courseId: 'c-car', courseStatus: 'Active' as const },
    { courseId: 'c-car', courseStatus: 'Completed' as const },
    { courseId: 'c-ref', courseStatus: 'Completed' as const },
    { courseId: 'c-frz', courseStatus: 'Frozen' as const },
  ];
  assert.deepEqual(getCourseEnrollmentBreakdown('c-car', learners), {
    total: 2,
    active: 1,
    completed: 1,
    frozen: 0,
  });
  assert.equal(canDeleteCourse('c-car', learners).allowed, false);
  assert.equal(canDeleteCourse('c-frz', learners).allowed, false);
  assert.equal(canDeleteCourse('c-ref', learners).allowed, true);
});

test('computeCourseEffectiveFee preserves learner agreed fee snapshot when course price changes', () => {
  const updatedCourse = { fee: 9000 };
  assert.equal(computeCourseEffectiveFee(updatedCourse, { agreedCourseFee: 7500 }), 7500);
  assert.equal(computeCourseEffectiveFee(updatedCourse, {}), 9000);
});

const sampleInstructor: Instructor = {
  id: 'i-test',
  instructorCode: 'INS-1004',
  name: 'Test Coach',
  email: 'coach@firstgear.edu',
  phone: '+91 98765 43210',
  experienceYears: 6,
  rating: 4.8,
  vehicleSkills: ['Automatic', 'Two-Wheeler'],
  licenseId: 'INS-99100',
  status: 'Active',
  assignedVehicleId: 'v-auto',
  bio: 'Certified instructor',
  workingHours: [
    {
      day: 'Monday',
      enabled: true,
      start: '08:00',
      end: '18:00',
      slots: [
        { id: 's1', start: '08:00', end: '12:00' },
        { id: 's2', start: '14:00', end: '18:00' },
      ],
    },
    { day: 'Sunday', enabled: false, start: '09:00', end: '13:00' },
  ],
  blockedSlots: [
    { id: 'b1', date: '2026-12-28', startTime: '09:00', endTime: '10:00', reason: 'Doctor' },
  ],
};

test('generateInstructorCode increments sequentially', () => {
  assert.equal(generateInstructorCode([]), 'INS-1001');
  assert.equal(
    generateInstructorCode([{ instructorCode: 'INS-1002' }, { instructorCode: 'INS-1005' }]),
    'INS-1006',
  );
});

test('hasAvailabilitySlotOverlap and validateWeeklyAvailability reject overlapping shifts', () => {
  const slots = [
    { id: 's1', start: '08:00', end: '12:00' },
    { id: 's2', start: '14:00', end: '18:00' },
  ];
  assert.equal(hasAvailabilitySlotOverlap(slots, { start: '11:30', end: '13:00' }).hasOverlap, true);
  assert.equal(hasAvailabilitySlotOverlap(slots, { start: '12:00', end: '14:00' }).hasOverlap, false);
  const bad = validateWeeklyAvailability([
    {
      day: 'Monday',
      enabled: true,
      start: '08:00',
      end: '18:00',
      slots: [
        { id: 'a', start: '08:00', end: '13:00' },
        { id: 'b', start: '12:30', end: '16:00' },
      ],
    },
  ]);
  assert.equal(bad.valid, false);
  assert.match(bad.errors[0], /overlapping/i);
});

test('isInstructorAvailableForSlot enforces inactive status, leave, shifts, and blocked slots', () => {
  const approvedLeave: LeaveRequest[] = [
    {
      id: 'lv-t',
      instructorId: 'i-test',
      startDate: '2027-01-04',
      endDate: '2027-01-06',
      reason: 'Vacation',
      status: 'Approved',
    },
  ];
  assert.equal(
    isInstructorAvailableForSlot(sampleInstructor, '2026-12-28', '10:00', '11:00', approvedLeave)
      .available,
    true,
  );
  assert.equal(
    isInstructorAvailableForSlot(sampleInstructor, '2026-12-28', '09:30', '10:30', approvedLeave)
      .available,
    false,
  );
  assert.equal(
    isInstructorAvailableForSlot(sampleInstructor, '2026-12-28', '12:30', '13:30', approvedLeave)
      .available,
    false,
  );
  assert.equal(
    isInstructorAvailableForSlot(sampleInstructor, '2027-01-04', '10:00', '11:00', approvedLeave)
      .available,
    false,
  );
  assert.equal(
    isInstructorAvailableForSlot(
      { ...sampleInstructor, status: 'Inactive' },
      '2026-12-28',
      '10:00',
      '11:00',
      approvedLeave,
    ).available,
    false,
  );
});

test('checkInstructorVehicleQualification enforces transmission skills', () => {
  assert.equal(
    checkInstructorVehicleQualification(sampleInstructor, { name: 'Corolla', transmission: 'Automatic' })
      .qualified,
    true,
  );
  assert.equal(
    checkInstructorVehicleQualification(sampleInstructor, { name: 'Civic', transmission: 'Manual' })
      .qualified,
    false,
  );
});

test('findConflictingBookingsForLeave detects upcoming scheduled bookings and ignores cancelled/completed', () => {
  const list: Booking[] = [
    { ...sampleBooking, id: 'b1', instructorId: 'i-test', date: '2026-12-28', status: 'Confirmed' },
    { ...sampleBooking, id: 'b2', instructorId: 'i-test', date: '2026-12-29', status: 'Completed' },
    { ...sampleBooking, id: 'b3', instructorId: 'i-test', date: '2026-12-30', status: 'Cancelled' },
    { ...sampleBooking, id: 'b4', instructorId: 'i-other', date: '2026-12-28', status: 'Confirmed' },
  ];
  const conflicts = findConflictingBookingsForLeave(list, 'i-test', '2026-12-28', '2026-12-30');
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].id, 'b1');
});

test('validateInstructorBookingAssignment rejects mismatched qualification cleanly', () => {
  const manualVehicle = {
    id: 'v-man',
    name: 'Civic',
    transmission: 'Manual',
  } as Vehicle;
  const res = validateInstructorBookingAssignment(
    sampleInstructor,
    manualVehicle,
    {
      date: '2026-12-28',
      startTime: '10:00',
      endTime: '11:00',
      instructorId: 'i-test',
      vehicleId: 'v-man',
    },
    [],
    [],
  );
  assert.equal(res.hasConflict, true);
  assert.match(res.reason ?? '', /not qualified/i);
});

const sampleVehicle = (overrides: Partial<Vehicle> = {}): Vehicle => ({
  id: 'v-test',
  vehicleCode: 'VEH-1001',
  name: 'Toyota Corolla',
  make: 'Toyota',
  model: 'Corolla',
  year: 2024,
  registrationNumber: 'KA 01 AB 1234',
  vehicleType: 'Sedan',
  vehicleCategory: 'Car',
  transmission: 'Automatic',
  fuelType: 'Hybrid',
  mileageKm: 20000,
  status: 'Available',
  insuranceExpiry: '2027-06-01',
  nextServiceDue: '2027-02-01',
  lastServiceKm: 16000,
  dualControls: true,
  blockedSlots: [],
  documents: [],
  maintenanceHistory: [],
  breakdownHistory: [],
  ...overrides,
});

test('generateVehicleCode increments sequentially', () => {
  assert.equal(generateVehicleCode([]), 'VEH-1001');
  assert.equal(
    generateVehicleCode([{ vehicleCode: 'VEH-1002' }, { vehicleCode: 'VEH-1009' }]),
    'VEH-1010',
  );
});

test('isVehicleBookable blocks Maintenance, Breakdown, and Inactive vehicles', () => {
  assert.equal(isVehicleBookable(sampleVehicle({ status: 'Available' })).bookable, true);
  assert.equal(isVehicleBookable(sampleVehicle({ status: 'Booked' })).bookable, true);
  assert.equal(isVehicleBookable(sampleVehicle({ status: 'Maintenance' })).bookable, false);
  assert.equal(isVehicleBookable(sampleVehicle({ status: 'Breakdown' })).bookable, false);
  assert.equal(isVehicleBookable(sampleVehicle({ status: 'Inactive' })).bookable, false);
});

test('getVehicleDocumentAlerts flags expired and expiring-soon documents and deduplicates insurance', () => {
  const v = sampleVehicle({
    insuranceExpiry: '2026-12-20',
    fitnessCertificateExpiry: '2027-01-05',
    documents: [
      { id: 'd1', name: 'Insurance', type: 'Insurance', expiryDate: '2026-12-20', status: 'Expired' },
      { id: 'd2', name: 'PUC', type: 'Pollution (PUC)', expiryDate: '2027-01-10', status: 'Expiring Soon' },
      { id: 'd3', name: 'RC', type: 'Registration', expiryDate: '2028-05-01', status: 'Valid' },
    ],
  });
  const alerts = getVehicleDocumentAlerts(v, '2026-12-25');
  assert.equal(alerts.expired, 1);
  assert.equal(alerts.expiringSoon, 2);
  assert.equal(alerts.total, 3);
});

test('canDeleteVehicle prevents deleting vehicles with bookings, maintenance, breakdowns, or expenses', () => {
  const empty = sampleVehicle({ id: 'v-empty' });
  assert.equal(canDeleteVehicle(empty, [], []).allowed, true);

  const withBooking = canDeleteVehicle(empty, [{ vehicleId: 'v-empty' }], []);
  assert.equal(withBooking.allowed, false);

  const withOriginalSwap = canDeleteVehicle(empty, [{ vehicleId: 'v-other', originalVehicleId: 'v-empty' }], []);
  assert.equal(withOriginalSwap.allowed, false);

  const withExpense = canDeleteVehicle(empty, [], [{ vehicleId: 'v-empty' }]);
  assert.equal(withExpense.allowed, false);

  const withMaint = canDeleteVehicle(
    sampleVehicle({
      id: 'v-m',
      maintenanceHistory: [
        { id: 'm1', date: '2026-12-01', type: 'Routine Service', cost: 200, odometerKm: 10000, vendor: 'City Auto', notes: '' },
      ],
    }),
    [],
    [],
  );
  assert.equal(withMaint.allowed, false);
});

test('computeVehicleExpensesSummary totals expenses accurately by category', () => {
  const v = sampleVehicle({ id: 'v-exp' });
  const expenses: Expense[] = [
    { id: 'e1', date: '2026-12-01', category: 'Fuel', description: 'Refill', vehicleId: 'v-exp', amount: 120, paymentMethod: 'Card', vendor: 'Shell' },
    { id: 'e2', date: '2026-12-02', category: 'Maintenance', description: 'Service', vehicleId: 'v-exp', amount: 240, paymentMethod: 'Card', vendor: 'AutoCare' },
    { id: 'e3', date: '2026-12-03', category: 'Repairs', description: 'Clutch', vehicleId: 'v-exp', amount: 300, paymentMethod: 'UPI', vendor: 'Apex' },
    { id: 'e4', date: '2026-12-04', category: 'Insurance', description: 'Renewal', vehicleId: 'v-exp', amount: 400, paymentMethod: 'Card', vendor: 'AXA' },
    { id: 'e5', date: '2026-12-05', category: 'Fuel', description: 'Other car', vehicleId: 'v-other', amount: 999, paymentMethod: 'Card', vendor: 'BP' },
  ];
  const summary = computeVehicleExpensesSummary(v, expenses);
  assert.equal(summary.total, 1060);
  assert.equal(summary.byCategory.Fuel, 120);
  assert.equal(summary.byCategory.Maintenance, 240);
  assert.equal(summary.byCategory.Repairs, 300);
  assert.equal(summary.byCategory.Insurance, 400);
  assert.equal(summary.entries.length, 4);
});

test('isVehicleAvailableForSlot and validateVehicleBookingAssignment block blocked slots, maintenance, and overlap', () => {
  const vBlocked = sampleVehicle({
    id: 'v-blk',
    blockedSlots: [
      { id: 'bs1', date: '2026-12-28', startTime: '11:00', endTime: '13:00', reason: 'Brake inspection' },
    ],
  });
  assert.equal(isVehicleAvailableForSlot(vBlocked, '2026-12-28', '10:00', '11:00', []).available, true);
  assert.equal(isVehicleAvailableForSlot(vBlocked, '2026-12-28', '11:30', '12:30', []).available, false);

  const maintCheck = validateVehicleBookingAssignment(
    sampleInstructor,
    sampleVehicle({ id: 'v-m', status: 'Maintenance' }),
    { date: '2026-12-28', startTime: '10:00', endTime: '11:00', instructorId: 'i-test', vehicleId: 'v-m' },
    [],
    [],
  );
  assert.equal(maintCheck.hasConflict, true);
  assert.match(maintCheck.reason ?? '', /Maintenance/);

  const breakdownCheck = validateVehicleBookingAssignment(
    sampleInstructor,
    sampleVehicle({ id: 'v-b', status: 'Breakdown' }),
    { date: '2026-12-28', startTime: '10:00', endTime: '11:00', instructorId: 'i-test', vehicleId: 'v-b' },
    [],
    [],
  );
  assert.equal(breakdownCheck.hasConflict, true);
  assert.match(breakdownCheck.reason ?? '', /Breakdown/);
});

test('generateBookingCode and addMinutesToTime compute correctly', () => {
  assert.equal(generateBookingCode([]), 'BKG-1001');
  assert.equal(
    generateBookingCode([{ bookingCode: 'BKG-1004' }, { bookingCode: 'BKG-1018' }]),
    'BKG-1019',
  );
  assert.equal(addMinutesToTime('09:30', 90), '11:00');
  assert.equal(addMinutesToTime('14:15', 45), '15:00');
});

test('hasBookingConflict detects learner overlap when learnerId is provided', () => {
  const result = hasBookingConflict([sampleBooking], {
    date: '2026-12-28',
    startTime: '09:30',
    endTime: '10:00',
    instructorId: 'i2',
    vehicleId: 'v2',
    learnerId: 'l1',
  });
  assert.equal(result.hasConflict, true);
  assert.match(result.reason ?? '', /Learner/);
});

test('checkCourseVehicleCompatibility enforces Two-Wheeler vs Car and transmission matching', () => {
  const autoCourse = { name: 'Car Learner', vehicleType: 'Automatic' as const };
  const twCourse = { name: 'Two-Wheeler', vehicleType: 'Two-Wheeler' as const };
  const scooter = { name: 'Activa', vehicleCategory: 'Two-Wheeler' as const, transmission: 'Automatic' as const };
  const autoCar = { name: 'Corolla', vehicleCategory: 'Car' as const, transmission: 'Automatic' as const };
  const manualCar = { name: 'Mazda 3', vehicleCategory: 'Car' as const, transmission: 'Manual' as const };

  assert.equal(checkCourseVehicleCompatibility(autoCourse, autoCar).compatible, true);
  assert.equal(checkCourseVehicleCompatibility(autoCourse, scooter).compatible, false);
  assert.equal(checkCourseVehicleCompatibility(autoCourse, manualCar).compatible, false);
  assert.equal(checkCourseVehicleCompatibility(twCourse, scooter).compatible, true);
  assert.equal(checkCourseVehicleCompatibility(twCourse, autoCar).compatible, false);
  assert.equal(checkCourseVehicleCompatibility(autoCourse, manualCar, 'Theory Class').compatible, true);
});

test('validateComprehensiveBooking checks active enrollment, leave, vehicle status, compatibility, and overlaps', () => {
  const learner: Learner = {
    id: 'l-ok',
    name: 'Active Learner',
    email: 'a@b.com',
    phone: '9999999999',
    address: 'Main St',
    dateOfBirth: '2000-01-01',
    courseId: 'c-auto',
    instructorId: 'i-test',
    vehicleId: 'v-auto',
    enrollmentDate: '2026-12-01',
    completedLessons: 2,
    totalLessons: 20,
    courseStatus: 'Active',
    skills: [],
    practiceTests: [],
    documents: [],
    licence: {
      licenceNumber: 'LL-1',
      category: 'LMV',
      issueDate: '2026-12-01',
      expiryDate: '2027-06-01',
      testEligible: false,
    },
    freezeHistory: [],
    shareConfig: { enabled: false, token: 't', expiresAt: '2027-01-01', views: 0 },
    notes: '',
  };
  const course: Course = {
    id: 'c-auto',
    name: 'Car Learner',
    code: 'CAR-A',
    durationWeeks: 6,
    totalLessons: 20,
    lessonMinutes: 60,
    fee: 7500,
    vehicleType: 'Automatic',
    status: 'Active',
    description: '',
    enrolledCount: 1,
  };
  const autoVehicle = sampleVehicle({ id: 'v-auto', transmission: 'Automatic', status: 'Available' });

  // Valid booking
  const ok = validateComprehensiveBooking(
    {
      learnerId: 'l-ok',
      courseId: 'c-auto',
      instructorId: 'i-test',
      vehicleId: 'v-auto',
      date: '2026-12-28',
      startTime: '10:30',
      endTime: '11:30',
      lessonType: 'Driving Lesson',
    },
    {
      learners: [learner],
      courses: [course],
      instructors: [sampleInstructor],
      vehicles: [autoVehicle],
      bookings: [],
      leaveRequests: [],
    },
  );
  assert.equal(ok.valid, true);

  // Frozen learner blocked
  const frozenRes = validateComprehensiveBooking(
    {
      learnerId: 'l-ok',
      courseId: 'c-auto',
      instructorId: 'i-test',
      vehicleId: 'v-auto',
      date: '2026-12-28',
      startTime: '10:30',
      endTime: '11:30',
      lessonType: 'Driving Lesson',
    },
    {
      learners: [{ ...learner, courseStatus: 'Frozen' }],
      courses: [course],
      instructors: [sampleInstructor],
      vehicles: [autoVehicle],
      bookings: [],
      leaveRequests: [],
    },
  );
  assert.equal(frozenRes.valid, false);
  assert.match(frozenRes.firstError ?? '', /Frozen/);

  // Learner overlap blocked
  const overlapRes = validateComprehensiveBooking(
    {
      learnerId: 'l-ok',
      courseId: 'c-auto',
      instructorId: 'i-test',
      vehicleId: 'v-auto',
      date: '2026-12-28',
      startTime: '10:30',
      endTime: '11:30',
      lessonType: 'Driving Lesson',
    },
    {
      learners: [learner],
      courses: [course],
      instructors: [sampleInstructor],
      vehicles: [autoVehicle],
      bookings: [
        {
          ...sampleBooking,
          id: 'b-lrn',
          learnerId: 'l-ok',
          instructorId: 'i-other',
          vehicleId: 'v-other',
          date: '2026-12-28',
          startTime: '10:00',
          endTime: '11:00',
        },
      ],
      leaveRequests: [],
    },
  );
  assert.equal(overlapRes.valid, false);
  assert.match(overlapRes.firstError ?? '', /already has a/i);

  // Outside working hours (lunch break 12:00-14:00) blocked
  const shiftRes = validateComprehensiveBooking(
    {
      learnerId: 'l-ok',
      courseId: 'c-auto',
      instructorId: 'i-test',
      vehicleId: 'v-auto',
      date: '2026-12-28',
      startTime: '12:00',
      endTime: '13:00',
      lessonType: 'Driving Lesson',
    },
    {
      learners: [learner],
      courses: [course],
      instructors: [sampleInstructor],
      vehicles: [autoVehicle],
      bookings: [],
      leaveRequests: [],
    },
  );
  assert.equal(shiftRes.valid, false);
  assert.match(shiftRes.firstError ?? '', /outside/i);
});
