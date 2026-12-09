import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { OnboardingSignIn } from './components/OnboardingSignIn'
import { MixHome } from './components/MixHome'
import { SourceInbox } from './components/SourceInbox'
import { AutoRemindersPanel } from './components/AutoRemindersPanel'
import { GoogleConnect } from './components/GoogleConnect'
import { BlinkHeaderPet } from './components/BlinkHeaderPet'
import { FloatingPetButton } from './components/FloatingPetButton'
import { PetScreen } from './components/PetScreen'
import { AppMenu } from './components/AppMenu'
import { DailyTodoList } from './components/DailyTodoList'
import { TaskGroupsPanel } from './components/TaskGroupsPanel'
import { AgendaView } from './components/AgendaView'
import { GoalsPanel } from './components/GoalsPanel'
import { JournalPanel } from './components/JournalPanel'
import { HabitsReportsPanel } from './components/HabitsReportsPanel'
import { PetStorePanel } from './components/PetStorePanel'
import { PetStorePrompt } from './components/PetStorePrompt'
import { PullDecisionSheet } from './components/PullDecisionSheet'
import { goalsNeedingPrompt } from './lib/goals'
import {
  countAffordableNew,
  ensurePetStore,
  newlyAvailableItems,
} from './lib/petStore'
import { petXp } from './lib/pet'
import { LeaveNowMoment } from './components/LeaveNowMoment'
import { UpdateAvailableSheet } from './components/UpdateAvailableSheet'
import { useAppState } from './hooks/useAppState'
import { dayKey } from './lib/dailyTodos'
import { isAndroidNative } from './lib/platform'
import {
  checkForAppUpdate,
  dismissUpdateTag,
  downloadAndInstallUpdate,
  markUpdateChecked,
  openReleaseInBrowser,
  retryInstallFromPath,
  shouldAutoCheckUpdates,
  wasUpdateDismissed,
  type DownloadInstallResult,
  type InstalledVersion,
  type LatestUpdateInfo,
} from './lib/appUpdate'
import { setWidgetDeepLinkHandler } from './lib/widgetDeepLink'

