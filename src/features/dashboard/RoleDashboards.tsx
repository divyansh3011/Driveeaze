import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Car,
  CheckCircle2,
  CreditCard,
  FileBadge2,
  Phone,
  Plus,
  Share2,
  Snowflake,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TODAY_ISO } from '../../services/mockData';
import {
  computeLearnerFinance,
  computeLicenceExpiryState,
  computeOverallSkillProgress,
  formatCurrency,
  formatTime12h,
} from '../../utils/domain';
import { Avatar, Button, Card, Modal, ProgressRing, StatCard, StatusLabel, TextareaField } from '../../components/common/UI';
import type { SkillName } from '../../types';

/* ---------- Staff Dashboard ---------- */
export const StaffDashboard: React.FC = () => {
  const { enquiries, learners, bookings, payments, setQuickBookingOpen } = useApp();
  const navigate = useNavigate();

  const openEnquiries = enquiries.filter((e) => e.status === 'New' || e.status === 'Contacted' || e.status === 'Trial Scheduled');
  const todayLessons = bookings.filter((b) => b.date === TODAY_ISO && b.status !== 'Cancelled');
  const pendingInvoices = payments.filter((p) => p.status === 'Pending');

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <StatCard label="Open Enquiries" value={openEnquiries.length} icon={<UserPlus className="h-4 w-4" />} delta="Follow-ups due" deltaTone="warning" />
        <StatCard label="Today's Lessons" value={todayLessons.length} icon={<Calendar className="h-4 w-4" />} delta="Dec 25 schedule" accentBg="bg-[#DFECF6]" accentColor="text-[#2C5B7D]" />
        <StatCard label="Registered Learners" value={learners.length} icon={<CheckCircle2 className="h-4 w-4" />} accentBg="bg-[#DFF2EB]" accentColor="text-[#22664E]" />
        <StatCard label="Pending Receipts" value={pendingInvoices.length} icon={<CreditCard className="h-4 w-4" />} accentBg="bg-[#FCECD2]" accentColor="text-[#8F5B0F]" />
      </div>

      <div className="flex flex-wrap gap-2.5">
        <Button variant="primary" onClick={() => setQuickBookingOpen(true)}>
          <Plus className="h-4 w-4" /> New Booking
        </Button>
        <Button variant="purple" onClick={() => navigate('/enquiries')}>Manage Enquiries</Button>
        <Button variant="secondary" onClick={() => navigate('/learners')}>Register Learner</Button>
        <Button variant="secondary" onClick={() => navigate('/payments')}>Record Payment</Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-bold text-[#29242F]">Enquiry Follow-Ups</h2>
            <button type="button" onClick={() => navigate('/enquiries')} className="text-xs font-semibold text-[#49365F] hover:underline cursor-pointer">
              Open Pipeline
            </button>
          </div>
          <div className="space-y-2.5">
            {openEnquiries.map((e) => (
              <div key={e.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF7ED] p-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#29242F] truncate">{e.name}</div>
                  <div className="flex items-center gap-2 text-xs text-[#77717B]">
                    <Phone className="h-3 w-3" /> {e.phone} · {e.source}
                  </div>
                </div>
                <StatusLabel label={e.status} tone={e.status === 'Trial Scheduled' ? 'success' : 'warning'} />
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-bold text-[#29242F]">Today&apos;s Front Desk Schedule</h2>
            <button type="button" onClick={() => navigate('/bookings')} className="text-xs font-semibold text-[#49365F] hover:underline cursor-pointer">
              Full Calendar
            </button>
          </div>
          <div className="space-y-2.5">
            {todayLessons.map((b) => {
              const l = learners.find((x) => x.id === b.learnerId);
              return (
                <div key={b.id} className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF7ED] p-3">
                  <div>
                    <div className="text-sm font-semibold text-[#29242F]">{l?.name} — {b.lessonType}</div>
                    <div className="text-xs text-[#77717B] tabular-nums">
                      {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)} · {b.pickupLocation}
                    </div>
                  </div>
                  <StatusLabel label={b.status} tone="info" />
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
};

/* ---------- Instructor Dashboard (Mobile-first quick actions) ---------- */
export const InstructorDashboard: React.FC = () => {
  const { currentUser, bookings, learners, vehicles, completeLesson } = useApp();
  const navigate = useNavigate();
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [rating, setRating] = useState(5);
  const [selectedSkills, setSelectedSkills] = useState<SkillName[]>(['Steering', 'Traffic awareness']);

  const myLessons = useMemo(
    () =>
      bookings
        .filter((b) => b.instructorId === currentUser.id && b.status !== 'Cancelled')
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [bookings, currentUser.id],
  );

  const todayLessons = myLessons.filter((b) => b.date === TODAY_ISO);
  const upcoming = myLessons.filter((b) => b.date > TODAY_ISO);
  const activeVehicle = vehicles.find((v) => v.id === 'v-corolla');

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <StatCard label="Today's Sessions" value={todayLessons.length} icon={<Calendar className="h-4 w-4" />} accentBg="bg-[#DFECF6]" accentColor="text-[#2C5B7D]" />
        <StatCard label="Upcoming Lessons" value={upcoming.length} icon={<CheckCircle2 className="h-4 w-4" />} accentBg="bg-[#DFF2EB]" accentColor="text-[#22664E]" />
        <StatCard label="Assigned Vehicle" value={1} format={() => activeVehicle?.name ?? 'Corolla'} icon={<Car className="h-4 w-4" />} delta={activeVehicle?.registrationNumber} deltaTone="neutral" />
      </div>

      <Card>
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-lg font-bold text-[#29242F]">Today&apos;s Dispatch</h2>
          <Button variant="danger" size="sm" onClick={() => navigate('/vehicles/replace')}>
            <AlertTriangle className="h-3.5 w-3.5" /> Report Breakdown
          </Button>
        </div>
        <div className="space-y-3">
          {todayLessons.map((b) => {
            const learner = learners.find((l) => l.id === b.learnerId);
            const vehicle = vehicles.find((v) => v.id === b.vehicleId);
            return (
              <div key={b.id} className="rounded-2xl border border-[#EAE5DC] bg-[#FAF7ED] p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar src={learner?.avatarUrl} name={learner?.name ?? 'Learner'} size="md" />
                    <div>
                      <div className="text-sm font-bold text-[#29242F]">{learner?.name}</div>
                      <div className="text-xs text-[#77717B] tabular-nums">
                        {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)} · {b.lessonType}
                      </div>
                    </div>
                  </div>
                  <StatusLabel label={b.status} tone={b.status === 'Completed' ? 'success' : 'info'} />
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-[#5B5560]">
                  <span>Pickup: {b.pickupLocation}</span>
                  <span>·</span>
                  <span>Car: {vehicle?.name} ({vehicle?.registrationNumber})</span>
                </div>
                {b.status !== 'Completed' && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1 sm:flex-none min-h-[40px]"
                      onClick={() => setCompletingId(b.id)}
                    >
                      <CheckCircle2 className="h-4 w-4" /> Complete & Log Progress
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="min-h-[40px]"
                      onClick={() => navigate(`/learners/${b.learnerId}`)}
                    >
                      Learner Info
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Modal open={Boolean(completingId)} onClose={() => setCompletingId(null)} title="Complete Lesson & Log Feedback">
        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-[#29242F]">Skills practiced (+3% bonus)</label>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(['Steering', 'Braking', 'Turning', 'Reverse parking', 'Hill start', 'Traffic awareness'] as SkillName[]).map((sk) => {
                const active = selectedSkills.includes(sk);
                return (
                  <button
                    key={sk}
                    type="button"
                    onClick={() =>
                      setSelectedSkills((prev) =>
                        prev.includes(sk) ? prev.filter((s) => s !== sk) : [...prev, sk],
                      )
                    }
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                      active ? 'bg-[#49365F] text-white' : 'bg-white border border-[#EAE5DC] text-[#5B5560]'
                    }`}
                  >
                    {sk}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-[#29242F]">Session Rating (1–5)</label>
            <div className="mt-1.5 flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className={`h-9 w-9 rounded-xl text-xs font-bold cursor-pointer ${
                    rating === n ? 'bg-[#E8B94F] text-[#29242F]' : 'bg-white border border-[#EAE5DC]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <TextareaField
            label="Instructor Feedback"
            placeholder="Summarize strengths and next lesson focus..."
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCompletingId(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!completingId) return;
                completeLesson(completingId, {
                  attendance: 'Present',
                  rating,
                  feedback: feedback || 'Great focus and smooth control.',
                  skillsPracticed: selectedSkills,
                });
                setCompletingId(null);
                setFeedback('');
              }}
            >
              Save Completion
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

/* ---------- Learner Dashboard ---------- */
export const LearnerDashboard: React.FC = () => {
  const { learners, courses, instructors, vehicles, bookings, payments } = useApp();
  const navigate = useNavigate();
  const learner = learners[0]; // Emily White demo learner
  const course = courses.find((c) => c.id === learner.courseId);
  const instructor = instructors.find((i) => i.id === learner.instructorId);
  const vehicle = vehicles.find((v) => v.id === learner.vehicleId);
  const nextLesson = bookings.find(
    (b) => b.learnerId === learner.id && b.date >= TODAY_ISO && b.status !== 'Cancelled' && b.status !== 'Completed',
  );
  const overall = computeOverallSkillProgress(learner.skills);
  const fin = computeLearnerFinance(payments, learner.id, course?.fee ?? 0);
  const licenceState = computeLicenceExpiryState(learner.licence.expiryDate);

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 bg-white flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#705987]">Enrolled Course</p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#29242F]">{course?.name}</h2>
              <p className="text-xs text-[#77717B] mt-1">
                {learner.completedLessons} of {learner.totalLessons} lessons completed · {course?.vehicleType}
              </p>
            </div>
            <ProgressRing value={overall} size={74} strokeWidth={7} color="#3D9877" />
          </div>

          <div className="h-2.5 overflow-hidden rounded-full bg-[#ECE7DA]">
            <div
              className="h-full rounded-full bg-[#49365F]"
              style={{ width: `${Math.round((learner.completedLessons / learner.totalLessons) * 100)}%` }}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={() => navigate('/logbook')}>
              <BookOpen className="h-4 w-4" /> Digital Logbook
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/sharing')}>
              <Share2 className="h-4 w-4" /> Share Progress
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/progress')}>
              <Snowflake className="h-4 w-4" /> Course Freeze
            </Button>
          </div>
        </Card>

        <Card className="space-y-3 bg-[#FFFDF7]">
          <div className="text-xs font-semibold text-[#77717B]">Upcoming Lesson</div>
          {nextLesson ? (
            <>
              <div className="font-display text-lg font-bold text-[#29242F]">{nextLesson.lessonType}</div>
              <div className="text-xs text-[#5B5560] tabular-nums">
                {nextLesson.date} · {formatTime12h(nextLesson.startTime)}–{formatTime12h(nextLesson.endTime)}
              </div>
              <div className="text-xs text-[#77717B]">Pickup: {nextLesson.pickupLocation}</div>
              <StatusLabel label={nextLesson.status} tone="info" />
            </>
          ) : (
            <p className="text-xs text-[#77717B]">No upcoming lessons scheduled yet.</p>
          )}
          <div className="border-t border-[#EAE5DC] pt-3 flex items-center gap-3">
            <Avatar src={instructor?.avatarUrl} name={instructor?.name ?? 'Instructor'} size="sm" />
            <div className="text-xs">
              <div className="font-semibold text-[#29242F]">{instructor?.name}</div>
              <div className="text-[#77717B]">{vehicle?.name} ({vehicle?.registrationNumber})</div>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#77717B]">Payment Status</span>
            <CreditCard className="h-4 w-4 text-[#705987]" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums text-[#29242F]">
            {formatCurrency(fin.balance)}
          </div>
          <p className="text-xs text-[#77717B] mt-1">Remaining of {formatCurrency(fin.totalFee)}</p>
          <div className="mt-3">
            <StatusLabel label={fin.status} tone={fin.status === 'Paid' ? 'success' : 'warning'} />
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#77717B]">Learner Licence</span>
            <FileBadge2 className="h-4 w-4 text-[#705987]" />
          </div>
          <div className="mt-2 font-display text-base font-bold tabular-nums text-[#29242F]">
            {learner.licence.licenceNumber}
          </div>
          <p className="text-xs text-[#77717B] mt-1">RTO Test: {learner.licence.rtoTestDate ?? 'Not scheduled'}</p>
          <div className="mt-3">
            <StatusLabel
              label={licenceState.label}
              tone={licenceState.status === 'valid' ? 'success' : 'warning'}
            />
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#77717B]">Practice Tests</span>
            <CheckCircle2 className="h-4 w-4 text-[#3D9877]" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums text-[#29242F]">
            {learner.practiceTests.length}
          </div>
          <p className="text-xs text-[#77717B] mt-1">
            Latest: {learner.practiceTests[0]?.score}/{learner.practiceTests[0]?.maxScore} ({learner.practiceTests[0]?.status})
          </p>
        </Card>
      </div>
    </div>
  );
};
