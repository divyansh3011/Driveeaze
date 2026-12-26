import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatTime12h } from '../../utils/domain';
import type { Booking, SkillName, WeeklyWorkingHours } from '../../types';
import {
  Button,
  Card,
  InputField,
  Modal,
  PageHeader,
  SelectField,
  StatusLabel,
  Tabs,
  TextareaField,
} from '../../components/common/UI';

export { BookingsPage } from '../bookings/BookingsPage';

/* ---------- Availability Management Page ---------- */
export const AvailabilityPage: React.FC = () => {
  const { instructors, updateInstructorHours, addBlockedSlot, removeBlockedSlot } = useApp();
  const [selectedId, setSelectedId] = useState(instructors[0]?.id ?? '');
  const instructor = instructors.find((i) => i.id === selectedId) ?? instructors[0];
  const [draftHours, setDraftHours] = useState<WeeklyWorkingHours[]>(instructor.workingHours);
  const [blockForm, setBlockForm] = useState({
    date: '2026-12-28',
    startTime: '14:00',
    endTime: '16:00',
    reason: 'Personal appointment',
  });

  const switchInstructor = (id: string) => {
    setSelectedId(id);
    const next = instructors.find((i) => i.id === id);
    if (next) setDraftHours(next.workingHours);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Availability Management"
        subtitle="Configure weekly instructor working hours and block unavailable time slots."
        actions={
          <SelectField
            label=""
            aria-label="Select instructor"
            value={selectedId}
            onChange={(e) => switchInstructor(e.target.value)}
            options={instructors.map((i) => ({ label: i.name, value: i.id }))}
          />
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#29242F]">Weekly Working Hours</h2>
            <Button
              size="sm"
              variant="primary"
              onClick={() => updateInstructorHours(instructor.id, draftHours)}
            >
              Save Hours
            </Button>
          </div>
          <div className="divide-y divide-[#F1ECE2]">
            {draftHours.map((row, idx) => (
              <div key={row.day} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                <label className="flex w-32 items-center gap-2 font-semibold text-[#29242F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={row.enabled}
                    onChange={(e) => {
                      const next = [...draftHours];
                      next[idx] = { ...row, enabled: e.target.checked };
                      setDraftHours(next);
                    }}
                    className="h-4 w-4 accent-[#49365F]"
                  />
                  {row.day}
                </label>
                {row.enabled ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={row.start}
                      onChange={(e) => {
                        const next = [...draftHours];
                        next[idx] = { ...row, start: e.target.value };
                        setDraftHours(next);
                      }}
                      className="h-8 rounded-lg border border-[#EAE5DC] px-2 tabular-nums"
                    />
                    <span className="text-[#77717B]">to</span>
                    <input
                      type="time"
                      value={row.end}
                      onChange={(e) => {
                        const next = [...draftHours];
                        next[idx] = { ...row, end: e.target.value };
                        setDraftHours(next);
                      }}
                      className="h-8 rounded-lg border border-[#EAE5DC] px-2 tabular-nums"
                    />
                  </div>
                ) : (
                  <span className="text-[#77717B]">Day Off</span>
                )}
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#49365F]" />
            <h2 className="font-display text-base font-bold text-[#29242F]">Blocked Time Slots</h2>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addBlockedSlot(instructor.id, blockForm);
            }}
            className="space-y-2.5 rounded-xl bg-[#FAF7ED] p-3"
          >
            <InputField label="Date" type="date" value={blockForm.date} onChange={(e) => setBlockForm({ ...blockForm, date: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <InputField label="Start" type="time" value={blockForm.startTime} onChange={(e) => setBlockForm({ ...blockForm, startTime: e.target.value })} />
              <InputField label="End" type="time" value={blockForm.endTime} onChange={(e) => setBlockForm({ ...blockForm, endTime: e.target.value })} />
            </div>
            <InputField label="Reason" value={blockForm.reason} onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })} />
            <Button type="submit" size="sm" variant="purple" className="w-full">Block Slot</Button>
          </form>

          <div className="space-y-2">
            {instructor.blockedSlots.length === 0 ? (
              <p className="text-xs text-[#77717B]">No manual blocks scheduled.</p>
            ) : (
              instructor.blockedSlots.map((slot) => (
                <div key={slot.id} className="flex items-center justify-between rounded-xl border border-[#EAE5DC] bg-white p-2.5 text-xs">
                  <div>
                    <div className="font-semibold text-[#29242F]">{slot.date}</div>
                    <div className="text-[#77717B] tabular-nums">{slot.startTime}–{slot.endTime} · {slot.reason}</div>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove blocked slot"
                    onClick={() => removeBlockedSlot(instructor.id, slot.id)}
                    className="text-[#9C3B36] hover:bg-[#FAE2E0] p-1.5 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

/* ---------- Lessons Management Page ---------- */
export const LessonsPage: React.FC = () => {
  const { bookings, learners, instructors, vehicles, completeLesson, cancelBooking } = useApp();
  const [tab, setTab] = useState<'upcoming' | 'completed' | 'cancelled'>('upcoming');
  const [completing, setCompleting] = useState<Booking | null>(null);
  const [feedback, setFeedback] = useState('');
  const [rating, setRating] = useState(5);
  const [attendance, setAttendance] = useState<'Present' | 'Absent'>('Present');

  const filtered = useMemo(() => {
    if (tab === 'upcoming') return bookings.filter((b) => b.status === 'Scheduled' || b.status === 'Confirmed' || b.status === 'In Progress');
    if (tab === 'completed') return bookings.filter((b) => b.status === 'Completed');
    return bookings.filter((b) => b.status === 'Cancelled' || b.status === 'No Show');
  }, [bookings, tab]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Lessons"
        subtitle="Track attendance, instructor feedback, and completion status."
      />

      <Tabs
        active={tab}
        onChange={(id) => setTab(id as typeof tab)}
        tabs={[
          { id: 'upcoming', label: 'Upcoming', count: bookings.filter((b) => b.status === 'Scheduled' || b.status === 'Confirmed').length },
          { id: 'completed', label: 'Completed', count: bookings.filter((b) => b.status === 'Completed').length },
          { id: 'cancelled', label: 'Cancelled', count: bookings.filter((b) => b.status === 'Cancelled').length },
        ]}
      />

      <div className="space-y-3">
        {filtered.map((b) => {
          const learner = learners.find((l) => l.id === b.learnerId);
          const inst = instructors.find((i) => i.id === b.instructorId);
          const veh = vehicles.find((v) => v.id === b.vehicleId);
          return (
            <Card key={b.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F2EEF7] text-[#49365F]">
                  <Calendar className="h-4 w-4" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-bold text-[#29242F]">
                      {b.lessonType} — {learner?.name}
                    </span>
                    <StatusLabel label={b.status} tone={b.status === 'Completed' ? 'success' : b.status === 'Cancelled' ? 'danger' : 'info'} />
                  </div>
                  <p className="text-xs text-[#77717B] mt-0.5 tabular-nums">
                    {b.date} · {formatTime12h(b.startTime)}–{formatTime12h(b.endTime)} · {inst?.name} · {veh?.name}
                  </p>
                  {b.feedback && <p className="mt-1 text-xs text-[#4B4552]">Feedback: {b.feedback}</p>}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {tab === 'upcoming' && (
                  <>
                    <Button size="sm" variant="primary" onClick={() => setCompleting(b)}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => cancelBooking(b.id)}>
                      Cancel
                    </Button>
                  </>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Modal open={Boolean(completing)} onClose={() => setCompleting(null)} title="Record Lesson Completion">
        <div className="space-y-4">
          <SelectField
            label="Attendance"
            value={attendance}
            onChange={(e) => setAttendance(e.target.value as 'Present' | 'Absent')}
            options={[{ label: 'Present', value: 'Present' }, { label: 'Absent', value: 'Absent' }]}
          />
          <SelectField
            label="Session Rating"
            value={String(rating)}
            onChange={(e) => setRating(Number(e.target.value))}
            options={[5, 4, 3, 2, 1].map((n) => ({ label: `${n} / 5`, value: String(n) }))}
          />
          <TextareaField
            label="Instructor Feedback"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Notes on steering, braking, and traffic judgment..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCompleting(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!completing) return;
                completeLesson(completing.id, {
                  attendance,
                  rating,
                  feedback: feedback || 'Session completed successfully.',
                  skillsPracticed: ['Steering', 'Traffic awareness'] as SkillName[],
                });
                setCompleting(null);
                setFeedback('');
              }}
            >
              Save Lesson
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
