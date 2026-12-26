export type UserRole = 'owner' | 'staff' | 'instructor' | 'learner';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  avatarUrl?: string;
  phone?: string;
}

export type SkillName =
  | 'Steering'
  | 'Braking'
  | 'Clutch'
  | 'Gear shifting'
  | 'Turning'
  | 'Reverse parking'
  | 'Hill start'
  | 'Traffic awareness'
  | 'Road signs';

export interface SkillScore {
  skill: SkillName;
  score: number; // 0-100
  notes: string;
  updatedAt: string;
}

export interface PracticeTest {
  id: string;
  title: string;
  date: string;
  score: number;
  maxScore: number;
  status: 'Passed' | 'Needs Review';
}

export interface LearnerDocument {
  id: string;
  name: string;
  type: 'ID Proof' | 'Medical Certificate' | 'Learner Licence' | 'Address Proof' | 'Agreement';
  uploadedAt: string;
  status: 'Verified' | 'Pending' | 'Expired';
  fileSize: string;
}

export type CourseStatus = 'Active' | 'Freeze Requested' | 'Frozen' | 'Completed';

export interface FreezeHistoryEntry {
  id: string;
  requestedAt: string;
  startDate: string;
  expectedResumeDate: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Resumed';
  decisionNote?: string;
}

export interface LicenceRecord {
  licenceNumber: string;
  category: string;
  issueDate: string;
  expiryDate: string;
  testEligible: boolean;
  rtoTestDate?: string;
  rtoResult?: 'Pending' | 'Passed' | 'Failed' | 'Not Scheduled';
  rtoCenter?: string;
}

export interface ShareConfig {
  enabled: boolean;
  token: string;
  expiresAt: string;
  views: number;
}

export interface EmergencyContact {
  name: string;
  phone: string;
  relationship: string;
}

export interface Learner {
  id: string;
  learnerCode?: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  dateOfBirth: string;
  emergencyContact?: EmergencyContact;
  avatarUrl?: string;
  courseId: string;
  instructorId: string;
  vehicleId: string;
  vehiclePreference?: TransmissionType;
  pickupLocation?: string;
  enrollmentDate: string;
  completedLessons: number;
  totalLessons: number;
  courseStatus: CourseStatus;
  skills: SkillScore[];
  practiceTests: PracticeTest[];
  documents: LearnerDocument[];
  licence: LicenceRecord;
  freezeHistory: FreezeHistoryEntry[];
  shareConfig: ShareConfig;
  notes: string;
  sourceEnquiryId?: string;
  agreedCourseFee?: number;
  enrolledCourseName?: string;
}

export type EnquiryStatus =
  | 'New'
  | 'Contacted'
  | 'Trial Scheduled'
  | 'Trial Completed'
  | 'Enrolled'
  | 'Lost';

export interface EnquiryFollowUp {
  id: string;
  date: string;
  channel: 'Phone' | 'WhatsApp' | 'Email' | 'Walk-in';
  note: string;
  by: string;
}

export interface Enquiry {
  id: string;
  name: string;
  phone: string;
  email: string;
  address?: string;
  source: 'Website' | 'Referral' | 'Walk-in' | 'Social Media' | 'Phone';
  interestedCourseId: string;
  preferredVehicle?: string;
  preferredTime?: string;
  followUpDate?: string;
  status: EnquiryStatus;
  createdAt: string;
  trialDate?: string;
  trialTime?: string;
  trialInstructorId?: string;
  trialVehicleId?: string;
  trialBookingId?: string;
  convertedLearnerId?: string;
  assignedTo: string;
  notes: string;
  followUps: EnquiryFollowUp[];
}

export type TransmissionType = 'Manual' | 'Automatic' | 'Dual-Control EV';
export type CourseVehicleType = TransmissionType | 'Two-Wheeler';
export type CoursePricingType = 'Package' | 'Per Lesson';
export type CourseLifecycleStatus = 'Active' | 'Inactive' | 'Paused' | 'Archived';

export interface CourseFeeHistoryEntry {
  id: string;
  previousFee: number;
  newFee: number;
  changedAt: string;
  changedBy: string;
  note?: string;
}

