import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Car, CheckCircle2, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatTime12h, getCompatibleReplacements } from '../../utils/domain';
import {
  Button,
  Card,
  InputField,
  Modal,
  PageHeader,
  SelectField,
  StatusLabel,
  TextareaField,
} from '../../components/common/UI';

export const VehicleReplacementPage: React.FC = () => {
  const { vehicles, bookings, learners, instructors, reportBreakdownAndReplace } = useApp();

  const [originalVehicleId, setOriginalVehicleId] = useState(
    vehicles.find((v) => v.status === 'Booked' || v.status === 'Available')?.id ?? vehicles[0]?.id ?? '',
  );
  const [issue, setIssue] = useState('Flat tyre / brake warning light before lesson start');
  const [location, setLocation] = useState('Oakridge Pickup Point');
  const [affectedLessonId, setAffectedLessonId] = useState(
    bookings.find((b) => b.vehicleId === originalVehicleId && b.status !== 'Completed' && b.status !== 'Cancelled')?.id ?? '',
  );
  const [selectedReplacementId, setSelectedReplacementId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [completedSwap, setCompletedSwap] = useState<{
    from: string;
    to: string;
    lessonLabel: string;
  } | null>(null);

  const originalVehicle = vehicles.find((v) => v.id === originalVehicleId);

  const compatibleVehicles = useMemo(() => {
    if (!originalVehicle) return [];
    return getCompatibleReplacements(vehicles, originalVehicle);
  }, [vehicles, originalVehicle]);

  const affectedBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.vehicleId === originalVehicleId && b.status !== 'Completed' && b.status !== 'Cancelled',
      ),
    [bookings, originalVehicleId],
  );

  const activeLesson =
    affectedBookings.find((b) => b.id === affectedLessonId) ?? affectedBookings[0] ?? null;

  const replacementVehicle = vehicles.find((v) => v.id === selectedReplacementId);

  const handleConfirmSwap = () => {
    if (!originalVehicle || !replacementVehicle) return;
    reportBreakdownAndReplace({
      originalVehicleId: originalVehicle.id,
      issue,
      location,
      affectedLessonId: activeLesson?.id,
      replacementVehicleId: replacementVehicle.id,
    });
    const learnerName = activeLesson
      ? learners.find((l) => l.id === activeLesson.learnerId)?.name ?? 'Learner'
      : 'No active lesson';
    setCompletedSwap({
      from: `${originalVehicle.name} (${originalVehicle.registrationNumber})`,
      to: `${replacementVehicle.name} (${replacementVehicle.registrationNumber})`,
      lessonLabel: activeLesson
        ? `${activeLesson.lessonType} for ${learnerName} on ${activeLesson.date}`
        : 'Fleet status updated only',
    });
    setConfirmOpen(false);
    setSelectedReplacementId(null);
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <PageHeader
        title="Vehicle Replacement Workflow"
        subtitle="Rapidly handle breakdowns, check transmission compatibility, and reassign affected lessons."
      />

      {/* 1. Breakdown Notification Banner */}
      {completedSwap ? (
        <Card className="border-[#3D9877]/40 bg-[#DFF2EB]/50">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-[#22664E] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-[#1B4D3B]">Replacement Confirmed</h2>
              <p className="text-xs text-[#22664E]">
                {completedSwap.from} marked as <strong>Breakdown</strong> and reassigned to{' '}
                <strong>{completedSwap.to}</strong>. Updated lesson: {completedSwap.lessonLabel}.
              </p>
              <Button
                size="sm"
                variant="secondary"
                className="mt-2"
                onClick={() => setCompletedSwap(null)}
              >
                Start Another Replacement
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl border border-[#E7A943]/50 bg-[#FCECD2]/60 p-4 text-xs text-[#6B4408]">
          <AlertTriangle className="h-5 w-5 shrink-0 text-[#B87714]" />
          <div>
            <div className="font-bold text-sm">Breakdown Dispatch Protocol</div>
            <p className="mt-0.5">
              Select the disabled vehicle and affected lesson below. FirstGear prioritizes exact-match dual-control vehicles so learners stay on track without cancelling.
            </p>
          </div>
        </div>
      )}

      {/* 2. Original Vehicle & Breakdown Details */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="font-display text-base font-bold text-[#29242F]">1. Original Vehicle & Incident</h2>
          <SelectField
            label="Vehicle Experiencing Breakdown"
            value={originalVehicleId}
            onChange={(e) => {
              setOriginalVehicleId(e.target.value);
              setSelectedReplacementId(null);
            }}
            options={vehicles.map((v) => ({
              label: `${v.name} · ${v.registrationNumber} (${v.transmission} · ${v.status})`,
              value: v.id,
            }))}
          />
          <SelectField
            label="Affected Scheduled Lesson"
            value={activeLesson?.id ?? ''}
            onChange={(e) => setAffectedLessonId(e.target.value)}
            options={
              affectedBookings.length > 0
                ? affectedBookings.map((b) => {
                    const l = learners.find((x) => x.id === b.learnerId);
                    const i = instructors.find((x) => x.id === b.instructorId);
                    return {
                      label: `${b.date} ${formatTime12h(b.startTime)} — ${l?.name} w/ ${i?.name.split(' ')[0]}`,
                      value: b.id,
                    };
                  })
                : [{ label: 'No active lesson tied to this vehicle', value: '' }]
            }
          />
          <InputField label="Breakdown Location" value={location} onChange={(e) => setLocation(e.target.value)} />
          <TextareaField label="Incident Description" value={issue} onChange={(e) => setIssue(e.target.value)} />
        </Card>

        {/* 3. Available Compatible Replacements */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#29242F]">2. Compatible Replacements</h2>
            <span className="text-xs font-semibold text-[#77717B]">{compatibleVehicles.length} ready</span>
          </div>
          {compatibleVehicles.length === 0 ? (
            <p className="text-xs text-[#77717B]">No dual-control vehicles are currently marked Available.</p>
          ) : (
            <div className="space-y-2.5">
              {compatibleVehicles.map(({ vehicle, compatibility, note }) => {
                const isSelected = selectedReplacementId === vehicle.id;
                return (
                  <button
                    key={vehicle.id}
                    type="button"
                    onClick={() => setSelectedReplacementId(vehicle.id)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#49365F] bg-[#F2EEF7] ring-1 ring-[#49365F]'
                        : 'border-[#EAE5DC] bg-[#FAF7ED] hover:border-[#CFC7B8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <Car className="h-4 w-4 text-[#49365F]" />
                        <span className="font-semibold text-sm text-[#29242F]">{vehicle.name}</span>
                        <span className="text-[11px] font-mono text-[#77717B]">{vehicle.registrationNumber}</span>
                      </div>
                      <StatusLabel
                        label={compatibility}
                        tone={compatibility === 'Exact Match' ? 'success' : 'warning'}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#5B5560]">{note}</p>
                  </button>
                );
              })}
            </div>
          )}

          <Button
            variant="primary"
            className="w-full"
            disabled={!originalVehicle || !replacementVehicle}
            onClick={() => setConfirmOpen(true)}
          >
            <RefreshCw className="h-4 w-4" /> Review & Confirm Replacement
          </Button>
        </Card>
      </div>

      {/* Confirmation Modal */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm Vehicle Replacement"
        subtitle="Please verify the swap details before notifying dispatch."
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[#EAE5DC] p-4">
            <div>
              <div className="text-[#77717B]">Original (Breakdown)</div>
              <div className="font-bold text-sm text-[#9C3B36]">{originalVehicle?.name}</div>
              <div className="font-mono text-[#77717B]">{originalVehicle?.registrationNumber}</div>
            </div>
            <ArrowRight className="h-5 w-5 text-[#77717B]" />
            <div className="text-right">
              <div className="text-[#77717B]">Replacement (Booked)</div>
              <div className="font-bold text-sm text-[#22664E]">{replacementVehicle?.name}</div>
              <div className="font-mono text-[#77717B]">{replacementVehicle?.registrationNumber}</div>
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF7ED] p-3 space-y-1 text-[#4B4552]">
            <div><strong>Issue:</strong> {issue}</div>
            <div><strong>Location:</strong> {location}</div>
            {activeLesson && (
              <div>
                <strong>Lesson Updated:</strong> {activeLesson.lessonType} on {activeLesson.date} at{' '}
                {formatTime12h(activeLesson.startTime)}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleConfirmSwap}>Confirm Replacement</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
