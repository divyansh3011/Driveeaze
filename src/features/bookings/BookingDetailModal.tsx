import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  GraduationCap,
  History,
  MapPin,
  Pencil,
  User,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  addMinutesToTime,
  formatShortDate,
  formatTime12h,
  getBookingDurationMinutes,
  getBookingStatusTone,
} from '../../utils/domain';
import type { Booking } from '../../types';
import { Button, Modal, StatusLabel, TextareaField } from '../../components/common/UI';
import { DURATION_OPTIONS } from './bookingShared';

export const BookingDetailModal: React.FC<{
  booking: Booking | null;
  onClose: () => void;
  onEdit: (booking: Booking) => void;
}> = ({ booking, onClose, onEdit }) => {
  const {
    learners,
    courses,
    instructors,
    vehicles,
    rescheduleBooking,
    cancelBooking,
    completeLesson,
  } = useApp();

  const [mode, setMode] = useState<'view' | 'reschedule' | 'cancel'>('view');
  const [resDate, setResDate] = useState('');
  const [resStart, setResStart] = useState('');
  const [resDuration, setResDuration] = useState(60);
  const [resReason, setResReason] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!booking) return;
    setMode('view');
    setResDate(booking.date);
    setResStart(booking.startTime);
    setResDuration(
      booking.durationMinutes ?? getBookingDurationMinutes(booking.startTime, booking.endTime) ?? 60,
    );
    setResReason('');
    setCancelReason('');
    setActionError(null);
  }, [booking]);

  if (!booking) return null;

  const learner = learners.find((l) => l.id === booking.learnerId);
  const course = courses.find((c) => c.id === (booking.courseId ?? learner?.courseId));
  const instructor = instructors.find((i) => i.id === booking.instructorId);
  const vehicle = vehicles.find((v) => v.id === booking.vehicleId);
  const isFinalized = booking.status === 'Completed' || booking.status === 'Cancelled';
  const durationMin =
    booking.durationMinutes ?? getBookingDurationMinutes(booking.startTime, booking.endTime);

  const handleConfirmReschedule = () => {
    setActionError(null);
    const endTime = addMinutesToTime(resStart, resDuration);
    const res = rescheduleBooking(booking.id, {
      date: resDate,
      startTime: resStart,
      endTime,
      reason: resReason.trim() || 'Rescheduled from booking details.',
    });
    if (!res.ok) {
      setActionError(res.error ?? 'Could not reschedule lesson.');
      return;
    }
    setMode('view');
    onClose();
  };

  const handleConfirmCancel = () => {
    if (!cancelReason.trim() || cancelReason.trim().length < 4) {
      setActionError('Please enter a brief cancellation reason (at least 4 characters).');
      return;
    }
    cancelBooking(booking.id, cancelReason.trim());
    setMode('view');
    onClose();
  };

  return (
    <Modal
      open={Boolean(booking)}
      onClose={onClose}
      title={`${booking.lessonType}${booking.bookingCode ? ` · ${booking.bookingCode}` : ''}`}
      subtitle={`${formatShortDate(booking.date)} · ${formatTime12h(booking.startTime)} – ${formatTime12h(booking.endTime)} (${durationMin} min)`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusLabel label={booking.status} tone={getBookingStatusTone(booking.status)} />
            {booking.originalVehicleId && <StatusLabel label="Vehicle Replaced" tone="warning" />}
            {(booking.rescheduledCount ?? 0) > 0 && (
              <StatusLabel
                label={`Moved ${booking.rescheduledCount}×`}
                tone="purple"
              />
            )}
          </div>
          {booking.bookingCode && (
            <span className="font-mono text-xs text-[#77717B]">{booking.bookingCode}</span>
          )}
        </div>

        {/* Detail Grid */}
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#EAE5DC] bg-white p-4 sm:grid-cols-2">
          <div className="flex items-start gap-2.5 text-xs">
            <User className="mt-0.5 h-4 w-4 shrink-0 text-[#705987]" />
            <div>
              <div className="text-[#77717B]">Learner</div>
              <div className="font-semibold text-[#29242F]">{learner?.name ?? '—'}</div>
              {learner?.phone && <div className="text-[11px] text-[#77717B]">{learner.phone}</div>}
            </div>
          </div>
          <div className="flex items-start gap-2.5 text-xs">
            <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-[#E7A943]" />
            <div>
              <div className="text-[#77717B]">Course</div>
              <div className="font-semibold text-[#29242F]">{course?.name ?? 'Standard Course'}</div>
              <div className="text-[11px] text-[#77717B]">{learner?.courseStatus ?? 'Active'}</div>
            </div>
          </div>
          <div className="flex items-start gap-2.5 text-xs">
            <User className="mt-0.5 h-4 w-4 shrink-0 text-[#3D9877]" />
            <div>
              <div className="text-[#77717B]">Instructor</div>
              <div className="font-semibold text-[#29242F]">{instructor?.name ?? '—'}</div>
              <div className="text-[11px] text-[#77717B]">{instructor?.vehicleSkills.join(' · ')}</div>
            </div>
          </div>
          <div className="flex items-start gap-2.5 text-xs">
            <Car className="mt-0.5 h-4 w-4 shrink-0 text-[#5D91B7]" />
            <div>
              <div className="text-[#77717B]">Vehicle</div>
              <div className="font-semibold text-[#29242F]">{vehicle?.name ?? '—'}</div>
              <div className="text-[11px] text-[#77717B]">
                {vehicle?.registrationNumber} · {vehicle?.transmission}
              </div>
            </div>
          </div>
          <div className="flex items-start gap-2.5 text-xs sm:col-span-2 border-t border-[#F1ECE2] pt-3">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#49365F]" />
            <div>
              <div className="text-[#77717B]">Pickup Location</div>
              <div className="font-semibold text-[#29242F]">{booking.pickupLocation}</div>
            </div>
          </div>
        </div>

        {booking.notes && (
          <div className="rounded-xl border border-[#EAE5DC] bg-white p-3 text-xs text-[#4B4552]">
            <span className="font-semibold text-[#29242F]">Session notes: </span>
            {booking.notes}
          </div>
        )}

        {booking.status === 'Cancelled' && booking.cancellationReason && (
          <div className="flex items-start gap-2 rounded-xl border border-[#EBBFBB] bg-[#FAE2E0]/70 p-3 text-xs text-[#8C2F2A]">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-bold">Cancellation Reason</div>
              <p className="mt-0.5">{booking.cancellationReason}</p>
              {booking.cancelledAt && (
                <p className="mt-0.5 text-[11px] opacity-80">Cancelled at {booking.cancelledAt}</p>
              )}
            </div>
          </div>
        )}

        {actionError && (
          <div
            className="flex items-start gap-2 rounded-xl border border-[#D66B65]/40 bg-[#FAE2E0] p-3 text-xs font-medium text-[#8C2F2A]"
            role="alert"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Reschedule Inline Panel */}
        {mode === 'reschedule' && (
          <div className="space-y-3 rounded-2xl border border-[#D7CFC1] bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#29242F]">
              <Clock className="h-4 w-4 text-[#49365F]" />
              Reschedule Lesson
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="bk-res-date" className="text-[11px] font-semibold text-[#5B5560]">
                  New Date
                </label>
                <input
                  id="bk-res-date"
                  type="date"
                  value={resDate}
                  onChange={(e) => {
                    setResDate(e.target.value);
                    setActionError(null);
                  }}
                  className="h-9 rounded-xl border border-[#EAE5DC] px-2.5 text-xs focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="bk-res-start" className="text-[11px] font-semibold text-[#5B5560]">
                  New Start Time
                </label>
                <input
                  id="bk-res-start"
                  type="time"
                  value={resStart}
                  onChange={(e) => {
                    setResStart(e.target.value);
                    setActionError(null);
                  }}
                  className="h-9 rounded-xl border border-[#EAE5DC] px-2.5 text-xs focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="bk-res-dur" className="text-[11px] font-semibold text-[#5B5560]">
                  Duration
                </label>
                <select
                  id="bk-res-dur"
                  value={resDuration}
                  onChange={(e) => setResDuration(Number(e.target.value))}
                  className="h-9 rounded-xl border border-[#EAE5DC] px-2.5 text-xs focus:border-[#49365F] focus:outline-none focus:ring-2 focus:ring-[#49365F]/15"
                >
                  {DURATION_OPTIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label} (ends {formatTime12h(addMinutesToTime(resStart, d.value))})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <TextareaField
              label="Reason for rescheduling (Optional)"
              placeholder="e.g. Learner requested afternoon slot..."
              value={resReason}
              onChange={(e) => setResReason(e.target.value)}
              rows={2}
            />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setMode('view')}>
                Keep Original
              </Button>
              <Button variant="purple" size="sm" onClick={handleConfirmReschedule}>
                Save New Slot
              </Button>
            </div>
          </div>
        )}

        {/* Cancel With Reason Panel */}
        {mode === 'cancel' && (
          <div className="space-y-3 rounded-2xl border border-[#EBBFBB] bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#8C2F2A]">
              <XCircle className="h-4 w-4" />
              Cancel Booking
            </div>
            <TextareaField
              label="Cancellation Reason (Required)"
              placeholder="Explain why this lesson is being cancelled..."
              value={cancelReason}
              onChange={(e) => {
                setCancelReason(e.target.value);
                setActionError(null);
              }}
              rows={2}
            />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setMode('view')}>
                Back
              </Button>
              <Button variant="danger" size="sm" onClick={handleConfirmCancel}>
                Confirm Cancellation
              </Button>
            </div>
          </div>
        )}

        {/* Booking History Audit Trail */}
        <div className="rounded-2xl border border-[#EAE5DC] bg-white p-4">
          <div className="mb-3 flex items-center gap-2">
            <History className="h-4 w-4 text-[#49365F]" />
            <h3 className="font-display text-xs font-bold text-[#29242F]">Booking History</h3>
          </div>
          {!booking.history || booking.history.length === 0 ? (
            <p className="text-xs text-[#77717B]">
              Initial booking recorded for {formatShortDate(booking.date)} ({formatTime12h(booking.startTime)} –{' '}
              {formatTime12h(booking.endTime)}).
            </p>
          ) : (
            <ol className="space-y-2.5 border-l border-[#EAE5DC] pl-3.5">
              {[...booking.history].reverse().map((entry) => (
                <li key={entry.id} className="relative text-xs">
                  <span
                    className={`absolute -left-[19px] top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                      entry.action === 'Cancelled'
                        ? 'bg-[#D66B65]'
                        : entry.action === 'Rescheduled'
                          ? 'bg-[#E7A943]'
                          : entry.action === 'Completed'
                            ? 'bg-[#3D9877]'
                            : 'bg-[#49365F]'
                    }`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#29242F]">{entry.action}</span>
                    <span className="text-[11px] tabular-nums text-[#77717B]">
                      {entry.timestamp} · {entry.actor}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-[#5B5560]">{entry.summary}</p>
                  {entry.reason && (
                    <p className="mt-0.5 text-[11px] italic text-[#77717B]">Reason: {entry.reason}</p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            {!isFinalized && mode === 'view' && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onEdit(booking);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Booking
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setMode('reschedule')}>
                  <Calendar className="h-3.5 w-3.5" />
                  Reschedule
                </Button>
                <Button
                  variant="soft"
                  size="sm"
                  onClick={() => {
                    completeLesson(booking.id, {
                      feedback: 'Completed from booking schedule.',
                      rating: 5,
                      skillsPracticed: [],
                      attendance: 'Present',
                    });
                    onClose();
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#22664E]" />
                  Mark Complete
                </Button>
                <Button variant="danger" size="sm" onClick={() => setMode('cancel')}>
                  Cancel Lesson
                </Button>
              </>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};