export interface Course {
  id: string;
  name: string;
  code: string;
  durationWeeks: number;
  totalLessons: number;
  lessonMinutes: number;
  fee: number;
  pricingType?: CoursePricingType;
  currency?: 'INR' | 'USD';
  vehicleType: CourseVehicleType;
  theoryClasses?: number;
  simulatorSessions?: number;
  licenceAssistance?: boolean;
  pickupAvailable?: boolean;
  status: CourseLifecycleStatus;
  description: string;
  enrolledCount: number;
  feeHistory?: CourseFeeHistoryEntry[];
}

export type InstructorSkill = TransmissionType | 'Two-Wheeler';

export interface AvailabilitySlot {
  id: string;
  start: string; // HH:MM
  end: string; // HH:MM
}

export interface WeeklyWorkingHours {
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
  enabled: boolean;
  start: string; // HH:MM (summary / legacy single-slot start)
  end: string; // HH:MM (summary / legacy single-slot end)
  slots?: AvailabilitySlot[];
}

export interface InstructorQualification {
  id: string;
  title: string;
  authority: string;
  credentialId: string;
  issuedDate: string;
  expiryDate?: string;
  status: 'Verified' | 'Expiring Soon' | 'Pending';
}

export interface BlockedSlotEntry {
  id: string;
  date: string;
  endDate?: string;
  allDay?: boolean;
  startTime: string;
  endTime: string;
  reason: string;
}

export interface LeaveRequest {
  id: string;
  instructorId: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: 'Approved' | 'Pending' | 'Declined';
  appliedAt?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  adminNote?: string;
}

export interface Instructor {
  id: string;
  instructorCode?: string;
  name: string;
  email: string;
  phone: string;
  address?: string;
  dateOfBirth?: string;
  joiningDate?: string;
  shiftLabel?: string;
  emergencyContact?: EmergencyContact;
  avatarUrl?: string;
  experienceYears: number;
  rating: number;
  vehicleSkills: InstructorSkill[];
  licenseId: string;
  qualifications?: InstructorQualification[];
  status: 'Active' | 'On Leave' | 'Inactive';
  assignedVehicleId: string;
  bio: string;
  workingHours: WeeklyWorkingHours[];
  blockedSlots: BlockedSlotEntry[];
}

export type VehicleStatus = 'Available' | 'Booked' | 'Maintenance' | 'Breakdown' | 'Inactive';
export type VehicleCategory = 'Car' | 'Two-Wheeler' | 'Training Dual-Control';
export type VehicleType = 'Sedan' | 'Hatchback' | 'SUV' | 'EV Crossover' | 'Scooter' | 'Motorcycle';
export type MaintenanceStatus = 'Scheduled' | 'In Progress' | 'Completed';

export interface VehicleDocument {
  id: string;
  name: string;
  type: 'Insurance' | 'Registration' | 'Pollution (PUC)' | 'Fitness Certificate' | 'Permit' | 'Other';
  documentNumber?: string;
  expiryDate: string;
  status: 'Valid' | 'Expiring Soon' | 'Expired';
  notes?: string;
}

export interface MaintenanceRecord {
  id: string;
  date: string;
  type: 'Routine Service' | 'Brakes' | 'Tyres' | 'Clutch' | 'Electrical' | 'Breakdown Repair';
  status?: MaintenanceStatus;
  cost: number;
  odometerKm: number;
  vendor: string;
  notes: string;
  nextServiceDate?: string;
}

export interface BreakdownRecord {
  id: string;
  date: string;
  time: string;
  issue: string;
  location: string;
  maintenanceAction?: string;
  repairCost?: number;
  affectedLessonId?: string;
  replacementVehicleId?: string;
  resolved: boolean;
}

