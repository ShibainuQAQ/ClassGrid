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
import { GlobalSettingsModal } from './components/GlobalSettingsModal';
import { isStarPopupHidden, WelcomeStarModal } from './components/WelcomeStarModal';
import { UpdateModal } from './components/UpdateModal';
import { ToastContainer } from './components/ToastContainer';
import { ActiveModal, UpdateCheckResult } from './types/schedule';
import { getIsoWeekday, getTodayStr, resolveDaySchedule, timeToMinutes } from './utils/dateUtils';
import { checkForAppUpdate, getSkippedVersion } from './utils/updater';
import {
  consumePendingSharedScreenshot,
  subscribeSharedScreenshot,
} from './utils/screenshotParser';

const AppShell: React.FC = () => {
  const { state, activeSchedule, activeTimeTable, currentSemesterWeek, isDark, wallpaperDataUrl, toast } =
    useScheduleStore();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modal, setModal] = useState<ActiveModal>(null);
  const [latestUpdate, setLatestUpdate] = useState<UpdateCheckResult | null>(null);
  const notifiedKeysRef = useRef<Set<string>>(new Set());

  const app = activeSchedule.appearance;
  const allowCustomBgInCurrentTheme = !(isDark && app.overrideThemeInDark);
  const hasCustomBg =
    allowCustomBgInCurrentTheme &&
    (app.backgroundType === 'solid' ||
      app.backgroundType === 'gradient' ||
      (app.backgroundType === 'image' && Boolean(wallpaperDataUrl)));
  const bgObjectPos =
    app.backgroundPosition === 'top'
      ? 'object-top'
      : app.backgroundPosition === 'bottom'
        ? 'object-bottom'
        : 'object-center';

  // Check if running in standalone floating widget mode
  const isStandaloneWidget =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('widget') === 'today';

  // Check shared screenshot intent on launch, otherwise show Star & feedback welcome popup
  useEffect(() => {
    if (isStandaloneWidget) return;
    consumePendingSharedScreenshot().then((dataUrl) => {
      if (dataUrl) {
        setModal({
          type: 'import',
          initialTab: 'screenshot',
          initialScreenshotDataUrl: dataUrl,
        });
      } else if (!isStarPopupHidden()) {
        setModal((prev) => prev ?? { type: 'welcomeStar' });
      }
    });
    return subscribeSharedScreenshot((dataUrl) => {
      setModal({
        type: 'import',
        initialTab: 'screenshot',
        initialScreenshotDataUrl: dataUrl,
      });
    });
  }, [isStandaloneWidget]);

  // Automatic silent version check on app launch (respects 全局设置 -> 自动检查更新)
  useEffect(() => {
    if (isStandaloneWidget || !state.globalSettings.autoCheckUpdate) return;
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
  }, [isStandaloneWidget, state.globalSettings.autoCheckUpdate]);

  // Background reminder loop (honors holidayDnd, classEndReminder, countdownReminder)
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
        {
          includeOtherWeek: false,
          todayStr,
          dateAdjustments: state.dateAdjustments,
          holidayDndEnabled: state.globalSettings.holidayDndEnabled,
        },
      );

      // Skip course reminders on statutory holidays when holidayDnd is enabled
      const skipCourseNotify = state.reminders.holidayDnd && info.isLegalHoliday;

      if (!skipCourseNotify) {
        for (const slot of info.slots) {
          const startMin = timeToMinutes(slot.startTimeText);
          const endMin = timeToMinutes(slot.endTimeText);
          if (startMin >= 0) {
            const delta = startMin - nowMin;
            const key = `start-${todayStr}-${slot.courseTime.id}`;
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
                new Notification('ClassGrid 上课提醒', { body: msg, icon: '/icon.svg' });
              }
            }
          }

          if (state.reminders.classEndReminder && endMin > 0) {
            const endDelta = endMin - nowMin;
            const endKey = `end-${todayStr}-${slot.courseTime.id}`;
            if (endDelta >= 0 && endDelta <= 1 && !notifiedKeysRef.current.has(endKey)) {
              notifiedKeysRef.current.add(endKey);
              const msg = `下课提醒：「${slot.course.courseName}」即将下课`;
              toast(msg, 'info');
              if (state.reminders.soundEnabled) playChimeSound();
              if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                new Notification('ClassGrid 下课提醒', { body: msg, icon: '/icon.svg' });
              }
            }
          }
        }
      }

      // Countdown reminders on the target date
      if (state.reminders.countdownReminder) {
        for (const cd of state.countdowns) {
          if (cd.date !== todayStr) continue;
          const cdKey = `cd-${todayStr}-${cd.id}`;
          if (!notifiedKeysRef.current.has(cdKey)) {
            notifiedKeysRef.current.add(cdKey);
            const msg = `今日倒数日提醒：${cd.title}${cd.location ? ` · ${cd.location}` : ''}`;
            toast(msg, 'info');
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              new Notification('ClassGrid 倒计时提醒', { body: msg, icon: '/icon.svg' });
            }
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
    state.dateAdjustments,
    state.globalSettings.holidayDndEnabled,
    state.countdowns,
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
        {/* Full-screen WakeUp Custom Background Layer (clips neatly inside mobile bezel) */}
        {hasCustomBg && (
          <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
            {app.backgroundType === 'solid' && (
              <div className="absolute inset-0" style={{ backgroundColor: app.backgroundColor }} />
            )}
            {app.backgroundType === 'gradient' && (
              <div className="absolute inset-0" style={{ backgroundImage: app.backgroundGradient }} />
            )}
            {app.backgroundType === 'image' && wallpaperDataUrl && (
              <img
                src={wallpaperDataUrl}
                alt=""
                className={`absolute inset-0 w-full h-full object-cover scale-105 ${bgObjectPos}`}
                style={{
                  filter: app.backgroundBlur > 0 ? `blur(${app.backgroundBlur}px)` : undefined,
                }}
              />
            )}
            {app.backgroundDim !== 0 && (
              <div
                className="absolute inset-0"
                style={{
                  backgroundColor:
                    app.backgroundDim > 0
                      ? `rgba(0,0,0,${Math.min(0.75, app.backgroundDim)})`
                      : `rgba(255,255,255,${Math.min(0.75, Math.abs(app.backgroundDim))})`,
                }}
              />
            )}
          </div>
        )}

        <TopBar
          hasCustomBg={hasCustomBg}
          onOpenDrawer={() => setDrawerOpen(true)}
          onOpenModal={setModal}
        />

        {state.activeView === 'week' ? (
          <TimetableGrid hasCustomBg={hasCustomBg} onOpenModal={setModal} />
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
        {modal?.type === 'appearance' && (
          <AppearanceModal
            initialSection={modal.initialSection}
            onClose={() => setModal(null)}
          />
        )}
        {modal?.type === 'import' && (
          <ImportModal
            initialTab={modal.initialTab}
            initialScreenshotDataUrl={modal.initialScreenshotDataUrl}
            onClose={() => setModal(null)}
          />
        )}
        {modal?.type === 'export' && (
          <ExportShareModal initialTab={modal.initialTab} onClose={() => setModal(null)} />
        )}
        {modal?.type === 'holiday' && (
          <HolidayOverrideModal initialTab={modal.initialTab} onClose={() => setModal(null)} />
        )}
        {modal?.type === 'countdown' && <CountdownModal onClose={() => setModal(null)} />}
        {modal?.type === 'widget' && <WidgetStudioModal onClose={() => setModal(null)} />}
        {modal?.type === 'reminders' && <ReminderSettingsModal onClose={() => setModal(null)} />}
        {modal?.type === 'globalSettings' && (
          <GlobalSettingsModal
            latestUpdate={latestUpdate}
            onOpenModal={setModal}
            onClose={() => setModal(null)}
          />
        )}
        {modal?.type === 'welcomeStar' && (
          <WelcomeStarModal onClose={() => setModal(null)} />
        )}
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
