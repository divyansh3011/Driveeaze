import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileBadge2,
  Plus,
  RefreshCw,
  Share2,
  Snowflake,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  computeLearnerFinance,
  computeLicenceExpiryState,
  computeOverallSkillProgress,
  formatCurrency,
  formatShortDate,
} from '../../utils/domain';
import {
  Avatar,
  Button,
  Card,
  InputField,
  Modal,
  PageHeader,
  ProgressRing,
  SelectField,
  StatusLabel,
  TextareaField,
} from '../../components/common/UI';
import { BrandLogo } from '../../components/common/BrandLogo';
import { TODAY_ISO } from '../../services/mockData';

/* ---------- Learner Progress & Course Freeze Page ---------- */
export const ProgressPage: React.FC = () => {
  const {
    learners,
    updateLearnerSkill,
    addPracticeTest,
    requestCourseFreeze,
    decideCourseFreeze,
    resumeLearnerCourse,
    role,
  } = useApp();

  const defaultLearner = learners[0];
  const [selectedId, setSelectedId] = useState(defaultLearner?.id ?? '');
  const learner = learners.find((l) => l.id === selectedId) ?? learners[0];

  const [testOpen, setTestOpen] = useState(false);
  const [testForm, setTestForm] = useState({ title: '', date: TODAY_ISO, score: 80, maxScore: 100 });

  const [freezeOpen, setFreezeOpen] = useState(false);
  const [freezeForm, setFreezeForm] = useState({
    startDate: '2026-12-28',
    expectedResumeDate: '2027-01-15',
    reason: 'Exam schedule',
  });

  if (!learner) return null;
  const overall = computeOverallSkillProgress(learner.skills);
  const remaining = Math.max(0, learner.totalLessons - learner.completedLessons);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Learner Progress"
        subtitle="Track 9 core driving skills, practice test scores, and course freeze requests."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {role !== 'learner' && (
              <SelectField
                label=""
                aria-label="Choose learner"
                value={learner.id}
                onChange={(e) => setSelectedId(e.target.value)}
                options={learners.map((l) => ({ label: l.name, value: l.id }))}
              />
            )}
            <Button size="sm" variant="secondary" onClick={() => setFreezeOpen(true)}>
              <Snowflake className="h-3.5 w-3.5" /> Freeze Request
            </Button>
            <Button size="sm" variant="primary" onClick={() => setTestOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Log Practice Test
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <Card className="flex items-center gap-4">
          <ProgressRing value={overall} size={64} strokeWidth={6} color="#3D9877" />
          <div>
            <div className="text-xs text-[#77717B]">Overall Mastery</div>
            <div className="font-display text-lg font-bold text-[#29242F]">{overall}%</div>
          </div>
        </Card>
        <Card>
          <div className="text-xs text-[#77717B]">Completed Lessons</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#29242F]">
            {learner.completedLessons}
          </div>
        </Card>
        <Card>
          <div className="text-xs text-[#77717B]">Remaining Lessons</div>
          <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#49365F]">
            {remaining}
          </div>
        </Card>
        <Card>
          <div className="text-xs text-[#77717B]">Course Status</div>
          <div className="mt-2 flex items-center gap-2">
            <StatusLabel
              label={learner.courseStatus}
              tone={learner.courseStatus === 'Active' ? 'success' : learner.courseStatus === 'Frozen' ? 'purple' : 'warning'}
            />
            {learner.courseStatus === 'Frozen' && role !== 'learner' && (
              <Button size="sm" variant="soft" onClick={() => resumeLearnerCourse(learner.id)}>
                Resume
              </Button>
            )}
          </div>
        </Card>
      </div>

      <Card>
        <h2 className="font-display text-base font-bold text-[#29242F] mb-4">Skill-wise Performance</h2>
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {learner.skills.map((s) => (
            <div key={s.skill} className="rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#29242F]">{s.skill}</span>
                <span className="font-bold tabular-nums text-[#49365F]">{s.score}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#E6E0D1] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${s.score}%`,
                    backgroundColor: s.score >= 80 ? '#3D9877' : s.score >= 60 ? '#49365F' : '#E7A943',
                  }}
                />
              </div>
              {role !== 'learner' && (
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={s.score}
                  aria-label={`Adjust ${s.skill}`}
                  onChange={(e) => updateLearnerSkill(learner.id, s.skill, Number(e.target.value), s.notes)}
                  className="w-full accent-[#49365F]"
                />
              )}
              <p className="text-[11px] text-[#77717B]">{s.notes}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="font-display text-base font-bold text-[#29242F]">Practice Test Scores</h2>
          {learner.practiceTests.length === 0 ? (
            <p className="text-xs text-[#77717B]">No practice tests logged yet.</p>
          ) : (
            learner.practiceTests.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-xl bg-[#FAF7ED] p-3 text-xs">
                <div>
                  <div className="font-semibold text-[#29242F]">{t.title}</div>
                  <div className="text-[#77717B] tabular-nums">{t.date}</div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="font-bold tabular-nums">{t.score}/{t.maxScore}</span>
                  <StatusLabel label={t.status} tone={t.status === 'Passed' ? 'success' : 'warning'} />
                </div>
              </div>
            ))
          )}
        </Card>

        <Card className="space-y-3">
          <h2 className="font-display text-base font-bold text-[#29242F]">Course Freeze History</h2>
          {learner.freezeHistory.length === 0 ? (
            <p className="text-xs text-[#77717B]">No freeze requests submitted for {learner.name}.</p>
          ) : (
            learner.freezeHistory.map((fr) => (
              <div key={fr.id} className="rounded-xl bg-[#FAF7ED] p-3 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <strong className="text-[#29242F]">{fr.reason}</strong>
                  <StatusLabel label={fr.status} tone={fr.status === 'Pending' ? 'warning' : fr.status === 'Approved' ? 'purple' : 'success'} />
                </div>
                <div className="text-[#77717B] tabular-nums">{fr.startDate} → {fr.expectedResumeDate}</div>
                {fr.status === 'Pending' && role !== 'learner' && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="primary" onClick={() => decideCourseFreeze(learner.id, fr.id, 'Approved', 'Approved via Progress panel')}>Approve</Button>
                    <Button size="sm" variant="secondary" onClick={() => decideCourseFreeze(learner.id, fr.id, 'Rejected', 'Rejected via Progress panel')}>Reject</Button>
                  </div>
                )}
              </div>
            ))
          )}
        </Card>
      </div>

      <Modal open={testOpen} onClose={() => setTestOpen(false)} title="Record Practice Test">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!testForm.title.trim()) return;
            addPracticeTest(learner.id, testForm);
            setTestOpen(false);
          }}
          className="space-y-3"
        >
          <InputField label="Test Title" required placeholder="e.g. Reverse Parking Drill" value={testForm.title} onChange={(e) => setTestForm({ ...testForm, title: e.target.value })} />
          <div className="grid grid-cols-3 gap-2">
            <InputField label="Date" type="date" value={testForm.date} onChange={(e) => setTestForm({ ...testForm, date: e.target.value })} />
            <InputField label="Score" type="number" value={testForm.score} onChange={(e) => setTestForm({ ...testForm, score: Number(e.target.value) })} />
            <InputField label="Max" type="number" value={testForm.maxScore} onChange={(e) => setTestForm({ ...testForm, maxScore: Number(e.target.value) })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTestOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Score</Button>
          </div>
        </form>
      </Modal>

      <Modal open={freezeOpen} onClose={() => setFreezeOpen(false)} title="Request Course Freeze">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            requestCourseFreeze(learner.id, freezeForm);
            setFreezeOpen(false);
          }}
          className="space-y-3"
        >
          <SelectField
            label="Reason"
            value={freezeForm.reason}
            onChange={(e) => setFreezeForm({ ...freezeForm, reason: e.target.value })}
            options={['Exam schedule', 'Medical recovery', 'Travel out of city', 'Work shift conflict', 'Other'].map((r) => ({ label: r, value: r }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <InputField label="Start Date" type="date" value={freezeForm.startDate} onChange={(e) => setFreezeForm({ ...freezeForm, startDate: e.target.value })} />
            <InputField label="Expected Resume" type="date" value={freezeForm.expectedResumeDate} onChange={(e) => setFreezeForm({ ...freezeForm, expectedResumeDate: e.target.value })} />
          </div>
          <TextareaField label="Additional Note (optional)" value={freezeForm.reason} onChange={(e) => setFreezeForm({ ...freezeForm, reason: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setFreezeOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Submit Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

/* ---------- Digital Learner Logbook ---------- */
export const LogbookPage: React.FC = () => {
  const { learners, courses, instructors, bookings, payments, role } = useApp();
  const [selectedId, setSelectedId] = useState(learners[0]?.id ?? '');
  const learner = learners.find((l) => l.id === selectedId) ?? learners[0];
  if (!learner) return null;

  const course = courses.find((c) => c.id === learner.courseId);
  const inst = instructors.find((i) => i.id === learner.instructorId);
  const fin = computeLearnerFinance(payments, learner.id, course?.fee ?? 0);
  const timeline = bookings
    .filter((b) => b.learnerId === learner.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-5 max-w-5xl">
      <PageHeader
        title="Digital Learner Logbook"
        subtitle="Complete chronological training record from enrollment to licence readiness."
        actions={
          role !== 'learner' ? (
            <SelectField
              label=""
              aria-label="Select learner logbook"
              value={learner.id}
              onChange={(e) => setSelectedId(e.target.value)}
              options={learners.map((l) => ({ label: l.name, value: l.id }))}
            />
          ) : undefined
        }
      />

      <Card className="grid grid-cols-1 gap-4 sm:grid-cols-3 bg-[#FFFDF7]">
        <div className="flex items-center gap-3">
          <Avatar src={learner.avatarUrl} name={learner.name} size="lg" />
          <div>
            <div className="font-display text-base font-bold text-[#29242F]">{learner.name}</div>
            <div className="text-xs text-[#77717B]">{course?.name}</div>
          </div>
        </div>
        <div className="text-xs space-y-1">
          <div><span className="text-[#77717B]">Instructor:</span> <strong>{inst?.name}</strong></div>
          <div><span className="text-[#77717B]">Licence:</span> <strong className="tabular-nums">{learner.licence.licenceNumber}</strong></div>
          <div><span className="text-[#77717B]">Status:</span> <StatusLabel label={learner.courseStatus} tone="success" /></div>
        </div>
        <div className="text-xs space-y-1">
          <div><span className="text-[#77717B]">Lessons:</span> <strong className="tabular-nums">{learner.completedLessons}/{learner.totalLessons}</strong></div>
          <div><span className="text-[#77717B]">Paid:</span> <strong className="tabular-nums">{formatCurrency(fin.paid)}</strong> / {formatCurrency(fin.totalFee)}</div>
          <div><span className="text-[#77717B]">Skill Avg:</span> <strong className="tabular-nums">{computeOverallSkillProgress(learner.skills)}%</strong></div>
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-2 mb-5">
          <BookOpen className="h-4 w-4 text-[#49365F]" />
          <h2 className="font-display text-base font-bold text-[#29242F]">Training Timeline</h2>
        </div>
        <div className="relative border-l-2 border-[#EAE5DC] pl-6 space-y-5 ml-2">
          {timeline.map((entry) => (
            <div key={entry.id} className="relative">
              <span
                className={`absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full ring-4 ring-white ${
                  entry.status === 'Completed' ? 'bg-[#3D9877]' : 'bg-[#E8B94F]'
                }`}
              />
              <div className="rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-[#29242F]">{entry.lessonType}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] tabular-nums text-[#77717B]">{formatShortDate(entry.date)}</span>
                    <StatusLabel label={entry.status} tone={entry.status === 'Completed' ? 'success' : 'info'} />
                  </div>
                </div>
                <p className="mt-1 text-xs text-[#5B5560]">
                  {entry.feedback || `Scheduled pickup at ${entry.pickupLocation}. Attendance: ${entry.attendance}.`}
                </p>
              </div>
            </div>
          ))}
          <div className="relative">
            <span className="absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full bg-[#49365F] ring-4 ring-white" />
            <div className="text-xs text-[#5B5560]">
              <strong className="text-[#29242F]">Enrolled in {course?.name}</strong> · {formatShortDate(learner.enrollmentDate)}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};

/* ---------- Licence & RTO Management ---------- */
export const LicencesPage: React.FC = () => {
  const { learners, updateLearner } = useApp();
  const [filter, setFilter] = useState<'all' | 'expired' | 'critical' | 'warning' | 'valid'>('all');

  const rows = learners
    .map((l) => ({ learner: l, state: computeLicenceExpiryState(l.licence.expiryDate) }))
    .filter((x) => filter === 'all' || x.state.status === filter)
    .sort((a, b) => a.state.daysRemaining - b.state.daysRemaining);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Licence & RTO Tracking"
        subtitle="Monitor learner permit expiries (30d, 7d, expired) and upcoming RTO road test results."
      />

      <div className="flex flex-wrap gap-2">
        {([
          ['all', 'All'],
          ['expired', 'Expired'],
          ['critical', '≤ 7 Days'],
          ['warning', '≤ 30 Days'],
          ['valid', 'Valid'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors ${
              filter === id
                ? 'bg-[#49365F] text-white'
                : 'bg-white border border-[#EAE5DC] text-[#5B5560] hover:bg-[#FAF7ED]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {rows.map(({ learner, state }) => (
          <Card key={learner.id} className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F2EEF7] text-[#49365F]">
                  <FileBadge2 className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-[#29242F]">{learner.name}</h3>
                  <p className="text-xs font-mono text-[#77717B]">{learner.licence.licenceNumber} · {learner.licence.category}</p>
                </div>
              </div>
              <StatusLabel
                label={state.label}
                tone={
                  state.status === 'expired' || state.status === 'critical'
                    ? 'danger'
                    : state.status === 'warning'
                      ? 'warning'
                      : 'success'
                }
              />
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#FAF7ED] p-3 text-xs tabular-nums">
              <div>
                <div className="text-[#77717B]">Issued / Expires</div>
                <div className="font-semibold text-[#29242F]">{learner.licence.issueDate} → {learner.licence.expiryDate}</div>
              </div>
              <div>
                <div className="text-[#77717B]">RTO Test</div>
                <div className="font-semibold text-[#29242F]">{learner.licence.rtoTestDate ?? 'Not scheduled'}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs">
                {state.status !== 'valid' && <AlertTriangle className="h-3.5 w-3.5 text-[#D66B65]" />}
                <span className="text-[#5B5560]">
                  {learner.licence.testEligible ? 'Eligible for RTO test' : 'Needs more logged lessons'}
                </span>
              </div>
              <select
                aria-label={`RTO result for ${learner.name}`}
                value={learner.licence.rtoResult ?? 'Not Scheduled'}
                onChange={(e) =>
                  updateLearner(learner.id, {
                    licence: {
                      ...learner.licence,
                      rtoResult: e.target.value as 'Pending' | 'Passed' | 'Failed' | 'Not Scheduled',
                    },
                  })
                }
                className="h-8 rounded-lg border border-[#EAE5DC] bg-white px-2.5 text-xs font-semibold"
              >
                <option value="Not Scheduled">Not Scheduled</option>
                <option value="Pending">Pending</option>
                <option value="Passed">Passed</option>
                <option value="Failed">Failed</option>
              </select>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

/* ---------- Progress Sharing Controls ---------- */
export const ProgressSharePage: React.FC = () => {
  const { learners, updateShareConfig, pushToast } = useApp();
  const [selectedId, setSelectedId] = useState(learners[0]?.id ?? '');
  const learner = learners.find((l) => l.id === selectedId) ?? learners[0];
  if (!learner) return null;

  const shareUrl = `${window.location.origin}/share/${learner.shareConfig.token}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      pushToast({ title: 'Progress link copied', tone: 'success' });
    } catch {
      pushToast({ title: 'Copy link ready', description: shareUrl, tone: 'info' });
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <PageHeader
        title="Progress Sharing"
        subtitle="Share a read-only summary with parents or sponsors without exposing contact or billing data."
        actions={
          <SelectField
            label=""
            aria-label="Learner share settings"
            value={learner.id}
            onChange={(e) => setSelectedId(e.target.value)}
            options={learners.map((l) => ({ label: l.name, value: l.id }))}
          />
        }
      />

      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Share2 className="h-5 w-5 text-[#49365F]" />
            <div>
              <h2 className="font-display text-base font-bold text-[#29242F]">Public Read-Only Link</h2>
              <p className="text-xs text-[#77717B]">Expires {learner.shareConfig.expiresAt} · {learner.shareConfig.views} views</p>
            </div>
          </div>
          <StatusLabel
            label={learner.shareConfig.enabled ? 'Active' : 'Disabled'}
            tone={learner.shareConfig.enabled ? 'success' : 'neutral'}
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            readOnly
            value={shareUrl}
            aria-label="Shareable progress link"
            className="h-10 flex-1 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] px-3 text-xs font-mono text-[#29242F]"
          />
          <Button variant="primary" onClick={copyLink} disabled={!learner.shareConfig.enabled}>
            <Copy className="h-4 w-4" /> Copy Link
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              updateShareConfig(learner.id, { enabled: !learner.shareConfig.enabled })
            }
          >
            {learner.shareConfig.enabled ? 'Disable Link' : 'Enable Link'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const token = `fg-${learner.name.split(' ')[0].toLowerCase()}-${Math.random().toString(36).slice(2, 6)}`;
              updateShareConfig(learner.id, { token, enabled: true, expiresAt: '2027-03-01' });
              pushToast({ title: 'Link regenerated', description: 'Previous link is now inactive.', tone: 'info' });
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Regenerate Token
          </Button>
          {learner.shareConfig.enabled && (
            <Link
              to={`/share/${learner.shareConfig.token}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#F2EEF7] px-3 text-xs font-semibold text-[#49365F] hover:bg-[#E7DDF2]"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Preview Public Page
            </Link>
          )}
        </div>

        <div className="rounded-xl bg-[#DFF2EB]/50 border border-[#3D9877]/30 p-3 text-xs text-[#22664E] flex items-start gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>Privacy protected: phone numbers, email addresses, home addresses, and payment receipts are never shown on the public link.</span>
        </div>
      </Card>
    </div>
  );
};

/* ---------- Public Read-Only Progress Page ---------- */
export const PublicProgressPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const { learners, courses } = useApp();
  const learner = learners.find((l) => l.shareConfig.token === token && l.shareConfig.enabled);

  return (
    <div className="min-h-screen bg-[#FAF7ED] px-4 py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <BrandLogo darkText />
          <Link to="/" className="text-xs font-semibold text-[#49365F] hover:underline">
            Back to FirstGear
          </Link>
        </div>

        {!learner ? (
          <Card className="py-12 text-center">
            <h1 className="font-display text-xl font-bold text-[#29242F]">Link Unavailable</h1>
            <p className="mt-2 text-sm text-[#77717B]">This progress share link is disabled or expired.</p>
          </Card>
        ) : (
          <>
            <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-[#705987]">Verified Training Snapshot</p>
                <h1 className="mt-1 font-display text-2xl font-bold text-[#29242F]">
                  {learner.name.split(' ')[0]}&apos;s Driving Progress
                </h1>
                <p className="text-xs text-[#77717B]">
                  {courses.find((c) => c.id === learner.courseId)?.name} · {learner.completedLessons} of {learner.totalLessons} lessons completed
                </p>
              </div>
              <ProgressRing value={computeOverallSkillProgress(learner.skills)} size={78} strokeWidth={7} color="#3D9877" />
            </Card>

            <Card>
              <h2 className="font-display text-base font-bold text-[#29242F] mb-4">Skill Milestones</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {learner.skills.map((s) => (
                  <div key={s.skill} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#29242F]">{s.skill}</span>
                      <span className="tabular-nums font-bold text-[#49365F]">{s.score}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#ECE7DA] overflow-hidden">
                      <div className="h-full rounded-full bg-[#3D9877]" style={{ width: `${s.score}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
};
