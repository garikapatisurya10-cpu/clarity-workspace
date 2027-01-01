import React, { useState } from 'react';
import {
  Briefcase,
  ChevronDown,
  ChevronRight,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelTop,
  Settings,
  Sun,
  User,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { AppSection } from '@/types/models';
import { useTheme } from '@/components/theme/ThemeProvider';
import { usePreferences } from '@/components/settings/PreferencesProvider';
import { useCloudSync } from '@/components/auth/CloudSyncProvider';
import { useWorkspace } from '@/data/DataProvider';
import { SettingsDialog } from '@/components/settings/SettingsDialog';
import { ClarityBrand } from '@/components/brand/ClarityLogo';
import {
  EventsIcon,
  HabitsIcon,
  HomeIcon,
  MilestonesIcon,
  ScratchbookIcon,
  SummaryIcon,
  TasksIcon,
} from '@/components/brand/SectionIcons';
import { SECTION_THEMES } from '@/lib/sectionThemes';
import { cn } from '@/lib/utils';

interface NavItem {
  id: AppSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string; active?: boolean; inverted?: boolean }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', shortLabel: 'Home', icon: HomeIcon },
  { id: 'tasks', label: 'Tasks', shortLabel: 'Tasks', icon: TasksIcon },
  { id: 'habits', label: 'Habits', shortLabel: 'Habits', icon: HabitsIcon },
  { id: 'milestones', label: 'Milestones', shortLabel: 'Goals', icon: MilestonesIcon },
  { id: 'events', label: 'Events', shortLabel: 'Events', icon: EventsIcon },
  { id: 'summary', label: 'Summary', shortLabel: 'Brief', icon: SummaryIcon },
  { id: 'scratchbook', label: 'Scratchbook', shortLabel: 'Notes', icon: ScratchbookIcon },
];

const SIDEBAR_STORAGE_KEY = 'clarity-sidebar-collapsed';

interface AppShellProps {
  activeSection: AppSection;
  selectedEventId?: string | null;
  selectedMilestoneId?: string | null;
  onSelectSection: (section: AppSection) => void;
  onSelectEvent?: (eventId: string) => void;
  onSelectMilestone?: (milestoneId: string) => void;
  onToggleMenuBarPreview: () => void;
  menuBarPreviewOpen: boolean;
  children: React.ReactNode;
}

