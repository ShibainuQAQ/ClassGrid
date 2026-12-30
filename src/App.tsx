import React, { useEffect, useRef, useState } from 'react';
import { ScheduleProvider, useScheduleStore } from './store/useScheduleStore';
import { TopBar } from './components/TopBar';
import { TimetableGrid } from './components/TimetableGrid';
import { TodayView } from './components/TodayView';
import { FunctionDrawer } from './components/FunctionDrawer';
import { CourseDetailModal } from './components/CourseDetailModal';
import { CourseEditorModal } from './components/CourseEditorModal';
import { CourseListModal } from './components/CourseListModal';
import { ScheduleManagerModal } from './components/ScheduleManagerModal';
import { TimeTableModal } from './components/TimeTableModal';
import { AppearanceModal } from './components/AppearanceModal';
import { ImportModal } from './components/ImportModal';
import { ExportShareModal } from './components/ExportShareModal';
import { HolidayOverrideModal } from './components/HolidayOverrideModal';
import { CountdownModal } from './components/CountdownModal';
import { StandaloneTodayWidget, WidgetStudioModal } from './components/WidgetStudioModal';
import { playChimeSound, ReminderSettingsModal } from './components/ReminderSettingsModal';
import { UpdateModal } from './components/UpdateModal';
import { ToastContainer } from './components/ToastContainer';
import { ActiveModal, UpdateCheckResult } from './types/schedule';
import { getIsoWeekday, getTodayStr, resolveDaySchedule, timeToMinutes } from './utils/dateUtils';
import { checkForAppUpdate, getSkippedVersion } from './utils/updater';

const AppShell: React.FC = () => {
  const { state, activeSchedule, activeTimeTable, currentSemesterWeek, toast } = useScheduleStore();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modal, setModal] = useState<ActiveModal>(null);
  const [latestUpdate, setLatestUpdate] = useState<UpdateCheckResult | null>(null);
  const notifiedKeysRef = useRef<Set<string>>(new Set());

  // Check if running in standalone floating widget mode
  const isStandaloneWidget =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('widget') === 'today';

  // Automatic silent version check on app launch
  useEffect(() => {
    if (isStandaloneWidget) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const result = await checkForAppUpdate();
        if (cancelled) return;
        setLatestUpdate(result);
        if (result.hasUpdate && result.latestVersion !== getSkippedVersion()) {
          setModal((prev) => (prev ? prev : { type: 'update', initialResult: result }));
        }
      } catch {
        // Silent failure on launch check (offline or GitHub API rate limit)
      }
    }, 1500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isStandaloneWidget]);

  // Background reminder loop
  useEffect(() => {
    if (!state.reminders.enabled || isStandaloneWidget) return;
    const check = () => {
      const now = new Date();
      const todayStr = getTodayStr();
      const todayIso = getIsoWeekday(now);
      const nowMin = now.getHours() * 60 + now.getMinutes();

      const info = resolveDaySchedule(
        activeSchedule,
        activeTimeTable,
        Math.max(1, currentSemesterWeek),
        todayIso,
        todayStr,
        state.holidayOverrides,
        { includeOtherWeek: false, todayStr },
      );

      for (const slot of info.slots) {
        const startMin = timeToMinutes(slot.startTimeText);
        if (startMin < 0) continue;
        const delta = startMin - nowMin;
        const key = `${todayStr}-${slot.courseTime.id}`;
        if (
          delta > 0 &&
          delta <= state.reminders.minutesBefore &&
          !notifiedKeysRef.current.has(key)
        ) {
          notifiedKeysRef.current.add(key);
          const msg = `${delta} 分钟后上课：${slot.course.courseName}${
            slot.courseTime.room ? ` @ ${slot.courseTime.room}` : ''
          }`;
          toast(msg, 'info');
          if (state.reminders.soundEnabled) playChimeSound();
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification('WakeUp 课程提醒', { body: msg, icon: '/icon.svg' });
          }
        }
      }
    };
    check();
    const timer = setInterval(check, 30000);
    return () => clearInterval(timer);
  }, [
    state.reminders,
    state.holidayOverrides,
    activeSchedule,
    activeTimeTable,
    currentSemesterWeek,
    isStandaloneWidget,
    toast,
  ]);

  if (isStandaloneWidget) {
    return <StandaloneTodayWidget />;
  }

  return (
    <div className="min-h-screen h-screen flex items-center justify-center">
      <div
        className={`relative flex flex-col w-full h-full transition-all duration-300 overflow-hidden ${
          state.compactMobileFrame
            ? 'lg:w-[412px] lg:h-[860px] lg:rounded-[38px] lg:shadow-2xl lg:border-[6px] lg:border-zinc-900 dark:lg:border-zinc-700'
            : ''
        }`}
        style={{ backgroundColor: 'var(--bg-page)' }}
      >
        <TopBar onOpenDrawer={() => setDrawerOpen(true)} onOpenModal={setModal} />

        {state.activeView === 'week' ? (
          <TimetableGrid onOpenModal={setModal} />
        ) : (
          <TodayView onOpenModal={setModal} />
        )}

        <FunctionDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          onOpenModal={setModal}
          latestUpdate={latestUpdate}
        />

        {modal?.type === 'courseDetail' && (
          <CourseDetailModal
            slots={modal.slots}
            day={modal.day}
            week={modal.week}
            dateStr={modal.dateStr}
            onClose={() => setModal(null)}
            onOpenModal={setModal}
          />
        )}
        {modal?.type === 'courseEditor' && (
          <CourseEditorModal
            courseId={modal.courseId}
            prefillDay={modal.prefillDay}
            prefillNode={modal.prefillNode}
            addSlotOnly={modal.addSlotOnly}
            onClose={() => setModal(null)}
          />
        )}
        {modal?.type === 'courseList' && (
          <CourseListModal
            initialTab={modal.initialTab}
            onClose={() => setModal(null)}
            onOpenModal={setModal}
          />
        )}
        {modal?.type === 'scheduleManager' && (
          <ScheduleManagerModal onClose={() => setModal(null)} />
        )}
        {modal?.type === 'timeTable' && <TimeTableModal onClose={() => setModal(null)} />}
        {modal?.type === 'appearance' && <AppearanceModal onClose={() => setModal(null)} />}
        {modal?.type === 'import' && (
          <ImportModal initialTab={modal.initialTab} onClose={() => setModal(null)} />
        )}
        {modal?.type === 'export' && (
          <ExportShareModal initialTab={modal.initialTab} onClose={() => setModal(null)} />
        )}
        {modal?.type === 'holiday' && <HolidayOverrideModal onClose={() => setModal(null)} />}
        {modal?.type === 'countdown' && <CountdownModal onClose={() => setModal(null)} />}
        {modal?.type === 'widget' && <WidgetStudioModal onClose={() => setModal(null)} />}
        {modal?.type === 'reminders' && <ReminderSettingsModal onClose={() => setModal(null)} />}
        {modal?.type === 'update' && (
          <UpdateModal
            initialResult={modal.initialResult}
            onResultChange={setLatestUpdate}
            onClose={() => setModal(null)}
          />
        )}
      </div>

      <ToastContainer />
    </div>
  );
};

export const App: React.FC = () => (
  <ScheduleProvider>
    <AppShell />
  </ScheduleProvider>
);

export default App;
