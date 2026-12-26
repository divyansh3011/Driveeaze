import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  GraduationCap,
  ShieldCheck,
  User,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TODAY_ISO } from '../../services/mockData';
import {
  addMinutesToTime,
  checkCourseVehicleCompatibility,
  checkInstructorCourseVehicleSkill,
  formatShortDate,
  formatTime12h,
  getBookingDurationMinutes,
  getSuggestedTimeSlots,
  getWeekdayName,
  isInstructorActive,
  isVehicleBookable,
  summarizeWorkingShift,
  validateComprehensiveBooking,
} from '../../utils/domain';
import { animateViewSwap } from '../../utils/motion';
import type { Booking, LessonType } from '../../types';
import { Avatar, Button, InputField, Modal, StatusLabel, TextareaField } from '../../components/common/UI';
import { DURATION_OPTIONS, LESSON_TYPE_OPTIONS } from './bookingShared';

const wizardSchema = z.object({
  learnerId: z.string().min(1, 'Select a learner'),
  courseId: z.string().min(1, 'Select the learner course'),
  lessonType: z.enum(['Driving Lesson', 'Assessment', 'Highway Lesson', 'Theory Class', 'Mock Test']),
  durationMinutes: z.number().min(30).max(240),
  instructorId: z.string().min(1, 'Select an instructor'),
  vehicleId: z.string().min(1, 'Select a vehicle'),
  date: z.string().min(1, 'Choose a lesson date'),
  startTime: z.string().min(1, 'Choose a start time'),
  pickupLocation: z.string().min(2, 'Enter a pickup location'),
  notes: z.string().optional(),
});

type WizardFormValues = z.infer<typeof wizardSchema>;

const STEPS = [
  { id: 1, title: 'Learner', short: 'Learner', icon: User },
  { id: 2, title: 'Course', short: 'Course', icon: GraduationCap },
  { id: 3, title: 'Lesson Type', short: 'Lesson', icon: Clock },
  { id: 4, title: 'Instructor', short: 'Instructor', icon: UserCheck },
  { id: 5, title: 'Vehicle', short: 'Vehicle', icon: Car },
  { id: 6, title: 'Date & Time', short: 'Schedule', icon: Calendar },
  { id: 7, title: 'Validate', short: 'Validate', icon: ShieldCheck },
  { id: 8, title: 'Review & Confirm', short: 'Confirm', icon: CheckCircle2 },
];