export function AppShell({
  activeSection,
  selectedEventId = null,
  selectedMilestoneId = null,
  onSelectSection,
  onSelectEvent,
  onSelectMilestone,
  onToggleMenuBarPreview,
  menuBarPreviewOpen,
  children,
}: AppShellProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const { preferences, activeSpace, requestSpaceSwitch } = usePreferences();
  const cloud = useCloudSync();
  const { events, milestones } = useWorkspace();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [milestonesExpanded, setMilestonesExpanded] = useState(false);
  const [eventsExpanded, setEventsExpanded] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const activeTheme = SECTION_THEMES[activeSection];
  const visibleNavItems =
    activeSpace === 'work' ? NAV_ITEMS : NAV_ITEMS.filter((i) => i.id !== 'summary');

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleLightDark = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <div
      className={cn(
        'flex h-full w-full flex-col text-foreground transition-colors duration-300 md:flex-row',
        activeTheme.canvasBgClass,
      )}
    >
      {/* Desktop macOS-style Collapsible Left Sidebar (Option C: Unified Bold + Solid Color Active Pill) */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 68 : 238 }}
        transition={{ type: 'spring', stiffness: 420, damping: 36 }}
        className={cn(
          'hidden h-full shrink-0 flex-col overflow-hidden border-r border-border transition-colors duration-300 md:flex',
          activeTheme.sidebarBgClass,
        )}
      >
        <div
          className={cn(
            'flex items-center pb-3 pt-4',
            collapsed ? 'flex-col gap-2.5 px-2' : 'justify-between px-4',
          )}
        >
          <ClarityBrand collapsed={collapsed} section={activeSection} />
          <button
            type="button"
            onClick={toggleCollapsed}
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10 cursor-pointer"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Personal / Work Isolated Workspace Switcher */}
        {preferences.workProfileEnabled && (
          <div className={cn('px-2.5 pb-1', collapsed && 'px-2')}>
            {collapsed ? (
              <button
                type="button"
                onClick={() => requestSpaceSwitch(activeSpace === 'personal' ? 'work' : 'personal')}
                title={`Space: ${activeSpace === 'work' ? 'Work' : 'Personal'} (click to switch)`}
                className="flex w-full items-center justify-center rounded-xl border border-border bg-card py-2 text-foreground shadow-2xs transition-colors hover:bg-accent cursor-pointer"
              >
                {activeSpace === 'work' ? (
                  <Briefcase className="h-3.5 w-3.5" />
                ) : (
                  <User className="h-3.5 w-3.5" />
                )}
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-border/80 bg-black/5 p-0.5 dark:bg-white/6">
                {(['personal', 'work'] as const).map((space) => {
                  const isSelected = activeSpace === space;
                  return (
                    <button
                      key={space}
                      type="button"
                      onClick={() => requestSpaceSwitch(space)}
                      className={cn(
                        'inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-bold transition-all cursor-pointer',
                        isSelected
                          ? 'bg-card text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {space === 'work' ? (
                        <Briefcase className="h-3 w-3" />
                      ) : (
                        <User className="h-3 w-3" />
                      )}
                      <span className="capitalize">{space}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <nav className="flex-1 space-y-1 overflow-y-auto overscroll-contain px-2.5 py-2">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            const itemTheme = SECTION_THEMES[item.id];
            const isMilestonesItem = item.id === 'milestones';
            const isEventsItem = item.id === 'events';
            const hasMilestonesTree = isMilestonesItem && !collapsed && milestones.length > 0;
            const hasEventsTree = isEventsItem && !collapsed && events.length > 0;
            const hasChevron = hasMilestonesTree || hasEventsTree;

            return (
              <div key={item.id} className="space-y-0.5">
                <div className="relative flex items-center">
                  <button
                    type="button"
                    onClick={() => onSelectSection(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      'group relative flex w-full items-center overflow-hidden rounded-xl transition-colors cursor-pointer',
                      collapsed ? 'justify-center px-0 py-2.5' : 'gap-3 px-3 py-2',
                      hasChevron && 'pr-8',
                      active
                        ? item.id === 'home'
                          ? 'text-white dark:text-slate-900'
                          : 'text-white'
                        : 'text-foreground/75 hover:bg-black/5 hover:text-foreground dark:hover:bg-white/8',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className={cn('absolute inset-0 rounded-xl', itemTheme.solidPillClass)}
                      />
                    )}
                    <Icon
                      active={active}
                      inverted={active}
                      className="relative z-10 h-[18px] w-[18px]"
                    />
                    {!collapsed && (
                      <span className="font-display relative z-10 truncate text-[13.5px] font-bold tracking-[-0.01em]">
                        {item.label}
                      </span>
                    )}
                  </button>

                  {hasMilestonesTree && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMilestonesExpanded((prev) => !prev);
                      }}
                      aria-label={milestonesExpanded ? 'Collapse milestones' : 'Expand milestones'}
                      title="Show milestones"
                      className={cn(
                        'absolute right-1.5 z-20 flex h-6 w-6 items-center justify-center rounded-lg transition-colors cursor-pointer',
                        active
                          ? 'text-white/85 hover:bg-white/15 hover:text-white'
                          : 'text-muted-foreground hover:bg-black/6 hover:text-foreground dark:hover:bg-white/10',
                      )}
                    >
                      {milestonesExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}

                  {hasEventsTree && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEventsExpanded((prev) => !prev);
                      }}
                      aria-label={eventsExpanded ? 'Collapse events' : 'Expand events'}
                      title="Show events"
                      className={cn(
                        'absolute right-1.5 z-20 flex h-6 w-6 items-center justify-center rounded-lg transition-colors cursor-pointer',
                        active
                          ? 'text-white/85 hover:bg-white/15 hover:text-white'
                          : 'text-muted-foreground hover:bg-black/6 hover:text-foreground dark:hover:bg-white/10',
                      )}
                    >
                      {eventsExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {/* Expandable Milestones dropdown — shows ONLY actual milestones */}
                {isMilestonesItem && !collapsed && (
                  <AnimatePresence initial={false}>
                    {milestonesExpanded && milestones.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden pl-4"
                      >
                        <div className="space-y-0.5 border-l border-border/80 py-1 pl-2.5">
                          {milestones.map((m) => {
                            const isMsActive =
                              activeSection === 'milestones' && selectedMilestoneId === m.id;
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => onSelectMilestone?.(m.id)}
                                className={cn(
                                  'flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-left text-[12px] font-medium transition-colors cursor-pointer',
                                  isMsActive
                                    ? 'bg-[#7f1d1d]/15 font-semibold text-[#7f1d1d] dark:bg-[#7f1d1d]/35 dark:text-[#fecaca]'
                                    : 'text-foreground/80 hover:bg-black/5 hover:text-foreground dark:hover:bg-white/8',
                                )}
                              >
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7f1d1d] dark:bg-[#fca5a5]" />
                                <span className="truncate">{m.title}</span>
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                )}

                {/* Expandable Events dropdown — shows ONLY actual events */}
                {isEventsItem && !collapsed && (
                  <AnimatePresence initial={false}>
                    {eventsExpanded && events.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden pl-4"
                      >
                        <div className="space-y-0.5 border-l border-border/80 py-1 pl-2.5">
                          {events.map((ev) => {
                            const isEvActive = activeSection === 'events' && selectedEventId === ev.id;
                            return (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={() => onSelectEvent?.(ev.id)}
                                className={cn(
                                  'flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-left text-[12px] font-medium transition-colors cursor-pointer',
                                  isEvActive
                                    ? 'bg-[#854d0e]/15 font-semibold text-[#854d0e] dark:bg-[#854d0e]/35 dark:text-[#fde68a]'
                                    : 'text-foreground/80 hover:bg-black/5 hover:text-foreground dark:hover:bg-white/8',
                                )}
                              >
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#854d0e] dark:bg-[#e6c27a]" />
                                <span className="truncate">{ev.title}</span>
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                )}
              </div>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-border/80 p-2.5">
          {preferences.menuBarWidgetEnabled && (
            <button
              type="button"
              onClick={onToggleMenuBarPreview}
              title={collapsed ? 'Menu Bar Widget' : undefined}
              className={cn(
                'flex w-full items-center rounded-xl text-xs font-semibold transition-colors cursor-pointer',
                collapsed ? 'justify-center py-2' : 'gap-2.5 px-3 py-2',
                menuBarPreviewOpen
                  ? 'bg-black/8 text-foreground dark:bg-white/12'
                  : 'text-muted-foreground hover:bg-black/5 hover:text-foreground dark:hover:bg-white/8',
              )}
            >
              <PanelTop className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">Menu Bar Widget</span>}
            </button>
          )}

          <div
            className={cn(
              'flex items-center pt-0.5',
              collapsed ? 'flex-col gap-1' : 'justify-between gap-1',
            )}
          >
            <button
              type="button"
              onClick={toggleLightDark}
              className={cn(
                'flex items-center rounded-xl text-xs font-semibold text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground dark:hover:bg-white/8 cursor-pointer',
                collapsed ? 'w-full justify-center py-2' : 'flex-1 gap-2.5 px-3 py-2',
              )}
              title="Toggle light/dark theme"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4 shrink-0" />
              ) : (
                <Moon className="h-4 w-4 shrink-0" />
              )}
              {!collapsed && (
                <span className="truncate">
                  {resolvedTheme === 'dark' ? 'Light mode' : 'Dark mode'}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className={cn(
                'relative rounded-xl p-2 text-muted-foreground transition-colors hover:bg-black/5 hover:text-foreground dark:hover:bg-white/8 cursor-pointer',
                collapsed && 'flex w-full justify-center',
              )}
              title={
                cloud.user
                  ? `Settings & Cloud Sync (${cloud.status}${cloud.pendingCount > 0 ? ` · ${cloud.pendingCount} queued` : ''})`
                  : 'Settings & Cloud Sync'
              }
            >
              <Settings className="h-4 w-4" />
              {cloud.user && (
                <span
                  className={cn(
                    'absolute right-1.5 top-1.5 h-2 w-2 rounded-full ring-2 ring-background',
                    cloud.status === 'synced' && 'bg-emerald-500',
                    cloud.status === 'syncing' && 'animate-pulse bg-blue-500',
                    cloud.status === 'offline' && 'bg-amber-500',
                    cloud.status === 'error' && 'bg-red-500',
                  )}
                />
              )}
            </button>
          </div>
        </div>
      </motion.aside>

      {/* Mobile Top Bar */}
      <header
        className={cn(
          'pt-safe flex items-center justify-between gap-2 border-b border-border px-4 py-2.5 backdrop-blur-md transition-colors duration-300 md:hidden',
          activeTheme.sidebarBgClass,
        )}
      >
        <ClarityBrand size="sm" section={activeSection} />
        <div className="flex items-center gap-1.5">
          {preferences.workProfileEnabled && (
            <div className="inline-flex items-center rounded-lg border border-border bg-card/80 p-0.5 text-[10.5px] font-bold">
              {(['personal', 'work'] as const).map((space) => (
                <button
                  key={space}
                  type="button"
                  onClick={() => requestSpaceSwitch(space)}
                  className={cn(
                    'rounded-md px-2 py-0.5 capitalize transition-all cursor-pointer',
                    activeSpace === space
                      ? 'bg-primary text-primary-foreground shadow-2xs'
                      : 'text-muted-foreground',
                  )}
                >
                  {space}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={toggleLightDark}
            className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Toggle theme"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="rounded-lg p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content Area — Instant Mount + Smooth Opacity Settle (Zero Layout Jump) */}
      <main
        className={cn(
          'relative flex-1 overflow-y-auto',
          activeSection === 'tasks' ? 'overflow-x-auto clarity-kanban-scroll' : 'overflow-x-hidden',
        )}
      >
        <motion.div
          key={activeSection}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="h-full w-full"
        >
          {children}
        </motion.div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className={cn(
          'pb-safe grid border-t border-border px-0.5 pt-1 backdrop-blur-xl transition-colors duration-300 md:hidden',
          visibleNavItems.length === 7 ? 'grid-cols-7' : 'grid-cols-6',
          activeTheme.sidebarBgClass,
        )}
      >
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          const itemTheme = SECTION_THEMES[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={cn(
                'relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[9.5px] font-bold transition-colors',
                active ? itemTheme.mobilePillTextClass : 'text-muted-foreground',
              )}
            >
              {active && (
                <motion.span
                  layoutId="mobile-tab-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  className={cn(
                    'absolute inset-x-1 inset-y-0.5 rounded-xl',
                    itemTheme.mobilePillBgClass,
                  )}
                />
              )}
              <Icon active={active} className="relative z-10 h-4 w-4" />
              <span className="relative z-10">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}