export default function App() {
  const {
    state,
    pulling,
    toast,
    toastUndo,
    pullStatus,
    pendingCandidates,
    upcomingEvents,
    focusEventId,
    clearFocusEvent,
    dismissHero,
    scheduleCandidate,
    dismissCandidate,
    pullSources,
    setDefaultStack,
    updateStack,
    setEventStack,
    setEventCategory,
    addManualEntry,
    toggleAutoAdd,
    petReact,
    petSpeak,
    hardReset,
    notifyCaptureImported,
    ensureDayTodos,
    addDailyTodo,
    toggleDailyTodo,
    removeDailyTodo,
    setTodoRepeat,
    pullGroupItemToDaily,
    pullGroupItemToCalendar,
    addMoodCheckIn,
    addGoal,
    archiveGoal,
    addJournalEntry,
    removeJournalEntry,
    toggleEventComplete,
    buyPetStoreItem,
    equipPetStoreItem,
    dismissPetStorePrompts,
  } = useAppState()

  const [menuOpen, setMenuOpen] = useState(false)
  const [petScreenOpen, setPetScreenOpen] = useState(false)
  const [menuFocusSection, setMenuFocusSection] = useState<
    | 'todos'
    | 'groups'
    | 'agenda'
    | 'goals'
    | 'journal'
    | 'habits'
    | 'store'
    | null
  >(null)
  const [storePromptOpen, setStorePromptOpen] = useState(true)
  const [uiFocusEventId, setUiFocusEventId] = useState<string | null>(null)
  const [pullSheetOpen, setPullSheetOpen] = useState(false)
  const [leaveMomentOpen, setLeaveMomentOpen] = useState(false)
  const [updateOpen, setUpdateOpen] = useState(false)
  const [updatePhase, setUpdatePhase] = useState<
    'idle' | 'checking' | 'ready' | 'downloading' | 'permission' | 'done' | 'error'
  >('idle')
  const [updateProgress, setUpdateProgress] = useState(0)
  const [updateInstalled, setUpdateInstalled] = useState<InstalledVersion | null>(
    null,
  )
  const [updateLatest, setUpdateLatest] = useState<LatestUpdateInfo | null>(null)
  const [updateMessage, setUpdateMessage] = useState<string | null>(null)
  const [updateResult, setUpdateResult] = useState<DownloadInstallResult | null>(
    null,
  )
  const activeFocusId = uiFocusEventId ?? focusEventId

  const closeMenu = useCallback(() => {
    setMenuOpen(false)
    setMenuFocusSection(null)
  }, [])
  const openMenu = useCallback(() => setMenuOpen(true), [])
  const openPullSheet = useCallback(() => {
    setMenuOpen(false)
    setPullSheetOpen(true)
  }, [])
  const openAgendaMenu = useCallback(() => {
    setMenuFocusSection('agenda')
    setMenuOpen(true)
  }, [])
  const openStoreMenu = useCallback(() => {
    setStorePromptOpen(false)
    dismissPetStorePrompts()
    setMenuFocusSection('store')
    setMenuOpen(true)
  }, [dismissPetStorePrompts])
  const openPetScreen = useCallback(() => {
    setMenuOpen(false)
    setPetScreenOpen(true)
  }, [])
  const closePetScreen = useCallback(() => setPetScreenOpen(false), [])

  // Android widget taps: pet → companion screen; agenda → menu agenda section.
  useEffect(() => {
    setWidgetDeepLinkHandler((target) => {
      if (target === 'pet') {
        setMenuOpen(false)
        setMenuFocusSection(null)
        setPetScreenOpen(true)
        return
      }
      setPetScreenOpen(false)
      setMenuFocusSection('agenda')
      setMenuOpen(true)
    })
    return () => setWidgetDeepLinkHandler(null)
  }, [])

  const runUpdateCheck = useCallback(async (opts?: { forceSheet?: boolean }) => {
    if (!isAndroidNative()) return
    setUpdatePhase('checking')
    setUpdateMessage(null)
    setUpdateResult(null)
    if (opts?.forceSheet) setUpdateOpen(true)
    try {
      const result = await checkForAppUpdate()
      markUpdateChecked()
      setUpdateInstalled(result.installed)
      setUpdateLatest(result.latest)
      if (result.available && result.latest?.tag) {
        if (!wasUpdateDismissed(result.latest.tag) || opts?.forceSheet) {
          setUpdatePhase('ready')
          setUpdateMessage(
            `New build ${result.latest.versionName || result.latest.tag} is ready.`,
          )
          setUpdateOpen(true)
        } else {
          setUpdatePhase('idle')
        }
      } else if (opts?.forceSheet) {
        setUpdatePhase(result.error ? 'error' : 'ready')
        setUpdateMessage(
          result.hint ||
            result.error ||
            'You’re on the latest published APK.',
        )
        setUpdateOpen(true)
      } else {
        setUpdatePhase('idle')
      }
    } catch (err) {
      if (opts?.forceSheet) {
        setUpdatePhase('error')
        setUpdateMessage(
          err instanceof Error ? err.message : 'Update check failed.',
        )
        setUpdateOpen(true)
      }
    }
  }, [])

  useEffect(() => {
    if (!isAndroidNative()) return
    if (!shouldAutoCheckUpdates()) return
    const timer = window.setTimeout(() => {
      void runUpdateCheck()
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [runUpdateCheck])

  const handleUpdateDownload = useCallback(async () => {
    if (!updateLatest?.ok) return
    setUpdatePhase('downloading')
    setUpdateProgress(0)
    setUpdateMessage('Downloading APK…')
    const result = await downloadAndInstallUpdate(updateLatest, (pct) => {
      setUpdateProgress(pct)
    })
    setUpdateResult(result)
    if (result.ok) {
      setUpdatePhase('done')
      setUpdateMessage('System installer opened — confirm Install.')
      return
    }
    if (result.needsSettings || result.error === 'install_permission_required') {
      setUpdatePhase('permission')
      setUpdateMessage(
        result.hint ||
          'Allow LUMINA to install unknown apps, then tap Install again.',
      )
      return
    }
    setUpdatePhase('error')
    setUpdateMessage(
      result.hint || result.error || 'Download failed. Try GitHub release.',
    )
  }, [updateLatest])

  const handleRetryInstall = useCallback(async () => {
    if (!updateResult?.path) {
      await handleUpdateDownload()
      return
    }
    const result = await retryInstallFromPath(updateResult.path)
    setUpdateResult(result)
    if (result.ok) {
      setUpdatePhase('done')
      setUpdateMessage('System installer opened — confirm Install.')
      return
    }
    if (result.needsSettings) {
      setUpdatePhase('permission')
      setUpdateMessage(result.hint || 'Allow unknown apps, then retry.')
      return
    }
    setUpdatePhase('error')
    setUpdateMessage(result.hint || result.error || 'Install failed.')
  }, [updateResult, handleUpdateDownload])

  const openUpdateFromMenu = useCallback(() => {
    closeMenu()
    void runUpdateCheck({ forceSheet: true })
  }, [closeMenu, runUpdateCheck])

  const inboxCount = pendingCandidates.length
  const leadCandidate = pendingCandidates[0] ?? null

  const leaveEvent = useMemo(() => {
    if (!activeFocusId) return null
    return upcomingEvents.find((e) => e.id === activeFocusId) ?? null
  }, [activeFocusId, upcomingEvents])

  // Cap notification tap → leave-now glass moment
  useEffect(() => {
    if (toast === 'Opened from reminder' && leaveEvent) {
      setLeaveMomentOpen(true)
    }
  }, [toast, leaveEvent])

  const handleTopPull = useCallback(async () => {
    setPullSheetOpen(true)
    await pullSources()
  }, [pullSources])

  const todayTodoCount = useMemo(() => {
    const key = dayKey()
    return (state.dailyTodos ?? []).filter((t) => t.date === key && !t.done)
      .length
  }, [state.dailyTodos])

  const goalNudgeCount = useMemo(
    () => goalsNeedingPrompt(state.goals ?? []).length,
    [state.goals],
  )
  const petStore = useMemo(
    () => ensurePetStore(state.petStore),
    [state.petStore],
  )
  const newStoreItems = useMemo(
    () => newlyAvailableItems(petStore, petXp(state.pet)),
    [petStore, state.pet],
  )
  // Re-arm unlock toast when growth unlocks new catalog rows (Later only
  // dismisses current ids; new stage aisles should soft-prompt again).
  // Still deferred while Pull / leave / update sheets are open.
  const newStoreItemKey = newStoreItems.map((i) => i.id).join('|')
  useEffect(() => {
    if (newStoreItemKey) setStorePromptOpen(true)
  }, [newStoreItemKey])
  const storeBadgeCount = useMemo(
    () => countAffordableNew(petStore, petXp(state.pet)),
    [petStore, state.pet],
  )

  // Core loop first; drop Feelings/Blink duplicates (home check-in + pet FAB).
  const menuSections = useMemo(
    () => [
      {
        id: 'inbox' as const,
        title: 'Inbox',
        hint: 'Waiting pulls',
        accent: 'coral' as const,
        badge:
          inboxCount > 0 ? (
            <span className="section-badge section-badge-hot">{inboxCount}</span>
          ) : (
            <span className="section-badge">clear</span>
          ),
        children: (
          <SourceInbox
            candidates={pendingCandidates}
            pulling={pulling}
            autoAdd={state.autoAddHighConfidence}
            pullStatus={pullStatus}
            onPull={pullSources}
            onSchedule={scheduleCandidate}
            onDismiss={dismissCandidate}
            onToggleAutoAdd={toggleAutoAdd}
            onCaptureImported={({ added }) => notifyCaptureImported(added)}
            onOpenPullSheet={openPullSheet}
          />
        ),
      },
      {
        id: 'todos' as const,
        title: 'Todos',
        hint: 'Today',
        accent: 'cyan' as const,
        badge:
          todayTodoCount > 0 ? (
            <span className="section-badge">{todayTodoCount} open</span>
          ) : undefined,
        children: (
          <DailyTodoList
            todos={state.dailyTodos ?? []}
            onEnsureDay={ensureDayTodos}
            onAdd={addDailyTodo}
            onToggle={toggleDailyTodo}
            onRemove={removeDailyTodo}
            onSetRepeat={setTodoRepeat}
          />
        ),
      },
      {
        id: 'google' as const,
        title: 'Google',
        hint: 'Calendar + Gmail',
        accent: 'sky' as const,
        children: <GoogleConnect />,
      },
      {
        id: 'reminders' as const,
        title: 'Reminders',
        hint: 'Soft defaults',
        accent: 'lime' as const,
        children: (
          <AutoRemindersPanel
            stacks={state.stacks}
            defaultStackId={state.defaultStackId}
            onSetDefault={setDefaultStack}
            onUpdateStack={updateStack}
          />
        ),
      },
      {
        id: 'groups' as const,
        title: 'Groups',
        hint: 'Presets → day / cal',
        accent: 'sky' as const,
        children: (
          <TaskGroupsPanel
            groups={state.taskGroups ?? []}
            onPullToDaily={pullGroupItemToDaily}
            onPullToCalendar={pullGroupItemToCalendar}
          />
        ),
      },
      {
        id: 'agenda' as const,
        title: 'Agenda',
        hint: 'Day + month',
        accent: 'lime' as const,
        children: (
          <AgendaView
            todos={state.dailyTodos ?? []}
            events={state.events}
            onEnsureDay={ensureDayTodos}
            onAdd={addDailyTodo}
            onToggle={toggleDailyTodo}
            onRemove={removeDailyTodo}
            onSetRepeat={setTodoRepeat}
            onToggleEventComplete={toggleEventComplete}
          />
        ),
      },
      {
        id: 'goals' as const,
        title: 'Goals',
        hint: 'W · M · Y',
        accent: 'amber' as const,
        badge:
          goalNudgeCount > 0 ? (
            <span className="section-badge">{goalNudgeCount} open</span>
          ) : undefined,
        children: (
          <GoalsPanel
            goals={state.goals ?? []}
            groups={state.taskGroups ?? []}
            todos={state.dailyTodos ?? []}
            events={state.events}
            onAdd={addGoal}
            onArchive={archiveGoal}
          />
        ),
      },
      {
        id: 'journal' as const,
        title: 'Journal',
        hint: 'Keywords',
        accent: 'coral' as const,
        children: (
          <JournalPanel
            entries={state.journalEntries ?? []}
            goals={state.goals ?? []}
            onAdd={addJournalEntry}
            onRemove={removeJournalEntry}
          />
        ),
      },
      {
        id: 'habits' as const,
        title: 'Habits',
        hint: 'Moods · done',
        accent: 'cyan' as const,
        children: (
          <HabitsReportsPanel
            todos={state.dailyTodos ?? []}
            events={state.events}
            groups={state.taskGroups ?? []}
            goals={state.goals ?? []}
            journal={state.journalEntries ?? []}
            checkIns={state.moodCheckIns ?? []}
          />
        ),
      },
      {
        id: 'store' as const,
        title: 'Store',
        hint: 'Sparks · looks',
        accent: 'coral' as const,
        badge:
          storeBadgeCount > 0 ? (
            <span className="section-badge section-badge-hot">
              {storeBadgeCount} new
            </span>
          ) : (
            <span className="section-badge">{petStore.spark} spark</span>
          ),
        children: (
          <PetStorePanel
            pet={state.pet}
            store={petStore}
            onBuy={buyPetStoreItem}
            onEquip={equipPetStoreItem}
          />
        ),
      },
    ],
    [
      inboxCount,
      todayTodoCount,
      goalNudgeCount,
      storeBadgeCount,
      petStore,
      pendingCandidates,
      pulling,
      state.autoAddHighConfidence,
      state.stacks,
      state.defaultStackId,
      state.pet,
      state.dailyTodos,
      state.taskGroups,
      state.events,
      state.goals,
      state.journalEntries,
      state.moodCheckIns,
      pullStatus,
      pullSources,
      scheduleCandidate,
      dismissCandidate,
      toggleAutoAdd,
      notifyCaptureImported,
      setDefaultStack,
      updateStack,
      buyPetStoreItem,
      equipPetStoreItem,
      openPullSheet,
      ensureDayTodos,
      addDailyTodo,
      toggleDailyTodo,
      removeDailyTodo,
      setTodoRepeat,
      pullGroupItemToDaily,
      pullGroupItemToCalendar,
      toggleEventComplete,
      addGoal,
      archiveGoal,
      addJournalEntry,
      removeJournalEntry,
    ],
  )

  if (!state.hasSeenHero) {
    return (
      <OnboardingSignIn
        onEnter={dismissHero}
        onPullAndEnter={async () => {
          setPullSheetOpen(true)
          dismissHero()
          await pullSources()
        }}
      />
    )
  }

  return (
    <div className="app-shell app-shell--calendar-first app-shell--mix">
      <div className="mix-aurora" aria-hidden>
        <span className="mix-aurora-orb mix-aurora-orb--cyan" />
        <span className="mix-aurora-orb mix-aurora-orb--coral" />
        <span className="mix-aurora-orb mix-aurora-orb--lime" />
      </div>

      {!menuOpen && (
        <header className="topbar topbar--calendar topbar--mix">
          <div className="topbar-brand-row">
            <BlinkHeaderPet pet={state.pet} onOpen={openPetScreen} />
            <div>
              <div className="brand-mark">LUMINA</div>
              <div className="brand-sub">
                <span className="brand-sub-full">ADHD Calendar Companion</span>
                <span className="brand-sub-short">Companion</span>
              </div>
            </div>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm topbar-pull"
              onClick={() => void handleTopPull()}
              disabled={pulling}
            >
              {pulling ? 'Scanning…' : 'Pull'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm menu-trigger"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-haspopup="dialog"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                openMenu()
              }}
            >
              <span className="menu-trigger-icon" aria-hidden>
                <span />
                <span />
                <span />
              </span>
              {inboxCount > 0 && (
                <span className="menu-trigger-badge">{inboxCount}</span>
              )}
            </button>
          </div>
        </header>
      )}

      <main className="layout layout-calendar layout-mix">
        <MixHome
          events={upcomingEvents}
          stacks={state.stacks}
          pet={state.pet}
          dailyTodos={state.dailyTodos ?? []}
          moodCheckIns={state.moodCheckIns ?? []}
          onChangeStack={setEventStack}
          onChangeCategory={setEventCategory}
          onAddEntry={addManualEntry}
          focusEventId={activeFocusId}
          onFocusConsumed={() => {
            setUiFocusEventId(null)
            clearFocusEvent()
          }}
          onOpenEvent={(id) => setUiFocusEventId(id)}
          onEnsureDayTodos={ensureDayTodos}
          onAddDailyTodo={addDailyTodo}
          onToggleDailyTodo={toggleDailyTodo}
          onRemoveDailyTodo={removeDailyTodo}
          onSetTodoRepeat={setTodoRepeat}
          onAddMoodCheckIn={addMoodCheckIn}
          onOpenAgenda={openAgendaMenu}
          onPull={() => void handleTopPull()}
        />
      </main>

      <AppMenu
        open={menuOpen}
        onClose={closeMenu}
        sections={menuSections}
        initialSection={menuFocusSection}
        footer={
          <>
            {isAndroidNative() && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={openUpdateFromMenu}
              >
                Check for updates
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                hardReset()
                closeMenu()
              }}
            >
              Reset calendar
            </button>
          </>
        }
      />

      <PullDecisionSheet
        open={pullSheetOpen}
        candidate={leadCandidate}
        remaining={inboxCount}
        pulling={pulling}
        pullStatus={pullStatus}
        onAdd={(id) => {
          scheduleCandidate(id)
        }}
        onSkip={(id) => {
          dismissCandidate(id)
        }}
        onClose={() => setPullSheetOpen(false)}
      />

      <LeaveNowMoment
        open={leaveMomentOpen}
        event={leaveEvent}
        stacks={state.stacks}
        onOpenEvent={() => {
          if (leaveEvent) setUiFocusEventId(leaveEvent.id)
          setLeaveMomentOpen(false)
        }}
        onDismiss={() => setLeaveMomentOpen(false)}
      />

      <UpdateAvailableSheet
        open={updateOpen}
        phase={updatePhase === 'idle' ? 'ready' : updatePhase}
        progress={updateProgress}
        installed={updateInstalled}
        latest={updateLatest}
        message={updateMessage}
        lastResult={updateResult}
        onClose={() => {
          if (updateLatest?.tag) dismissUpdateTag(updateLatest.tag)
          setUpdateOpen(false)
        }}
        onDownload={() => void handleUpdateDownload()}
        onOpenRelease={() => {
          if (updateLatest) void openReleaseInBrowser(updateLatest)
        }}
        onRetryInstall={() => void handleRetryInstall()}
        onCheckAgain={() => void runUpdateCheck({ forceSheet: true })}
      />

      {storePromptOpen &&
        newStoreItems.length > 0 &&
        !menuOpen &&
        !petScreenOpen &&
        !pullSheetOpen &&
        !leaveMomentOpen &&
        !updateOpen && (
        <PetStorePrompt
          items={newStoreItems}
          spark={petStore.spark}
          onOpenStore={openStoreMenu}
          onDismiss={() => {
            setStorePromptOpen(false)
            dismissPetStorePrompts()
          }}
        />
      )}

      <FloatingPetButton
        pet={state.pet}
        store={petStore}
        onOpen={openPetScreen}
        hidden={
          menuOpen ||
          petScreenOpen ||
          pullSheetOpen ||
          leaveMomentOpen ||
          updateOpen ||
          (storePromptOpen && newStoreItems.length > 0)
        }
      />

      <PetScreen
        open={petScreenOpen}
        pet={state.pet}
        store={petStore}
        onClose={closePetScreen}
        onReact={petReact}
        onSpeak={petSpeak}
      />

      <AnimatePresence>
        {toast && toast !== 'Opened from reminder' && (
          <motion.div
            className={`toast${toastUndo ? ' toast--undo' : ''}`}
            role="status"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
          >
            <span className="toast-copy">{toast}</span>
            {toastUndo && (
              <button
                type="button"
                className="toast-undo"
                onClick={() => toastUndo()}
              >
                Undo
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