export const BookingWizardModal: React.FC<{
  open: boolean;
  onClose: () => void;
  editingBooking?: Booking | null;
  defaultDate?: string;
  defaultStartTime?: string;
  defaultInstructorId?: string;
  defaultVehicleId?: string;
  defaultLearnerId?: string;
}> = ({
  open,
  onClose,
  editingBooking = null,
  defaultDate = TODAY_ISO,
  defaultStartTime = '10:00',
  defaultInstructorId,
  defaultVehicleId,
  defaultLearnerId,
}) => {
  const {
    learners,
    courses,
    instructors,
    vehicles,
    bookings,
    leaveRequests,
    addBooking,
    updateBooking,
  } = useApp();

  const [step, setStep] = useState(1);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const stepBodyRef = useRef<HTMLDivElement | null>(null);
  const isEditing = Boolean(editingBooking);

  const firstActiveLearner = useMemo(
    () => learners.find((l) => l.courseStatus === 'Active') ?? learners[0],
    [learners],
  );

  const {
    register,
    watch,
    setValue,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<WizardFormValues>({
    resolver: zodResolver(wizardSchema),
    defaultValues: {
      learnerId: defaultLearnerId ?? firstActiveLearner?.id ?? '',
      courseId: firstActiveLearner?.courseId ?? courses[0]?.id ?? '',
      lessonType: 'Driving Lesson',
      durationMinutes: 60,
      instructorId: defaultInstructorId ?? instructors.find((i) => i.status === 'Active')?.id ?? '',
      vehicleId: defaultVehicleId ?? vehicles.find((v) => v.status === 'Available')?.id ?? '',
      date: defaultDate,
      startTime: defaultStartTime,
      pickupLocation: firstActiveLearner?.pickupLocation ?? 'Main Branch',
      notes: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setSubmitError(null);
    if (editingBooking) {
      const learner = learners.find((l) => l.id === editingBooking.learnerId);
      reset({
        learnerId: editingBooking.learnerId,
        courseId: editingBooking.courseId ?? learner?.courseId ?? '',
        lessonType: editingBooking.lessonType,
        durationMinutes:
          editingBooking.durationMinutes ??
          getBookingDurationMinutes(editingBooking.startTime, editingBooking.endTime) ??
          60,
        instructorId: editingBooking.instructorId,
        vehicleId: editingBooking.vehicleId,
        date: editingBooking.date,
        startTime: editingBooking.startTime,
        pickupLocation: editingBooking.pickupLocation,
        notes: editingBooking.notes ?? '',
      });
    } else {
      const targetLearner =
        (defaultLearnerId ? learners.find((l) => l.id === defaultLearnerId) : undefined) ??
        firstActiveLearner;
      const targetCourse = courses.find((c) => c.id === targetLearner?.courseId);
      const targetInstructor =
        (defaultInstructorId
          ? instructors.find((i) => i.id === defaultInstructorId)
          : undefined) ??
        instructors.find((i) => i.id === targetLearner?.instructorId && isInstructorActive(i)) ??
        instructors.find((i) => isInstructorActive(i));
      const targetVehicle =
        (defaultVehicleId ? vehicles.find((v) => v.id === defaultVehicleId) : undefined) ??
        vehicles.find(
          (v) =>
            v.id === targetLearner?.vehicleId &&
            isVehicleBookable(v).bookable &&
            checkCourseVehicleCompatibility(targetCourse, v, 'Driving Lesson').compatible,
        ) ??
        vehicles.find(
          (v) =>
            isVehicleBookable(v).bookable &&
            checkCourseVehicleCompatibility(targetCourse, v, 'Driving Lesson').compatible,
        ) ??
        vehicles.find((v) => isVehicleBookable(v).bookable);

      reset({
        learnerId: targetLearner?.id ?? '',
        courseId: targetLearner?.courseId ?? '',
        lessonType: 'Driving Lesson',
        durationMinutes: targetCourse?.lessonMinutes ?? 60,
        instructorId: targetInstructor?.id ?? '',
        vehicleId: targetVehicle?.id ?? '',
        date: defaultDate,
        startTime: defaultStartTime,
        pickupLocation: targetLearner?.pickupLocation ?? 'Main Branch',
        notes: '',
      });
    }
  }, [
    open,
    editingBooking,
    defaultDate,
    defaultStartTime,
    defaultInstructorId,
    defaultVehicleId,
    defaultLearnerId,
    learners,
    courses,
    instructors,
    vehicles,
    firstActiveLearner,
    reset,
  ]);

  useEffect(() => {
    if (!open) return;
    const tw = animateViewSwap(stepBodyRef.current, { y: 8, duration: 0.28 });
    return () => {
      tw?.kill();
    };
  }, [step, open]);

  const values = watch();
  const endTime = addMinutesToTime(values.startTime || '10:00', Number(values.durationMinutes) || 60);
  const selectedLearner = learners.find((l) => l.id === values.learnerId);
  const selectedCourse = courses.find((c) => c.id === values.courseId);
  const selectedInstructor = instructors.find((i) => i.id === values.instructorId);
  const selectedVehicle = vehicles.find((v) => v.id === values.vehicleId);

  const validation = useMemo(
    () =>
      validateComprehensiveBooking(
        {
          learnerId: values.learnerId,
          courseId: values.courseId,
          instructorId: values.instructorId,
          vehicleId: values.vehicleId,
          date: values.date,
          startTime: values.startTime,
          endTime,
          lessonType: values.lessonType as LessonType,
        },
        {
          learners,
          courses,
          instructors,
          vehicles,
          bookings,
          leaveRequests,
          excludeBookingId: editingBooking?.id,
        },
      ),
    [values, endTime, learners, courses, instructors, vehicles, bookings, leaveRequests, editingBooking],
  );

  const suggestedSlots = useMemo(
    () =>
      values.date
        ? getSuggestedTimeSlots(
            values.date,
            Number(values.durationMinutes) || 60,
            selectedInstructor,
            selectedVehicle,
            values.learnerId,
            bookings,
            leaveRequests,
            editingBooking?.id,
          )
        : [],
    [
      values.date,
      values.durationMinutes,
      selectedInstructor,
      selectedVehicle,
      values.learnerId,
      bookings,
      leaveRequests,
      editingBooking,
    ],
  );

  const canProceedFromStep = (s: number): { ok: boolean; reason?: string } => {
    if (s === 1) {
      if (!selectedLearner) return { ok: false, reason: 'Please select a learner to continue.' };
      return { ok: true };
    }
    if (s === 2) {
      const check = validation.checks.find((c) => c.rule === 'enrollment');
      if (check && !check.passed) return { ok: false, reason: check.message };
      return { ok: true };
    }
    if (s === 3) {
      if (!values.pickupLocation?.trim()) {
        return { ok: false, reason: 'Enter a pickup location before proceeding.' };
      }
      return { ok: true };
    }
    if (s === 4) {
      if (!selectedInstructor) return { ok: false, reason: 'Please select an instructor.' };
      if (!isInstructorActive(selectedInstructor)) {
        return {
          ok: false,
          reason: `${selectedInstructor.name} is currently ${selectedInstructor.status} and cannot receive lessons.`,
        };
      }
      return { ok: true };
    }
    if (s === 5) {
      if (!selectedVehicle) return { ok: false, reason: 'Please select a vehicle.' };
      const vBook = isVehicleBookable(selectedVehicle);
      if (!vBook.bookable) return { ok: false, reason: vBook.reason };
      const cCompat = checkCourseVehicleCompatibility(
        selectedCourse,
        selectedVehicle,
        values.lessonType as LessonType,
      );
      if (!cCompat.compatible) return { ok: false, reason: cCompat.reason };
      const iSkill = checkInstructorCourseVehicleSkill(
        selectedInstructor,
        selectedVehicle,
        values.lessonType as LessonType,
      );
      if (!iSkill.qualified) return { ok: false, reason: iSkill.reason };
      return { ok: true };
    }
    if (s === 6) {
      if (!values.date || !values.startTime) {
        return { ok: false, reason: 'Choose a date and start time.' };
      }
      return { ok: true };
    }
    if (s === 7) {
      if (!validation.valid) {
        return { ok: false, reason: validation.firstError ?? 'Resolve conflicts before continuing.' };
      }
      return { ok: true };
    }
    return { ok: true };
  };

  const stepGuard = canProceedFromStep(step);

  const handleNext = () => {
    setSubmitError(null);
    if (!stepGuard.ok) {
      setSubmitError(stepGuard.reason ?? 'Please resolve this step before continuing.');
      return;
    }
    setStep((prev) => Math.min(8, prev + 1));
  };

  const handleBack = () => {
    setSubmitError(null);
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handleSelectLearner = (learnerId: string) => {
    const lrn = learners.find((l) => l.id === learnerId);
    setValue('learnerId', learnerId);
    if (lrn) {
      setValue('courseId', lrn.courseId);
      setValue('pickupLocation', lrn.pickupLocation ?? 'Main Branch');
      const course = courses.find((c) => c.id === lrn.courseId);
      if (course && !isEditing) {
        setValue('durationMinutes', course.lessonMinutes || 60);
      }
    }
    setSubmitError(null);
  };

  const onSubmit = (formValues: WizardFormValues) => {
    if (step !== 8) {
      return;
    }
    setSubmitError(null);
    const computedEnd = addMinutesToTime(formValues.startTime, formValues.durationMinutes);
    if (editingBooking) {
      const res = updateBooking(
        editingBooking.id,
        {
          learnerId: formValues.learnerId,
          courseId: formValues.courseId,
          instructorId: formValues.instructorId,
          vehicleId: formValues.vehicleId,
          date: formValues.date,
          startTime: formValues.startTime,
          endTime: computedEnd,
          durationMinutes: formValues.durationMinutes,
          lessonType: formValues.lessonType as LessonType,
          pickupLocation: formValues.pickupLocation,
          notes: formValues.notes,
        },
        `Updated lesson via scheduling wizard (${formValues.date} · ${formValues.startTime}–${computedEnd}).`,
      );
      if (!res.ok) {
        setSubmitError(res.error ?? 'Could not update booking.');
        return;
      }
      onClose();
      return;
    }

    const res = addBooking({
      learnerId: formValues.learnerId,
      courseId: formValues.courseId,
      instructorId: formValues.instructorId,
      vehicleId: formValues.vehicleId,
      date: formValues.date,
      startTime: formValues.startTime,
      endTime: computedEnd,
      durationMinutes: formValues.durationMinutes,
      lessonType: formValues.lessonType as LessonType,
      status: 'Confirmed',
      pickupLocation: formValues.pickupLocation,
      notes: formValues.notes,
    });
    if (!res.ok) {
      setSubmitError(res.error ?? 'Booking could not be confirmed.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setSubmitError(null);
        onClose();
      }}
      title={isEditing ? `Edit Booking · ${editingBooking?.bookingCode ?? ''}` : 'Create Lesson Booking'}
      subtitle="Step-by-step scheduling with live enrollment, shift, vehicle, and overlap checks."
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* Stepper Bar */}
        <div className="overflow-x-auto pb-1">
          <ol className="flex min-w-[540px] items-center justify-between gap-1" aria-label="Booking steps">
            {STEPS.map((s) => {
              const Icon = s.icon;
              const isCurrent = s.id === step;
              const isDone = s.id < step;
              return (
                <li key={s.id} className="flex flex-1 flex-col items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (s.id <= step) {
                        setSubmitError(null);
                        setStep(s.id);
                      }
                    }}
                    disabled={s.id > step && !isEditing}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold transition-all duration-200 ${
                      isCurrent
                        ? 'border-[#49365F] bg-[#49365F] text-white shadow-sm'
                        : isDone
                          ? 'border-[#3D9877] bg-[#DFF2EB] text-[#22664E] cursor-pointer'
                          : 'border-[#EAE5DC] bg-white text-[#9D96A3]'
                    }`}
                    aria-current={isCurrent ? 'step' : undefined}
                    aria-label={`Step ${s.id}: ${s.title}`}
                  >
                    {isDone ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                  </button>
                  <span
                    className={`text-[10px] font-semibold whitespace-nowrap ${
                      isCurrent ? 'text-[#29242F]' : isDone ? 'text-[#22664E]' : 'text-[#8D8593]'
                    }`}
                  >
                    {s.short}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Step Content */}
        <div
          ref={stepBodyRef}
          className="min-h-[260px] rounded-2xl border border-[#EAE5DC] bg-white p-4 sm:p-5"
        >
          {submitError && (
            <div
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#D66B65]/40 bg-[#FAE2E0] p-3 text-xs font-medium text-[#8C2F2A]"
              role="alert"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* STEP 1: Select Learner */}
          {step === 1 && (
            <div className="space-y-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#29242F]">1. Select Learner</h3>
                <p className="text-xs text-[#77717B]">
                  Choose the enrolled learner for this session. Only active enrollments can be scheduled.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {learners.map((lrn) => {
                  const course = courses.find((c) => c.id === lrn.courseId);
                  const active = lrn.id === values.learnerId;
                  const canBook =
                    lrn.courseStatus === 'Active' || lrn.courseStatus === 'Freeze Requested';
                  return (
                    <button
                      key={lrn.id}
                      type="button"
                      onClick={() => handleSelectLearner(lrn.id)}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all duration-150 cursor-pointer ${
                        active
                          ? 'border-[#49365F] bg-[#F2EEF7]/70 ring-1 ring-[#49365F]/20'
                          : 'border-[#EAE5DC] bg-[#FAF7ED]/40 hover:border-[#CFC6B8] hover:bg-[#FAF7ED]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar src={lrn.avatarUrl} name={lrn.name} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-[#29242F]">{lrn.name}</div>
                          <div className="truncate text-[11px] text-[#77717B]">
                            {course?.name ?? 'Course'} · {lrn.completedLessons}/{lrn.totalLessons} lessons
                          </div>
                        </div>
                      </div>
                      <StatusLabel
                        label={lrn.courseStatus}
                        tone={canBook ? 'success' : lrn.courseStatus === 'Frozen' ? 'warning' : 'neutral'}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: Active Course / Enrollment */}
          {step === 2 && (
            <div className="space-y-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#29242F]">
                  2. Verify Active Course / Enrollment
                </h3>
                <p className="text-xs text-[#77717B]">
                  Confirm the learner has an active enrollment in the course for this lesson.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {courses.map((course) => {
                  const isEnrolled = selectedLearner?.courseId === course.id;
                  const isSelected = values.courseId === course.id;
                  const statusOk =
                    isEnrolled &&
                    (selectedLearner?.courseStatus === 'Active' ||
                      selectedLearner?.courseStatus === 'Freeze Requested');
                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => {
                        setValue('courseId', course.id);
                        setSubmitError(null);
                      }}
                      className={`flex flex-col gap-1.5 rounded-xl border p-3.5 text-left transition-all duration-150 cursor-pointer ${
                        isSelected
                          ? statusOk
                            ? 'border-[#3D9877] bg-[#DFF2EB]/35 ring-1 ring-[#3D9877]/20'
                            : 'border-[#D66B65] bg-[#FAE2E0]/40'
                          : 'border-[#EAE5DC] bg-[#FAF7ED]/40 hover:border-[#CFC6B8]'
                      } ${!isEnrolled ? 'opacity-60' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#29242F]">{course.name}</span>
                        <StatusLabel
                          label={isEnrolled ? selectedLearner.courseStatus : 'Not Enrolled'}
                          tone={statusOk ? 'success' : isEnrolled ? 'danger' : 'neutral'}
                        />
                      </div>
                      <div className="text-[11px] text-[#6E6774]">
                        {course.vehicleType} · {course.totalLessons} lessons · {course.lessonMinutes} min default
                      </div>
                    </button>
                  );
                })}
              </div>
              {selectedLearner && !validation.checks.find((c) => c.rule === 'enrollment')?.passed && (
                <div className="flex items-start gap-2 rounded-xl border border-[#D66B65]/40 bg-[#FAE2E0] p-3 text-xs text-[#8C2F2A]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{validation.checks.find((c) => c.rule === 'enrollment')?.message}</span>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: Lesson Type & Duration */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-sm font-bold text-[#29242F]">
                  3. Select Lesson Type & Duration
                </h3>
                <p className="text-xs text-[#77717B]">
                  Duration is automatically checked against instructor working hours and overlapping bookings.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {LESSON_TYPE_OPTIONS.map((lt) => {
                  const active = values.lessonType === lt;
                  return (
                    <button
                      key={lt}
                      type="button"
                      onClick={() => setValue('lessonType', lt)}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all duration-150 cursor-pointer ${
                        active
                          ? 'border-[#49365F] bg-[#49365F] text-white shadow-sm'
                          : 'border-[#EAE5DC] bg-[#FAF7ED]/50 text-[#29242F] hover:border-[#CFC6B8]'
                      }`}
                    >
                      {lt}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#29242F]">Duration</label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {DURATION_OPTIONS.map((d) => {
                    const active = Number(values.durationMinutes) === d.value;
                    return (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => setValue('durationMinutes', d.value)}
                        className={`rounded-xl border px-2.5 py-2 text-center transition-all duration-150 cursor-pointer ${
                          active
                            ? 'border-[#E8B94F] bg-[#F8EBC7] text-[#29242F] font-bold'
                            : 'border-[#EAE5DC] bg-white text-[#5B5560] hover:bg-[#FAF7ED]'
                        }`}
                      >
                        <div className="text-xs font-bold tabular-nums">{d.label}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <InputField
                  label="Pickup Location"
                  placeholder="e.g. Main Branch or Maple Ave"
                  error={errors.pickupLocation?.message}
                  {...register('pickupLocation')}
                />
                <TextareaField
                  label="Session Notes (Optional)"
                  placeholder="Skills to focus on, test route hints..."
                  rows={2}
                  {...register('notes')}
                />
              </div>
            </div>
          )}

          {/* STEP 4: Select Available Instructor */}
          {step === 4 && (
            <div className="space-y-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#29242F]">
                  4. Select Available Instructor
                </h3>
                <p className="text-xs text-[#77717B]">
                  Inactive or on-leave instructors are blocked. Qualification compatibility with{' '}
                  <strong>{selectedCourse?.name}</strong> is highlighted.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {instructors.map((inst) => {
                  const active = inst.id === values.instructorId;
                  const isInstActive = isInstructorActive(inst);
                  const courseSkillOk =
                    !selectedCourse ||
                    values.lessonType === 'Theory Class' ||
                    inst.vehicleSkills.includes(selectedCourse.vehicleType);
                  return (
                    <button
                      key={inst.id}
                      type="button"
                      onClick={() => {
                        setValue('instructorId', inst.id);
                        setSubmitError(null);
                      }}
                      className={`flex flex-col gap-2 rounded-xl border p-3 text-left transition-all duration-150 cursor-pointer ${
                        active
                          ? isInstActive
                            ? 'border-[#49365F] bg-[#F2EEF7]/70 ring-1 ring-[#49365F]/20'
                            : 'border-[#D66B65] bg-[#FAE2E0]/45'
                          : 'border-[#EAE5DC] bg-[#FAF7ED]/40 hover:border-[#CFC6B8]'
                      } ${!isInstActive ? 'opacity-65' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar src={inst.avatarUrl} name={inst.name} size="sm" />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-[#29242F]">{inst.name}</div>
                            <div className="text-[11px] text-[#77717B] tabular-nums">
                              {summarizeWorkingShift(inst.workingHours)}
                            </div>
                          </div>
                        </div>
                        <StatusLabel
                          label={inst.status}
                          tone={isInstActive ? 'success' : inst.status === 'On Leave' ? 'warning' : 'danger'}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                        <span className="rounded-md bg-white px-2 py-0.5 text-[#5B5560] border border-[#EAE5DC]">
                          {inst.vehicleSkills.join(' · ')}
                        </span>
                        {!courseSkillOk && (
                          <span className="rounded-md bg-[#FCECD2] px-2 py-0.5 font-semibold text-[#8F5B0F]">
                            Needs {selectedCourse?.vehicleType} skill
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 5: Select Compatible Available Vehicle */}
          {step === 5 && (
            <div className="space-y-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#29242F]">
                  5. Select Compatible Available Vehicle
                </h3>
                <p className="text-xs text-[#77717B]">
                  Vehicles under Maintenance, Breakdown, or Inactive status cannot be assigned.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {vehicles.map((veh) => {
                  const active = veh.id === values.vehicleId;
                  const bookable = isVehicleBookable(veh);
                  const courseCompat = checkCourseVehicleCompatibility(
                    selectedCourse,
                    veh,
                    values.lessonType as LessonType,
                  );
                  const skillCompat = checkInstructorCourseVehicleSkill(
                    selectedInstructor,
                    veh,
                    values.lessonType as LessonType,
                  );
                  const eligible = bookable.bookable && courseCompat.compatible && skillCompat.qualified;
                  const reason = !bookable.bookable
                    ? bookable.reason
                    : !courseCompat.compatible
                      ? courseCompat.reason
                      : !skillCompat.qualified
                        ? skillCompat.reason
                        : undefined;
                  return (
                    <button
                      key={veh.id}
                      type="button"
                      onClick={() => {
                        setValue('vehicleId', veh.id);
                        setSubmitError(null);
                      }}
                      className={`flex flex-col gap-2 rounded-xl border p-3 text-left transition-all duration-150 cursor-pointer ${
                        active
                          ? eligible
                            ? 'border-[#49365F] bg-[#F2EEF7]/70 ring-1 ring-[#49365F]/20'
                            : 'border-[#D66B65] bg-[#FAE2E0]/45'
                          : 'border-[#EAE5DC] bg-[#FAF7ED]/40 hover:border-[#CFC6B8]'
                      } ${!eligible ? 'opacity-70' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {veh.imageUrl ? (
                            <img
                              src={veh.imageUrl}
                              alt={veh.name}
                              className="h-9 w-12 shrink-0 rounded-lg object-cover border border-[#EAE5DC]"
                            />
                          ) : (
                            <div className="flex h-9 w-12 shrink-0 items-center justify-center rounded-lg bg-[#F2EEF7] text-[#49365F]">
                              <Car className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-[#29242F]">{veh.name}</div>
                            <div className="truncate text-[11px] text-[#77717B]">
                              {veh.vehicleCategory === 'Two-Wheeler' ? 'Two-Wheeler' : veh.transmission} ·{' '}
                              {veh.registrationNumber}
                            </div>
                          </div>
                        </div>
                        <StatusLabel
                          label={veh.status}
                          tone={
                            veh.status === 'Available'
                              ? 'success'
                              : veh.status === 'Booked'
                                ? 'info'
                                : 'danger'
                          }
                        />
                      </div>
                      {!eligible && reason && (
                        <p className="text-[10.5px] font-medium text-[#9C3B36] line-clamp-2">{reason}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 6: Select Date & Time */}
          {step === 6 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-sm font-bold text-[#29242F]">6. Select Date & Time</h3>
                <p className="text-xs text-[#77717B]">
                  Pick a lesson date and choose an available {values.durationMinutes}-minute slot inside{' '}
                  <strong>{selectedInstructor?.name ?? 'the instructor'}</strong>&apos;s working hours.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <InputField
                  label="Lesson Date"
                  type="date"
                  error={errors.date?.message}
                  {...register('date')}
                />
                <InputField
                  label="Start Time"
                  type="time"
                  error={errors.startTime?.message}
                  {...register('startTime')}
                />
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[#29242F]">Computed End Time</span>
                  <div className="flex h-10 items-center justify-between rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] px-3 text-sm font-semibold tabular-nums text-[#29242F]">
                    <span>{formatTime12h(endTime)}</span>
                    <span className="text-[11px] font-medium text-[#77717B]">
                      {values.durationMinutes} min
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#29242F]">
                    Suggested slots for {values.date ? getWeekdayName(values.date) : 'selected day'}
                  </span>
                  <span className="text-[11px] text-[#77717B]">
                    {suggestedSlots.filter((s) => s.available).length} open
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {suggestedSlots.map((slot) => {
                    const selected = slot.startTime === values.startTime;
                    return (
                      <button
                        key={slot.startTime}
                        type="button"
                        onClick={() => {
                          setValue('startTime', slot.startTime);
                          setSubmitError(null);
                        }}
                        title={slot.available ? `${slot.startTime}–${slot.endTime} available` : slot.reason}
                        className={`rounded-xl border px-2 py-2 text-center text-[11.5px] font-semibold tabular-nums transition-all duration-150 cursor-pointer ${
                          selected
                            ? 'border-[#49365F] bg-[#49365F] text-white shadow-sm'
                            : slot.available
                              ? 'border-[#B6E0D0] bg-[#DDF2EA]/55 text-[#1E5944] hover:bg-[#DDF2EA]'
                              : 'border-[#EAE5DC] bg-[#F6F3EC] text-[#A29BA8] line-through'
                        }`}
                      >
                        {formatTime12h(slot.startTime)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 7: Live Availability & Conflict Validation */}
          {step === 7 && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#29242F]">
                    7. Validate Availability & Conflicts
                  </h3>
                  <p className="text-xs text-[#77717B]">
                    Automatic client-side pre-check across all 10 scheduling rules (authoritative check runs on backend).
                  </p>
                </div>
                <StatusLabel
                  label={validation.valid ? 'Ready to Book' : 'Conflicts Found'}
                  tone={validation.valid ? 'success' : 'danger'}
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {validation.checks.map((chk) => (
                  <div
                    key={chk.rule}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                      chk.passed
                        ? 'border-[#B6E0D0] bg-[#DFF2EB]/35 text-[#1E5944]'
                        : 'border-[#EBBFBB] bg-[#FAE2E0]/55 text-[#8C2F2A]'
                    }`}
                  >
                    {chk.passed ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#3D9877]" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D66B65]" />
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-[#29242F]">{chk.label}</div>
                      <p className="mt-0.5 text-[11px] leading-snug opacity-90">{chk.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 8: Review & Confirm */}
          {step === 8 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-sm font-bold text-[#29242F]">
                  8. Review Booking Details & Confirm
                </h3>
                <p className="text-xs text-[#77717B]">
                  All availability checks passed. Confirm to publish this lesson to the school schedule.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED]/70 p-4 sm:grid-cols-2 text-xs">
                <div>
                  <span className="text-[#77717B]">Learner</span>
                  <div className="mt-0.5 font-bold text-[#29242F]">{selectedLearner?.name}</div>
                </div>
                <div>
                  <span className="text-[#77717B]">Course</span>
                  <div className="mt-0.5 font-bold text-[#29242F]">{selectedCourse?.name}</div>
                </div>
                <div>
                  <span className="text-[#77717B]">Lesson Type & Duration</span>
                  <div className="mt-0.5 font-bold text-[#29242F]">
                    {values.lessonType} · {values.durationMinutes} min
                  </div>
                </div>
                <div>
                  <span className="text-[#77717B]">Date & Time</span>
                  <div className="mt-0.5 font-bold tabular-nums text-[#29242F]">
                    {formatShortDate(values.date)} · {formatTime12h(values.startTime)} –{' '}
                    {formatTime12h(endTime)}
                  </div>
                </div>
                <div>
                  <span className="text-[#77717B]">Instructor</span>
                  <div className="mt-0.5 font-bold text-[#29242F]">{selectedInstructor?.name}</div>
                </div>
                <div>
                  <span className="text-[#77717B]">Vehicle</span>
                  <div className="mt-0.5 font-bold text-[#29242F]">
                    {selectedVehicle?.name} ({selectedVehicle?.registrationNumber})
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-[#77717B]">Pickup Location</span>
                  <div className="mt-0.5 font-bold text-[#29242F]">{values.pickupLocation}</div>
                </div>
                {values.notes && (
                  <div className="sm:col-span-2 border-t border-[#EAE5DC] pt-2">
                    <span className="text-[#77717B]">Notes</span>
                    <div className="mt-0.5 text-[#4B4552]">{values.notes}</div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Button
            variant="secondary"
            size="md"
            onClick={step === 1 ? onClose : handleBack}
          >
            {step === 1 ? (
              'Cancel'
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                Back
              </>
            )}
          </Button>
          <span className="text-xs font-medium text-[#77717B] tabular-nums">
            Step {step} of {STEPS.length}
          </span>
          {step < 8 ? (
            <Button
              key="wizard-continue-btn"
              type="button"
              variant="purple"
              size="md"
              onClick={(e) => {
                e.preventDefault();
                handleNext();
              }}
            >
              Continue
              <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              key="wizard-submit-btn"
              type="submit"
              variant="primary"
              size="md"
              disabled={!validation.valid}
            >
              <CheckCircle2 className="h-4 w-4" />
              {isEditing ? 'Save Changes' : 'Confirm Booking'}
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
};