export interface Vehicle {
  id: string;
  vehicleCode?: string;
  imageUrl?: string;
  name: string;
  make: string;
  model: string;
  year: number;
  registrationNumber: string;
  vehicleType?: VehicleType;
  vehicleCategory?: VehicleCategory;
  transmission: TransmissionType;
  fuelType: 'Petrol' | 'Hybrid' | 'Electric' | 'Diesel';
  mileageKm: number;
  status: VehicleStatus;
  purchaseDate?: string;
  insuranceNumber?: string;
  insuranceExpiry: string;
  fitnessCertificateExpiry?: string;
  lastServiceDate?: string;
  nextServiceDue: string;
  lastServiceKm: number;
  dualControls: boolean;
  blockedSlots?: BlockedSlotEntry[];
  documents: VehicleDocument[];
  maintenanceHistory: MaintenanceRecord[];
  breakdownHistory: BreakdownRecord[];
}

export type LessonType = 'Driving Lesson' | 'Assessment' | 'Highway Lesson' | 'Theory Class' | 'Mock Test';

export type BookingStatus =
  | 'Scheduled'
  | 'Confirmed'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled'
  | 'Rescheduled'
  | 'No Show';

export interface BookingHistoryEntry {
  id: string;
  action:
    | 'Created'
    | 'Updated'
    | 'Rescheduled'
    | 'Cancelled'
    | 'Completed'
    | 'Vehicle Replaced'
    | 'Confirmed';
  timestamp: string;
  actor: string;
  summary: string;
  previousDate?: string;
  previousStartTime?: string;
  previousEndTime?: string;
  reason?: string;
}

export interface Booking {
  id: string;
  bookingCode?: string;
  learnerId: string;
  courseId?: string;
  instructorId: string;
  vehicleId: string;
  originalVehicleId?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM (24h)
  endTime: string; // HH:MM (24h)
  durationMinutes?: number;
  lessonType: LessonType;
  status: BookingStatus;
  attendance: 'Pending' | 'Present' | 'Absent';
  pickupLocation: string;
  feedback?: string;
  rating?: number;
  skillsPracticed?: SkillName[];
  notes?: string;
  cancellationReason?: string;
  cancelledAt?: string;
  rescheduledCount?: number;
  history?: BookingHistoryEntry[];
}

export type PaymentMethod = 'Cash' | 'Card' | 'UPI';

export interface Payment {
  id: string;
  invoiceNumber: string;
  learnerId: string;
  courseId: string;
  amount: number;
  date: string;
  method: PaymentMethod;
  status: 'Paid' | 'Pending' | 'Refunded';
  reference: string;
  notes?: string;
}

export type ExpenseCategory = 'Fuel' | 'Maintenance' | 'Repairs' | 'Instructor Payments' | 'Insurance' | 'Other';

export interface Expense {
  id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  vehicleId?: string;
  instructorId?: string;
  amount: number;
  paymentMethod: PaymentMethod;
  vendor: string;
}

export type FraudSeverity = 'Low' | 'Medium' | 'High';
export type FraudReviewStatus = 'Pending Review' | 'Valid' | 'Flagged' | 'Resolved';

export interface FraudAlert {
  id: string;
  alertType: string;
  learnerId: string;
  lessonId?: string;
  instructorId?: string;
  severity: FraudSeverity;
  date: string;
  description: string;
  ruleTriggered: string;
  reviewStatus: FraudReviewStatus;
  reviewNote?: string;
}

export interface ActivityItem {
  id: string;
  type: 'booking' | 'payment' | 'vehicle' | 'learner' | 'licence' | 'fraud' | 'freeze';
  title: string;
  detail: string;
  timestamp: string;
  actor: string;
}

export interface NotificationItem {
  id: string;
  category: 'lesson' | 'breakdown' | 'payment' | 'licence' | 'booking' | 'fraud';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  link?: string;
}

export interface SchoolSettings {
  schoolName: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
  timezone: string;
  currency: string;
  defaultLessonMinutes: number;
  maxDailyBookingsPerInstructor: number;
  cancellationWindowHours: number;
  allowOnlineRescheduling: boolean;
  notifications: {
    lessonReminders: boolean;
    vehicleBreakdown: boolean;
    paymentReminders: boolean;
    licenceExpiry: boolean;
    newBooking: boolean;
    fraudAlerts: boolean;
  };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  card?: {
    title: string;
    metrics: { label: string; value: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' }[];
    listItems?: string[];
  };
  error?: boolean;
}
