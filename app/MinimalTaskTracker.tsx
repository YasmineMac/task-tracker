"use client";

// @refresh reset
// Remount on development edits so previous hook signatures cannot survive Fast Refresh.

import { FocusWindowCard } from "./medicationStore/FocusWindowCard";
import { CategoryTemplateEditor } from "./CategoryTemplateEditor";
import { attentionSection, commitmentLogTotals, deadlineCountdown, defaultCategoryTemplate, fieldsForCommitment, validWeeklyTarget, weeklyTargetFor, type Commitment, type EditorField } from "./taskStore/commitments";
import { summarizeDashboardFocus } from "./dashboardFocusSummary";
import { FocusGroupManagement } from "./FocusGroupManagement";
import { initialFocusConfig, matchesFocus, type FocusConfig } from "./focusGroups";
import { loadFocusGroups, saveFocusGroups } from "./focusGroupStore";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { taskChecklistAvailable } from "./taskStore/supabaseTaskStore";
import { createLoggerOnlyTask, loadLoggerOnlyTasks } from "./taskStore/loggerOnlyTaskStore";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Battery,
  Beer,
  BookOpen,
  Brain,
  BriefcaseBusiness,
  Check,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleAlert,
  CircleCheck,
  Cloud,
  Diamond,
  Delete,
  Dumbbell,
  Ellipsis,
  Clock,
  Clock3,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  SlidersHorizontal,
  Settings,
  Coffee,
  Eye,
  Flag,
  FileText,
  Flame,
  Frown,
  Gauge,
  Gem,
  GraduationCap,
  Heart,
  HeartPulse,
  Laugh,
  Layers,
  LayoutDashboard,
  ListChecks,
  LoaderCircle,
  Mail,
  Martini,
  MessageCircle,
  Meh,
  Minus,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pill as PillIcon,
  Plane,
  Plus,
  Pause,
  Shield,
  Shapes,
  SquarePen,
  Snowflake,
  Smile,
  Sparkles,
  Star,
  Sun,
  Sprout,
  Target,
  Timer,
  TrendingUp,
  Trash2,
  Utensils,
  UtensilsCrossed,
  UserRound,
  Users,
  WandSparkles,
  Waves,
  Wind,
  Wine,
  Zap,
} from "lucide-react";
import { CATEGORY_HEX_SWATCHES, CATEGORY_LUCIDE_ICONS, categoryHexForeground, normalizeCategoryHex } from "./categoryAppearance";
import {
  categoryDisplayLabel,
  createCategory,
  fallbackCategories,
  loadCategories,
  saveCategoryTemplate,
  type Category,
  updateCategory,
  updateCategoryArchived,
} from "./categoryStore";
import { getTaskStore, isDemoMode } from "./taskStore";
import { normalizeTask, uid } from "./taskStore/taskNormalization";
import {
  deleteTimeLog as deleteSupabaseTimeLog,
  loadTimeLogs,
  saveTimeLog as saveSupabaseTimeLog,
  updateTimeLogIfUnchanged,
  deleteTimeLogIfUnchanged,
} from "./timeLogStore/supabaseTimeLogStore";
import {
  deleteCalendarEvent,
  loadCalendarEvents,
  saveCalendarEvent,
} from "./calendarEventStore/supabaseCalendarEventStore";
import {
  createCalendarEventId,
  type CalendarEvent,
  type CalendarEventType,
} from "./calendarEventStore/calendarEventTypes";
import {
  loadGoogleCalendarEvents,
  loadGoogleCalendarSettings,
  syncGoogleCalendarEvents,
  updateGoogleCalendarSettings,
  updateGoogleEventCategoryOverride,
} from "./googleCalendar/googleCalendarClient";
import type {
  GoogleCalendarConnectionSummary,
  GoogleCalendarEvent,
  GoogleCalendarSummary,
} from "./googleCalendar/googleCalendarTypes";
import {
  type CalendarDaypart,
  type CalendarTimeMode,
  calendarEventIntersectsWeek,
  eventDateSpan,
  eventLocalDate,
  formatPlannerEventTime,
  formatPlannerMonthLabel,
  formatPlannerThreeMonthLabel,
  formatPlannerWeekRange,
  formatPlannerYearLabel,
  getCalendarEventDaypart,
  getCalendarEventTimeMode,
  isCalendarDaypart,
  plannerMonthsVisibleRange,
  plannerAllDaySpanKey,
  plannerAllDaySpansForDays,
  plannerDaypartAnchorMinutes,
  plannerItemDateSpan,
  plannerItemPrefix,
  plannerItemTimingLabel,
  plannerItemsForDate,
  plannerItemTitle,
  plannerMonthDaysForAnchor,
  plannerMonthWeeksForDays,
  plannerThreeMonthsForAnchor,
  plannerWeekDaysForAnchor,
  plannerYearItemEventType,
  plannerYearMonthsForAnchor,
  type PlannerDateItem,
  type PlannerMonthDay,
  type PlannerYearMonth,
  withCalendarTimingMetadata,
} from "./planner/plannerDomain";
import {
  deleteMedicationEntry,
  loadMedicationEntries,
  saveMedicationEntry,
  updateMedicationEntry,
} from "./medicationStore/supabaseMedicationStore";
import {
  createMedicationEntryId,
  type FeelingDaypart,
  type FeelingIntensity,
  type FeelingValence,
  type MedicationEntry,
  type MedicationKind,
} from "./medicationStore/medicationTypes";
import {
  caffeineMgForQuantity, createSignalBatch, parseSignalBatch, saveSignalBatch,
  type QuickSignal, type SignalBatch,
} from "./medicationStore/signalBatch";
import {
  deleteAlcoholEntry,
  loadAlcoholEntries,
  saveAlcoholEntry,
  updateAlcoholEntry,
} from "./signalEntryStore/supabaseSignalEntryStore";
import { createAlcoholEntryId, type AlcoholEntry } from "./signalEntryStore/alcoholEntryTypes";
import AlcoholHistoryPairing from "./signalEntryStore/AlcoholHistoryPairing";
import SignalsTrackerAnalytics from "./signalEntryStore/SignalsTrackerAnalytics";
import { identifyAlcoholSessions, readTrackerSignal, trackerAmount, trackerCoffeeLabel, trackerDailyRecords, trackerDrinkCategory, trackerIntensity, trackerScale, trackerSignals, type TrackerDay, type TrackerRecord, type TrackerSignal } from "./signalEntryStore/trackerAnalytics";
import { alcoholDrinkIcons } from "./signalEntryStore/alcoholDrinkIcons";
import { ALCOHOL_HISTORY_COLOUR, archiveAlcoholDetail, buildAlcoholTrackerDays, resolveAlcoholHistoryTotal, type AlcoholHistoryResponse, type AlcoholHistoryTotal } from "./signalEntryStore/alcoholHistory";
import {
  loadReminderPreference,
  resetReminderPreference,
  saveReminderPreference,
} from "./reminderPreferences/reminderPreferenceClient";
import {
  reminderPreferenceKey,
  type ReminderMode,
  type ReminderOffsetUnit,
  type ReminderPreference,
  type ReminderSourceType,
} from "./reminderPreferences/reminderPreferenceTypes";
import {
  calculateEstimatedBacSeries,
  groupAlcoholSessions,
  type EstimatedBacSample,
} from "./signalEntryStore/alcoholBac";
import {
  calculateTimeLogDurationHours,
  isClosedTimeLog,
  isOpenTimeLog,
  isTimeLogISODate,
  timeLogTimeToMinutes,
} from "./taskStore/taskTypes";
import { calculateTimeLogWorkingDuration, isPausedTimeLog, normalizeTimeLogPause, toggleTimeLogPause } from "./timeLogStore/timeLogPause";
import type {
  ActivityType,
  BackupSnapshot,
  DeadlineMode,
  EffortLevel,
  Priority,
  Status,
  Task,
  TaskStore,
  TimeLog,
  VisionHorizon,
} from "./taskStore/taskTypes";

const TIME_LOGS_STORAGE_KEY = isDemoMode ? "task_tracker_demo_time_logs_v1" : "yasmine_time_logs_v1";
const TASKS_LOCAL_CACHE_KEY = isDemoMode ? "task_tracker_demo_tasks_cache_v1" : "yasmine_tasks_local_cache_v1";
const BACKUP_KEY_PREFIX = isDemoMode ? "task_tracker_demo_backup_" : "yasmine_backup_";
const ACTIVE_TAB_STORAGE_KEY = isDemoMode ? "task_tracker_demo_active_tab" : "yasmine_active_tab";
const SIDEBAR_COLLAPSED_STORAGE_KEY = isDemoMode
  ? "task_tracker_demo_sidebar_collapsed"
  : "yasmine_sidebar_collapsed";
const ATTENTION_CATEGORY_SCOPE_KEY = isDemoMode
  ? "task_tracker_demo_attention_category_scope_v1"
  : "yasmine_attention_category_scope_v1";
const SYNC_CODE = isDemoMode ? "DEMO-TASKS" : "YAS-TEST-001";

type ViewMode = "board" | "planner" | "list" | "logger" | "meds";
type PlannerView = "week" | "month" | "three_month" | "year";
type MedsView = "today" | "history" | "tracker";
type MedicationModalMode = "dose" | "feeling" | "alcohol";
type PlannerEventModalMode = "create" | "edit";
type PlannerWhenChoice =
  | "any_time"
  | "all_day"
  | "morning"
  | "noon"
  | "afternoon"
  | "evening"
  | "night"
  | "at_time"
  | "time_range";
type PlannerActiveIntensity = "low" | "mid" | "high";
type PlannerEventDraft = {
  id: string;
  eventType: CalendarEventType;
  title: string;
  allDay: boolean;
  timeMode: CalendarTimeMode;
  daypart: CalendarDaypart | "";
  activeIntensity: PlannerActiveIntensity | "";
  date: string;
  endDate: string;
  startTime: string;
  endTime: string;
  taskId: string;
  description: string;
  who: string;
  location: string;
  videoUrl: string;
  origin: string;
  destination: string;
  notes: string;
  timezone: string;
  repeat: "none" | "weekly";
  recurrenceWeekday: number;
  recurrenceStartDate: string;
  recurrenceEndDate: string;
  recurrenceApplyScope: "this" | "future" | "all";
  recurrenceParentId: string | null;
  recurrenceExceptionDate: string | null;
  metadata: Record<string, unknown>;
};
type PlannerWeekInteraction = {
  kind: "move" | "resize";
  eventId: string;
  originalEvent: CalendarEvent;
  previewEvent: CalendarEvent;
  pointerStartX: number;
  pointerStartY: number;
  gridLeft: number;
  dayWidth: number;
  originalStartMinutes: number;
  originalEndMinutes: number;
  originalDurationMinutes: number;
  hasMoved: boolean;
};
type PlannerWorkResolutionStatus = "logged" | "skipped";
type PlannerTemporalState = "past" | "today" | "future";
type PlannerMonthGridData = {
  month: PlannerYearMonth;
  eventsByDate: Record<string, PlannerDateItem[]>;
  weeks: PlannerMonthDay[][];
  allDaySpansByWeek: ReturnType<typeof plannerAllDaySpansForDays>[];
};
type SmartImportRecurrence = "none" | "weekly";
type SmartImportProposal = {
  id: string;
  sourceText: string;
  include: boolean;
  savedEventId?: string;
  title: string;
  eventType: CalendarEventType;
  recurrence: SmartImportRecurrence;
  allDay: boolean;
  date: string;
  endDate: string;
  weekday: number;
  startTime: string;
  endTime: string;
  location: string;
  origin: string;
  destination: string;
  notes: string;
  warnings: string[];
};
type LoggerValueMode = "hours" | "times";
type LoggerRangeMode = "day" | "week" | "month" | "year" | "custom";
type LoggerTimeOfDayBucket = "morning" | "afternoon" | "evening" | "night";
type LoggerBreakdownMode = "tasks" | "categories";
type ListFilterMenu = "category" | "status" | "priority" | "difficulty" | "timeLeft";
type AppNavItem = {
  id: ViewMode;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
};
type MedicationCurvePoint = {
  hour: number;
  value: number;
};
type MedsLevelRange = "now" | "24h" | "2d" | "week";
type MedsChartPoint = { x: number; y: number };
type MedsChartDot = { key: string; x: number; y: number; label: string; sublabel?: string };
type FeelingValenceStable = "good" | "neutral" | "bad";
type FeelingCategory = "state" | "symptom";
type FeelingIconKey =
  | "target"
  | "waves"
  | "zap"
  | "trending"
  | "smile"
  | "minus"
  | "moon"
  | "activity"
  | "alert"
  | "flame"
  | "cloud"
  | "heart"
  | "heartPulse"
  | "brain"
  | "sparkles"
  | "sun"
  | "circle"
  | "eye"
  | "frown"
  | "laugh"
  | "gauge"
  | "battery"
  | "wind"
  | "shield"
  | "star"
  | "timer"
  | "messageCircle"
  | "utensils"
  | "utensilsCrossed";
type FeelingDefinition = {
  id: string;
  name: string;
  icon: FeelingIconKey;
  valence: FeelingValenceStable;
  category: FeelingCategory;
  active: boolean;
  custom?: boolean;
};
type FeelingLogSnapshot = {
  id: string;
  name: string;
  icon: FeelingIconKey;
  valence: FeelingValenceStable;
  intensity: number;
};
type SelectedFeelingLog = {
  intensity: number;
};
type CaffeineDrinkId =
  | "espresso"
  | "americano"
  | "iced_americano"
  | "cappuccino"
  | "latte"
  | "iced_latte"
  | "cortado"
  | "flat_white"
  | "homemade_coffee"
  | "matcha_latte"
  | "espresso_martini"
  | "custom";
type AttentionWeights = {
  time: number;
  duration: number;
  priority: number;
};

const DEFAULT_ATTENTION_WEIGHTS: AttentionWeights = { time: 59, priority: 24, duration: 17 };
const COMPLETED_RECOVERY_DAYS = 30;
const RECENTLY_DELETED_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const VISION_HORIZONS: { id: VisionHorizon; label: string }[] = [
  { id: "short", label: "Short" },
  { id: "mid", label: "Mid" },
  { id: "long", label: "Long" },
];
const ACTIVITY_TYPES: { id: ActivityType; label: string }[] = [
  { id: "correspondence", label: "Correspondence" },
  { id: "activity", label: "Activity" },
  { id: "uni_work", label: "Uni work" },
];
const EFFORT_LEVELS: { id: EffortLevel; label: string }[] = [
  { id: "quick", label: "Quick" },
  { id: "moderate", label: "Moderate" },
  { id: "extensive", label: "Extensive" },
];
const CATEGORY_COLOURS = [
  { id: "slate", label: "Slate", swatch: "bg-slate-300" },
  { id: "sky", label: "Sky", swatch: "bg-sky-300" },
  { id: "violet", label: "Violet", swatch: "bg-violet-300" },
  { id: "emerald", label: "Emerald", swatch: "bg-emerald-300" },
  { id: "amber", label: "Amber", swatch: "bg-amber-300" },
  { id: "rose", label: "Rose", swatch: "bg-rose-300" },
  { id: "navy", label: "Navy", swatch: "bg-[#35557F]" },
  { id: "blue", label: "Blue", swatch: "bg-blue-400" },
  { id: "cyan", label: "Cyan", swatch: "bg-cyan-400" },
  { id: "teal", label: "Teal", swatch: "bg-teal-400" },
  { id: "mint", label: "Mint", swatch: "bg-green-300" },
  { id: "lime", label: "Lime", swatch: "bg-lime-400" },
  { id: "yellow", label: "Yellow", swatch: "bg-yellow-400" },
  { id: "orange", label: "Orange", swatch: "bg-orange-400" },
  { id: "coral", label: "Coral", swatch: "bg-[#F4775C]" },
  { id: "pink", label: "Pink", swatch: "bg-pink-400" },
];
const LOGGER_TIME_OF_DAY_BUCKETS: { id: LoggerTimeOfDayBucket; label: string; timeLabel: string }[] = [
  { id: "morning", label: "Morning", timeLabel: "05:00–12:00" },
  { id: "afternoon", label: "Afternoon", timeLabel: "12:00–17:00" },
  { id: "evening", label: "Evening", timeLabel: "17:00–22:00" },
  { id: "night", label: "Night", timeLabel: "22:00–05:00" },
];
const LOGGER_DAY_TIMELINE_START_MINUTES = 5 * 60;
const LOGGER_DAY_TIMELINE_PX_PER_HOUR = 30;
const LOGGER_DAY_TIMELINE_HEIGHT = 24 * LOGGER_DAY_TIMELINE_PX_PER_HOUR;

const STATUSES: { id: Status; label: string }[] = [
  { id: "to_do", label: "To do" },
  { id: "in_progress", label: "In progress" },
  { id: "frozen", label: "Frozen" },
  { id: "completed", label: "Completed" },
];

const LIST_STATUS_OPTIONS: { id: Status; label: string }[] = [
  { id: "to_do", label: "To do" },
  { id: "in_progress", label: "In progress" },
  { id: "frozen", label: "Frozen" },
  { id: "completed", label: "Completed" },
];

const PRIORITIES: { id: Priority; label: string }[] = [
  { id: "high", label: "High" },
  { id: "normal", label: "Normal" },
  { id: "low", label: "Low" },
];

const DIFFICULTY_FILTERS = ["1", "2", "3", "4", "5"];
const TIME_LEFT_MIN = 0;
const TIME_LEFT_MAX = 365;
const PLANNER_START_HOUR = 6;
const PLANNER_END_HOUR = 24;
const PLANNER_HOUR_HEIGHT = 56;
const PLANNER_MOBILE_START_HOUR = 7;
const PLANNER_MOBILE_END_HOUR = 23;
const PLANNER_MOBILE_HOUR_HEIGHT = 56;
const PLANNER_SNAP_MINUTES = 15;
const PLANNER_EVENT_TYPES: { id: CalendarEventType; label: string }[] = [
  { id: "work", label: "Work" },
  { id: "class", label: "Class" },
  { id: "meeting", label: "Meeting" },
  { id: "deadline", label: "Deadline" },
  { id: "personal", label: "Personal" },
  { id: "travel", label: "Travel" },
  { id: "date", label: "Date" },
  { id: "social", label: "Social" },
  { id: "active", label: "Active" },
  { id: "admin", label: "Admin" },
];
const PLANNER_LEGACY_EVENT_TYPES: { id: CalendarEventType; label: string }[] = [
  { id: "milestone", label: "Milestone" },
];
const PLANNER_EVENT_PALETTE: Record<CalendarEventType, { label: string; color: string }> = {
  work: { label: "Denim", color: "#5FA9FF" },
  class: { label: "Eggplant", color: "#C29EFF" },
  meeting: { label: "Pumpkin", color: "#FCB100" },
  deadline: { label: "Lava", color: "#FE7877" },
  personal: { label: "Mint", color: "#88E18E" },
  travel: { label: "Ice", color: "#04E6F7" },
  date: { label: "Peach", color: "#FC889F" },
  social: { label: "Sky", color: "#55CDFF" },
  active: { label: "Veggie", color: "#2DCC70" },
  admin: { label: "Metal", color: "#8293B9" },
  milestone: { label: "Tangerine", color: "#FD925E" },
};
const PLANNER_DAYPART_OPTIONS: { id: CalendarDaypart; label: string }[] = [
  { id: "morning", label: "Morning" },
  { id: "noon", label: "Noon" },
  { id: "afternoon", label: "Afternoon" },
  { id: "evening", label: "Evening" },
  { id: "night", label: "Night" },
];
const PLANNER_WHEN_OPTIONS: { id: PlannerWhenChoice; label: string }[] = [
  { id: "any_time", label: "Any time" },
  { id: "all_day", label: "All day" },
  ...PLANNER_DAYPART_OPTIONS,
  { id: "at_time", label: "At time" },
  { id: "time_range", label: "Time range" },
];
const PLANNER_ACTIVE_INTENSITY_OPTIONS: { id: PlannerActiveIntensity; label: string }[] = [
  { id: "low", label: "Low" },
  { id: "mid", label: "Mid" },
  { id: "high", label: "High" },
];
const PLANNER_WEEKDAY_OPTIONS = [
  { id: 1, label: "Monday" },
  { id: 2, label: "Tuesday" },
  { id: 3, label: "Wednesday" },
  { id: 4, label: "Thursday" },
  { id: 5, label: "Friday" },
  { id: 6, label: "Saturday" },
  { id: 7, label: "Sunday" },
];
const APP_NAV_ITEMS: AppNavItem[] = [
  { id: "board", label: "Dashboard", icon: LayoutDashboard },
  { id: "planner", label: "Planner", icon: CalendarDays },
  { id: "list", label: "Tasks", icon: ListChecks },
  { id: "logger", label: "Logger", icon: Clock3 },
  { id: "meds", label: "Signals", icon: Activity },
];
const MEDICATION_OPTIONS: { id: MedicationKind; label: string; unit: string }[] = [
  { id: "Vyvanse", label: "Vyvanse", unit: "mg" },
  { id: "Prozac", label: "Fluoxetine", unit: "mg" },
  { id: "Coffee", label: "Coffee", unit: "cup" },
  { id: "Custom", label: "+ Custom", unit: "" },
];
const MEDS_RANGE_CONFIG: Record<MedsLevelRange, { label: string; durationHours: number; futureHours: number }> = {
  now: { label: "Now", durationHours: 12, futureHours: 0 },
  "24h": { label: "24h", durationHours: 24, futureHours: 0 },
  "2d": { label: "2 Days", durationHours: 48, futureHours: 0 },
  week: { label: "Week", durationHours: 24 * 7, futureHours: 0 },
};
const MEDS_CURRENT_WINDOW_FUTURE_HOURS = 6;
const SIGNAL_COLOURS = { Vyvanse: "#99E1FF", Prozac: "#C29EFF", Creatine: "#2ACEC6", Coffee: "#FCB100" } as const;
const SIGNAL_ICONS = { Vyvanse: PillIcon, Prozac: PillIcon, Creatine: Dumbbell, Coffee } as const;

function signalIdentity(entry: MedicationEntry) {
  const key = isVyvanseEntry(entry) ? "Vyvanse" : isProzacEntry(entry) ? "Prozac" : isCaffeineEntry(entry) ? "Coffee" :
    entry.medication?.trim().toLowerCase() === "creatine" ? "Creatine" : null;
  return key ? { colour: SIGNAL_COLOURS[key], Icon: SIGNAL_ICONS[key] } : null;
}

function signalColourMix(hex: string, white: number) {
  return `#${[1, 3, 5].map((index) => {
    const channel = parseInt(hex.slice(index, index + 2), 16);
    return Math.round(white >= 0 ? channel + (255 - channel) * white : channel * (1 + white)).toString(16).padStart(2, "0");
  }).join("")}`;
}

type SignalEstimateAssumptions = { effectHours: number | null; caffeineThresholdMg: number | null };
const EMPTY_SIGNAL_ASSUMPTIONS: SignalEstimateAssumptions = { effectHours: null, caffeineThresholdMg: null };
const SIGNAL_ASSUMPTIONS_KEY = `pineapple_signal_estimates_v1_${SYNC_CODE}`;

function normalizeSignalAssumptions(raw: unknown): SignalEstimateAssumptions | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  const effectHours = value.effectHours ?? null;
  const caffeineThresholdMg = value.caffeineThresholdMg ?? null;
  if (effectHours !== null && (typeof effectHours !== "number" || !Number.isFinite(effectHours) || effectHours <= 0 || effectHours > 168)) return null;
  if (caffeineThresholdMg !== null && (typeof caffeineThresholdMg !== "number" || !Number.isFinite(caffeineThresholdMg) || caffeineThresholdMg < 1 || caffeineThresholdMg > 1000000)) return null;
  return { effectHours: effectHours as number | null, caffeineThresholdMg: caffeineThresholdMg as number | null };
}
// Adult duration estimate published by FocusCurve; independent of the PK curve.
const VYVANSE_DEFAULT_EFFECT_HOURS = 14;
const VYVANSE_VISUAL_MODEL = {
  absorptionRatePerHour: 0.664,
  halfLifeHours: 10.5,
  referenceDoseMg: 30,
  defaultChartMaxPercent: 125,
};
const CAFFEINE_VISUAL_MODEL = {
  absorptionRatePerHour: 4,
  halfLifeHours: 5,
  defaultChartMaxMg: 200,
};
const CAFFEINE_DRINK_DEFAULTS: {
  id: CaffeineDrinkId;
  label: string;
  mg: number;
  shots?: number;
}[] = [
  { id: "espresso", label: "Espresso", mg: 65, shots: 1 },
  { id: "americano", label: "Americano", mg: 130, shots: 2 },
  { id: "iced_americano", label: "Iced Americano", mg: 130, shots: 2 },
  { id: "cappuccino", label: "Cappuccino", mg: 65, shots: 1 },
  { id: "latte", label: "Latte", mg: 65, shots: 1 },
  { id: "iced_latte", label: "Iced latte", mg: 130, shots: 2 },
  { id: "cortado", label: "Cortado", mg: 65, shots: 1 },
  { id: "flat_white", label: "Flat white", mg: 130, shots: 2 },
  { id: "homemade_coffee", label: "Homemade coffee", mg: 125 },
  { id: "matcha_latte", label: "Matcha latte", mg: 70 },
  { id: "espresso_martini", label: "Espresso martini", mg: 65, shots: 1 },
  { id: "custom", label: "Custom", mg: 0 },
];
// Keep retired drinks in the defaults for existing entries and pending saves.
const SELECTABLE_CAFFEINE_DRINKS = CAFFEINE_DRINK_DEFAULTS.filter((drink) => drink.id !== "iced_americano");

const CAFFEINE_DRINK_ICON_PATHS: Record<Exclude<CaffeineDrinkId, "iced_americano">, string> = {
  espresso: "M6 10H15V14A4 4 0 0 1 6 14ZM15 11H17A2 2 0 0 1 17 15H15M4 21H19",
  americano: "M4 5H16V16A4 4 0 0 1 12 20H8A4 4 0 0 1 4 16ZM16 7H18A3 3 0 0 1 18 13H16",
  cappuccino: "M12 21V6M12 8C3 3 8 0 12 5C16 0 21 3 12 8M12 14C3 12 3 6 6 9Q9 12 12 14Q15 12 18 9C21 6 21 12 12 14M12 20C0 17 2 11 5 14Q8 18 12 20Q16 18 19 14C22 11 24 17 12 20",
  latte: "M12 3C10 7 5 12 5 15A7 7 0 0 0 19 15C19 12 14 7 12 3ZM8 15Q8 18 11 18",
  iced_latte: "M12 2V22M3.34 7L20.66 17M3.34 17L20.66 7M9 4L12 7L15 4M9 20L12 17L15 20M3 10L7 9L6 5M18 19L17 15L21 14M3 14L7 15L6 19M18 5L17 9L21 10",
  cortado: "M5 6H19L17 20H7ZM6 12H18",
  flat_white: "M7 7H17L16 19H8ZM7.35 11H16.65",
  homemade_coffee: "M8 4H16L19 18H5ZM3 18H21M9 4Q12 1 15 4",
  matcha_latte: "M12 21V10M12 15Q2 15 3 4Q13 4 12 15M12 11Q12 2 21 3Q22 12 12 11",
  espresso_martini: "M3 4H21L12 14ZM7 8H17M12 14V21M7 21H17",
  custom: "M12 8V16M8 12H16M12 2A10 10 0 1 0 12 22A10 10 0 1 0 12 2",
};

function CoffeeDrinkIcon({ drinkId, className, color }: {
  drinkId: CaffeineDrinkId;
  className: string;
  color?: string;
}) {
  if (drinkId === "iced_americano") return null;

  return (
    <svg
      className={className}
      style={color ? { color } : undefined}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={CAFFEINE_DRINK_ICON_PATHS[drinkId]} />
    </svg>
  );
}
const ALCOHOL_DRINK_TYPES = [
  { id: "Wine", Icon: Wine },
  { id: "Beer", Icon: Beer },
  { id: "Cider", Icon: Beer },
  { id: "Vodka", Icon: Martini },
  { id: "Gin", Icon: Martini },
  { id: "Rum", Icon: Martini },
  { id: "Tequila", Icon: Martini },
  { id: "Whisky", Icon: Martini },
  { id: "Cocktail", Icon: Martini },
  { id: "Other", Icon: Wine },
] as const;
type AlcoholDrinkType = (typeof ALCOHOL_DRINK_TYPES)[number]["id"];
const ALCOHOL_DRINK_DEFAULTS: Record<AlcoholDrinkType, { servingSizeMl: string; abvPercent: string }> = {
  Wine: { servingSizeMl: "150", abvPercent: "12" },
  Beer: { servingSizeMl: "330", abvPercent: "5" },
  Cider: { servingSizeMl: "330", abvPercent: "5" },
  Vodka: { servingSizeMl: "25", abvPercent: "40" },
  Gin: { servingSizeMl: "25", abvPercent: "40" },
  Rum: { servingSizeMl: "25", abvPercent: "40" },
  Tequila: { servingSizeMl: "25", abvPercent: "40" },
  Whisky: { servingSizeMl: "25", abvPercent: "40" },
  Cocktail: { servingSizeMl: "150", abvPercent: "15" },
  Other: { servingSizeMl: "", abvPercent: "" },
};

function alcoholDefaultsForLabel(label: string) {
  const exact = ALCOHOL_DRINK_TYPES.find((option) => option.id === label);
  if (exact) return ALCOHOL_DRINK_DEFAULTS[exact.id];
  const normalized = label.toLowerCase();
  if (/wine|prosecco|sauvignon|pinot/.test(normalized)) return ALCOHOL_DRINK_DEFAULTS.Wine;
  if (/beer|heineken/.test(normalized)) return ALCOHOL_DRINK_DEFAULTS.Beer;
  if (normalized.includes("cider")) return ALCOHOL_DRINK_DEFAULTS.Cider;
  if (normalized.includes("vodka")) return ALCOHOL_DRINK_DEFAULTS.Vodka;
  if (normalized.includes("gin")) return ALCOHOL_DRINK_DEFAULTS.Gin;
  if (normalized.includes("rum")) return ALCOHOL_DRINK_DEFAULTS.Rum;
  if (normalized.includes("tequila")) return ALCOHOL_DRINK_DEFAULTS.Tequila;
  if (/whisky|whiskey/.test(normalized)) return ALCOHOL_DRINK_DEFAULTS.Whisky;
  if (/cocktail|martini|paloma|hanami/.test(normalized)) return ALCOHOL_DRINK_DEFAULTS.Cocktail;
  return null;
}
const DEFAULT_FEELING_DEFINITIONS: FeelingDefinition[] = [
  { id: "focused", name: "Focused", icon: "target", valence: "good", category: "state", active: true },
  { id: "distracted", name: "Distracted", icon: "eye", valence: "bad", category: "state", active: true },
  { id: "brain_fog", name: "Brain fog", icon: "cloud", valence: "neutral", category: "state", active: true },
  { id: "motivated", name: "Motivated", icon: "trending", valence: "good", category: "state", active: true },
  { id: "energetic", name: "Energetic", icon: "zap", valence: "good", category: "state", active: true },
  { id: "tired", name: "Tired", icon: "battery", valence: "neutral", category: "state", active: true },
  { id: "calm", name: "Calm", icon: "wind", valence: "good", category: "state", active: true },
  { id: "anxious", name: "Anxious", icon: "activity", valence: "bad", category: "state", active: true },
  { id: "stressed", name: "Stressed", icon: "gauge", valence: "bad", category: "state", active: true },
  { id: "happy", name: "Happy", icon: "smile", valence: "good", category: "state", active: true },
  { id: "low", name: "Low", icon: "frown", valence: "bad", category: "state", active: true },
  { id: "irritable", name: "Irritable", icon: "flame", valence: "bad", category: "state", active: true },
  { id: "wired", name: "Wired", icon: "sparkles", valence: "neutral", category: "state", active: true },
  { id: "socially_weird", name: "Socially weird", icon: "messageCircle", valence: "neutral", category: "state", active: true },
  { id: "neutral", name: "Neutral", icon: "minus", valence: "neutral", category: "state", active: true },
  { id: "low_appetite", name: "Low appetite", icon: "utensils", valence: "bad", category: "symptom", active: true },
  { id: "no_appetite", name: "No appetite", icon: "utensilsCrossed", valence: "bad", category: "symptom", active: true },
  { id: "sleepy", name: "Sleepy", icon: "moon", valence: "neutral", category: "symptom", active: true },
  { id: "jittery", name: "Jittery", icon: "waves", valence: "bad", category: "symptom", active: true },
  { id: "headache", name: "Headache", icon: "brain", valence: "bad", category: "symptom", active: true },
  { id: "palpitations", name: "Palpitations", icon: "heartPulse", valence: "bad", category: "symptom", active: true },
  { id: "insomnia", name: "Insomnia", icon: "timer", valence: "bad", category: "symptom", active: true },
];
const LEGACY_DEFAULT_FEELING_IDS = new Set(["overstimulated"]);
const FEELING_ICON_OPTIONS: { id: FeelingIconKey; label: string }[] = [
  { id: "target", label: "Target" },
  { id: "waves", label: "Waves" },
  { id: "zap", label: "Bolt" },
  { id: "trending", label: "Up" },
  { id: "smile", label: "Smile" },
  { id: "minus", label: "Neutral" },
  { id: "moon", label: "Moon" },
  { id: "activity", label: "Active" },
  { id: "alert", label: "Alert" },
  { id: "flame", label: "Flame" },
  { id: "cloud", label: "Cloud" },
  { id: "heart", label: "Heart" },
  { id: "heartPulse", label: "Heart pulse" },
  { id: "brain", label: "Brain" },
  { id: "sparkles", label: "Sparkles" },
  { id: "sun", label: "Sun" },
  { id: "circle", label: "Circle" },
  { id: "eye", label: "Eye" },
  { id: "frown", label: "Frown" },
  { id: "laugh", label: "Laugh" },
  { id: "gauge", label: "Gauge" },
  { id: "battery", label: "Battery" },
  { id: "wind", label: "Wind" },
  { id: "shield", label: "Shield" },
  { id: "star", label: "Star" },
  { id: "timer", label: "Timer" },
  { id: "messageCircle", label: "Conversation" },
  { id: "utensils", label: "Appetite" },
  { id: "utensilsCrossed", label: "No appetite" },
];
const FEELING_VALENCE_OPTIONS: { id: FeelingValenceStable; label: string }[] = [
  { id: "good", label: "Good" },
  { id: "neutral", label: "Neutral" },
  { id: "bad", label: "Bad" },
];
const FEELING_DEFINITIONS_SOURCE = "meds_feeling_definitions";
const FEELING_DEFINITIONS_MARKER = "__feeling_definitions__";

function statusLabel(id: Status) {
  return STATUSES.find((s) => s.id === id)?.label ?? id;
}

function priorityLabel(id: Priority) {
  return PRIORITIES.find((p) => p.id === id)?.label ?? id;
}

function statusPill(status?: string) {
  switch (status) {
    case "in_progress":
      return "border border-orange-100 bg-orange-50 text-orange-700";
    case "to_do":
      return "border border-slate-200 bg-slate-100 text-slate-700";
    case "frozen":
      return "border border-sky-100 bg-sky-50 text-sky-700";
    case "completed":
      return "border border-green-100 bg-green-50 text-green-700";
    default:
      return "border border-slate-200 bg-slate-100 text-slate-600";
  }
}



function priorityRank(p: Priority | undefined) {
  if (p === "high") return 0;
  if (p === "normal") return 1;
  return 2;
}

function isCompleted(t: Task) {
  return t.status === "completed";
}

function applyTaskStatus(task: Task, status: Status, completedAt = new Date().toISOString()): Task {
  if (status === "completed") {
    return {
      ...task,
      status,
      completedAt: task.status === "completed" && task.completedAt ? task.completedAt : completedAt,
    };
  }

  return {
    ...task,
    status,
    completedAt: null,
  };
}

function isRecoverableCompleted(task: Task, nowMs: number) {
  if (task.status !== "completed") return false;
  if (!task.completedAt) return true;

  const completedMs = new Date(task.completedAt).getTime();
  if (!Number.isFinite(completedMs)) return true;

  return nowMs - completedMs < COMPLETED_RECOVERY_DAYS * DAY_MS;
}

function frozenTaskClass(task: Task) {
  return task.status === "frozen" ? "opacity-60" : "";
}

function frozenTitleClass(task: Task) {
  return task.status === "frozen" ? "italic text-slate-400" : "";
}

function openCount(list: Task[]) {
  return list.filter((t) => !isCompleted(t)).length;
}

function daysLeftFromISO(iso?: string): number | null {
  if (!iso) return null;
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;

  const yyyy = Number(m[1]);
  const mm = Number(m[2]);
  const dd = Number(m[3]);

  const due = new Date(Date.UTC(yyyy, mm - 1, dd));
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const diffMs = due.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

function timeLeftLabel(days: number) {
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return "Due today";
  if (days === 1) return "1d left";
  return `${days}d left`;
}

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

function optionalFiniteNumber(raw: string) {
  if (raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function normalizeAttentionWeights(raw: unknown): AttentionWeights {
 const r = raw as AttentionWeights;
 if (!r || ![r.time,r.priority,r.duration].every(v => typeof v === "number" && Number.isFinite(v) && v >= 0)) return {...DEFAULT_ATTENTION_WEIGHTS};
 const sum=r.time+r.priority+r.duration;
 if (!sum) return {...DEFAULT_ATTENTION_WEIGHTS};
 const time=Math.round(r.time/sum*100), priority=Math.round(r.priority/sum*100);
 return {time,priority,duration:100-time-priority};
}
function redistributeAttentionWeight(w: AttentionWeights, key: keyof AttentionWeights, value: number): AttentionWeights {
 const others=(Object.keys(w) as (keyof AttentionWeights)[]).filter(k=>k!==key);
 const rest=100-value, sum=w[others[0]]+w[others[1]];
 const first=Math.round(rest*(sum ? w[others[0]]/sum : 0.5));
 return {...w,[key]:value,[others[0]]:first,[others[1]]:rest-first};
}

function toggleFilterValue<T extends string>(values: T[], value: T) {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

function taskMatchesTimeLeftFilter(task: Task, range: { min: number; max: number } | null) {
  if (!range) return true;
  if (!task.due) return false;

  const days = daysLeftFromISO(task.due);
  if (days === null) return false;

  const filterDays = Math.max(0, days);
  return filterDays >= range.min && filterDays <= range.max;
}

function formatHourInput(hours: number) {
  if (!Number.isFinite(hours)) return "";
  return String(hours);
}

function createTimeLogId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (char) =>
    (
      Number(char) ^
      (Math.random() * 16) >> (Number(char) / 4)
    ).toString(16)
  );
}

function parseTimeLogHours(raw: string) {
  const hours = parseFloat(raw);
  return Number.isFinite(hours) && hours > 0 ? hours : null;
}

function resolveTimeLogHours(raw: string, calculatedHours: number | null) {
  return calculatedHours !== null ? calculatedHours : parseTimeLogHours(raw);
}

function resolveClosedTimeLogHours(raw: string, calculatedHours: number | null, startTime: string, endTime: string) {
  if (startTime && endTime) return calculatedHours;
  return resolveTimeLogHours(raw, calculatedHours);
}

function todayISO() {
  const now = new Date();
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  return d.toISOString().slice(0, 10);
}

function isValidISODate(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function addDaysISO(iso: string, offset: number) {
  const [year, month, day] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(year, month - 1, day + offset));
  return d.toISOString().slice(0, 10);
}

function isoParts(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return { year, month, day };
}

function addMonthsISO(iso: string, offset: number) {
  const { year, month, day } = isoParts(iso);
  const endOfTargetMonth = new Date(Date.UTC(year, month - 1 + offset + 1, 0)).getUTCDate();
  const d = new Date(Date.UTC(year, month - 1 + offset, Math.min(day, endOfTargetMonth)));
  return d.toISOString().slice(0, 10);
}

function addYearsISO(iso: string, offset: number) {
  const { year, month, day } = isoParts(iso);
  const endOfTargetMonth = new Date(Date.UTC(year + offset, month, 0)).getUTCDate();
  const d = new Date(Date.UTC(year + offset, month - 1, Math.min(day, endOfTargetMonth)));
  return d.toISOString().slice(0, 10);
}

function startOfLoggerWeek(iso: string) {
  const date = new Date(iso + "T00:00:00");
  const mondayOffset = (date.getDay() + 6) % 7;
  return addDaysISO(iso, -mondayOffset);
}

function plannerHourLabels() {
  return Array.from({ length: PLANNER_END_HOUR - PLANNER_START_HOUR + 1 }, (_, index) => {
    const hour = PLANNER_START_HOUR + index;
    return `${String(hour).padStart(2, "0")}:00`;
  });
}

function localDateISO(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

function localMinutesFromTimestamp(timestamp?: string | null) {
  if (!timestamp) return null;
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return null;
  return date.getHours() * 60 + date.getMinutes();
}

function minutesToTimeInput(minutes: number) {
  const clamped = clamp(Math.round(minutes), 0, 24 * 60);
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function isoFromLocalDateMinutes(date: string, minutes: number) {
  if (!isValidISODate(date)) return null;
  const { year, month, day } = isoParts(date);
  const parsed = new Date(year, month - 1, day, 0, minutes, 0, 0);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
}

function zonedOffsetMs(utcMs: number, timezone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(utcMs));
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const localAsUTC = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second)
    );
    return localAsUTC - utcMs;
  } catch {
    return new Date().getTimezoneOffset() * -60000;
  }
}

function zonedDateTimeToUtcISO(date: string, time: string, timezone: string) {
  if (!isValidISODate(date) || timeToMinutes(time) === null) return null;
  const { year, month, day } = isoParts(date);
  const [hours, minutes] = time.split(":").map(Number);
  let utcMs = Date.UTC(year, month - 1, day, hours, minutes, 0, 0);
  utcMs = Date.UTC(year, month - 1, day, hours, minutes, 0, 0) - zonedOffsetMs(utcMs, timezone);
  utcMs = Date.UTC(year, month - 1, day, hours, minutes, 0, 0) - zonedOffsetMs(utcMs, timezone);
  const parsed = new Date(utcMs);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
}

function snapPlannerMinutes(minutes: number) {
  return Math.round(minutes / PLANNER_SNAP_MINUTES) * PLANNER_SNAP_MINUTES;
}

function timeInputFromTimestamp(timestamp?: string | null) {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return "";

  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function localTimeInput(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function browserTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Madrid";
}

type WeeklyRecurrenceRule = {
  freq: "weekly";
  weekday: number;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  timezone: string;
};

function parseWeeklyRecurrenceRule(raw?: string | null): WeeklyRecurrenceRule | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<WeeklyRecurrenceRule>;
    if (
      parsed.freq !== "weekly" ||
      typeof parsed.weekday !== "number" ||
      !isValidISODate(parsed.startDate ?? "") ||
      !isValidISODate(parsed.endDate ?? "") ||
      typeof parsed.startTime !== "string" ||
      typeof parsed.endTime !== "string" ||
      timeToMinutes(parsed.startTime) === null ||
      timeToMinutes(parsed.endTime) === null ||
      typeof parsed.timezone !== "string"
    ) {
      return null;
    }
    return parsed as WeeklyRecurrenceRule;
  } catch {
    return null;
  }
}

function stringifyWeeklyRecurrenceRule(rule: WeeklyRecurrenceRule) {
  return JSON.stringify(rule);
}

function isoWeekday(iso: string) {
  const date = new Date(iso + "T00:00:00");
  return ((date.getDay() + 6) % 7) + 1;
}

function nextDateForIsoWeekday(startDate: string, weekday: number) {
  const current = isoWeekday(startDate);
  const offset = (weekday - current + 7) % 7;
  return addDaysISO(startDate, offset);
}

function plannerEventTypeLabel(eventType: CalendarEventType) {
  return (
    [...PLANNER_EVENT_TYPES, ...PLANNER_LEGACY_EVENT_TYPES].find((option) => option.id === eventType)
      ?.label ?? "Event"
  );
}

function plannerEventTypeOptionsForDraft(draft: PlannerEventDraft) {
  return draft.eventType === "milestone"
    ? [...PLANNER_LEGACY_EVENT_TYPES, ...PLANNER_EVENT_TYPES]
    : PLANNER_EVENT_TYPES;
}

function isPlannerActiveIntensity(value: unknown): value is PlannerActiveIntensity {
  return value === "low" || value === "mid" || value === "high";
}

function defaultPlannerEventDraft(eventType: CalendarEventType, date: string): PlannerEventDraft {
  const resolvedDate = isValidISODate(date) ? date : todayISO();
  const allDay = eventType === "milestone";
  const startsTimed = eventType === "work" || eventType === "class" || eventType === "meeting";
  const startsSingleTime = eventType === "date" || eventType === "social" || eventType === "admin";
  const daypart = "";
  const timeMode: CalendarTimeMode = allDay
    ? "all_day"
    : startsTimed
      ? "time_range"
      : startsSingleTime
        ? "single_time"
        : daypart
          ? "daypart"
          : "date_only";
  const timezone = browserTimezone();

  return {
    id: createCalendarEventId(),
    eventType,
    title: "",
    allDay,
    timeMode,
    daypart,
    activeIntensity: "",
    date: resolvedDate,
    endDate: resolvedDate,
    startTime: startsTimed || startsSingleTime ? "09:00" : "",
    endTime: startsTimed ? "10:00" : "",
    taskId: "",
    description: "",
    who: "",
    location: "",
    videoUrl: "",
    origin: "",
    destination: "",
    notes: "",
    timezone,
    repeat: "none",
    recurrenceWeekday: isoWeekday(resolvedDate),
    recurrenceStartDate: resolvedDate,
    recurrenceEndDate: resolvedDate,
    recurrenceApplyScope: "this",
    recurrenceParentId: null,
    recurrenceExceptionDate: null,
    metadata: {},
  };
}

function plannerDraftFromEvent(event: CalendarEvent): PlannerEventDraft {
  const metadata = event.metadata ?? {};
  const recurrenceRule = parseWeeklyRecurrenceRule(event.recurrenceRule);
  const parentId = parentIdForPlannerOccurrence(event);
  const occurrenceDate = occurrenceDateForPlannerEvent(event);
  const isVirtualOccurrence = isVirtualRecurringOccurrence(event);
  const timeMode = getCalendarEventTimeMode(event);
  const daypart = getCalendarEventDaypart(event) ?? "";
  const activeIntensity = isPlannerActiveIntensity(metadata.intensity) ? metadata.intensity : "";
  const usesExactTime = timeMode === "single_time" || timeMode === "time_range";
  const startDate = event.allDay
    ? event.startDate ?? todayISO()
    : eventLocalDate(event.startAt) ?? todayISO();
  const endDate = event.allDay
    ? event.endDate ?? startDate
    : eventLocalDate(event.endAt) ?? startDate;

  return {
    id: isVirtualOccurrence ? createCalendarEventId() : event.id,
    eventType: event.eventType,
    title: event.title,
    allDay: timeMode === "all_day" || timeMode === "multi_day",
    timeMode,
    daypart,
    activeIntensity,
    date: startDate,
    endDate,
    startTime: usesExactTime ? timeInputFromTimestamp(event.startAt) : "",
    endTime: timeMode === "time_range" ? timeInputFromTimestamp(event.endAt) : "",
    taskId: event.taskId ?? "",
    description: event.description ?? "",
    who: typeof metadata.who === "string" ? metadata.who : "",
    location: event.location ?? "",
    videoUrl: event.videoUrl ?? "",
    origin: typeof metadata.origin === "string" ? metadata.origin : "",
    destination: typeof metadata.destination === "string" ? metadata.destination : "",
    notes: event.notes ?? "",
    timezone: event.timezone || browserTimezone(),
    repeat: recurrenceRule ? "weekly" : "none",
    recurrenceWeekday: recurrenceRule?.weekday ?? isoWeekday(startDate),
    recurrenceStartDate: recurrenceRule?.startDate ?? startDate,
    recurrenceEndDate: recurrenceRule?.endDate ?? endDate,
    recurrenceApplyScope: parentId ? "this" : "all",
    recurrenceParentId: parentId ?? null,
    recurrenceExceptionDate: occurrenceDate ?? null,
    metadata: { ...metadata },
  };
}

function plannerDraftTimeMode(draft: PlannerEventDraft): CalendarTimeMode {
  const endDate = isValidISODate(draft.endDate) ? draft.endDate : draft.date;
  const hasStart = Boolean(draft.startTime);
  const hasEnd = Boolean(draft.endTime);

  if (draft.daypart) return "daypart";
  if (draft.allDay || draft.eventType === "milestone") {
    return endDate > draft.date ? "multi_day" : "all_day";
  }
  if (!hasStart && !hasEnd) return endDate > draft.date ? "multi_day" : "date_only";
  if (hasStart && hasEnd) return "time_range";
  return "single_time";
}

function plannerWhenChoiceFromDraft(draft: PlannerEventDraft): PlannerWhenChoice {
  if (draft.daypart) return draft.daypart;
  if (draft.allDay || draft.eventType === "milestone") return "all_day";
  if (draft.startTime && draft.endTime) return "time_range";
  if (draft.startTime) return "at_time";
  return "any_time";
}

function plannerDraftWithWhenChoice(draft: PlannerEventDraft, choice: PlannerWhenChoice): PlannerEventDraft {
  if (choice === "any_time") {
    return { ...draft, allDay: false, daypart: "", startTime: "", endTime: "" };
  }
  if (choice === "all_day") {
    return { ...draft, allDay: true, daypart: "", startTime: "", endTime: "" };
  }
  if (isCalendarDaypart(choice)) {
    return { ...draft, allDay: false, daypart: choice, startTime: "", endTime: "" };
  }
  if (choice === "at_time") {
    return {
      ...draft,
      allDay: false,
      daypart: "",
      startTime: draft.startTime || "09:00",
      endTime: "",
    };
  }
  return {
    ...draft,
    allDay: false,
    daypart: "",
    startTime: draft.startTime || "09:00",
    endTime: draft.endTime || "10:00",
  };
}

function plannerDraftWithEventType(draft: PlannerEventDraft, eventType: CalendarEventType): PlannerEventDraft {
  const startsTimed = eventType === "work" || eventType === "class" || eventType === "meeting";
  const startsSingleTime = eventType === "date" || eventType === "social" || eventType === "admin";
  const forceAllDay = eventType === "milestone";
  return {
    ...draft,
    eventType,
    allDay: forceAllDay ? true : draft.allDay,
    daypart: forceAllDay ? "" : draft.daypart,
    startTime:
      forceAllDay || draft.daypart ? "" : draft.startTime || (startsTimed || startsSingleTime ? "09:00" : ""),
    endTime: forceAllDay || draft.daypart ? "" : draft.endTime || (startsTimed ? "10:00" : ""),
    repeat: eventType === "class" ? draft.repeat : "none",
    taskId: eventType === "work" || eventType === "deadline" ? draft.taskId : "",
    activeIntensity: eventType === "active" ? draft.activeIntensity : "",
  };
}

function plannerDraftHasMoreDetails(draft: PlannerEventDraft) {
  return Boolean(
    draft.description.trim() ||
      draft.location.trim() ||
      draft.videoUrl.trim() ||
      draft.notes.trim() ||
      draft.repeat === "weekly"
  );
}

function plannerEventRendersAsAllDaySpan(event: CalendarEvent) {
  return event.allDay && getCalendarEventTimeMode(event) !== "daypart";
}

function plannerMetadataFromDraft(
  draft: PlannerEventDraft,
  timeMode: CalendarTimeMode
): Record<string, unknown> {
  const metadata: Record<string, unknown> = {
    ...(draft.metadata ?? {}),
    timeMode,
  };
  delete metadata.virtualOccurrence;
  delete metadata.parentEventId;
  delete metadata.occurrenceDate;
  const who = draft.who.trim();
  const origin = draft.origin.trim();
  const destination = draft.destination.trim();

  if (who) metadata.who = who;
  else delete metadata.who;

  if (origin) metadata.origin = origin;
  else delete metadata.origin;

  if (destination) metadata.destination = destination;
  else delete metadata.destination;

  if (timeMode === "daypart" && draft.daypart) {
    metadata.daypart = draft.daypart;
  } else {
    delete metadata.daypart;
  }

  if (draft.eventType === "active" && draft.activeIntensity) {
    metadata.intensity = draft.activeIntensity;
  } else {
    delete metadata.intensity;
  }

  return metadata;
}

function calendarEventFromDraft(draft: PlannerEventDraft): { event: CalendarEvent | null; error: string | null } {
  const title = draft.title.trim();
  if (!title) return { event: null, error: "Title is required." };
  if (!isValidISODate(draft.date)) return { event: null, error: "A valid date is required." };

  const timeMode = plannerDraftTimeMode(draft);
  const endDate = isValidISODate(draft.endDate) ? draft.endDate : draft.date;
  const timezone = draft.timezone || browserTimezone();
  const metadata = plannerMetadataFromDraft(draft, timeMode);
  const baseEvent = {
    id: draft.id,
    eventType: draft.eventType,
    title,
    description: draft.description.trim() || null,
    timezone,
    taskId: draft.taskId || null,
    categoryId: null,
    location: draft.location.trim() || null,
    videoUrl: draft.videoUrl.trim() || null,
    notes: draft.notes.trim() || null,
    metadata,
    recurrenceParentId: draft.recurrenceParentId,
    recurrenceExceptionDate: draft.recurrenceExceptionDate,
    recurrenceStatus: draft.recurrenceParentId ? "moved" : null,
  };

  if (draft.eventType === "class" && draft.repeat === "weekly" && timeMode !== "time_range") {
    return { event: null, error: "Recurring classes need a start and end time for now." };
  }

  if (timeMode === "all_day" || timeMode === "multi_day" || timeMode === "date_only" || timeMode === "daypart") {
    if (endDate < draft.date) return { event: null, error: "End date cannot be before start date." };
    if (timeMode === "daypart" && !draft.daypart) return { event: null, error: "Choose a valid daypart." };

    return {
      error: null,
      event: {
        ...baseEvent,
        allDay: true,
        startAt: null,
        endAt: null,
        startDate: draft.date,
        endDate: timeMode === "multi_day" ? endDate : null,
        recurrenceRule: null,
      },
    };
  }

  if (!draft.startTime) return { event: null, error: "Start time is required." };
  if (draft.endTime && !draft.startTime) return { event: null, error: "Start time is required when an end time is set." };

  const startAt = zonedDateTimeToUtcISO(draft.date, draft.startTime, timezone);
  const endAt = timeMode === "time_range" ? zonedDateTimeToUtcISO(endDate, draft.endTime, timezone) : null;
  if (!startAt) return { event: null, error: "Start time is invalid." };
  if (timeMode === "time_range" && !endAt) return { event: null, error: "End time is invalid." };
  if (endAt && Date.parse(endAt) <= Date.parse(startAt)) {
    return { event: null, error: "End time must be after start time." };
  }
  const weeklyRule =
    draft.eventType === "class" && draft.repeat === "weekly" && !draft.recurrenceParentId
      ? {
          freq: "weekly" as const,
          weekday: draft.recurrenceWeekday,
          startDate: draft.recurrenceStartDate,
          endDate: draft.recurrenceEndDate,
          startTime: draft.startTime,
          endTime: draft.endTime,
          timezone,
        }
      : null;

  if (weeklyRule) {
    if (
      weeklyRule.weekday < 1 ||
      weeklyRule.weekday > 7 ||
      !isValidISODate(weeklyRule.startDate) ||
      !isValidISODate(weeklyRule.endDate) ||
      weeklyRule.endDate < weeklyRule.startDate
    ) {
      return { event: null, error: "A valid weekly date range is required." };
    }
  }

  return {
    error: null,
    event: {
      ...baseEvent,
      allDay: false,
      startAt,
      endAt,
      startDate: null,
      endDate: null,
      recurrenceRule: weeklyRule ? stringifyWeeklyRecurrenceRule(weeklyRule) : null,
    },
  };
}

function plannerTimedEventSegment(event: CalendarEvent, day: string) {
  const timeMode = getCalendarEventTimeMode(event);
  const daypart = getCalendarEventDaypart(event);
  if (timeMode === "daypart" && daypart) {
    const eventDate = event.startDate ?? eventLocalDate(event.startAt);
    if (eventDate !== day) return null;
    const startMinutes = plannerDaypartAnchorMinutes(daypart);
    const endMinutes = Math.min(PLANNER_END_HOUR * 60, startMinutes + 30);

    return {
      event,
      startMinutes,
      endMinutes,
      top: ((startMinutes - PLANNER_START_HOUR * 60) / 60) * PLANNER_HOUR_HEIGHT,
      height: Math.max(26, ((endMinutes - startMinutes) / 60) * PLANNER_HOUR_HEIGHT),
      displayOnly: true,
    };
  }

  if (!event.startAt) return null;

  const start = new Date(event.startAt);
  if (!Number.isFinite(start.getTime())) return null;

  const fallbackMinutes = getCalendarEventTimeMode(event) === "single_time" ? 15 : 60;
  const fallbackEnd = new Date(start.getTime() + fallbackMinutes * 60 * 1000);
  const parsedEnd = event.endAt ? new Date(event.endAt) : fallbackEnd;
  const end = Number.isFinite(parsedEnd.getTime()) && parsedEnd > start ? parsedEnd : fallbackEnd;
  const dayStart = new Date(day + "T00:00:00");
  const visibleStart = new Date(dayStart.getTime() + PLANNER_START_HOUR * 60 * 60 * 1000);
  const visibleEnd = new Date(dayStart.getTime() + PLANNER_END_HOUR * 60 * 60 * 1000);
  const segmentStart = new Date(Math.max(start.getTime(), visibleStart.getTime()));
  const segmentEnd = new Date(Math.min(end.getTime(), visibleEnd.getTime()));

  if (segmentEnd <= segmentStart) return null;

  const startMinutes = (segmentStart.getTime() - dayStart.getTime()) / 60000;
  const endMinutes = (segmentEnd.getTime() - dayStart.getTime()) / 60000;

  return {
    event,
    startMinutes,
    endMinutes,
    top: ((startMinutes - PLANNER_START_HOUR * 60) / 60) * PLANNER_HOUR_HEIGHT,
    height: Math.max(26, ((endMinutes - startMinutes) / 60) * PLANNER_HOUR_HEIGHT),
    displayOnly: false,
  };
}

function layoutPlannerTimedEvents(events: CalendarEvent[], day: string) {
  const segments = events
    .map((event) => plannerTimedEventSegment(event, day))
    .filter((segment): segment is NonNullable<ReturnType<typeof plannerTimedEventSegment>> =>
      Boolean(segment)
    )
    .sort((a, b) => a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes);
  const columnEnds: number[] = [];
  const positioned = segments.map((segment) => {
    const columnIndex = columnEnds.findIndex((end) => end <= segment.startMinutes);
    const resolvedColumnIndex = columnIndex === -1 ? columnEnds.length : columnIndex;
    columnEnds[resolvedColumnIndex] = segment.endMinutes;
    return { ...segment, columnIndex: resolvedColumnIndex };
  });
  const columnCount = Math.max(1, columnEnds.length);

  return positioned.map((segment) => ({ ...segment, columnCount }));
}

function buildPlannerMonthGridData(
  month: PlannerYearMonth,
  calendarEventsForRender: CalendarEvent[],
  taskDeadlinesByDate: Record<string, Task[]>,
  googleEventsForRender: GoogleCalendarEvent[] = []
): PlannerMonthGridData {
  const eventsByDate = month.days.reduce<Record<string, PlannerDateItem[]>>((groups, day) => {
    groups[day.date] = plannerItemsForDate(
      day.date,
      calendarEventsForRender,
      taskDeadlinesByDate,
      googleEventsForRender
    );
    return groups;
  }, {});
  const weeks = plannerMonthWeeksForDays(month.days);
  const allDaySpansByWeek = weeks.map((week) => {
    const days = week.map((day) => day.date);
    const weekStart = days[0];
    const weekEnd = days[days.length - 1];
    const items: PlannerDateItem[] = [
      ...calendarEventsForRender
      .filter((event) => {
        if (!plannerEventRendersAsAllDaySpan(event) || !event.startDate || !weekStart || !weekEnd) return false;
        const endDate = event.endDate || event.startDate;
        return event.startDate <= weekEnd && endDate >= weekStart;
      })
      .map((event) => ({ sourceType: "calendar_event" as const, event })),
      ...googleEventsForRender
        .filter((event) => {
          if (!event.allDay || !event.startDate || !weekStart || !weekEnd) return false;
          const endDate = event.endDate || event.startDate;
          return event.startDate <= weekEnd && endDate >= weekStart;
        })
        .map((event) => ({ sourceType: "google_event" as const, event })),
    ];

    return plannerAllDaySpansForDays(days, items);
  });

  return {
    month,
    eventsByDate,
    weeks,
    allDaySpansByWeek,
  };
}

function recurringOccurrenceMetadata(parent: CalendarEvent, occurrenceDate: string) {
  return {
    ...(parent.metadata ?? {}),
    virtualOccurrence: true,
    parentEventId: parent.id,
    occurrenceDate,
  };
}

function isVirtualRecurringOccurrence(event: CalendarEvent) {
  return event.metadata?.virtualOccurrence === true && typeof event.metadata.parentEventId === "string";
}

function parentIdForPlannerOccurrence(event: CalendarEvent) {
  return typeof event.metadata?.parentEventId === "string" ? event.metadata.parentEventId : event.recurrenceParentId;
}

function occurrenceDateForPlannerEvent(event: CalendarEvent) {
  return typeof event.metadata?.occurrenceDate === "string"
    ? event.metadata.occurrenceDate
    : event.recurrenceExceptionDate;
}

function exceptionEventForPlannerOccurrence(event: CalendarEvent) {
  const parentId = parentIdForPlannerOccurrence(event);
  const occurrenceDate = occurrenceDateForPlannerEvent(event);
  if (!parentId || !occurrenceDate) return event;

  const metadata = { ...(event.metadata ?? {}) };
  delete metadata.virtualOccurrence;
  delete metadata.parentEventId;
  delete metadata.occurrenceDate;

  return {
    ...event,
    id: isVirtualRecurringOccurrence(event) ? createCalendarEventId() : event.id,
    recurrenceRule: null,
    recurrenceParentId: parentId,
    recurrenceExceptionDate: occurrenceDate,
    recurrenceStatus: "moved",
    metadata,
  };
}

function expandRecurringPlannerEvents(events: CalendarEvent[], rangeStart: string, rangeEnd: string) {
  const exceptionsByParentAndDate = new Map<string, CalendarEvent[]>();

  events.forEach((event) => {
    if (!event.recurrenceParentId || !event.recurrenceExceptionDate) return;
    const key = `${event.recurrenceParentId}:${event.recurrenceExceptionDate}`;
    exceptionsByParentAndDate.set(key, [...(exceptionsByParentAndDate.get(key) ?? []), event]);
  });

  const expanded: CalendarEvent[] = [];

  events.forEach((event) => {
    if (event.recurrenceParentId) {
      if (event.recurrenceStatus !== "cancelled") expanded.push(event);
      return;
    }

    const rule = parseWeeklyRecurrenceRule(event.recurrenceRule);
    if (!rule) {
      expanded.push(event);
      return;
    }

    const start = rule.startDate > rangeStart ? rule.startDate : rangeStart;
    const end = rule.endDate < rangeEnd ? rule.endDate : rangeEnd;
    if (start > end) return;

    let occurrenceDate = nextDateForIsoWeekday(start, rule.weekday);
    while (occurrenceDate <= end) {
      const exceptionKey = `${event.id}:${occurrenceDate}`;
      const exceptions = exceptionsByParentAndDate.get(exceptionKey) ?? [];
      const hasCancellation = exceptions.some((exception) => exception.recurrenceStatus === "cancelled");

      if (!hasCancellation && !exceptions.some((exception) => exception.recurrenceStatus === "moved")) {
        const startAt = zonedDateTimeToUtcISO(occurrenceDate, rule.startTime, rule.timezone);
        const endAt = zonedDateTimeToUtcISO(occurrenceDate, rule.endTime, rule.timezone);
        if (startAt && endAt) {
          expanded.push({
            ...event,
            id: `${event.id}::${occurrenceDate}`,
            startAt,
            endAt,
            startDate: null,
            endDate: null,
            recurrenceParentId: event.id,
            recurrenceExceptionDate: occurrenceDate,
            recurrenceStatus: "active",
            metadata: recurringOccurrenceMetadata(event, occurrenceDate),
          });
        }
      }

      occurrenceDate = addDaysISO(occurrenceDate, 7);
    }
  });

  return expanded;
}

const IMPORT_MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const IMPORT_WEEKDAYS: Record<string, number> = {
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  thurs: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
  sunday: 7,
  sun: 7,
};

function smartImportContextYear(anchorDate: string) {
  return isoParts(isValidISODate(anchorDate) ? anchorDate : todayISO()).year;
}

function smartImportDate(year: number, monthName: string, dayText: string) {
  const month = IMPORT_MONTHS[monthName.toLowerCase()];
  const day = Number(dayText.replace(/(?:st|nd|rd|th)$/i, ""));
  if (!month || !Number.isFinite(day)) return "";
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return isValidISODate(iso) ? iso : "";
}

function smartImportTimeToken(token: string, inheritedMeridiem?: "am" | "pm") {
  const match = token.trim().toLowerCase().match(/^(\d{1,2})(?:(?::|\.)(\d{2}))?\s*(am|pm)?$/);
  if (!match) return null;

  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const meridiem = (match[3] as "am" | "pm" | undefined) ?? inheritedMeridiem;
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || minute > 59) return null;
  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  if (hour > 23) return null;

  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function smartImportTimeRange(text: string) {
  const match = text.match(
    /\b(\d{1,2}(?:(?::|\.)\d{2})?\s*(?:am|pm)?)\s*(?:-|–|to)\s*(\d{1,2}(?:(?::|\.)\d{2})?\s*(?:am|pm)?)\b/i
  );
  if (!match) return { startTime: "", endTime: "" };

  const endMeridiem = match[2].toLowerCase().match(/(am|pm)/)?.[1] as "am" | "pm" | undefined;
  const startTime = smartImportTimeToken(match[1], endMeridiem);
  const endTime = smartImportTimeToken(match[2]);

  return { startTime: startTime ?? "", endTime: endTime ?? "" };
}

function smartImportSingleTime(text: string) {
  const match = text.match(/\b(?:at\s+)?(\d{1,2}(?:(?::|\.)\d{2})\s*(?:am|pm)?|\d{1,2}\s*(?:am|pm))\b/i);
  return match ? smartImportTimeToken(match[1]) ?? "" : "";
}

function inferSmartImportEventType(text: string): CalendarEventType {
  const lower = text.toLowerCase();
  if (/\b(class|studio|seminar|lecture)\b/.test(lower)) return "class";
  if (/\b(meeting|tutorial|supervision)\b/.test(lower)) return "meeting";
  if (/\b(deadline|submission|due)\b/.test(lower)) return "deadline";
  if (/\b(flight|train|travel)\b/.test(lower)) return "travel";
  if (/\b(dentist|doctor|appointment)\b/.test(lower)) return "personal";
  if (/\b(london|paris|madrid|zurich|barcelona|rome|berlin)\b/.test(lower) && /\b\d{1,2}\s*[-–]\s*\d{1,2}\s+[a-z]+/i.test(text)) {
    return "travel";
  }
  return "personal";
}

function smartImportTitle(text: string) {
  return text
    .replace(/\bevery\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thurs|fri|sat|sun)\b.*$/i, "")
    .replace(/\bbetween\s+.*$/i, "")
    .replace(/\bfrom\s+.*$/i, "")
    .replace(/\bat\s+\d{1,2}.*$/i, "")
    .replace(/\b\d{1,2}\s*[-–]\s*\d{1,2}\s+[a-z]+.*$/i, "")
    .replace(/\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\s+\d{1,2}.*$/i, "")
    .replace(/\b\d{1,2}(?:(?::|\.)\d{2})?\s*(?:am|pm)?\s*(?:-|–|to)\s*\d{1,2}.*$/i, "")
    .trim();
}

function smartImportOrdinalDateMatch(text: string) {
  return text.match(
    /\b(?:(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thurs|fri|sat|sun)\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\b/i
  );
}

function smartImportRoute(text: string) {
  const airportRoute = text.match(/\b([A-Z]{3})\s*(?:to|→|->|–|-)\s*([A-Z]{3})\b/);
  if (airportRoute) {
    return { origin: airportRoute[1], destination: airportRoute[2], confident: true };
  }

  const namedRoute = text.match(/\b([A-Z][A-Za-z]+)\s+to\s+([A-Z][A-Za-z]+)\b/);
  if (namedRoute) {
    return { origin: namedRoute[1], destination: namedRoute[2], confident: false };
  }

  return { origin: "", destination: "", confident: false };
}

function smartImportTravelTitle(text: string, origin: string, destination: string) {
  if (/\bflight\b/i.test(text) && origin && destination) return `Flight ${origin} → ${destination}`;
  if (/\btrain\b/i.test(text) && origin && destination) return `Train ${origin} → ${destination}`;
  if (origin && destination) return `${origin} → ${destination}`;
  return smartImportTitle(text);
}

function smartImportLocation(text: string) {
  const match = text.match(/\b(?:room|rm)\s+([a-z0-9 -]+)/i);
  if (match) return `Room ${match[1].trim().replace(/\s+(between|from|until|every)\b.*$/i, "")}`;
  const inMatch = text.match(/\bin\s+([^,]+?)(?=\s+(?:from|between|until|every|at)\b|$)/i);
  return inMatch ? inMatch[1].trim() : "";
}

function splitSmartImportInput(raw: string) {
  return raw
    .split(/\n+|;/)
    .flatMap((line) =>
      line.split(/\s+and\s+(?=[A-Z][^,\n]*(?:\bevery\b|\bclass\b|\bmeeting\b|\bdentist\b|\bdeadline\b|\bstudio\b|\bflight\b|\btrain\b|\btravel\b|\b[A-Z][a-z]+\s+\d{1,2}\b|\b[A-Z][a-z]+\s+\d{1,2}\s*[-–]\s*\d{1,2}\b))/)
    )
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseSmartScheduleImport(raw: string, contextYear: number): SmartImportProposal[] {
  return splitSmartImportInput(raw).map((sourceText) => {
    const lower = sourceText.toLowerCase();
    const eventType = inferSmartImportEventType(sourceText);
    const weeklyMatch = lower.match(/\bevery\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thurs|fri|sat|sun)\b/i);
    const recurrence: SmartImportRecurrence = weeklyMatch ? "weekly" : "none";
    const weekday = weeklyMatch ? IMPORT_WEEKDAYS[weeklyMatch[1].toLowerCase()] ?? 1 : 1;
    const betweenMatch = sourceText.match(
      /\b(?:between|from)\s+([a-z]+)\s+(\d{1,2})\s+(?:and|until|to)\s+([a-z]+)\s+(\d{1,2})/i
    );
    const dateRangeMatch = sourceText.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*[-–]\s*(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)\b/i);
    const ordinalDateMatch = smartImportOrdinalDateMatch(sourceText);
    const singleDateMatch = sourceText.match(
      /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\s+(\d{1,2})\b/i
    );
    const timeRange = smartImportTimeRange(sourceText);
    const singleTime = timeRange.startTime ? "" : smartImportSingleTime(sourceText);
    const hasSpecificTime = Boolean(timeRange.startTime || singleTime);
    const allDay =
      (eventType === "travel" && !hasSpecificTime) ||
      eventType === "milestone" ||
      (eventType === "deadline" && !hasSpecificTime);
    const route = smartImportRoute(sourceText);
    const warnings: string[] = [];
    let date = "";
    let endDate = "";

    if (betweenMatch) {
      date = smartImportDate(contextYear, betweenMatch[1], betweenMatch[2]);
      endDate = smartImportDate(contextYear, betweenMatch[3], betweenMatch[4]);
    } else if (dateRangeMatch) {
      date = smartImportDate(contextYear, dateRangeMatch[3], dateRangeMatch[1]);
      endDate = smartImportDate(contextYear, dateRangeMatch[3], dateRangeMatch[2]);
    } else if (ordinalDateMatch) {
      date = smartImportDate(contextYear, ordinalDateMatch[3], ordinalDateMatch[2]);
      endDate = date;
    } else if (singleDateMatch) {
      date = smartImportDate(contextYear, singleDateMatch[1], singleDateMatch[2]);
      endDate = date;
    }

    const statedWeekday = ordinalDateMatch?.[1]?.toLowerCase();
    if (statedWeekday && date) {
      const expectedWeekday = IMPORT_WEEKDAYS[statedWeekday];
      if (expectedWeekday && isoWeekday(date) !== expectedWeekday) {
        warnings.push("Weekday does not match parsed date");
      }
    }

    if (recurrence === "weekly" && !date) warnings.push("Date range missing");
    if (recurrence === "weekly" && date && !endDate) warnings.push("Series end missing");
    if (!date && recurrence === "none") warnings.push("Date missing");
    if (!allDay && !timeRange.startTime && !singleTime) warnings.push("Start time missing");
    if (!allDay && !timeRange.endTime) warnings.push("End time missing");
    if (timeRange.startTime && timeRange.endTime && timeRange.endTime <= timeRange.startTime) {
      warnings.push("End time needs review");
    }

    const title =
      eventType === "travel"
        ? smartImportTravelTitle(sourceText, route.origin, route.destination)
        : smartImportTitle(sourceText) || sourceText.split(/\s+/).slice(0, 4).join(" ");
    if (!title) warnings.push("Title missing");

    return {
      id: createCalendarEventId(),
      sourceText,
      include: warnings.length === 0,
      title,
      eventType,
      recurrence,
      allDay,
      date,
      endDate: endDate || date,
      weekday,
      startTime: timeRange.startTime || singleTime,
      endTime: timeRange.endTime,
      location: smartImportLocation(sourceText),
      origin: route.origin,
      destination: route.destination,
      notes: "",
      warnings,
    };
  });
}

function validateSmartImportProposal(proposal: SmartImportProposal) {
  const warnings: string[] = [];
  if (!proposal.title.trim()) warnings.push("Title missing");
  if (!isValidISODate(proposal.date)) warnings.push("Date missing");
  if (proposal.endDate && !isValidISODate(proposal.endDate)) warnings.push("End date invalid");
  if (proposal.endDate && proposal.date && proposal.endDate < proposal.date) warnings.push("End date before start date");
  if (proposal.recurrence === "weekly") {
    if (proposal.weekday < 1 || proposal.weekday > 7) warnings.push("Weekday missing");
    if (!isValidISODate(proposal.endDate)) warnings.push("Series end missing");
  }
  if (!proposal.allDay) {
    if (!proposal.startTime || timeToMinutes(proposal.startTime) === null) warnings.push("Start time missing");
    if (!proposal.endTime || timeToMinutes(proposal.endTime) === null) warnings.push("End time missing");
    if (proposal.startTime && proposal.endTime && proposal.endTime <= proposal.startTime) {
      warnings.push("End time must be after start time");
    }
  }
  return warnings;
}

function smartImportProposalToCalendarEvent(
  proposal: SmartImportProposal,
  timezone: string
): CalendarEvent | null {
  const warnings = validateSmartImportProposal(proposal);
  if (warnings.length) return null;

  const allDay = proposal.allDay;
  const startAt = allDay ? null : zonedDateTimeToUtcISO(proposal.date, proposal.startTime, timezone);
  const endAt = allDay ? null : zonedDateTimeToUtcISO(proposal.date, proposal.endTime, timezone);
  if (!allDay && (!startAt || !endAt)) return null;

  const recurrenceRule =
    proposal.recurrence === "weekly"
      ? stringifyWeeklyRecurrenceRule({
          freq: "weekly",
          weekday: proposal.weekday,
          startDate: proposal.date,
          endDate: proposal.endDate,
          startTime: proposal.startTime,
          endTime: proposal.endTime,
          timezone,
        })
      : null;

  return {
    id: proposal.savedEventId ?? createCalendarEventId(),
    eventType: proposal.eventType,
    title: proposal.title.trim(),
    description: null,
    allDay,
    startAt,
    endAt,
    startDate: allDay ? proposal.date : null,
    endDate: allDay && proposal.endDate !== proposal.date ? proposal.endDate : null,
    timezone,
    taskId: null,
    categoryId: null,
    location: proposal.location.trim() || null,
    videoUrl: null,
    notes: proposal.notes.trim() || null,
    metadata: {
      importedFrom: "smart_schedule_import",
      origin: proposal.origin.trim() || undefined,
      destination: proposal.destination.trim() || undefined,
    },
    recurrenceRule,
    recurrenceParentId: null,
    recurrenceExceptionDate: null,
    recurrenceStatus: null,
  };
}

function smartImportDuplicateWarning(proposal: SmartImportProposal, events: CalendarEvent[]) {
  const candidateTitle = proposal.title.trim().toLowerCase();
  if (!candidateTitle || !proposal.date) return false;

  return events.some((event) => {
    const eventTitle = event.title.trim().toLowerCase();
    const sameTitle = eventTitle === candidateTitle || eventTitle.includes(candidateTitle) || candidateTitle.includes(eventTitle);
    if (!sameTitle) return false;

    const rule = parseWeeklyRecurrenceRule(event.recurrenceRule);
    if (proposal.recurrence === "weekly" || rule) {
      return Boolean(
        proposal.recurrence === "weekly" &&
          rule &&
          rule.weekday === proposal.weekday &&
          rule.startTime === proposal.startTime &&
          rule.endTime === proposal.endTime
      );
    }

    const eventDate = event.allDay ? event.startDate : eventLocalDate(event.startAt);
    const eventTime = event.allDay ? "" : timeInputFromTimestamp(event.startAt);
    return eventDate === proposal.date && eventTime === proposal.startTime;
  });
}

function plannerTemporalStateForDate(date: string | null | undefined, today: string | null | undefined): PlannerTemporalState {
  if (!date || !today || !isValidISODate(date) || !isValidISODate(today)) return "future";
  if (date < today) return "past";
  if (date === today) return "today";
  return "future";
}

function plannerTemporalStateForSpan(
  start: string | null | undefined,
  end: string | null | undefined,
  today: string | null | undefined
): PlannerTemporalState {
  if (!start || !today || !isValidISODate(start) || !isValidISODate(today)) return "future";
  const safeEnd = end && isValidISODate(end) ? end : start;
  if (safeEnd < today) return "past";
  if (start <= today && today <= safeEnd) return "today";
  return "future";
}

function plannerEventTemporalState(event: CalendarEvent, today: string | null | undefined): PlannerTemporalState {
  const span = eventDateSpan(event);
  return plannerTemporalStateForSpan(span?.start, span?.end, today);
}

function plannerItemTemporalState(
  item: PlannerDateItem,
  today: string | null | undefined,
  fallbackDate?: string
): PlannerTemporalState {
  if (item.sourceType === "task_deadline") {
    return plannerTemporalStateForDate(item.date ?? fallbackDate, today);
  }
  if (item.sourceType === "google_event") {
    return googleEventTemporalState(item.event, today);
  }
  return plannerEventTemporalState(item.event, today);
}

function plannerPastSoftening(temporalState: PlannerTemporalState) {
  if (temporalState === "past") return "saturate-[0.72] text-slate-500";
  if (temporalState === "today") return "ring-1 ring-inset ring-slate-900/10";
  return "";
}

function plannerYearMarkerTone(_eventType: CalendarEventType, temporalState: PlannerTemporalState = "future") {
  if (temporalState === "past") return "opacity-70 saturate-[0.72]";
  if (temporalState === "today") return "ring-1 ring-inset ring-slate-900/10";
  return "";
}

function plannerYearPillTone(eventType: CalendarEventType, temporalState: PlannerTemporalState = "future") {
  const temporal = plannerPastSoftening(temporalState);
  const today = temporalState === "today" ? " ring-1 ring-inset ring-slate-900/10" : "";
  if (eventType === "work") return `border-[#5FA9FF]/30 bg-[#5FA9FF]/10 text-[#2D6FAF] ${temporal}${today}`;
  if (eventType === "class") return `border-[#C29EFF]/35 bg-[#C29EFF]/12 text-[#6F4CB8] ${temporal}${today}`;
  if (eventType === "meeting") return `border-[#FCB100]/38 bg-[#FCB100]/14 text-[#9B6900] ${temporal}${today}`;
  if (eventType === "deadline") return `border-[#FE7877]/50 bg-[#FE7877]/16 text-[#B33F3E] font-semibold ${temporal}${today}`;
  if (eventType === "milestone") return `border-[#FD925E]/38 bg-[#FD925E]/14 text-[#A94F20] ${temporal}${today}`;
  if (eventType === "personal") return `border-[#88E18E]/35 bg-[#88E18E]/12 text-[#2F7E39] ${temporal}${today}`;
  if (eventType === "travel") return `border-[#04E6F7]/40 bg-[#04E6F7]/12 text-[#067F89] ${temporal}${today}`;
  if (eventType === "date") return `border-[#FC889F]/35 bg-[#FC889F]/12 text-[#AE3E56] ${temporal}${today}`;
  if (eventType === "social") return `border-[#55CDFF]/35 bg-[#55CDFF]/12 text-[#167BA8] ${temporal}${today}`;
  if (eventType === "active") return `border-[#2DCC70]/35 bg-[#2DCC70]/12 text-[#197C45] ${temporal}${today}`;
  return `border-[#8293B9]/35 bg-[#8293B9]/12 text-[#465777] ${temporal}${today}`;
}

function PlannerYearMarkerIcon({ eventType }: { eventType: CalendarEventType }) {
  return <PlannerEventTypeIcon eventType={eventType} />;
}

function plannerDeadlineTone(task: Task, temporalState: PlannerTemporalState = "future") {
  const temporal = plannerPastSoftening(temporalState);
  const today = temporalState === "today" ? " ring-1 ring-inset ring-[#F04A2D]/15" : "";
  return task.status === "frozen"
    ? `border-[#F04A2D]/25 border-l-2 border-l-[#F04A2D]/45 bg-[#F04A2D]/10 text-[#B93822] font-semibold ${temporal}${today}`
    : `border-[#F04A2D]/35 border-l-2 border-l-[#F04A2D]/65 bg-[#F04A2D]/14 text-[#B93822] font-semibold ${temporal}${today}`;
}

function plannerWorkResolutionStatus(event: CalendarEvent): PlannerWorkResolutionStatus | null {
  const status = event.metadata?.plannerResolutionStatus;
  return status === "logged" || status === "skipped" ? status : null;
}

function withPlannerWorkResolution(
  event: CalendarEvent,
  status: PlannerWorkResolutionStatus,
  loggedTimeLogId: string | null = null
): CalendarEvent {
  const metadata: Record<string, unknown> = {
    ...(event.metadata ?? {}),
    plannerResolutionStatus: status,
    resolvedAt: new Date().toISOString(),
  };
  if (loggedTimeLogId) {
    metadata.loggedTimeLogId = loggedTimeLogId;
  } else {
    delete metadata.loggedTimeLogId;
  }

  return {
    ...event,
    metadata,
  };
}

async function savePlannerCalendarEvent(event: CalendarEvent) {
  const eventToSave = withCalendarTimingMetadata(event);
  const saved = await saveCalendarEvent(eventToSave, SYNC_CODE);
  return saved ? eventToSave : null;
}

function isPastUnresolvedPlannerWorkEvent(event: CalendarEvent, nowMs: number | null) {
  if (event.eventType !== "work" || event.allDay || !event.startAt || !event.endAt || !nowMs) {
    return false;
  }

  if (plannerWorkResolutionStatus(event)) return false;

  const endMs = Date.parse(event.endAt);
  return Number.isFinite(endMs) && endMs < nowMs;
}

function googleEventDateSpan(event: GoogleCalendarEvent) {
  if (event.allDay) {
    const start = event.startDate;
    const end = event.endDate || event.startDate;
    return start && end ? { start, end } : null;
  }

  const start = eventLocalDate(event.startAt);
  const end = eventLocalDate(event.endAt) || start;
  return start && end ? { start, end } : null;
}

function googleEventIntersectsWeek(event: GoogleCalendarEvent, weekStart: string, weekEnd: string) {
  const span = googleEventDateSpan(event);
  return Boolean(span && span.start <= weekEnd && span.end >= weekStart);
}

function googleEventTemporalState(event: GoogleCalendarEvent, today: string | null | undefined) {
  const span = googleEventDateSpan(event);
  return plannerTemporalStateForSpan(span?.start, span?.end, today);
}

function googleEventPlannerCategory(event: GoogleCalendarEvent): CalendarEventType {
  return event.resolvedCategory ?? event.categoryOverride ?? event.calendarDefaultCategory ?? "personal";
}

function googleEventAsPlannerCalendarEvent(event: GoogleCalendarEvent): CalendarEvent {
  return {
    id: `google:${event.id}`,
    eventType: googleEventPlannerCategory(event),
    title: event.title,
    description: event.description,
    allDay: event.allDay,
    startAt: event.startAt,
    endAt: event.endAt,
    startDate: event.startDate,
    endDate: event.endDate,
    timezone: event.timezone || "Europe/Madrid",
    location: event.location,
    videoUrl: event.htmlLink,
    notes: null,
    metadata: {
      googleEventId: event.googleEventId,
      googleCalendarId: event.googleCalendarId,
      timeMode: event.allDay ? (event.endDate ? "multi_day" : "date_only") : event.endAt ? "time_range" : "single_time",
    },
  };
}

function plannedWorkTimeLogFromEvent(event: CalendarEvent): TimeLog | null {
  if (event.eventType !== "work" || !event.taskId || !event.startAt || !event.endAt) return null;

  const date = eventLocalDate(event.startAt);
  const startTime = timeInputFromTimestamp(event.startAt);
  const endTime = timeInputFromTimestamp(event.endAt);
  const startMs = Date.parse(event.startAt);
  const endMs = Date.parse(event.endAt);
  const hours = (endMs - startMs) / (60 * 60 * 1000);

  if (!date || !startTime || !endTime || !Number.isFinite(hours) || hours <= 0) return null;

  return {
    id: createTimeLogId(),
    taskId: event.taskId,
    date,
    startTime,
    endTime,
    hours,
    note: `Logged from planned work: ${event.title}`,
  };
}

function startOfLoggerMonth(iso: string) {
  const { year, month } = isoParts(iso);
  return `${year}-${String(month).padStart(2, "0")}-01`;
}

function endOfLoggerMonth(iso: string) {
  const { year, month } = isoParts(iso);
  const d = new Date(Date.UTC(year, month, 0));
  return d.toISOString().slice(0, 10);
}

function startOfLoggerYear(iso: string) {
  return `${iso.slice(0, 4)}-01-01`;
}

function endOfLoggerYear(iso: string) {
  return `${iso.slice(0, 4)}-12-31`;
}

function loggerDateRangeForMode(
  mode: LoggerRangeMode,
  anchorDate: string,
  customStartDate: string,
  customEndDate: string
) {
  const anchor = isValidISODate(anchorDate) ? anchorDate : todayISO();

  if (mode === "week") {
    const start = startOfLoggerWeek(anchor);
    return { start, end: addDaysISO(start, 6) };
  }

  if (mode === "day") {
    return { start: anchor, end: anchor };
  }

  if (mode === "month") {
    return { start: startOfLoggerMonth(anchor), end: endOfLoggerMonth(anchor) };
  }

  if (mode === "year") {
    return { start: startOfLoggerYear(anchor), end: endOfLoggerYear(anchor) };
  }

  const start = isValidISODate(customStartDate) ? customStartDate : anchor;
  const end = isValidISODate(customEndDate) ? customEndDate : start;
  return start <= end ? { start, end } : { start: end, end: start };
}

function loggerDaysForRange(range: { start: string; end: string }) {
  if (!isValidISODate(range.start) || !isValidISODate(range.end) || range.start > range.end) {
    return [];
  }

  const days: string[] = [];
  let cursor = range.start;

  while (cursor <= range.end) {
    days.push(cursor);
    cursor = addDaysISO(cursor, 1);
  }

  return days;
}

function formatLoggerPeriod(
  mode: LoggerRangeMode,
  range: { start: string; end: string },
  anchorDate: string
) {
  const dateFormatter = new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const monthFormatter = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });

  if (mode === "week") {
    const start = new Date(range.start + "T00:00:00");
    const end = new Date(range.end + "T00:00:00");
    const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
    if (sameMonth) {
      return `${start.getDate()}-${end.getDate()} ${new Intl.DateTimeFormat("en", {
        month: "short",
        year: "numeric",
      }).format(end)}`;
    }
    return `${dateFormatter.format(start)} - ${dateFormatter.format(end)}`;
  }

  if (mode === "day") {
    return new Intl.DateTimeFormat("en", {
      weekday: "long",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(range.start + "T00:00:00"));
  }

  if (mode === "month") {
    return monthFormatter.format(new Date(range.start + "T00:00:00"));
  }

  if (mode === "year") {
    return anchorDate.slice(0, 4);
  }

  return `${dateFormatter.format(new Date(range.start + "T00:00:00"))} - ${dateFormatter.format(
    new Date(range.end + "T00:00:00")
  )}`;
}

function timeToMinutes(time: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function durationHoursFromTimes(startTime: string, endTime: string) {
  return calculateTimeLogDurationHours("2000-01-01", startTime, "2000-01-01", endTime);
}

function formatDuration(hours: number) {
  if (!Number.isFinite(hours) || hours <= 0) return "—";
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

function formatLoggedTime(hours: number) {
  if (!Number.isFinite(hours) || hours <= 0) return "0m";
  return formatDuration(hours);
}

function formatLoggerDate(iso: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(iso + "T00:00:00"));
}

function formatLoggerWeekday(iso: string) {
  return new Intl.DateTimeFormat("en", { weekday: "short" }).format(new Date(iso + "T00:00:00"));
}

function formatOpenSessionStarted(log: TimeLog) {
  const weekday = formatLoggerWeekday(log.date);
  return `Started ${weekday} ${log.startTime ?? ""}`.trim();
}

function exactTimeLogDuration(log: TimeLog) {
  if (!isClosedTimeLog(log) || !log.startTime || !log.endTime) return null;
  return calculateTimeLogDurationHours(log.date, log.startTime, log.endDate || log.date, log.endTime);
}

function isUnchangedLegacyLog(log: TimeLog | null, date: string, start: string, endDate: string, end: string) {
  return Boolean(log && isClosedTimeLog(log) && exactTimeLogDuration(log) === null && date === log.date &&
    start === (log.startTime ?? "") && end === (log.endTime ?? "") && endDate === (log.endDate ?? log.date));
}

function isExactTimedTimeLog(log: TimeLog) {
  return exactTimeLogDuration(log) !== null;
}

function timeOfDayBucketFromMinutes(minutes: number): LoggerTimeOfDayBucket {
  if (minutes >= 5 * 60 && minutes < 12 * 60) return "morning";
  if (minutes >= 12 * 60 && minutes < 17 * 60) return "afternoon";
  if (minutes >= 17 * 60 && minutes < 22 * 60) return "evening";
  return "night";
}

function timeOfDayBucketForLog(log: TimeLog) {
  const minutes = timeLogTimeToMinutes(log.startTime);
  return minutes === null ? null : timeOfDayBucketFromMinutes(minutes);
}

function loggerCategoryTone(colour?: string | null) {
  switch (colour) {
    case "sky":
      return {
        accent: "bg-sky-400",
        border: "border-sky-100",
        bg: "bg-sky-50/70",
        text: "text-sky-800",
        muted: "text-sky-600",
      };
    case "violet":
      return {
        accent: "bg-violet-400",
        border: "border-violet-100",
        bg: "bg-violet-50/70",
        text: "text-violet-800",
        muted: "text-violet-600",
      };
    case "emerald":
      return {
        accent: "bg-emerald-400",
        border: "border-emerald-100",
        bg: "bg-emerald-50/70",
        text: "text-emerald-800",
        muted: "text-emerald-600",
      };
    case "amber":
      return {
        accent: "bg-amber-400",
        border: "border-amber-100",
        bg: "bg-amber-50/70",
        text: "text-amber-800",
        muted: "text-amber-600",
      };
    case "rose":
      return {
        accent: "bg-rose-400",
        border: "border-rose-100",
        bg: "bg-rose-50/70",
        text: "text-rose-800",
        muted: "text-rose-600",
      };
    case "navy":
      return { accent: "bg-[#35557F]", border: "border-[#D8E2EF]", bg: "bg-[#F2F5F9]", text: "text-[#284260]", muted: "text-[#58708D]" };
    case "blue":
      return { accent: "bg-blue-400", border: "border-blue-100", bg: "bg-blue-50/70", text: "text-blue-800", muted: "text-blue-600" };
    case "cyan":
      return { accent: "bg-cyan-400", border: "border-cyan-100", bg: "bg-cyan-50/70", text: "text-cyan-800", muted: "text-cyan-600" };
    case "teal":
      return { accent: "bg-teal-400", border: "border-teal-100", bg: "bg-teal-50/70", text: "text-teal-800", muted: "text-teal-600" };
    case "mint":
      return { accent: "bg-green-300", border: "border-green-100", bg: "bg-green-50/70", text: "text-green-800", muted: "text-green-600" };
    case "lime":
      return { accent: "bg-lime-400", border: "border-lime-100", bg: "bg-lime-50/70", text: "text-lime-800", muted: "text-lime-700" };
    case "yellow":
      return { accent: "bg-yellow-400", border: "border-yellow-100", bg: "bg-yellow-50/70", text: "text-yellow-900", muted: "text-yellow-700" };
    case "orange":
      return { accent: "bg-orange-400", border: "border-orange-100", bg: "bg-orange-50/70", text: "text-orange-800", muted: "text-orange-600" };
    case "coral":
      return { accent: "bg-[#F4775C]", border: "border-[#FAD8D0]", bg: "bg-[#FFF3F0]", text: "text-[#9A3F2D]", muted: "text-[#C35B45]" };
    case "pink":
      return { accent: "bg-pink-400", border: "border-pink-100", bg: "bg-pink-50/70", text: "text-pink-800", muted: "text-pink-600" };
    default:
      return {
        accent: "bg-slate-300",
        border: "border-slate-200",
        bg: "bg-slate-50",
        text: "text-slate-800",
        muted: "text-slate-500",
      };
  }
}

function loggerCellTone(hours: number) {
  if (hours <= 0) return "bg-transparent text-transparent";
  if (hours < 1) return "bg-violet-50/70 text-violet-700";
  if (hours < 2) return "bg-violet-100/80 text-violet-800";
  if (hours < 4) return "bg-violet-200/80 text-violet-900";
  return "bg-violet-300/80 text-violet-950";
}

function loggerCountCellTone(count: number) {
  if (count <= 0) return "bg-transparent text-transparent";
  if (count === 1) return "bg-violet-50/70 text-violet-700";
  if (count === 2) return "bg-violet-100/80 text-violet-800";
  if (count <= 4) return "bg-violet-200/80 text-violet-900";
  return "bg-violet-300/80 text-violet-950";
}

function formatGridHours(hours: number) {
  if (!Number.isFinite(hours) || hours <= 0) return "";
  return formatDuration(hours);
}

function loggerActivityCellTone(colour: string | null | undefined, level: number) {
  const safeLevel = clamp(Math.round(level), 0, 4);
  const palettes: Record<string, string[]> = {
    sky: ["bg-white border-sky-100", "bg-sky-50 border-sky-100", "bg-sky-100 border-sky-100", "bg-sky-200 border-sky-200", "bg-sky-400 border-sky-400"],
    violet: ["bg-white border-violet-100", "bg-violet-50 border-violet-100", "bg-violet-100 border-violet-100", "bg-violet-200 border-violet-200", "bg-violet-400 border-violet-400"],
    emerald: ["bg-white border-emerald-100", "bg-emerald-50 border-emerald-100", "bg-emerald-100 border-emerald-100", "bg-emerald-200 border-emerald-200", "bg-emerald-400 border-emerald-400"],
    amber: ["bg-white border-amber-100", "bg-amber-50 border-amber-100", "bg-amber-100 border-amber-100", "bg-amber-200 border-amber-200", "bg-amber-400 border-amber-400"],
    rose: ["bg-white border-rose-100", "bg-rose-50 border-rose-100", "bg-rose-100 border-rose-100", "bg-rose-200 border-rose-200", "bg-rose-400 border-rose-400"],
    navy: ["bg-white border-[#E0E7F0]", "bg-[#F0F4F8] border-[#D8E2EF]", "bg-[#D8E2EF] border-[#C2D1E3]", "bg-[#9CB2CC] border-[#9CB2CC]", "bg-[#35557F] border-[#35557F]"],
    blue: ["bg-white border-blue-100", "bg-blue-50 border-blue-100", "bg-blue-100 border-blue-100", "bg-blue-200 border-blue-200", "bg-blue-400 border-blue-400"],
    cyan: ["bg-white border-cyan-100", "bg-cyan-50 border-cyan-100", "bg-cyan-100 border-cyan-100", "bg-cyan-200 border-cyan-200", "bg-cyan-400 border-cyan-400"],
    teal: ["bg-white border-teal-100", "bg-teal-50 border-teal-100", "bg-teal-100 border-teal-100", "bg-teal-200 border-teal-200", "bg-teal-400 border-teal-400"],
    mint: ["bg-white border-green-100", "bg-green-50 border-green-100", "bg-green-100 border-green-100", "bg-green-200 border-green-200", "bg-green-400 border-green-400"],
    lime: ["bg-white border-lime-100", "bg-lime-50 border-lime-100", "bg-lime-100 border-lime-100", "bg-lime-200 border-lime-200", "bg-lime-400 border-lime-400"],
    yellow: ["bg-white border-yellow-100", "bg-yellow-50 border-yellow-100", "bg-yellow-100 border-yellow-100", "bg-yellow-200 border-yellow-200", "bg-yellow-400 border-yellow-400"],
    orange: ["bg-white border-orange-100", "bg-orange-50 border-orange-100", "bg-orange-100 border-orange-100", "bg-orange-200 border-orange-200", "bg-orange-400 border-orange-400"],
    coral: ["bg-white border-[#FBE2DC]", "bg-[#FFF3F0] border-[#FBE2DC]", "bg-[#FDDDD5] border-[#FDD1C7]", "bg-[#F9AC9A] border-[#F9AC9A]", "bg-[#F4775C] border-[#F4775C]"],
    pink: ["bg-white border-pink-100", "bg-pink-50 border-pink-100", "bg-pink-100 border-pink-100", "bg-pink-200 border-pink-200", "bg-pink-400 border-pink-400"],
  };
  const palette = palettes[colour ?? ""] ?? ["bg-white border-slate-100", "bg-slate-100 border-slate-100", "bg-slate-200 border-slate-200", "bg-slate-300 border-slate-300", "bg-slate-500 border-slate-500"];
  return palette[safeLevel];
}

function loggerActivityLevel(hours: number, thresholds: number[]) {
  if (!Number.isFinite(hours) || hours <= 0) return 0;
  if (!thresholds.length) return 1;
  if (hours <= thresholds[0]) return 1;
  if (hours <= thresholds[1]) return 2;
  if (hours <= thresholds[2]) return 3;
  return 4;
}

function loggerActivityThresholds(values: number[]) {
  const nonZero = values.filter((value) => Number.isFinite(value) && value > 0).sort((a, b) => a - b);
  if (!nonZero.length) return [];
  if (nonZero.length === 1) return [nonZero[0], nonZero[0], nonZero[0]];

  const unique = Array.from(new Set(nonZero.map((value) => Number(value.toFixed(4)))));
  if (unique.length === 1) {
    const value = unique[0];
    return [value * 0.5, value, value * 1.5];
  }

  function quantile(position: number) {
    const index = Math.min(nonZero.length - 1, Math.max(0, Math.ceil(position * nonZero.length) - 1));
    return nonZero[index];
  }

  return [quantile(0.25), quantile(0.5), quantile(0.75)];
}

function normalizeTimeLogs(value: unknown): TimeLog[] {
  if (!Array.isArray(value)) return [];

  const logs: TimeLog[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Partial<TimeLog>;
    const taskId = String(raw.taskId ?? "");
    const date = typeof raw.date === "string" ? raw.date : "";
    const startTime = timeLogTimeToMinutes(raw.startTime) !== null ? raw.startTime : undefined;
    const endDate = typeof raw.endDate === "string" && isTimeLogISODate(raw.endDate) ? raw.endDate : null;
    const endTime = timeLogTimeToMinutes(raw.endTime) !== null ? raw.endTime : undefined;
    const hours = raw.hours === null ? null : Number(raw.hours ?? 0);
    const pause = normalizeTimeLogPause(raw);

    if (!pause || !taskId || taskId.startsWith("logger-") || !isTimeLogISODate(date)) {
      continue;
    }

    const next: TimeLog = {
      id: String(raw.id ?? uid()),
      taskId,
      date,
      startTime,
      endDate,
      endTime,
      hours,
      note: typeof raw.note === "string" ? raw.note : "",
      ...pause,
    };

    const hasAnyTime = Boolean(next.startTime || next.endTime);
    const isValidTimedClosedLog =
      isClosedTimeLog(next) &&
      (!hasAnyTime ||
        (Boolean(next.startTime) &&
          Boolean(next.endTime) &&
          calculateTimeLogDurationHours(next.date, next.startTime ?? "", endDate ?? next.date, next.endTime ?? "") !== null));

    if ((!next.pausedAt || isOpenTimeLog(next)) && (isValidTimedClosedLog || isOpenTimeLog(next))) {
      logs.push(next);
    }
  }

  return logs;
}

function backupStorageKey(date: Date) {
  return `${BACKUP_KEY_PREFIX}${date.toISOString().replace(/:/g, "-").replace(/\.\d{3}Z$/, "")}`;
}

function getLocalBackupKeys() {
  if (typeof window === "undefined") return [];
  return Object.keys(localStorage)
    .filter((key) => key.startsWith(BACKUP_KEY_PREFIX))
    .sort()
    .reverse();
}

function createLocalBackup(tasks: Task[], timeLogs: TimeLog[] = []) {
  if (typeof window === "undefined") return null;

  const createdAt = new Date().toISOString();
  const snapshot: BackupSnapshot = { createdAt, tasks, timeLogs };
  const key = backupStorageKey(new Date(createdAt));
  localStorage.setItem(key, JSON.stringify(snapshot));

  const keys = getLocalBackupKeys();
  for (const oldKey of keys.slice(20)) {
    localStorage.removeItem(oldKey);
  }

  return { key, snapshot };
}

function loadLocalTaskCache() {
  if (typeof window === "undefined") return [];

  const raw = localStorage.getItem(TASKS_LOCAL_CACHE_KEY);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((task) => normalizeTask(task)).filter((task) => !task.loggerOnly);
  } catch (error) {
    console.warn("Failed to load local task cache:", error);
    return [];
  }
}

function saveLocalTaskCache(tasks: Task[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(TASKS_LOCAL_CACHE_KEY, JSON.stringify(tasks.filter(task => !task.loggerOnly)));
}

function getLatestLocalBackupLabel() {
  if (typeof window === "undefined") return { label: "Never", count: 0 };
  const keys = getLocalBackupKeys();
  if (!keys.length) return { label: "Never", count: 0 };

  const raw = localStorage.getItem(keys[0]);
  if (!raw) return { label: "Unknown", count: keys.length };

  try {
    const parsed = JSON.parse(raw) as Partial<BackupSnapshot>;
    return {
      label: parsed.createdAt ? new Date(parsed.createdAt).toLocaleString() : "Unknown",
      count: keys.length,
    };
  } catch {
    return { label: "Unknown", count: keys.length };
  }
}

function modeToStoredTab(mode: ViewMode) {
  return mode === "board" ? "dashboard" : mode;
}

function storedTabToMode(value: string | null): ViewMode {
  if (value === "planner" || value === "list" || value === "logger" || value === "meds") return value;
  return "board";
}

function modeLabel(mode: ViewMode) {
  return APP_NAV_ITEMS.find((item) => item.id === mode)?.label ?? "Dashboard";
}

type DashboardTaskFilter = "correspondence" | "due7" | "due30";

function matchesDashboardTaskFilter(task: Task, filter: DashboardTaskFilter, today: string) {
  if (task.deletedAt || task.status === "completed") return false;
  if (filter === "correspondence") return task.activityType === "correspondence";
  return Boolean(task.due && isValidISODate(task.due) && task.deadlineMode !== "vision" && task.due <= addDaysISO(today, filter === "due7" ? 7 : 30));
}

function modeSubtitle(mode: ViewMode) {
  if (mode === "board") return "What needs attention, then everything by category.";
  if (mode === "planner") return "Calendar structure and scheduled blocks.";
  if (mode === "logger") return "Actual time spent and working cadence.";
  if (mode === "meds") return "Personal telemetry and signals.";
  return "Search, filter and maintain task details.";
}

function formatMedicationTime(timestamp: string) {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function formatMedicationDate(timestamp: string) {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return "Unknown";

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "2-digit",
  }).format(date).toUpperCase();
}

function medicationLocalDate(entry: MedicationEntry) {
  const date = new Date(entry.timestamp);
  if (!Number.isFinite(date.getTime())) return "";
  return localDateISO(date);
}

function normalizeFeelingDefinitions(value: unknown): FeelingDefinition[] {
  if (!Array.isArray(value)) return DEFAULT_FEELING_DEFINITIONS;
  const storedDefinitions = value
    .map((raw): FeelingDefinition | null => {
      if (!raw || typeof raw !== "object") return null;
      const candidate = raw as Record<string, unknown>;
      const id = typeof candidate.id === "string" ? candidate.id : "";
      const name = typeof candidate.name === "string" ? candidate.name.trim() : "";
      const icon = typeof candidate.icon === "string" ? candidate.icon : "smile";
      const valence = typeof candidate.valence === "string" ? candidate.valence : "neutral";
      const category = candidate.category === "symptom" ? "symptom" : "state";
      if (!id || !name) return null;
      return {
        id,
        name,
        icon: FEELING_ICON_OPTIONS.some((option) => option.id === icon) ? (icon as FeelingIconKey) : "smile",
        valence: valence === "good" || valence === "bad" ? valence : "neutral",
        category,
        active: candidate.active !== false,
        custom: candidate.custom === true,
      };
    })
    .filter((definition): definition is FeelingDefinition => Boolean(definition));
  if (!storedDefinitions.length) return DEFAULT_FEELING_DEFINITIONS;

  const storedById = new Map(storedDefinitions.map((definition) => [definition.id, definition]));
  const defaults = DEFAULT_FEELING_DEFINITIONS.map((definition) => {
    const stored = storedById.get(definition.id);
    return stored ? { ...stored, category: definition.category } : definition;
  });
  const compatibilityDefinitions = storedDefinitions
    .filter((definition) => !DEFAULT_FEELING_DEFINITIONS.some((candidate) => candidate.id === definition.id))
    .map((definition) =>
      LEGACY_DEFAULT_FEELING_IDS.has(definition.id) ? { ...definition, active: false } : definition
    );
  return [...defaults, ...compatibilityDefinitions];
}

function isFeelingDefinitionsEntry(entry: MedicationEntry) {
  return (
    entry.entryType === "observation" &&
    entry.feeling === FEELING_DEFINITIONS_MARKER &&
    entry.metadata?.source === FEELING_DEFINITIONS_SOURCE
  );
}

function feelingIconComponent(icon: FeelingIconKey) {
  const icons: Record<FeelingIconKey, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
    target: Target,
    waves: Waves,
    zap: Zap,
    trending: TrendingUp,
    smile: Smile,
    minus: Meh,
    moon: Moon,
    activity: Activity,
    alert: CircleAlert,
    flame: Flame,
    cloud: Cloud,
    heart: Heart,
    heartPulse: HeartPulse,
    brain: Brain,
    sparkles: Sparkles,
    sun: Sun,
    circle: Circle,
    eye: Eye,
    frown: Frown,
    laugh: Laugh,
    gauge: Gauge,
    battery: Battery,
    wind: Wind,
    shield: Shield,
    star: Star,
    timer: Timer,
    messageCircle: MessageCircle,
    utensils: Utensils,
    utensilsCrossed: UtensilsCrossed,
  };
  return icons[icon] ?? HeartPulse;
}

function FeelingIconPicker({
  value,
  onChange,
}: {
  value: FeelingIconKey;
  onChange: (icon: FeelingIconKey) => void;
}) {
  return (
    <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-6">
      {FEELING_ICON_OPTIONS.map((option) => {
        const Icon = feelingIconComponent(option.id);
        const selected = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            title={option.label}
            aria-label={option.label}
            className={`grid h-10 min-w-0 place-items-center rounded-[14px] border transition-colors ${
              selected
                ? "border-slate-950 bg-slate-950 text-white shadow-sm"
                : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800"
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

function FeelingSelectionGrid({
  definitions,
  selectedFeelingLogs,
  onToggle,
}: {
  definitions: FeelingDefinition[];
  selectedFeelingLogs: Record<string, SelectedFeelingLog>;
  onToggle: (id: string) => void;
}) {
  return (
    <div className="grid w-full max-w-[352px] grid-cols-4 gap-2 justify-self-center">
      {definitions.map((definition) => {
        const selected = Boolean(selectedFeelingLogs[definition.id]);
        const Icon = feelingIconComponent(definition.icon);
        const iconColor = feelingVisualIconColor(definition);
        return (
          <button
            key={definition.id}
            type="button"
            onClick={() => onToggle(definition.id)}
            className={`relative flex h-[78px] min-w-0 flex-col items-center justify-center gap-1 rounded-[18px] border px-1.5 py-2.5 text-center transition-colors ${
              selected
                ? "border-slate-700 bg-slate-200/80 text-slate-950"
                : "border-transparent bg-slate-100 text-slate-800 hover:bg-slate-200/70"
            }`}
          >
            <span className="grid h-7 w-7 shrink-0 place-items-center">
              <Icon className={`h-6 w-6 ${iconColor}`} aria-hidden />
            </span>
            <span className="line-clamp-2 text-[11px] font-semibold leading-tight text-slate-900">{definition.name}</span>
            {selected ? (
              <span className="absolute right-1.5 top-1.5 grid h-3.5 w-3.5 place-items-center rounded-full bg-slate-800 text-white">
                <Check className="h-2.5 w-2.5" aria-hidden />
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function feelingValenceTone(valence: FeelingValenceStable) {
  if (valence === "good") return "border-emerald-100 bg-emerald-50 text-emerald-700";
  if (valence === "bad") return "border-rose-100 bg-rose-50 text-rose-700";
  return "border-slate-200 bg-slate-50 text-slate-600";
}

function feelingVisualIconColor(definition: Pick<FeelingDefinition, "id" | "name" | "valence">) {
  const palettes: Record<FeelingValenceStable, string[]> = {
    good: ["text-teal-500", "text-emerald-500", "text-cyan-500", "text-blue-500"],
    neutral: ["text-slate-500", "text-blue-400", "text-violet-400", "text-slate-600"],
    bad: ["text-orange-500", "text-rose-500", "text-red-500", "text-pink-500"],
  };
  const palette = palettes[definition.valence];
  const key = `${definition.id}-${definition.name}`;
  const hash = Array.from(key).reduce((sum, character) => sum + character.charCodeAt(0), 0);
  return palette[hash % palette.length];
}

function legacyFeelingValence(value?: FeelingValence | FeelingValenceStable | null): FeelingValenceStable {
  if (value === "positive" || value === "good") return "good";
  if (value === "negative" || value === "bad") return "bad";
  return "neutral";
}

function legacyFeelingIntensityValue(value?: FeelingIntensity | number | null) {
  if (typeof value === "number" && Number.isFinite(value)) return clamp(Math.round(value), 1, 5);
  if (value === "low") return 2;
  if (value === "high") return 4;
  return 3;
}

function feelingLogsFromEntry(entry: MedicationEntry): FeelingLogSnapshot[] {
  const rawLogs = entry.metadata?.feelingLogs;
  if (Array.isArray(rawLogs)) {
    return rawLogs
      .map((raw) => {
        if (!raw || typeof raw !== "object") return null;
        const candidate = raw as Record<string, unknown>;
        const id =
          typeof candidate.feelingId === "string"
            ? candidate.feelingId
            : typeof candidate.id === "string"
              ? candidate.id
              : "";
        const name =
          typeof candidate.nameSnapshot === "string"
            ? candidate.nameSnapshot
            : typeof candidate.name === "string"
              ? candidate.name
              : "";
        const icon =
          typeof candidate.iconSnapshot === "string"
            ? candidate.iconSnapshot
            : typeof candidate.icon === "string"
              ? candidate.icon
              : "smile";
        const valence =
          typeof candidate.valenceSnapshot === "string"
            ? candidate.valenceSnapshot
            : typeof candidate.valence === "string"
              ? candidate.valence
              : "neutral";
        const intensity = Number(candidate.intensity);
        if (!id || !name) return null;
        return {
          id,
          name,
          icon: FEELING_ICON_OPTIONS.some((option) => option.id === icon) ? (icon as FeelingIconKey) : "smile",
          valence: valence === "good" || valence === "bad" ? valence : "neutral",
          intensity: Number.isFinite(intensity) ? clamp(Math.round(intensity), 1, 5) : 3,
        };
      })
      .filter((log): log is FeelingLogSnapshot => Boolean(log));
  }

  if (!entry.feeling) return [];
  return [
    {
      id: String(entry.feeling).toLowerCase().replace(/[^a-z0-9]+/g, "_") || "legacy_feeling",
      name: entry.feeling,
      icon: "smile" as FeelingIconKey,
      valence: legacyFeelingValence(entry.valence),
      intensity: legacyFeelingIntensityValue(entry.intensity),
    },
  ];
}

function medicationLabel(entry: MedicationEntry) {
  if (entry.entryType === "input") {
    return [isProzacEntry(entry) ? "Fluoxetine" : entry.medication, entry.amount ? formatMedicationAmount(entry.amount) : "", entry.unit ?? ""]
      .filter(Boolean)
      .join(" ");
  }

  const logs = feelingLogsFromEntry(entry);
  return logs.length
    ? logs.map((log) => `${log.name} · ${log.intensity}/5`).join(" · ")
    : entry.feeling ?? "Feeling";
}

function formatMedicationAmount(amount: number) {
  return Number.isInteger(amount) ? String(amount) : String(Number(amount.toFixed(3)));
}

function titleCase(value: string) {
  return value ? value.slice(0, 1).toUpperCase() + value.slice(1) : value;
}

function medicationTimestampFromInputs(date: string, time: string) {
  if (!isValidISODate(date) || timeToMinutes(time) === null) return null;
  const { year, month, day } = isoParts(date);
  const [hours, minutes] = time.split(":").map(Number);
  const parsed = new Date(year, month - 1, day, hours, minutes, 0, 0);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
}

function signalTimestampFromInputs(date: string, time: string) {
  const timestamp = medicationTimestampFromInputs(date, time);
  if (!timestamp) return null;
  const parsed = new Date(timestamp);
  const [hours, minutes] = time.split(":").map(Number);
  return Number.isFinite(parsed.getTime()) && parsed.getHours() === hours && parsed.getMinutes() === minutes
    && localDateISO(parsed) === date ? timestamp : null;
}

function SignalTimestampInput({ date, time, onChange }: {
  date: string; time: string; onChange: (date: string, time: string) => void;
}) {
  const hour = Number(time.split(":")[0] || 0);
  const [period, setPeriod] = useState(hour >= 12 ? "PM" : "AM");
  const [clock, setClock] = useState("");
  useEffect(() => {
    if (time) {
      setClock(`${String(hour % 12 || 12).padStart(2, "0")}:${time.split(":")[1]}`);
      setPeriod(hour >= 12 ? "PM" : "AM");
    }
  }, [time, hour]);
  function updateClock(value: string, nextPeriod = period) {
    setClock(value);
    const match = /^(\d{1,2}):(\d{2})$/.exec(value);
    if (!match || Number(match[1]) < 1 || Number(match[1]) > 12 || Number(match[2]) > 59) {
      onChange(date, "");
      return;
    }
    onChange(date, `${String(Number(match[1]) % 12 + (nextPeriod === "PM" ? 12 : 0)).padStart(2, "0")}:${match[2]}`);
  }
  const timestamp = signalTimestampFromInputs(date, time);
  return <Field label="When">
    <div className="flex flex-wrap gap-2">
      {[{ label: "Now", minutes: 0 }, { label: "30m ago", minutes: 30 }, { label: "1h ago", minutes: 60 }].map(({ label, minutes }) =>
        <button key={label} type="button" onClick={() => {
          const chosen = new Date(Date.now() - minutes * 60000);
          onChange(localDateISO(chosen), timeInputFromTimestamp(chosen.toISOString()));
        }} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700">{label}</button>)}
    </div>
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_90px_64px] gap-2">
      <input aria-label="Entry date" type="date" value={date} onChange={(e) => onChange(e.target.value, time)} className="h-11 min-w-0 rounded-xl border border-slate-200 px-2 text-sm" />
      <input aria-label="Time HH:MM" inputMode="numeric" placeholder="HH:MM" value={clock} maxLength={5} onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
        updateClock(digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits);
      }} className="h-11 min-w-0 rounded-xl border border-slate-200 px-2 text-sm tabular-nums" />
      <select aria-label="AM or PM" value={period} onChange={(e) => { setPeriod(e.target.value); updateClock(clock, e.target.value); }} className="h-11 min-w-0 rounded-xl border border-slate-200 bg-white px-1 text-sm"><option>AM</option><option>PM</option></select>
    </div>
    <div className="text-xs text-slate-500" aria-live="polite">{timestamp ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(timestamp)) : "Enter a valid local date and time."}</div>
  </Field>;
}

function SignalTimeKeypad({ date, time, onChange }: {
  date: string; time: string; onChange: (date: string, time: string) => void;
}) {
  const initialHour = Number(time.split(":")[0] || 0);
  const [digits, setDigits] = useState(time ? `${String(initialHour % 12 || 12).padStart(2, "0")}${time.split(":")[1]}` : "");
  const [period, setPeriod] = useState(initialHour >= 12 ? "PM" : "AM");
  function clockValue(value: string, meridiem: string) {
    const hours = Number(value.slice(0, 2));
    const minutes = Number(value.slice(2));
    return value.length === 4 && hours >= 1 && hours <= 12 && minutes <= 59
      ? `${String(hours % 12 + (meridiem === "PM" ? 12 : 0)).padStart(2, "0")}:${value.slice(2)}` : "";
  }
  function update(value: string, meridiem = period) {
    setDigits(value);
    setPeriod(meridiem);
    onChange(date, clockValue(value, meridiem));
  }
  const padded = digits.padEnd(4, "-");
  const timestamp = signalTimestampFromInputs(date, clockValue(digits, period));
  return <div className="grid min-w-0 gap-2">
    <output aria-label="Selected time" aria-live="polite" className="py-1 text-center text-4xl font-semibold tabular-nums text-slate-950">{padded.slice(0, 2)}:{padded.slice(2)}</output>
    <div className="mx-auto grid w-40 grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1" role="group" aria-label="AM or PM">
      {(["AM", "PM"] as const).map((value) => <button key={value} type="button" aria-pressed={period === value} onClick={() => update(digits, value)} className={`min-h-10 rounded-md text-sm font-semibold ${period === value ? "bg-slate-900 text-white" : "text-slate-600"}`}>{value}</button>)}
    </div>
    <label className="grid min-w-0 gap-1 text-xs text-slate-500">Date
      <input aria-label="Entry date" type="date" value={date} onChange={(event) => onChange(event.target.value, clockValue(digits, period))} className="h-10 min-w-0 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900" />
    </label>
    <div className="grid grid-cols-3 gap-2" role="group" aria-label="Time keypad">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "backspace"].map((key) => <button key={key} type="button" aria-label={key === "backspace" ? "Backspace" : key === "clear" ? "Clear time" : `Digit ${key}`} onClick={() => {
        if (key === "backspace") { update(digits.slice(0, -1)); return; }
        if (key === "clear") { update(""); return; }
        const next = digits.length === 4 ? key : digits + key;
        update(next.length === 1 && Number(key) > 1 ? `0${key}` : next);
      }} className="flex h-11 items-center justify-center rounded-lg bg-slate-100 text-xl font-medium text-slate-900 active:bg-slate-200">
        {key === "backspace" ? <Delete className="h-5 w-5" aria-hidden /> : key === "clear" ? <span className="text-xs font-medium">Clear</span> : key}
      </button>)}
    </div>
    <div aria-live="polite" className={`min-h-9 text-center text-xs ${timestamp ? "text-slate-600" : "text-rose-700"}`}>
      {timestamp ? new Intl.DateTimeFormat("en", { dateStyle: "full", timeStyle: "short" }).format(new Date(timestamp)) : digits.length === 4 ? "Invalid date or time. Hours must be 01–12 and minutes 00–59." : "Enter a complete time."}
    </div>
  </div>;
}

function MobileSignalSelection({ recentCoffeeIds, onSaved, loggedToday = [] }: {
  recentCoffeeIds: string[]; onSaved: (entry: MedicationEntry) => void; loggedToday?: string[];
}) {
  const [selected, setSelected] = useState<QuickSignal[]>([]);
  const [coffee, setCoffee] = useState<{ drinkId: CaffeineDrinkId; shots?: number; servings?: number; mg: number } | null>(null);
  const [coffeeOpen, setCoffeeOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [draftDrinkId, setDraftDrinkId] = useState<CaffeineDrinkId | null>(null);
  const [draftQuantity, setDraftQuantity] = useState("");
  const [customQuantity, setCustomQuantity] = useState(false);
  const [draftManualMg, setDraftManualMg] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [storageReady, setStorageReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [batch, setBatch] = useState<SignalBatch | null>(null);
  const batchRef = useRef<SignalBatch | null>(null);
  const saveLock = useRef(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const journalKey = `pineapple_signals_pending_v1_${SYNC_CODE}`;
  useEffect(() => {
    try {
      const pending = parseSignalBatch(localStorage.getItem(journalKey));
      batchRef.current = pending;
      setBatch(pending);
      if (pending) {
        setSelected(pending.entries.filter(({ entry }) => entry.medication !== "Coffee").map(({ entry }) => entry.medication as QuickSignal));
        const caffeine = pending.entries.find(({ entry }) => entry.medication === "Coffee");
        if (caffeine) setCoffee({ drinkId: caffeine.entry.metadata?.drinkType as CaffeineDrinkId, mg: caffeine.entry.amount!,
          ...(typeof caffeine.entry.metadata?.shots === "number" ? { shots: caffeine.entry.metadata.shots } : {}) });
        setMessage("A previous save needs confirmation. Retry uses the same entries and timestamp.");
      }
      setStorageReady(true);
    } catch {
      setError("Could not read pending signals. Logging is paused to avoid duplicate entries. Check browser storage and reload.");
    }
  }, [journalKey]);
  const draftDrink = CAFFEINE_DRINK_DEFAULTS.find((drink) => drink.id === draftDrinkId);
  const chosenCoffee = CAFFEINE_DRINK_DEFAULTS.find((drink) => drink.id === coffee?.drinkId);
  const quickDrinks = Array.from(new Set([
    ...recentCoffeeIds,
    ...SELECTABLE_CAFFEINE_DRINKS.map((drink) => drink.id),
  ])).filter((id) => id !== "custom" && SELECTABLE_CAFFEINE_DRINKS.some((drink) => drink.id === id))
    .slice(0, 3).map((id) => CAFFEINE_DRINK_DEFAULTS.find((drink) => drink.id === id)!);
  function chooseDrink(id: CaffeineDrinkId) {
    const drink = CAFFEINE_DRINK_DEFAULTS.find((option) => option.id === id)!;
    setDraftDrinkId(id);
    const previous = coffee?.drinkId === id ? coffee : null;
    const count = previous?.shots ?? previous?.servings ?? drink.shots ?? 1;
    setDraftQuantity(String(count));
    setCustomQuantity(count > 3);
    setDraftManualMg(previous ? String(previous.mg) : "");
  }
  function openCoffee() {
    setDraftDrinkId(coffee?.drinkId ?? null);
    const count = coffee?.shots ?? coffee?.servings ?? chosenCoffee?.shots ?? 1;
    setDraftQuantity(String(count));
    setCustomQuantity(count > 3);
    setDraftManualMg(coffee ? String(coffee.mg) : "");
    setLibraryOpen(false);
    setCoffeeOpen(true);
    setMessage("");
  }
  const manualCoffee = draftDrinkId === "custom";
  const quantity = Number(draftQuantity);
  const quantityValid = manualCoffee || (Number.isSafeInteger(quantity) && quantity > 0);
  const quantityLabel = draftDrink?.shots === undefined ? "serving" : "shot";
  const draftMg = manualCoffee ? Number(draftManualMg) : draftDrink ? caffeineMgForQuantity(draftDrink, quantity) : 0;
  const mgValid = Number.isFinite(draftMg) && draftMg > 0;
  function writeJournal(pending: SignalBatch) {
    const stored = parseSignalBatch(localStorage.getItem(journalKey));
    if (stored && stored.entries[0].entry.id !== pending.entries[0].entry.id) {
      throw new Error("A different Signals save is pending in another tab.");
    }
    localStorage.setItem(journalKey, JSON.stringify(pending));
  }
  async function persistSelection(timestamp?: string) {
    if (saveLock.current || !storageReady) return;
    saveLock.current = true;
    setSaving(true);
    setError(null);
    setMessage("");
    try {
      let pending = batchRef.current;
      if (!pending) {
        if (localStorage.getItem(journalKey)) {
          setError("Another pending Signals save exists. Reload to resume it before logging more.");
          return;
        }
        pending = createSignalBatch(timestamp ?? new Date().toISOString(), selected, 3.4,
          coffee && chosenCoffee ? { ...coffee, label: chosenCoffee.label } : null);
      }
      // Write stable UUIDs before any network operation, including after reloads.
      writeJournal(pending);
      batchRef.current = pending;
      setBatch(pending);
      setTimeOpen(false);
      const result = await saveSignalBatch(pending, async (entry) => {
        const confirmed = await saveMedicationEntry(entry, SYNC_CODE);
        if (confirmed) onSaved(entry);
        return confirmed;
      }, (progress) => {
        batchRef.current = progress;
        setBatch(progress);
        writeJournal(progress);
      });
      if (result.entries.some((item) => item.status !== "saved")) {
        setError("Some entries could not be confirmed. Retry only unsaved entries; confirmed entries will not be sent again.");
        return;
      }
      const stored = parseSignalBatch(localStorage.getItem(journalKey));
      if (stored?.entries[0].entry.id === result.entries[0].entry.id) localStorage.removeItem(journalKey);
      batchRef.current = null;
      setBatch(null);
      setSelected([]);
      setCoffee(null);
      setMessage(`Logged ${result.entries.length} ${result.entries.length === 1 ? "entry" : "entries"}.`);
    } catch (failure) {
      setError(batchRef.current ? "Save interrupted. Keep this selection and retry; the same UUIDs will be reused." :
        failure instanceof Error && failure.message.startsWith("Enter") ? failure.message : "Could not prepare this save. Check the selected amounts and browser storage, then retry.");
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }
  return <div className="min-w-0">
    <Modal open={coffeeOpen} title="Choose coffee" ariaLabel="Choose coffee" keyboardSafe softBackdrop compact hideHeader onClose={() => setCoffeeOpen(false)} footer={
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setCoffeeOpen(false)} className="min-h-11 rounded-full bg-slate-50 px-3 text-sm text-slate-600">Cancel</button>
        <button type="button" disabled={!draftDrink || !quantityValid || !mgValid} onClick={() => {
          if (!draftDrink || !quantityValid || !mgValid) return;
          setCoffee({
            drinkId: draftDrink.id,
            mg: draftMg,
            ...(manualCoffee ? {} : draftDrink.shots === undefined ? { servings: quantity } : { shots: quantity }),
          });
          setCoffeeOpen(false);
        }} className="min-h-11 rounded-full bg-slate-900 px-4 text-sm text-white disabled:opacity-40">Confirm coffee</button>
      </div>
    }>
    <section className="grid gap-3" aria-label="Coffee choices">
      {libraryOpen ? <button type="button" onClick={() => setLibraryOpen(false)} className="flex min-h-9 w-fit items-center gap-1 rounded-full px-1 text-xs font-medium text-slate-500"><ChevronLeft className="h-4 w-4" aria-hidden />Back to quick coffees</button> : null}
      <div className="grid grid-cols-2 gap-3" aria-label={libraryOpen ? "Coffee library" : "Quick coffee presets"}>
        {(libraryOpen ? SELECTABLE_CAFFEINE_DRINKS : quickDrinks).map((drink) => {

          return <button key={drink.id} type="button" aria-pressed={draftDrinkId === drink.id} onClick={() => chooseDrink(drink.id)} className={`grid min-w-0 content-center justify-items-center gap-3 rounded-[24px] px-3 py-3 text-center text-xs font-medium text-slate-800 ${libraryOpen ? "min-h-24" : "aspect-square"} ${draftDrinkId === drink.id ? "bg-amber-50 ring-1 ring-inset ring-amber-300" : "bg-slate-50"}`}><span className="shrink-0" style={{ color: SIGNAL_COLOURS.Coffee }}><CoffeeDrinkIcon drinkId={drink.id} className={libraryOpen ? "h-7 w-7" : "h-10 w-10"} /></span><span className="max-w-full break-words">{drink.label}</span></button>;
        })}
        {!libraryOpen ? <button type="button" aria-label="Custom coffees" aria-pressed={Boolean(draftDrink && !quickDrinks.some((drink) => drink.id === draftDrink.id))} onClick={() => setLibraryOpen(true)} className={`grid aspect-square min-w-0 content-center justify-items-center gap-3 rounded-[24px] px-3 py-3 text-center text-xs font-medium text-slate-800 ${draftDrink && !quickDrinks.some((drink) => drink.id === draftDrink.id) ? "bg-amber-50 ring-1 ring-inset ring-amber-300" : "bg-slate-50"}`}><CoffeeDrinkIcon drinkId="custom" className="h-10 w-10" color={SIGNAL_COLOURS.Coffee} /><span>Custom</span></button> : null}
      </div>
      {!libraryOpen && draftDrink && !quickDrinks.some((drink) => drink.id === draftDrink.id) ? <div className="text-center text-xs text-slate-500">{draftDrink.label}</div> : null}
      {libraryOpen && manualCoffee ? <label className="grid gap-1 text-xs text-slate-500">Caffeine (mg)
        <input type="number" inputMode="decimal" min="0.001" step="any" value={draftManualMg} onChange={(event) => setDraftManualMg(event.target.value)} className="h-10 rounded-xl border border-slate-200 px-3 text-sm" />
      </label> : null}
      {libraryOpen && draftDrink && !manualCoffee ? <div className="grid gap-2">
        <div className="text-xs text-slate-600">Number of {quantityLabel}s</div>
        <div className="grid grid-cols-4 gap-1.5" role="group" aria-label={`Number of ${quantityLabel}s`}>
          {[1, 2, 3].map((shots) => <button key={shots} type="button" aria-pressed={!customQuantity && Number(draftQuantity) === shots} onClick={() => { setCustomQuantity(false); setDraftQuantity(String(shots)); }} className={`min-h-11 rounded-lg border px-1 text-xs font-medium ${!customQuantity && Number(draftQuantity) === shots ? "border-slate-900 bg-slate-100" : "border-slate-200 bg-white"}`}>{shots} {quantityLabel}{shots === 1 ? "" : "s"}</button>)}
          <button type="button" aria-label={`Custom ${quantityLabel} count`} aria-pressed={customQuantity} onClick={() => setCustomQuantity(true)} className={`min-h-11 rounded-lg border px-1 text-xs font-medium ${customQuantity ? "border-slate-900 bg-slate-100" : "border-slate-200 bg-white"}`}>Custom</button>
        </div>
        {customQuantity ? <label className="grid gap-1 text-xs text-slate-600">Number of {quantityLabel}s<input aria-label={`Number of ${quantityLabel}s`} type="number" inputMode="numeric" min="1" step="1" value={draftQuantity} onChange={(event) => setDraftQuantity(event.target.value)} className="h-11 w-full rounded-lg border border-slate-200 px-3 text-sm" /></label> : null}
        <div className="text-xs tabular-nums text-slate-500">Estimated caffeine: {mgValid ? `${draftMg} mg` : "Choose a valid amount"}</div>
      </div> : null}
    </section>
    </Modal>
    <>
      <div className="grid grid-cols-4 gap-2" aria-label="Quick log choices">
        {([{ id: "Vyvanse", label: "Vyvanse" }, { id: "Prozac", label: "Fluoxetine" }, { id: "Creatine", label: "Creatine" }, { id: "Coffee", label: "Coffee" }] as const).map(({ id, label }) => {
          const Icon = SIGNAL_ICONS[id];
          const colour = SIGNAL_COLOURS[id];
          const active = id === "Coffee" ? Boolean(coffee) : selected.includes(id);
          const logged = loggedToday.includes(id);
          return <button key={id} type="button" disabled={saving || Boolean(batch) || !storageReady} aria-pressed={active} aria-label={`${label}${logged ? ", logged today" : ", not logged today"}`} title={id === "Coffee" && chosenCoffee ? `${chosenCoffee.label}${coffee?.shots ? ` · ${coffee.shots} shots` : ""}` : undefined} onClick={() => {
            if (id === "Coffee") { if (coffee) setCoffee(null); else openCoffee(); return; }
            setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
            setMessage("");
          }} style={{ backgroundColor: active ? colour : "white", color: active ? "white" : "#0c2037" }} className="relative grid h-[100px] min-w-0 content-center justify-items-center gap-2 rounded-[18px] px-1 py-2 text-center text-[11px] font-medium transition-colors duration-150 disabled:opacity-60 sm:h-28 sm:text-xs">
            <span data-logged-today={logged} className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white transition-colors duration-150" style={{ backgroundColor: active ? "transparent" : colour }}>
              <Icon className="h-[22px] w-[22px]" strokeWidth={2.5} aria-hidden />
            </span>
            <span className="max-w-full whitespace-nowrap leading-tight">{label}</span>
          </button>;
        })}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" disabled={saving || Boolean(batch) || !storageReady || (!selected.length && !coffee)} onClick={() => void persistSelection(new Date().toISOString())} className="flex h-12 min-w-0 items-center justify-center gap-2 rounded-[22px] bg-[#0c2037] px-3 text-sm font-semibold text-white disabled:text-white/60"><Zap className="h-[18px] w-[18px]" aria-hidden />{saving ? "Saving..." : "Log now"}</button>
        <button type="button" disabled={saving || Boolean(batch) || !storageReady || (!selected.length && !coffee)} onClick={() => {
          const now = new Date(); setDate(localDateISO(now)); setTime(timeInputFromTimestamp(now.toISOString())); setError(null); setMessage(""); setTimeOpen(true);
        }} className="flex h-12 min-w-0 items-center justify-center gap-2 rounded-[22px] border border-[#b7c3d4] bg-white px-3 text-sm font-semibold text-[#0c2037] disabled:text-slate-400"><Clock3 className="h-[18px] w-[18px]" aria-hidden />Log time</button>
      </div>
      {coffee && chosenCoffee ? <div className="mt-2 text-xs text-slate-500">{chosenCoffee.label}{coffee.shots ? ` · ${coffee.shots} shot${coffee.shots === 1 ? "" : "s"}` : ""}</div> : null}
    </>
    {batch ? <div className="mt-2 grid gap-1 text-xs text-slate-600" aria-live="polite">
      <div>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(batch.entries[0].entry.timestamp))}</div>
      {batch.entries.map(({ entry, status }) => <div key={entry.id} className="flex justify-between gap-2"><span>{entry.medication === "Prozac" ? "Fluoxetine" : entry.medication === "Coffee" ? String(entry.metadata?.drinkLabel ?? "Coffee") : entry.medication}</span><span>{status === "saved" ? "Saved" : status === "failed" ? "Not confirmed" : saving ? "Saving..." : "Pending"}</span></div>)}
      {!saving ? <button type="button" onClick={() => void persistSelection()} className="mt-1 min-h-11 rounded-lg border border-slate-300 px-3 text-sm">{batch.entries.every((item) => item.status === "saved") ? "Finish" : "Retry unsaved entries"}</button> : null}
    </div> : null}
    <Modal open={timeOpen} title="Log time" ariaLabel="Log signals at time" keyboardSafe onClose={() => { if (!saveLock.current) setTimeOpen(false); }} footer={
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setTimeOpen(false)} disabled={saving} className="min-h-11 rounded-lg border border-slate-200 px-3 text-sm">Cancel</button>
        <button type="button" disabled={saving || !signalTimestampFromInputs(date, time)} onClick={() => {
          const timestamp = signalTimestampFromInputs(date, time);
          if (timestamp) void persistSelection(timestamp);
        }} className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm text-white disabled:opacity-40">{saving ? "Saving..." : "Confirm"}</button>
      </div>
    }>
      {timeOpen ? <SignalTimeKeypad date={date} time={time} onChange={(nextDate, nextTime) => { setDate(nextDate); setTime(nextTime); }} /> : null}
      {error ? <p role="alert" className="mt-2 text-xs text-rose-700">{error}</p> : null}
    </Modal>
    {error && !timeOpen ? <p role="alert" className="mt-2 text-xs text-rose-700">{error}</p> : null}
    <p role="status" className="mt-2 text-xs text-slate-500">{message}</p>
  </div>;
}

function medicationMetadataValue(entry: MedicationEntry, key: string) {
  const value = entry.metadata?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function isVyvanseEntry(entry: MedicationEntry) {
  return entry.entryType === "input" && (entry.medication ?? "").toLowerCase().includes("vyvanse");
}

function isCaffeineEntry(entry: MedicationEntry) {
  if (entry.entryType !== "input") return false;
  const medication = (entry.medication ?? "").toLowerCase();
  const source = medicationMetadataValue(entry, "source").toLowerCase();
  return medication.includes("coffee") || medication.includes("caffeine") || source.includes("caffeine");
}

function isProzacEntry(entry: MedicationEntry) {
  if (entry.entryType !== "input") return false;
  const medication = (entry.medication ?? "").toLowerCase();
  return medication.includes("prozac") || medication.includes("fluoxetine");
}

type MedicationTrackerDay = {
  date: string;
  count: number;
  amount: number | null;
  unit: string | null;
  intensity: number;
  detail?: string;
};

type MedicationTrackerSubstance = {
  key: string;
  label: string;
  color: string;
  days: Map<string, MedicationTrackerDay>;
  legend?: { values: number[]; unit: string };
  covered: boolean;
  firstTrackedDate?: string;
};

const TRACKER_SIGNAL_LABELS = { caffeine: "Caffeine", vyvanse: "Vyvanse", prozac: "Fluoxetine", creatine: "Creatine", alcohol: "Alcohol" };

function medicationTrackerIdentity(entry: MedicationEntry): TrackerSignal | null {
  if (entry.entryType !== "input") return null;
  const knownCoffee = trackerCoffeeLabel("", "", entry.medication, CAFFEINE_DRINK_DEFAULTS);
  if (isCaffeineEntry(entry) || (knownCoffee && knownCoffee !== "Custom")) return "caffeine";
  if (isVyvanseEntry(entry)) return "vyvanse";
  if (isProzacEntry(entry)) return "prozac";
  return entry.medication?.trim().toLowerCase() === "creatine" ? "creatine" : null;
}

function medicationTrackerColor(key: TrackerSignal) {
  if (key === "vyvanse") return SIGNAL_COLOURS.Vyvanse;
  if (key === "caffeine") return SIGNAL_COLOURS.Coffee;
  if (key === "prozac") return SIGNAL_COLOURS.Prozac;
  if (key === "creatine") return SIGNAL_COLOURS.Creatine;
  return ALCOHOL_HISTORY_COLOUR;
}

function TrackerSignalSelector({ selected, onSelect }: { selected: TrackerSignal; onSelect: (value: TrackerSignal) => void }) {
  const icons = { caffeine: Coffee, vyvanse: PillIcon, prozac: PillIcon, creatine: Dumbbell, alcohol: Wine };
  return (
    <div className="w-full max-w-[360px] rounded-full border border-slate-200/80 bg-white p-1" role="group" aria-label="Tracker signal">
      <div className="relative grid grid-cols-5">
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1/5 rounded-full transition-[transform,background-color] duration-[420ms] ease-[cubic-bezier(.22,1.15,.36,1)] motion-reduce:transition-none"
          style={{ backgroundColor: medicationTrackerColor(selected), transform: `translateX(${trackerSignals.indexOf(selected) * 100}%)` }} />
        {trackerSignals.map((signal) => {
          const active = selected === signal;
          const Icon = icons[signal];
          return (
            <button key={signal} type="button" aria-label={TRACKER_SIGNAL_LABELS[signal]} aria-pressed={active} onClick={() => onSelect(signal)}
              className="relative grid min-h-11 min-w-0 place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-slate-700"
              style={{ color: active ? "white" : medicationTrackerColor(signal) }}>
              <Icon className={`h-5 w-5 transition-transform duration-300 ease-[cubic-bezier(.22,1.2,.36,1)] motion-reduce:transform-none motion-reduce:transition-none ${active ? "scale-110" : ""}`}
                strokeWidth={active ? 2.6 : 2.25} aria-hidden />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function medicationTrackerDateLabel(date: string) {
  return new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(
    new Date(`${date}T00:00:00`)
  );
}

function MedsTrackerGrid({
  substance,
  dates,
  mobile = false,
  onSelectDate,
  breakdownDate,
}: {
  substance: MedicationTrackerSubstance;
  dates: string[];
  mobile?: boolean;
  onSelectDate?: (date: string) => void;
  breakdownDate?: string | null;
}) {
  const [inspectedDate, setInspectedDate] = useState<string | null>(null);
  const selectedDate = onSelectDate ? breakdownDate : inspectedDate;
  const firstWeekday = dates.length ? (new Date(`${dates[0]}T00:00:00`).getDay() + 6) % 7 : 0;
  const weekCount = Math.ceil((dates.length + firstWeekday) / 7);
  const monthLabels = dates.reduce<Array<{ label: string; column: number }>>((labels, date, index) => {
    const monthKey = date.slice(0, 7);
    if (labels.some((label) => label.label === monthKey)) return labels;
    labels.push({ label: monthKey, column: Math.floor((index + firstWeekday) / 7) + 2 });
    return labels;
  }, []);
  const selectedDay = selectedDate ? substance.days.get(selectedDate) : null;
  const staggerMonthLabels = monthLabels.some((month, index) => monthLabels[index + 1] && monthLabels[index + 1].column - month.column < 3);
  const tooltip = (date: string, day?: MedicationTrackerDay) => {
    if (!day) {
      const covered = substance.covered && substance.firstTrackedDate && date >= substance.firstTrackedDate;
      return `${medicationTrackerDateLabel(date)} · ${covered ? substance.legend ? "No intake" : "Not logged" : "No tracking data"}`;
    }
    if (day.detail) return `${medicationTrackerDateLabel(date)} · ${substance.label} · ${day.detail}`;
    const amount = day.amount !== null ? ` · ${formatMedicationAmount(day.amount)}${day.unit ? ` ${day.unit}` : ""}` : "";
    const entries = day.count > 1 ? ` · ${day.count} entries` : "";
    return `${medicationTrackerDateLabel(date)} · ${substance.label}${amount}${entries}`;
  };

  return (
    <section className="min-w-0 max-w-full border-b border-slate-200/70 pb-4 last:border-b-0 sm:pb-5">
      <div className="mb-2">
        <h2 className="text-sm font-semibold text-slate-950">{substance.label}</h2>
      </div>
      <div className={`w-full max-w-full pb-1 ${mobile ? "overflow-x-hidden" : "overflow-x-auto overscroll-x-contain"}`}>
        <div
          className={`grid gap-0.5 ${mobile ? "w-full max-w-full" : "w-max"}`}
          style={{
            gridTemplateColumns: `12px repeat(${weekCount}, ${mobile ? "minmax(0, 1fr)" : "11px"})`,
            gridTemplateRows: `${staggerMonthLabels ? "28px" : "16px"} repeat(7, ${mobile ? "auto" : "11px"})`,
          }}
          aria-label={`${substance.label} intake activity`}
        >
            {monthLabels.map(({ label, column }, index) => (
              <span key={label} className="whitespace-nowrap text-[10px] leading-3 text-slate-400" title={label} style={{ gridRowStart: 1, gridColumn: `${column} / span ${Math.max(1, (monthLabels[index + 1]?.column ?? weekCount + 2) - column)}`, alignSelf: staggerMonthLabels && monthLabels[index + 1] && monthLabels[index + 1].column - column < 3 ? "start" : "end" }}>
                {new Intl.DateTimeFormat("en", { month: "short" }).format(new Date(`${label}-01T00:00:00`))}
              </span>
            ))}
            {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((weekday, index) => (
              <span key={weekday} title={weekday} aria-label={weekday} className="flex items-center text-[9px] leading-none text-slate-400" style={{ gridColumnStart: 1, gridRowStart: index + 2 }}>{weekday[0]}</span>
            ))}
            {dates.map((date, index) => {
              const day = substance.days.get(date);
              const isToday = date === todayISO();
              const intensity = day?.intensity ?? 0;
              const opacity = substance.legend ? [0, 0.2, 0.36, 0.54, 0.73, 0.94][intensity]
                : [0, 0.24, 0.42, 0.65, 0.88][intensity];
              const unquantified = day?.amount === null && !!substance.legend;
              return (
                <button
                  key={date}
                  data-date={date}
                  type="button"
                  onClick={() => { if (onSelectDate) onSelectDate(date); else setInspectedDate(date); }}
                  title={tooltip(date, day)}
                  aria-label={tooltip(date, day)}
                  className={`${mobile ? "aspect-square h-auto w-full max-w-[18px] justify-self-center" : "h-[11px] w-[11px]"} rounded-[3px] border transition-transform hover:scale-125 focus:outline-none focus:ring-1 focus:ring-slate-500 ${
                    intensity ? "border-transparent" : unquantified ? "border-dashed border-slate-400 bg-slate-100" : "border-slate-200/70 bg-slate-100"
                  } ${isToday ? "ring-1 ring-slate-500 ring-offset-1" : ""}`}
                  style={{ gridRowStart: (new Date(`${date}T00:00:00`).getDay() + 6) % 7 + 2, gridColumnStart: Math.floor((index + firstWeekday) / 7) + 2, ...(intensity ? { backgroundColor: substance.color, opacity } : {}) }}
                />
              );
            })}
        </div>
      </div>
      {selectedDate ? (
        <div className="mt-2 min-h-4 text-[11px] text-slate-500">{tooltip(selectedDate, selectedDay)}</div>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-slate-600">
        {substance.legend ? <>
          {substance.legend.values.map((value, index) => <span key={index} className="inline-flex items-center gap-1 tabular-nums">
            <span aria-hidden className="h-2.5 w-2.5 rounded-[3px] border border-slate-200/60 bg-slate-100"
              style={index ? { backgroundColor: substance.color, opacity: [0, 0.2, 0.36, 0.54, 0.73, 0.94][index] } : undefined} />
            {new Intl.NumberFormat("en", { maximumFractionDigits: 1 }).format(value)}
          </span>)}
          <span className="text-slate-500">{substance.legend.unit}</span>
        </> : <>
          <span aria-hidden className="h-2.5 w-2.5 rounded-[3px] border border-slate-200/60 bg-slate-100" /> Not logged
          <span aria-hidden className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: substance.color }} /> Logged
        </>}
      </div>
    </section>
  );
}

function caffeineDrinkLabel(entry: MedicationEntry) {
  const label = medicationMetadataValue(entry, "drinkLabel");
  if (label) return label;
  if (entry.medication === "Coffee") return "Coffee";
  return entry.medication ?? "Caffeine";
}

function medicationChartX(timestampMs: number, startMs: number, endMs: number) {
  if (endMs <= startMs) return 36;
  return 36 + clamp((timestampMs - startMs) / (endMs - startMs), 0, 1) * 278;
}

function medicationChartY(value: number, maxPercent: number) {
  return 132 - clamp(value / Math.max(1, maxPercent), 0, 1) * 104;
}

function eliminationRateFromHalfLife(halfLifeHours: number) {
  return Math.log(2) / halfLifeHours;
}

function batemanRelativeLevel(elapsedHours: number, absorptionRatePerHour: number, eliminationRatePerHour: number) {
  if (elapsedHours < 0) return 0;
  const ka = absorptionRatePerHour;
  const ke = eliminationRatePerHour;
  if (!Number.isFinite(ka) || !Number.isFinite(ke) || ka <= 0 || ke <= 0) return 0;

  if (Math.abs(ka - ke) < 1e-6) {
    return Math.max(0, ka * elapsedHours * Math.exp(-ke * elapsedHours));
  }

  return Math.max(0, (ka / (ka - ke)) * (Math.exp(-ke * elapsedHours) - Math.exp(-ka * elapsedHours)));
}

function batemanPeakTimeHours(absorptionRatePerHour: number, eliminationRatePerHour: number) {
  if (Math.abs(absorptionRatePerHour - eliminationRatePerHour) < 1e-6) {
    return 1 / eliminationRatePerHour;
  }

  return Math.log(absorptionRatePerHour / eliminationRatePerHour) / (absorptionRatePerHour - eliminationRatePerHour);
}

const VYVANSE_ELIMINATION_RATE = eliminationRateFromHalfLife(VYVANSE_VISUAL_MODEL.halfLifeHours);
const VYVANSE_REFERENCE_PEAK_HOURS = batemanPeakTimeHours(
  VYVANSE_VISUAL_MODEL.absorptionRatePerHour,
  VYVANSE_ELIMINATION_RATE
);
const VYVANSE_REFERENCE_PEAK_LEVEL = batemanRelativeLevel(
  VYVANSE_REFERENCE_PEAK_HOURS,
  VYVANSE_VISUAL_MODEL.absorptionRatePerHour,
  VYVANSE_ELIMINATION_RATE
);
const CAFFEINE_ELIMINATION_RATE = eliminationRateFromHalfLife(CAFFEINE_VISUAL_MODEL.halfLifeHours);
const CAFFEINE_REFERENCE_PEAK_HOURS = batemanPeakTimeHours(
  CAFFEINE_VISUAL_MODEL.absorptionRatePerHour,
  CAFFEINE_ELIMINATION_RATE
);
const CAFFEINE_SLEEP_THRESHOLD_MG = 25;

function chartScaleMax(kind: "vyvanse" | "caffeine", maxValue: number) {
  const defaultMax = kind === "vyvanse"
    ? VYVANSE_VISUAL_MODEL.defaultChartMaxPercent
    : CAFFEINE_VISUAL_MODEL.defaultChartMaxMg;
  return Math.max(defaultMax, Math.ceil(maxValue / 25) * 25);
}

function hasValidMgDose(entry: MedicationEntry) {
  return entry.unit?.trim().toLowerCase() === "mg" && Number.isFinite(entry.amount) && entry.amount! > 0;
}

function vyvanseContribution(entry: MedicationEntry, sampleMs: number) {
  const intakeMs = Date.parse(entry.timestamp);
  if (!Number.isFinite(intakeMs) || !hasValidMgDose(entry)) return 0;
  const fraction = batemanRelativeLevel((sampleMs - intakeMs) / 3600000,
    VYVANSE_VISUAL_MODEL.absorptionRatePerHour, VYVANSE_ELIMINATION_RATE);
  return 100 * (entry.amount! / VYVANSE_VISUAL_MODEL.referenceDoseMg) * (fraction / VYVANSE_REFERENCE_PEAK_LEVEL);
}

function caffeineContribution(entry: MedicationEntry, sampleMs: number) {
  const intakeMs = Date.parse(entry.timestamp);
  if (!Number.isFinite(intakeMs) || !hasValidMgDose(entry)) return 0;
  return entry.amount! * batemanRelativeLevel((sampleMs - intakeMs) / 3600000,
    CAFFEINE_VISUAL_MODEL.absorptionRatePerHour, CAFFEINE_ELIMINATION_RATE);
}

function estimatedMedsLevel(entries: MedicationEntry[], sampleMs: number, kind: "vyvanse" | "caffeine") {
  const contribution = kind === "vyvanse" ? vyvanseContribution : caffeineContribution;
  return entries.reduce((sum, entry) => sum + contribution(entry, sampleMs), 0);
}

function signalPeakLabel(hours: number) {
  const minutes = Math.round(hours * 60);
  const wholeHours = Math.floor(minutes / 60);
  return wholeHours > 0 ? `${wholeHours}h ${minutes % 60}m` : `${minutes}m`;
}

function estimateSignalWindDown(latestVyvanse: MedicationEntry | undefined, caffeine: MedicationEntry[], caffeineKnown: boolean, nowMs: number, assumptions: SignalEstimateAssumptions) {
  if ((!latestVyvanse && !caffeine.length) || !caffeineKnown ||
    (latestVyvanse && assumptions.effectHours === null) || (caffeine.length && assumptions.caffeineThresholdMg === null)) return null;
  let readyAt = Math.max(nowMs, latestVyvanse ? Date.parse(latestVyvanse.timestamp) + assumptions.effectHours! * 3600000 : nowMs);
  if (!caffeine.length) return readyAt;
  const threshold = assumptions.caffeineThresholdMg!;
  if (caffeine.reduce((sum, entry) => sum + entry.amount!, 0) <= threshold) return readyAt;
  const amountAt = (timestamp: number) => estimatedMedsLevel(caffeine, timestamp, "caffeine");
  // Wait for the post-absorption decline; a low value immediately after intake is not readiness.
  readyAt = Math.max(readyAt, ...caffeine.map((entry) => Date.parse(entry.timestamp) + CAFFEINE_REFERENCE_PEAK_HOURS * 3600000));
  if (amountAt(readyAt) <= threshold) return readyAt;
  let low = readyAt, high = readyAt;
  const limit = nowMs + 168 * 3600000;
  while (high < limit && amountAt(high) > threshold) high = Math.min(limit, high + 3600000);
  if (amountAt(high) > threshold) return null;
  while (high - low > 60000) {
    const middle = (low + high) / 2;
    if (amountAt(middle) > threshold) low = middle; else high = middle;
  }
  return high;
}

function caffeineMetricBar(remainingMg: number | null) {
  const mg = remainingMg !== null && Number.isFinite(remainingMg) ? Math.max(0, remainingMg) : null;
  let colour: string = SIGNAL_COLOURS.Coffee;
  // A display quantity scale only, not a medical risk classification.
  if (mg !== null && mg > 120) {
    const stops: [number, string][] = [[120, SIGNAL_COLOURS.Coffee], [180, "#F59E0B"], [240, "#F46332"], [300, "#EF4444"]];
    const value = Math.min(mg, 300);
    const index = stops.findIndex((stop, i) => i < stops.length - 1 && value <= stops[i + 1][0]);
    const [from, to] = [stops[index], stops[index + 1]];
    const fraction = (value - from[0]) / (to[0] - from[0]);
    colour = `#${[1, 3, 5].map((channel) => {
      const start = parseInt(from[1].slice(channel, channel + 2), 16);
      const end = parseInt(to[1].slice(channel, channel + 2), 16);
      return Math.round(start + (end - start) * fraction).toString(16).padStart(2, "0");
    }).join("").toUpperCase()}`;
  }
  return { fill: mg === null ? 0 : clamp(mg / 120, 0, 1), colour, displayMg: mg === null ? null : mg < 1 ? 0 : Math.round(mg) };
}

function deriveMobileSignalMetrics(entries: MedicationEntry[], nowMs: number, assumptions: SignalEstimateAssumptions = EMPTY_SIGNAL_ASSUMPTIONS) {
  const effectPersonalized = typeof assumptions.effectHours === "number" && Number.isFinite(assumptions.effectHours) && assumptions.effectHours > 0 && assumptions.effectHours <= 168;
  const effectHours = effectPersonalized ? assumptions.effectHours! : VYVANSE_DEFAULT_EFFECT_HOURS;
  const occurred = entries.filter((entry) => entry.entryType === "input" && Number.isFinite(Date.parse(entry.timestamp)) && Date.parse(entry.timestamp) <= nowMs);
  const loggedToday = new Set<string>();
  for (const entry of occurred) {
    if (localDateISO(new Date(entry.timestamp)) !== localDateISO(new Date(nowMs))) continue;
    if (isVyvanseEntry(entry)) loggedToday.add("Vyvanse");
    else if (isProzacEntry(entry)) loggedToday.add("Prozac");
    else if (isCaffeineEntry(entry)) loggedToday.add("Coffee");
    else if (entry.medication?.trim().toLowerCase() === "creatine") loggedToday.add("Creatine");
  }
  const latestVyvanse = occurred.filter((entry) => isVyvanseEntry(entry) && hasValidMgDose(entry))
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))[0];
  const peakDelay = VYVANSE_REFERENCE_PEAK_HOURS * 3600000;
  const elapsed = latestVyvanse ? nowMs - Date.parse(latestVyvanse.timestamp) : 0;
  const caffeine = occurred.filter(isCaffeineEntry);
  const caffeineKnown = caffeine.every(hasValidMgDose);
  const caffeineUnavailable = caffeine.length > 0 && !caffeine.some(hasValidMgDose);
  const remainingMg = caffeineUnavailable ? null : estimatedMedsLevel(caffeine, nowMs, "caffeine");
  const caffeineBar = caffeineMetricBar(remainingMg);
  const effectMs = effectHours * 3600000;
  const minutesUntilWearOff = latestVyvanse ? Math.max(0, Math.ceil((effectMs - elapsed) / 60000)) : null;
  const phase = !latestVyvanse ? "empty" : elapsed >= effectMs ? "ended" : elapsed < peakDelay ? "peak" : "wearOff";
  return {
    loggedToday: [...loggedToday],
    minutesUntilPeak: latestVyvanse ? Math.max(0, Math.ceil((peakDelay - elapsed) / 60000)) : null,
    peakProgress: latestVyvanse ? Math.min(1, elapsed / peakDelay) : 0,
    effectPhase: phase,
    minutesUntilWearOff,
    effectProgress: latestVyvanse ? Math.min(1, elapsed / effectMs) : 0,
    effectConfigured: true,
    effectHours,
    effectPersonalized,
    remainingMg,
    caffeineUnavailable,
    caffeineProgress: caffeineBar.fill,
    caffeineBarColour: caffeineBar.colour,
    displayCaffeineMg: caffeineBar.displayMg,
    windDownAt: estimateSignalWindDown(latestVyvanse, caffeine, caffeineKnown, nowMs, assumptions),
    referenceNowMs: nowMs,
  };
}

function SignalEstimateSettings({ assumptions, onSave }: { assumptions: SignalEstimateAssumptions; onSave: (next: SignalEstimateAssumptions) => boolean }) {
  const [hours, setHours] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { setHours(assumptions.effectHours === null ? "" : String(assumptions.effectHours)); }, [assumptions]);
  return <div className="text-xs text-slate-500">
    <div className="grid gap-2 py-2">
      <label className="grid min-w-0 gap-1">Effect window (personal hours)<input aria-label="Personal effect window hours" type="number" inputMode="decimal" min="0.25" max="168" step="any" value={hours} onChange={(event) => setHours(event.target.value)} className="h-10 min-w-0 rounded-lg border border-slate-200 bg-white px-2 text-sm" /></label>
    </div>
    <p>Your personal estimate, stored on this device. Separate from plasma elimination; leave blank if unknown.</p>
    <button type="button" onClick={() => {
      const next = normalizeSignalAssumptions({ ...assumptions, effectHours: hours.trim() ? Number(hours) : null });
      if (!next) { setError("Use positive hours up to 168, or leave blank."); return; }
      setError(onSave(next) ? "" : "Could not save estimates on this device.");
    }} className="mt-2 min-h-9 rounded-lg bg-slate-100 px-3 font-medium text-slate-700">Apply estimates</button>
    {error ? <p role="alert" className="mt-1 text-rose-700">{error}</p> : null}
  </div>;
}

function MobileSignalMetricCards({ metrics }: { metrics: ReturnType<typeof deriveMobileSignalMetrics> }) {
  const minutes = metrics.effectPhase === "peak" ? metrics.minutesUntilPeak : metrics.minutesUntilWearOff;
  const vyvanseProgress = metrics.effectConfigured ? metrics.effectProgress : metrics.peakProgress;
  const vyvanseProgressLabel = metrics.effectConfigured ? "Estimated effect window elapsed" : "Estimated progress to peak";
  return <div className="space-y-2">
  <div className="grid grid-cols-2 gap-3" aria-label="Live signal estimates">
    <section className="min-w-0 rounded-[18px] bg-white p-2.5 shadow-[0_5px_20px_rgba(25,40,65,0.045)]" aria-label="Vyvanse estimates" title={`Approximate model-based peak; wear-off uses ${metrics.effectPersonalized ? "your saved personal" : "FocusCurve's published adult"} ${metrics.effectHours}-hour duration estimate. Not plasma elimination, a clinically precise prediction, or FocusCurve's proprietary algorithm.`}>
      <div className="flex h-7 items-center gap-2 text-xs font-semibold text-[#102038]"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: signalColourMix(SIGNAL_COLOURS.Vyvanse, 0.65), color: SIGNAL_COLOURS.Vyvanse }}><PillIcon className="h-4 w-4" aria-hidden /></span>Vyvanse</div>
      <div className="mt-1.5 min-h-8 text-[25px] font-semibold leading-8 tabular-nums text-[#102038]">{metrics.effectPhase === "ended" ? <span className="block text-[13px] leading-4">Estimated worn off</span> : minutes === null ? "—" : <span className="whitespace-nowrap">{Math.floor(minutes / 60)}<span className="text-base font-medium">h </span>{minutes % 60}<span className="text-base font-medium">m</span></span>}</div>
      <div className="mt-0.5 text-[11px] leading-4 text-[#63768f]">{metrics.effectPhase === "empty" ? "No recent dose" : metrics.effectPhase === "peak" ? "Until peak" : metrics.effectPhase === "wearOff" ? "Until estimated wear-off" : metrics.effectPersonalized ? "Personal window estimate" : `${metrics.effectHours}-hour window estimate`}</div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: signalColourMix(SIGNAL_COLOURS.Vyvanse, 0.7) }} role="progressbar" aria-label={vyvanseProgressLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(vyvanseProgress * 100)}><div className="h-full rounded-full" style={{ width: `${vyvanseProgress * 100}%`, backgroundColor: SIGNAL_COLOURS.Vyvanse }} /></div>
    </section>
    <section className="min-w-0 rounded-[18px] bg-white p-2.5 shadow-[0_5px_20px_rgba(25,40,65,0.045)]" title="Estimated caffeine remaining, not a measured blood concentration. Bar colour represents relative quantity, not medical risk.">
      <div className="flex h-7 items-center gap-2 text-xs font-semibold text-[#102038]"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: signalColourMix(SIGNAL_COLOURS.Coffee, 0.85), color: SIGNAL_COLOURS.Coffee }}><Coffee className="h-3 w-3" aria-hidden /></span>Caffeine</div>
      <div className="mt-1.5 min-h-8 whitespace-nowrap text-[25px] font-semibold leading-8 tabular-nums text-[#102038]">{metrics.displayCaffeineMg === null ? "—" : <>{metrics.displayCaffeineMg}<span className="text-base font-medium"> mg</span></>}</div>
      <div className="mt-0.5 text-[11px] leading-4 text-[#63768f]">{metrics.caffeineUnavailable ? "Amount unavailable" : metrics.remainingMg === null ? "No recent intake" : "estimated remaining"}</div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: signalColourMix(SIGNAL_COLOURS.Coffee, 0.8) }} role="progressbar" aria-label="Estimated caffeine remaining relative to 120 mg" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(metrics.caffeineProgress * 100)} aria-valuetext={metrics.remainingMg === null ? "Amount unavailable" : `${metrics.displayCaffeineMg} mg estimated remaining; full bar at 120 mg`}><div className="h-full rounded-full" style={{ width: `${metrics.caffeineProgress * 100}%`, backgroundColor: metrics.caffeineBarColour }} /></div>
    </section>
  </div>
  </div>;
}

function signalRangeReferenceLabel(startMs: number, endMs: number, offset: number) {
  if (offset === 0) return "Today";
  const start = new Date(startMs), end = new Date(endMs);
  const fullDate = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });
  if (localDateISO(start) === localDateISO(end)) return fullDate.format(end);
  const firstDate = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", ...(start.getFullYear() !== end.getFullYear() ? { year: "numeric" } : {}) });
  return `${firstDate.format(start)} – ${fullDate.format(end)}`;
}

function buildMedsRange(range: MedsLevelRange, offset: number, nowMs: number) {
  const config = MEDS_RANGE_CONFIG[range];
  const durationMs = config.durationHours * 60 * 60 * 1000;
  const normalizedOffset = Math.max(0, offset);
  if (normalizedOffset === 0) {
    const futureMs = MEDS_CURRENT_WINDOW_FUTURE_HOURS * 60 * 60 * 1000;
    return { startMs: nowMs - durationMs, endMs: nowMs + futureMs, durationMs: durationMs + futureMs };
  }
  const endMs = nowMs - normalizedOffset * durationMs;
  return { startMs: endMs - durationMs, endMs, durationMs };
}

function buildMedsCurveSeries({
  entries,
  startMs,
  endMs,
  kind,
}: {
  entries: MedicationEntry[];
  startMs: number;
  endMs: number;
  kind: "vyvanse" | "caffeine";
}) {
  const intervalMs = 5 * 60 * 1000;
  const steps = Math.ceil((endMs - startMs) / intervalMs);
  const times = new Set([startMs, endMs]);
  for (let step = 1; step < steps; step++) times.add(startMs + step * intervalMs);
  for (const entry of entries) {
    const intake = Date.parse(entry.timestamp);
    if (intake >= startMs && intake <= endMs) times.add(intake);
  }
  const raw = [...times].sort((a, b) => a - b).map((sampleMs) => ({
    sampleMs, value: estimatedMedsLevel(entries, sampleMs, kind),
  }));
  const maxPercent = chartScaleMax(kind, raw.reduce((max, point) => Math.max(max, point.value), 0));

  return {
    points: raw.map((point) => ({
      timestamp: point.sampleMs,
      x: medicationChartX(point.sampleMs, startMs, endMs),
      y: medicationChartY(point.value, maxPercent),
    })),
    maxPercent,
  };
}

function medChartDots({
  entries,
  startMs,
  endMs,
  kind,
  points,
}: {
  entries: MedicationEntry[];
  startMs: number;
  endMs: number;
  kind: "vyvanse" | "caffeine";
  points: (MedsChartPoint & { timestamp: number })[];
}): MedsChartDot[] {
  const pointsByTime = new Map(points.map((point) => [point.timestamp, point]));
  return entries
    .filter((entry) => {
      const timestamp = Date.parse(entry.timestamp);
      return hasValidMgDose(entry) && timestamp >= startMs && timestamp <= endMs;
    })
    .map((entry) => {
      const timestamp = Date.parse(entry.timestamp);
      const point = pointsByTime.get(timestamp)!;
      return {
        key: entry.id,
        x: point.x,
        y: point.y,
        label:
          kind === "vyvanse"
            ? `${formatMedicationAmount(entry.amount!)}${entry.unit ?? "mg"}`
            : caffeineDrinkLabel(entry),
        sublabel:
          kind === "vyvanse"
            ? formatMedicationTime(entry.timestamp)
            : `${formatMedicationTime(entry.timestamp)}\n~${formatMedicationAmount(entry.amount!)}mg`,
      };
    });
}

function medsCurvePath(points: MedsChartPoint[]) {
  return points
    .map((point, index) => {
      if (index === 0) return `M ${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
      const previous = points[index - 1];
      const controlX = (previous.x + point.x) / 2;
      return `Q ${controlX.toFixed(1)} ${previous.y.toFixed(1)} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
    })
    .join(" ");
}

function medsSmoothCurvePath(points: MedsChartPoint[]) {
  if (points.length < 2) return medsCurvePath(points);
  const deltas = points.slice(1).map((point, index) => (point.y - points[index].y) / (point.x - points[index].x));
  if (deltas.some((value) => !Number.isFinite(value))) return medsCurvePath(points);
  const slopes = points.map((_, index) => {
    if (index === 0) return deltas[0];
    if (index === points.length - 1) return deltas[index - 1];
    return deltas[index - 1] * deltas[index] <= 0 ? 0 : 2 / (1 / deltas[index - 1] + 1 / deltas[index]);
  });
  return points.map((point, index) => {
    if (!index) return `M ${point.x} ${point.y}`;
    const previous = points[index - 1];
    const third = (point.x - previous.x) / 3;
    const minimum = Math.min(previous.y, point.y), maximum = Math.max(previous.y, point.y);
    const firstY = clamp(previous.y + slopes[index - 1] * third, minimum, maximum);
    const secondY = clamp(point.y - slopes[index] * third, minimum, maximum);
    return `C ${(previous.x + third)} ${firstY} ${(point.x - third)} ${secondY} ${point.x} ${point.y}`;
  }).join(" ");
}

function bedtimeTimestamps(startMs: number, endMs: number) {
  const day = new Date(startMs);
  day.setHours(23, 30, 0, 0);
  const times: number[] = [];
  while (day.getTime() <= endMs) {
    if (day.getTime() >= startMs) times.push(day.getTime());
    day.setDate(day.getDate() + 1);
  }
  return times;
}

function medsAreaPath(points: MedsChartPoint[]) {
  if (!points.length) return "";
  const curve = medsCurvePath(points);
  const first = points[0];
  const last = points[points.length - 1];
  return `${curve} L ${last.x.toFixed(1)} 132 L ${first.x.toFixed(1)} 132 Z`;
}

function formatMedsRangeTimeLabel(timestampMs: number, range: MedsLevelRange) {
  const date = new Date(timestampMs);
  if (!Number.isFinite(date.getTime())) return "";
  if (range === "week") {
    return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);
  }
  return new Intl.DateTimeFormat("en", { hour: "numeric", hour12: true }).format(date).replace(" ", "");
}

function MedsChartCard({
  title,
  subtitle,
  meta,
  tone,
  softTone,
  icon,
  points,
  dots,
  nowX,
  axisLabels,
  maxPercent,
  onSwipePrevious,
  onSwipeNext,
  mobileDashboard = false,
  unit = "%",
  bedtimeXs = [],
}: {
  title: string;
  subtitle: string;
  meta: string;
  tone: string;
  softTone: string;
  icon: React.ReactNode;
  points: MedsChartPoint[];
  dots: MedsChartDot[];
  nowX: number | null;
  axisLabels: string[];
  maxPercent: number;
  onSwipePrevious?: () => void;
  onSwipeNext?: () => void;
  mobileDashboard?: boolean;
  unit?: "%" | "mg";
  bedtimeXs?: number[];
}) {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const gradientId = `meds-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-fill`;
  const path = medsSmoothCurvePath(points);
  const area = points.length ? `${path} L ${points[points.length - 1].x} 132 L ${points[0].x} 132 Z` : "";
  const thresholdY = medicationChartY(CAFFEINE_SLEEP_THRESHOLD_MG, maxPercent);
  const referenceColour = "#806592";
  const ticks = [maxPercent, maxPercent * 0.75, maxPercent * 0.5, maxPercent * 0.25, 0];

  return (
    <section className={`${mobileDashboard ? "rounded-[20px] border-transparent shadow-[0_5px_20px_rgba(25,40,65,0.045)]" : "rounded-[22px] border-slate-200/80 shadow-[0_10px_28px_rgba(15,23,42,0.04)]"} border bg-white px-3 pb-2.5 pt-3 sm:px-4 sm:pb-4`}>
      <div className="flex items-start justify-between gap-3">
        <div className={`flex min-w-0 gap-3 ${mobileDashboard ? "items-center sm:items-start" : "items-start"}`}>
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center ${mobileDashboard ? "rounded-full" : "rounded-xl"}`}
            style={{ backgroundColor: softTone, color: tone }}
          >
            {icon}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold uppercase leading-tight tracking-[0.04em] text-slate-950">{title}</div>
            {!mobileDashboard ? <div className="mt-1 truncate font-mono text-[9px] uppercase tracking-[0.05em] text-slate-500">{subtitle}</div> : null}
          </div>
        </div>
        {!mobileDashboard ? <div className="shrink-0 pt-0.5 text-right font-mono text-[11px] font-semibold tabular-nums text-slate-600">{meta}</div> : null}
      </div>

      <svg
        viewBox="0 0 340 178"
        className="mt-1.5 h-[170px] w-full overflow-visible sm:mt-3 sm:h-[220px]"
        role="img"
        aria-label={`${title} estimated levels`}
        style={{ touchAction: "pan-y" }}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          touchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchEnd={(event) => {
          const start = touchStartRef.current;
          touchStartRef.current = null;
          if (!start || window.matchMedia("(min-width: 640px)").matches) return;

          const touch = event.changedTouches[0];
          if (!touch) return;
          const deltaX = touch.clientX - start.x;
          const deltaY = touch.clientY - start.y;
          if (Math.abs(deltaX) < 48 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.25) return;

          if (deltaX > 0) onSwipePrevious?.();
          else onSwipeNext?.();
        }}
        onTouchCancel={() => {
          touchStartRef.current = null;
        }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={tone} stopOpacity="0.22" />
            <stop offset="55%" stopColor={tone} stopOpacity="0.08" />
            <stop offset="100%" stopColor={tone} stopOpacity="0.015" />
          </linearGradient>
        </defs>

        {ticks.map((value) => {
          const y = medicationChartY(value, maxPercent);
          return <line className={mobileDashboard ? "max-sm:opacity-50" : undefined} key={value} x1="36" y1={y} x2="314" y2={y} stroke="#e2e8f0" strokeOpacity="0.65" />;
        })}
        {[36, 106, 176, 246, 314].map((x) => (
          <line className={mobileDashboard ? "max-sm:opacity-50" : undefined} key={`grid-x-${x}`} x1={x} y1="28" x2={x} y2="132" stroke="#e2e8f0" strokeOpacity="0.45" />
        ))}
        {ticks.map((value) => (
          <text key={value} x="32" y={medicationChartY(value, maxPercent) + 3} textAnchor="end" className="fill-slate-400 text-[9px]">
            {`${Math.round(value)}${unit === "mg" ? " mg" : "%"}`}
          </text>
        ))}
        {axisLabels.map((label, index) => (
          <text key={`${label}-${index}`} x={36 + index * 69.5} y="154" textAnchor="middle" className="fill-slate-500 text-[11px]">
            {label}
          </text>
        ))}

        <path d={area} fill={`url(#${gradientId})`} />
        <path d={path} fill="none" stroke={tone} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" />

        {bedtimeXs.map((x) => (
          <g key={x}>
            <line x1={x} y1="19" x2={x} y2="132" stroke={referenceColour} strokeDasharray="4 4" />
            <text x={x} y="13" textAnchor="middle" fill={referenceColour} className="text-[9px] font-medium">Bedtime</text>
          </g>
        ))}
        {unit === "mg" ? (
          <g>
            <line x1="36" y1={thresholdY} x2="314" y2={thresholdY} stroke={referenceColour} strokeDasharray="4 4" />
            <text x="312" y={thresholdY - 5} textAnchor="end" fill={referenceColour} stroke="white" strokeWidth="3" paintOrder="stroke" className="text-[10px] font-medium">Sleep threshold</text>
          </g>
        ) : null}

        {nowX !== null ? (
          <>
            <line x1={nowX} y1="16" x2={nowX} y2="139" stroke="#334155" strokeDasharray="4 4" strokeWidth="1.1" />
            <text x={Math.min(nowX + 5, 290)} y="28" className="fill-slate-800 text-[11px] font-semibold">
              Now
            </text>
          </>
        ) : null}

        {dots.map((dot) => (
          <g key={dot.key}>
            <line x1={dot.x} y1={dot.y} x2={dot.x} y2="132" stroke="#cbd5e1" strokeDasharray="3 3" strokeOpacity="0.7" />
            <circle cx={dot.x} cy={dot.y} r="5.5" fill={tone} stroke={mobileDashboard ? "none" : "#fff"} strokeWidth={mobileDashboard ? 0 : 2} />
          </g>
        ))}
      </svg>
    </section>
  );
}

function EstimatedBacCard({
  samples,
  rangeStart,
  rangeEnd,
  nowMs = null,
  historical = false,
  onSwipePrevious,
  onSwipeNext,
}: {
  samples: EstimatedBacSample[];
  rangeStart: number;
  rangeEnd: number;
  nowMs?: number | null;
  historical?: boolean;
  onSwipePrevious?: () => void;
  onSwipeNext?: () => void;
}) {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const tone = "#278ba0";
  const peak = samples.reduce<EstimatedBacSample | null>(
    (highest, sample) => (!highest || sample.bac > highest.bac ? sample : highest),
    null
  );
  const current = nowMs === null
    ? samples[samples.length - 1] ?? null
    : samples.reduce<EstimatedBacSample | null>(
        (latest, sample) => (sample.timestamp <= nowMs && (!latest || sample.timestamp > latest.timestamp) ? sample : latest),
        null
      );
  const peakBac = peak?.bac ?? 0;
  const chartMax = Math.max(0.02, Math.ceil(peakBac / 0.02) * 0.02);
  const duration = Math.max(1, rangeEnd - rangeStart);
  const points: MedsChartPoint[] = samples.map((sample) => ({
    x: 36 + clamp((sample.timestamp - rangeStart) / duration, 0, 1) * 278,
    y: 132 - clamp(sample.bac / chartMax, 0, 1) * 104,
  }));
  const path = medsCurvePath(points);
  const area = medsAreaPath(points);
  const nowX = nowMs !== null && nowMs >= rangeStart && nowMs <= rangeEnd
    ? 36 + ((nowMs - rangeStart) / duration) * 278
    : null;
  const axisLabels = Array.from({ length: 5 }, (_, index) =>
    formatMedicationTime(new Date(rangeStart + (duration * index) / 4).toISOString())
  );
  const gradientId = historical ? "historical-bac-fill" : "live-bac-fill";

  return (
    <section className="max-w-full overflow-hidden rounded-[22px] border border-slate-200/80 bg-white px-3 pb-2.5 pt-3 shadow-[0_10px_28px_rgba(15,23,42,0.04)] sm:px-4 sm:pb-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-semibold uppercase leading-tight tracking-[0.04em] text-slate-950">Estimated BAC</div>
          <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.05em] text-slate-500">Modelled estimate{historical ? "" : " · not measured"}</div>
        </div>
        <div className="shrink-0 text-right">
          {historical ? null : (
            <>
              <div className="text-lg font-semibold tabular-nums text-slate-950">{(current?.bac ?? 0).toFixed(2)}%</div>
              <div className="text-[10px] text-slate-400">{nowMs === null ? "At window end" : "Estimated now"}</div>
            </>
          )}
          <div className={`${historical ? "text-sm font-semibold text-slate-800" : "mt-1 text-[10px] text-slate-500"}`}>
            Peak {peakBac.toFixed(2)}%{peakBac > 0 && peak ? ` · ${formatMedicationTime(new Date(peak.timestamp).toISOString())}` : ""}
          </div>
        </div>
      </div>

      {peakBac <= 0 ? <div className="mt-2 text-[11px] text-slate-400">No persisted alcohol units to model.</div> : null}

      <svg
        viewBox="0 0 340 178"
        className="mt-1.5 h-[170px] w-full overflow-visible sm:mt-3 sm:h-[220px]"
        role="img"
        aria-label="Estimated BAC curve"
        style={{ touchAction: "pan-y" }}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          touchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
        }}
        onTouchEnd={(event) => {
          const start = touchStartRef.current;
          touchStartRef.current = null;
          if (!start || window.matchMedia("(min-width: 640px)").matches) return;
          const touch = event.changedTouches[0];
          if (!touch) return;
          const deltaX = touch.clientX - start.x;
          const deltaY = touch.clientY - start.y;
          if (Math.abs(deltaX) < 48 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.25) return;
          if (deltaX > 0) onSwipePrevious?.();
          else onSwipeNext?.();
        }}
        onTouchCancel={() => {
          touchStartRef.current = null;
        }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={tone} stopOpacity="0.2" />
            <stop offset="100%" stopColor={tone} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[40, 70, 100, 130].map((y) => (
          <line key={y} x1="36" y1={y} x2="314" y2={y} stroke="#e2e8f0" strokeOpacity="0.65" />
        ))}
        {[chartMax, chartMax * 0.75, chartMax * 0.5, chartMax * 0.25, 0].map((value, index) => (
          <text key={index} x="4" y={37 + index * 24} className="fill-slate-400 text-[9px]">
            {value.toFixed(2)}%
          </text>
        ))}
        {axisLabels.map((label, index) => (
          <text key={`${label}-${index}`} x={36 + index * 69.5} y="154" textAnchor="middle" className="fill-slate-500 text-[10px]">
            {label}
          </text>
        ))}
        <path d={area} fill={`url(#${gradientId})`} />
        <path d={path} fill="none" stroke={tone} strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" />
        {nowX !== null ? (
          <>
            <line x1={nowX} y1="16" x2={nowX} y2="139" stroke="#334155" strokeDasharray="4 4" strokeWidth="1.1" />
            <text x={Math.min(nowX + 5, 290)} y="28" className="fill-slate-800 text-[11px] font-semibold">Now</text>
          </>
        ) : null}
      </svg>
    </section>
  );
}

function daysUntil(dueISO?: string | null) {
  if (!dueISO) return null;
  const today = new Date();
  const due = new Date(dueISO + "T00:00:00");
  const ms = due.getTime() - new Date(today.toDateString()).getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

function urgencyScore(
  t: {
  due?: string | null;
  deadlineMode?: DeadlineMode;
  visionHorizon?: VisionHorizon | null;
  durationHrs?: number | null;
  difficulty?: number | null;
  priority?: Priority;
  mode?: "practice" | "task";
  lastPracticedAt?: number | string;
  },
  weights: AttentionWeights = DEFAULT_ATTENTION_WEIGHTS
) {
  const d = daysUntil(t.due);
  const dur = t.durationHrs ?? 0;

  // adjust difficulty




  // adjust priority
  const priorityScore =
  t.priority === "high" ? 100 : t.priority === "normal" ? 50 : 10;

  // time pressure: 0..70
  const visionPressure =
    t.deadlineMode === "vision"
      ? t.visionHorizon === "short"
        ? 30
        : t.visionHorizon === "mid"
          ? 15
          : t.visionHorizon === "long"
            ? 7
            : 0
      : 0;
  const timePressure =
    d === null
      ? visionPressure
      : d <= 3
      ? 80
      : d >= 14
      ? 5
      : clamp((14 - d) * 7, 5, 80);

  // workload: 0..20 (cap at 6h)
  const workload = clamp((dur / 6) * 20, 0, 20);

 return clamp((timePressure*weights.time + priorityScore*weights.priority + workload*weights.duration)/100,0,100);
}

function daysBetweenISODates(startISO: string, endISO: string) {
  if (!isValidISODate(startISO) || !isValidISODate(endISO)) return null;
  const start = new Date(startISO + "T00:00:00").getTime();
  const end = new Date(endISO + "T00:00:00").getTime();
  return Math.max(0, Math.floor((end - start) / DAY_MS));
}

function dashboardScoreColour(score: number) {
  if (score >= 85) return { text: "text-rose-700", bar: "bg-rose-500" };
  if (score >= 70) return { text: "text-orange-700", bar: "bg-orange-400" };
  if (score >= 55) return { text: "text-amber-700", bar: "bg-amber-300" };
  if (score >= 35) return { text: "text-lime-800", bar: "bg-lime-300" };
  return { text: "text-emerald-800", bar: "bg-emerald-300" };
}

function visualAttentionLevel(score: number) {
  if (score >= 85) return "highest";
  if (score >= 70) return "high";
  if (score >= 55) return "elevated";
  if (score >= 35) return "medium";
  return "low";
}

function visualAttentionScores(rawScores: number[]) {
  if (rawScores.length === 0) return [];

  const min = Math.min(...rawScores);
  const max = Math.max(...rawScores);
  const range = max - min;
  const rangeStrength = clamp((range - 1) / 12, 0, 1);
  const relativeWeight = 0.45 * rangeStrength;
  const absoluteWeight = 1 - relativeWeight;

  return rawScores.map((rawScore) => {
    const absoluteScore = clamp((rawScore / 50) * 100, 0, 100);
    const relativePosition = range > 0 ? clamp((rawScore - min) / range, 0, 1) : 0.5;
    const relativeScore = relativePosition * 100;
    const visualScore = clamp(absoluteScore * absoluteWeight + relativeScore * relativeWeight, 18, 100);

    return {
      relativePosition,
      visualAttentionScore: visualScore,
      visualLevel: visualAttentionLevel(visualScore),
    };
  });
}



/* ----------------------------- UI bits ----------------------------- */

function Pill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "red" }) {
  const base =
    "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] leading-none";
  const cls =
    tone === "red"
      ? `${base} border-red-200 bg-red-50 text-red-700`
      : `${base} border-slate-200 bg-white text-slate-600`;
  return <span className={cls}>{children}</span>;
}

function compactDeadlineLabel(task: Task) {
  if (task.due) {
    const days = daysLeftFromISO(task.due);
    if (days === null) return null;
    if (days < 0) return `${Math.abs(days)}d overdue`;
    if (days === 0) return "Today";
    return `${days}d`;
  }

  if (task.deadlineMode === "vision" && task.visionHorizon) {
    return VISION_HORIZONS.find((option) => option.id === task.visionHorizon)?.label ?? null;
  }

  return null;
}

function activityTypeLabel(activityType?: ActivityType) {
  return ACTIVITY_TYPES.find((option) => option.id === activityType)?.label ?? null;
}

function deadlinePillTone(task: Task) {
  if (task.due) {
    const days = daysLeftFromISO(task.due);
    if (days === null) return "bg-rose-50/50 text-rose-500";
    if (days <= 1) return "bg-rose-100/80 text-rose-700";
    if (days <= 3) return "bg-rose-100/70 text-rose-600";
    if (days <= 7) return "bg-rose-50 text-rose-600";
    if (days <= 14) return "bg-rose-50/80 text-rose-500";
    return "bg-rose-50/50 text-rose-400";
  }

  return "bg-rose-50/50 text-rose-500";
}

function activityPillTone(activityType: ActivityType) {
  if (activityType === "correspondence") return "bg-indigo-50/70 text-indigo-500";
  if (activityType === "uni_work") return "bg-emerald-50/70 text-emerald-600";
  return "bg-orange-50/70 text-rose-500";
}

function ActivityTypeIcon({ activityType }: { activityType: ActivityType }) {
  if (activityType === "correspondence") return <Mail className="h-3.5 w-3.5" aria-hidden="true" />;
  if (activityType === "uni_work") return <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />;
  return <Circle className="h-3.5 w-3.5" aria-hidden="true" />;
}

function StatusIcon({ status }: { status: Status }) {
  if (status === "in_progress") return <LoaderCircle className="h-3.5 w-3.5" aria-hidden="true" />;
  if (status === "frozen") return <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />;
  if (status === "completed") return <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />;
  return <Circle className="h-3.5 w-3.5" aria-hidden="true" />;
}

function PriorityIcon({ priority }: { priority: Priority }) {
  if (priority === "high") return <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />;
  if (priority === "low") return <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />;
  return <Minus className="h-3.5 w-3.5" aria-hidden="true" />;
}

function EffortIcon({ effortLevel }: { effortLevel: EffortLevel }) {
  if (effortLevel === "quick") return <Zap className="h-3.5 w-3.5" aria-hidden="true" />;
  if (effortLevel === "extensive") return <Layers className="h-3.5 w-3.5" aria-hidden="true" />;
  return <Gauge className="h-3.5 w-3.5" aria-hidden="true" />;
}

const CATEGORY_TRAILING_EMOJI_PATTERN = /\s*(?:[\p{Extended_Pictographic}\p{Emoji_Presentation}]\uFE0F?)+\s*$/u;
const CATEGORY_EMOJI_ICON_MAP: Record<
  string,
  React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>
> = {
  "📈": TrendingUp,
  "✉": Mail,
  "❄": Snowflake,
  "🌱": Sprout,
  "💎": Gem,
  "🌳": Sprout,
  "🪲": Activity,
  "🦋": Sparkles,
};

const CATEGORY_ICON_OPTIONS = [
  { value: "📈", label: "Growth", Icon: TrendingUp },
  { value: "✉", label: "Mail", Icon: Mail },
  { value: "❄", label: "Snowflake", Icon: Snowflake },
  { value: "🌱", label: "Sprout", Icon: Sprout },
  { value: "💎", label: "Gem", Icon: Gem },
  { value: "🌳", label: "Nature", Icon: Sprout },
  { value: "🪲", label: "Activity", Icon: Activity },
  { value: "🦋", label: "Sparkles", Icon: Sparkles },
] as const;

function categoryHeaderName(category: Pick<Category, "label">) {
  return category.label.replace(CATEGORY_TRAILING_EMOJI_PATTERN, "").trim() || category.label;
}

function categoryHeaderEmoji(category: Pick<Category, "label" | "emoji">) {
  const savedEmoji = category.emoji.trim();
  if (savedEmoji) return savedEmoji.replace(/\uFE0F/g, "");
  const labelEmoji = category.label.match(CATEGORY_TRAILING_EMOJI_PATTERN)?.[0]?.trim() ?? "";
  return labelEmoji.replace(/\uFE0F/g, "");
}

function categoryIcon(category: Pick<Category, "label" | "emoji">) {
  const value = categoryHeaderEmoji(category);
  return CATEGORY_EMOJI_ICON_MAP[value] ?? CATEGORY_LUCIDE_ICONS.find((option) => option.value === value)?.Icon ?? Shapes;
}

function categoryAppearance(colour?: string | null) {
  const hex = colour?.startsWith("#") ? normalizeCategoryHex(colour) : null;
  return {
    className: hex ? "" : `${categoryHeaderColourClass(colour)} ${colour === "navy" ? "text-white" : "text-slate-950"}`,
    style: hex ? { backgroundColor: hex, color: categoryHexForeground(hex) } : undefined,
  };
}

function categoryHeaderColourClass(colour?: string | null) {
  return CATEGORY_COLOURS.find((option) => option.id === colour)?.swatch ?? CATEGORY_COLOURS[0].swatch;
}

function CategoryIdentity({ category, compact = false, wrap = false, iconOnly = false }: { category: Category; compact?: boolean; wrap?: boolean; iconOnly?: boolean }) {
  const Icon = categoryIcon(category);
  const appearance = categoryAppearance(category.colour);

  return (
    <span className={`inline-flex min-w-0 items-center ${compact ? "gap-1.5" : "gap-2"}`}>
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full ${compact ? "h-5 w-5" : "h-6 w-6"} ${appearance.className}`}
        style={appearance.style}
        aria-hidden="true"
      >
        <Icon className={`${compact ? "h-3 w-3" : "h-3.5 w-3.5"}`} aria-hidden />
      </span>
      {!iconOnly ? <span className={wrap ? "whitespace-normal break-words text-left [overflow-wrap:anywhere]" : "truncate"}>{categoryHeaderName(category)}</span> : null}
    </span>
  );
}

function plannerEventTone(eventType: CalendarEventType, temporalState: PlannerTemporalState = "future") {
  const temporal = plannerPastSoftening(temporalState);
  const today = temporalState === "today" ? " ring-1 ring-inset ring-slate-900/10" : "";
  if (eventType === "work") return `border-[#5FA9FF]/25 bg-[#5FA9FF]/10 text-[#2D6FAF] ${temporal}${today}`;
  if (eventType === "class") return `border-[#C29EFF]/25 bg-[#C29EFF]/10 text-[#6F4CB8] ${temporal}${today}`;
  if (eventType === "meeting") return `border-[#FCB100]/35 bg-[#FCB100]/12 text-[#9B6900] ${temporal}${today}`;
  if (eventType === "deadline") {
    return `border-[#FE7877]/45 border-l-2 border-l-[#FE7877]/75 bg-[#FE7877]/14 text-[#B33F3E] font-semibold ${temporal}${today}`;
  }
  if (eventType === "milestone") return `border-[#FD925E]/30 bg-[#FD925E]/12 text-[#A94F20] ${temporal}${today}`;
  if (eventType === "personal") return `border-[#88E18E]/30 bg-[#88E18E]/12 text-[#2F7E39] ${temporal}${today}`;
  if (eventType === "travel") return `border-[#04E6F7]/35 bg-[#04E6F7]/12 text-[#067F89] ${temporal}${today}`;
  if (eventType === "date") return `border-[#FC889F]/30 bg-[#FC889F]/12 text-[#AE3E56] ${temporal}${today}`;
  if (eventType === "social") return `border-[#55CDFF]/30 bg-[#55CDFF]/12 text-[#167BA8] ${temporal}${today}`;
  if (eventType === "active") return `border-[#2DCC70]/30 bg-[#2DCC70]/12 text-[#197C45] ${temporal}${today}`;
  return `border-[#8293B9]/30 bg-[#8293B9]/12 text-[#465777] ${temporal}${today}`;
}

function PlannerEventTypeIcon({ eventType }: { eventType: CalendarEventType }) {
  const iconClassName = "h-2.5 w-2.5 text-white";
  const iconProps = { className: iconClassName, strokeWidth: 2.4, "aria-hidden": "true" as const };
  let icon: React.ReactNode;

  if (eventType === "work") icon = <BriefcaseBusiness {...iconProps} />;
  else if (eventType === "class") icon = <GraduationCap {...iconProps} />;
  else if (eventType === "meeting") icon = <Users {...iconProps} />;
  else if (eventType === "deadline") icon = <Flag {...iconProps} />;
  else if (eventType === "milestone") icon = <Diamond {...iconProps} />;
  else if (eventType === "travel") icon = <Plane {...iconProps} />;
  else if (eventType === "date") icon = <Heart {...iconProps} />;
  else if (eventType === "social") icon = <Users {...iconProps} />;
  else if (eventType === "active") icon = <Activity {...iconProps} />;
  else if (eventType === "admin") icon = <FileText {...iconProps} />;
  else icon = <UserRound {...iconProps} />;

  return (
    <span
      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-white"
      style={{ backgroundColor: PLANNER_EVENT_PALETTE[eventType].color }}
      aria-hidden="true"
    >
      {icon}
    </span>
  );
}

function TaskMetaPill({
  children,
  className,
}: {
  children: React.ReactNode;
  className: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-medium leading-none ${className}`}>
      {children}
    </span>
  );
}

function Modal({
  open,
  title,
  children,
  onClose,
  keyboardSafe = false,
  footer,
  ariaLabel,
  softBackdrop = false,
  compact = false,
  hideHeader = false,
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  keyboardSafe?: boolean;
  footer?: React.ReactNode;
  ariaLabel?: string;
  softBackdrop?: boolean;
  compact?: boolean;
  hideHeader?: boolean;
}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [visibleViewport, setVisibleViewport] = useState<{ height: number; top: number } | null>(null);
  useEffect(() => {
    if (!open || !softBackdrop) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const focusable = () => Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]') ?? []);
    focusable()[0]?.focus();
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const items = focusable(), first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", trapFocus);
    return () => { document.removeEventListener("keydown", trapFocus); previousFocus?.focus(); };
  }, [open, softBackdrop]);
  useEffect(() => {
    if (!open || !keyboardSafe || !window.visualViewport || !window.matchMedia("(max-width: 639px)").matches) {
      setVisibleViewport(null);
      return;
    }
    const viewport = window.visualViewport;
    const update = () => setVisibleViewport({ height: viewport.height, top: viewport.offsetTop });
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [open, keyboardSafe]);
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  const taskEditor = ariaLabel === "Edit task" || ariaLabel === "New task";

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center px-4 py-4 ${taskEditor ? "min-w-0" : "overflow-y-auto"}`} style={visibleViewport ? { top: visibleViewport.top, height: visibleViewport.height, bottom: "auto" } : undefined}>
      <div
        className={`absolute inset-0 bg-black/30 ${softBackdrop ? "backdrop-blur-sm" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <div ref={dialogRef} role={ariaLabel ? "dialog" : undefined} aria-modal={ariaLabel ? true : undefined} aria-label={ariaLabel} style={visibleViewport ? { maxHeight: Math.max(100, visibleViewport.height - 32) } : undefined} className={`relative flex ${keyboardSafe ? "max-h-[calc(100dvh-2rem)]" : "max-h-[calc(100vh-2rem)]"} w-full flex-col overflow-hidden border ${compact ? "max-w-[400px] rounded-[28px] border-white/80 bg-white/95 shadow-lg" : "max-w-[560px] rounded-2xl border-slate-200 bg-white shadow-xl"}`}>
        {!hideHeader ? <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="text-sm font-semibold text-slate-900">{title}</div>
          {softBackdrop ? <button type="button" aria-label="Close coffee choices" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" aria-hidden /></button> : null}
        </div> : null}
        <div className={`${footer ? "min-h-0 " : ""}min-w-0 overflow-y-auto ${taskEditor ? "overscroll-contain [touch-action:pan-y_pinch-zoom] px-4" : "px-5"} py-4`}>{children}</div>
        {footer ? <div className={`shrink-0 px-5 py-3 ${compact ? "" : "border-t border-slate-100"}`}>{footer}</div> : null}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      {children}
    </div>
  );
}

function taskTimeLabel(hours: number) {
  const minutes = Math.round(Math.max(0, hours) * 60);
  return `${Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)}h ` : ""}${minutes % 60 || !minutes ? `${minutes % 60}m` : ""}`.trim();
}

function TaskEstimateInputs({ value, onChange }: { value?: number | null; onChange: (value: number | null) => void }) {
  const total = value != null && Number.isFinite(value) && value > 0 ? Math.round(value * 60) : 0;
  return <Field label="Estimated duration">
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2">
      <label className="min-w-0 text-xs text-slate-500">Hours<input aria-label="Estimated hours" type="number" min="0" step="1" value={total ? Math.floor(total / 60) : ""} onChange={(e) => { const h = Number(e.target.value); if (Number.isInteger(h) && h >= 0) onChange(h || total % 60 ? h + (total % 60) / 60 : null); }} className="mt-1 h-9 w-full min-w-0 rounded-xl border border-slate-200 px-2 text-base sm:text-sm" /></label>
      <label className="min-w-0 text-xs text-slate-500">Minutes<input aria-label="Estimated minutes" type="number" min="0" max="59" step="1" value={total ? total % 60 : ""} onChange={(e) => { const m = Number(e.target.value); if (Number.isInteger(m) && m >= 0 && m < 60) onChange(Math.floor(total / 60) || m ? Math.floor(total / 60) + m / 60 : null); }} className="mt-1 h-9 w-full min-w-0 rounded-xl border border-slate-200 px-2 text-base sm:text-sm" /></label>
      <button type="button" onClick={() => onChange(null)} className="self-end px-2 py-2 text-xs text-slate-500">Clear</button>
    </div>
  </Field>;
}

function TaskEditorFields({ task, categories, onChange, logged, checklistReady, disabled }: { task: Partial<Task>; categories: Category[]; onChange: (changes: Partial<Task>) => void; logged: number; checklistReady: boolean; disabled: boolean }) {
  const [property, setProperty] = useState<"category" | "duration" | "activity" | "deadline" | "target" | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const toggle = (id: typeof property) => setProperty(property === id ? null : id);
  const category = categories.find(({ id }) => id === task.courseId);
  const template = category?.editorTemplate ?? defaultCategoryTemplate(category?.label);
  const type = task.commitment?.type ?? "task";
  const ongoing = type === "ongoing";
  const [showMore, setShowMore] = useState(false);
  const fields = fieldsForCommitment(template, type);
  const show = (field: EditorField) => showMore || fields.includes(field);
  const target = weeklyTargetFor(task.commitment, template);
  const appearance = categoryAppearance(category?.colour);
  const CategoryIcon = category ? categoryIcon(category) : Shapes;
  const items = task.checklist ?? [];
  const updateItem = (id: string, changes: Partial<NonNullable<Task["checklist"]>[number]>) =>
    onChange({ checklist: items.map((item) => item.id === id ? { ...item, ...changes } : item) });
  const move = (index: number, direction: number) => {
    const next = [...items];
    [next[index], next[index + direction]] = [next[index + direction], next[index]];
    onChange({ checklist: next });
  };
  const priorities = ["low", "normal", "high"] as const;
  const currentPriority = task.priority ?? "normal";
  const activity = ACTIVITY_TYPES.find(({ id }) => id === task.activityType);
  const todayDate = task.deadlineMode === "vision" ? "" : task.due ?? "";
  const deadlineLabel = todayDate || VISION_HORIZONS.find(({ id }) => task.deadlineMode === "vision" && id === task.visionHorizon)?.label || "Deadline";
  const pill = "relative inline-flex min-h-9 min-w-0 max-w-full items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-600 aria-expanded:bg-slate-200";
  const glyph = "h-3.5 w-3.5 shrink-0";
  const statuses = [
    { id: "to_do", label: "To do", tone: "bg-sky-100 text-sky-900" },
    { id: "in_progress", label: "Doing", tone: "bg-amber-100 text-amber-900" },
    { id: "completed", label: "Done", tone: "bg-emerald-100 text-emerald-900" },
  ] as const;
  const displayStatuses = ongoing ? [
    { id: "in_progress", label: "Active", tone: "bg-sky-100 text-sky-900" },
    { id: "frozen", label: "Paused", tone: "bg-amber-100 text-amber-900" },
    { id: "completed", label: "Finished", tone: "bg-emerald-100 text-emerald-900" },
  ] as const : statuses;
  const displayedStatus = ongoing && task.status === "to_do" ? "in_progress" : task.status;
  return (
    <fieldset disabled={disabled} className="m-0 grid w-full min-w-0 max-w-full grid-cols-[minmax(0,1fr)] gap-3 border-0 p-0">
      <input aria-label="Task name" placeholder="Task name" value={task.title ?? ""} onChange={(event) => onChange({ title: event.target.value })}
        className="h-11 w-full min-w-0 rounded-xl border border-slate-200 px-3 text-base font-semibold" />

      <button type="button" aria-label="Category" aria-expanded={property === "category"} onClick={() => toggle("category")}
        className={`inline-flex min-h-9 min-w-0 max-w-full items-center gap-2 justify-self-start rounded-full px-3 py-1.5 text-left text-xs font-semibold ${appearance.className}`} style={appearance.style}>
        <CategoryIcon className={glyph} aria-hidden />
        <span className="min-w-0 [overflow-wrap:anywhere]">{category ? categoryHeaderName(category) : "Category"}</span>
        <ChevronDown className={glyph} aria-hidden />
      </button>
      {property === "category" ? (
        <div role="group" aria-label="Categories" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1 rounded-xl bg-slate-50 p-1.5">
          {categories.map((option) => (
            <button type="button" key={option.id} aria-pressed={task.courseId === option.id}
              onClick={() => { onChange({ courseId: option.id }); setProperty(null); }}
              className="min-w-0 rounded-lg px-2 py-1.5 text-left text-xs aria-pressed:bg-slate-200">
              <CategoryIdentity category={option} compact wrap />
            </button>
          ))}
        </div>
      ) : null}

      <div role="group" aria-label="Commitment type" className="flex flex-wrap gap-1.5">
        {(["task", "ongoing"] as const).map((value) => (
          <button type="button" key={value} aria-pressed={type === value}
            className={`${pill} aria-pressed:bg-slate-900 aria-pressed:text-white`}
            onClick={() => onChange({ commitment: { ...task.commitment, type: value } })}>
            {value === "task" ? "Task" : "Ongoing activity"}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Status" className="flex min-w-0 flex-wrap gap-1.5">
        {displayStatuses.map(({ id, label, tone }) => (
          <button type="button" key={id} aria-pressed={displayedStatus === id} onClick={() => onChange({ status: id })}
            className={`min-h-9 rounded-full px-3 py-1.5 text-xs font-semibold ${displayedStatus === id ? tone : "bg-slate-100 text-slate-600"}`}>{label}</button>
        ))}
        {!ongoing && task.status === "frozen" ? <span className="self-center text-xs text-slate-500">Frozen</span> : null}
      </div>

      <div role="group" aria-label="Task properties" className="flex min-w-0 flex-wrap gap-1.5">
        {show("deadline") ? <div className="inline-flex min-w-0 max-w-full items-center rounded-full bg-slate-100">
          <label className={`${pill} focus-within:outline focus-within:outline-2 focus-within:outline-slate-600`}>
            <CalendarDays className={glyph} aria-hidden /><span aria-hidden>{deadlineLabel}</span>
            {/* Keep WebKit's native picker out of the flex sizing calculation while retaining its full tap target. */}
            <input type="date" aria-label="Deadline" value={todayDate}
              onChange={(event) => {
                const due = event.target.value;
                onChange({ due: due || null, deadlineMode: due ? "date" : undefined, visionHorizon: null });
              }}
              className="absolute inset-0 m-0 box-border h-full w-full min-w-0 max-w-full appearance-none border-0 p-0 text-base opacity-0" />
          </label>
          <button type="button" aria-label="Deadline options" aria-expanded={property === "deadline"} onClick={() => toggle("deadline")}
            className="grid h-9 w-8 shrink-0 place-items-center rounded-full text-slate-600 aria-expanded:bg-slate-200"><ChevronDown className={glyph} aria-hidden /></button>
        </div> : null}
        {show("priority") ? <button type="button" className={pill} aria-label={`Priority: ${currentPriority}`}
          onClick={() => onChange({ priority: priorities[(priorities.indexOf(currentPriority) + 1) % priorities.length] })}>
          <Flag className={glyph} aria-hidden /><span className="capitalize">{currentPriority}</span>
        </button> : null}
        {show("duration") ? <button type="button" className={pill} aria-label={`Estimated duration: ${task.durationHrs == null ? "not set" : taskTimeLabel(task.durationHrs)}`}
          aria-expanded={property === "duration"} onClick={() => toggle("duration")}>
          <Clock className={glyph} aria-hidden />{task.durationHrs == null ? "Estimate" : taskTimeLabel(task.durationHrs)}
        </button> : null}
        {show("activity") ? <button type="button" className={pill} aria-label={`Activity type: ${activity?.label ?? "not set"}`} aria-expanded={property === "activity"} onClick={() => toggle("activity")}>
          {activity ? <ActivityTypeIcon activityType={activity.id} /> : <Activity className={glyph} aria-hidden />}{activity?.label ?? "Activity"}
        </button> : null}
        {show("difficulty") ? <button type="button" className={pill} aria-label={`Difficulty: ${task.difficulty ?? "not set"}`}
          onClick={() => onChange({ difficulty: Number(DIFFICULTY_FILTERS[(DIFFICULTY_FILTERS.indexOf(String(task.difficulty)) + 1) % DIFFICULTY_FILTERS.length]) })}>
          <Gauge className={glyph} aria-hidden />{task.difficulty == null ? "Difficulty" : `Difficulty ${task.difficulty}`}
        </button> : null}
        {ongoing && show("target") ? <button type="button" className={pill} aria-expanded={property === "target"} onClick={() => toggle("target")}>
          <Target className={glyph} aria-hidden />{target ? `${taskTimeLabel(target)} / week` : "Weekly target"}
        </button> : null}
      </div>
      {ongoing && show("target") && property === "target" ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid min-w-0 gap-1 text-xs text-slate-600">Weekly target (hours)
            <input type="number" min="0" max="168" step="any" key={String(target)} defaultValue={target ?? ""}
              onBlur={(event) => {
                const value = event.target.valueAsNumber;
                if (!event.target.value || validWeeklyTarget(value)) onChange({ commitment: { type, weeklyTarget: event.target.value ? value : null } });
                else event.target.value = target?.toString() ?? "";
              }}
              className="h-9 w-28 min-w-0 rounded-lg border border-slate-200 px-2 text-base" />
          </label>
          <button type="button" className={pill} onClick={() => onChange({ commitment: { type } })}>Use category target</button>
        </div>
      ) : null}
      {show("duration") && property === "duration" ? <TaskEstimateInputs value={task.durationHrs} onChange={(durationHrs) => onChange({ durationHrs })} /> : null}
      {show("deadline") && property === "deadline" ? (
        <div role="group" aria-label="Deadline options" className="flex min-w-0 flex-wrap gap-1.5">
          {VISION_HORIZONS.map(({ id, label }) => (
            <button type="button" key={id} className={`${pill} aria-pressed:bg-slate-800 aria-pressed:text-white`} aria-pressed={task.deadlineMode === "vision" && task.visionHorizon === id}
              onClick={() => { onChange({ due: null, deadlineMode: "vision", visionHorizon: id }); setProperty(null); }}>{label}</button>
          ))}
          <button type="button" className={pill} onClick={() => { onChange({ due: null, deadlineMode: undefined, visionHorizon: null }); setProperty(null); }}>Clear deadline</button>
        </div>
      ) : null}
      {show("activity") && property === "activity" ? (
        <div role="group" aria-label="Activity options" className="flex min-w-0 flex-wrap gap-1.5">
          {ACTIVITY_TYPES.map(({ id, label }) => (
            <button type="button" key={id} className={`${pill} aria-pressed:bg-slate-800 aria-pressed:text-white`} aria-pressed={task.activityType === id}
              onClick={() => { onChange({ activityType: id }); setProperty(null); }}><ActivityTypeIcon activityType={id} />{label}</button>
          ))}
          <button type="button" className={pill} onClick={() => { onChange({ activityType: undefined }); setProperty(null); }}>Clear activity</button>
        </div>
      ) : null}
      {show("logged") ? ongoing ? <p className="text-xs text-slate-600">Logged time · {taskTimeLabel(logged)}</p> : <TaskProgress estimate={task.durationHrs} logged={logged} /> : null}

      <div className="flex min-w-0 flex-wrap gap-1.5">
        {show("notes") ? <button type="button" className={pill} aria-expanded={notesOpen} onClick={() => setNotesOpen(!notesOpen)}><FileText className={glyph} aria-hidden />Notes</button> : null}
        {show("checklist") ? <button type="button" className={pill} aria-expanded={checklistOpen} onClick={() => setChecklistOpen(!checklistOpen)}><ListChecks className={glyph} aria-hidden />Checklist{items.length ? ` · ${items.filter(({ completed }) => completed).length}/${items.length}` : ""}</button> : null}
        <button type="button" className={pill} aria-expanded={showMore} onClick={() => setShowMore(!showMore)}>{showMore ? "Fewer fields" : "More fields"}</button>
      </div>
      {show("notes") && notesOpen ? <textarea aria-label="Notes" value={task.notes ?? ""} onChange={(event) => onChange({ notes: event.target.value })}
        className="min-h-20 w-full min-w-0 max-w-full resize-y rounded-xl border border-slate-200 p-3 text-base" /> : null}
      {show("checklist") && checklistOpen ? (
        <div role="group" aria-label="Checklist items" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5">
          {!checklistReady ? <p className="text-xs text-slate-500">Currently unavailable</p> : null}
          {items.map((item, index) => (
            <div key={item.id} className="grid min-w-0 grid-cols-[1rem_minmax(0,1fr)_1.5rem_1.5rem_1.5rem] items-center gap-1">
              <input aria-label="Complete checklist item" type="checkbox" className="m-0 h-4 w-4" checked={item.completed} disabled={!checklistReady} onChange={(event) => updateItem(item.id, { completed: event.target.checked })} />
              <input aria-label="Checklist item" value={item.text} disabled={!checklistReady} onChange={(event) => updateItem(item.id, { text: event.target.value })} className="h-9 w-full min-w-0 rounded-lg border border-slate-200 px-2 text-base" />
              <button type="button" aria-label="Move up" disabled={!checklistReady || index === 0} onClick={() => move(index, -1)} className="grid h-8 place-items-center disabled:opacity-30"><ArrowUp className={glyph} aria-hidden /></button>
              <button type="button" aria-label="Move down" disabled={!checklistReady || index === items.length - 1} onClick={() => move(index, 1)} className="grid h-8 place-items-center disabled:opacity-30"><ArrowDown className={glyph} aria-hidden /></button>
              <button type="button" aria-label="Delete checklist item" disabled={!checklistReady} onClick={() => onChange({ checklist: items.filter(({ id }) => id !== item.id) })} className="grid h-8 place-items-center text-rose-700"><Trash2 className={glyph} aria-hidden /></button>
            </div>
          ))}
          <button type="button" disabled={!checklistReady} onClick={() => onChange({ checklist: [...items, { id: crypto.randomUUID(), text: "", completed: false }] })}
            className="justify-self-start rounded-full px-2 py-2 text-xs font-medium text-slate-700 disabled:opacity-50">+ Add item</button>
        </div>
      ) : null}
    </fieldset>
  );
}

function LoggerTaskSelector({ tasks, categories, taskId, onChange, disabled, customReady, onCreate }: { tasks: Task[]; categories: Category[]; taskId: string; onChange: (id: string) => void; disabled: boolean; customReady: boolean; onCreate: (title: string, categoryId: string) => Promise<Task | null> }) {
  const selected = tasks.find(task => task.id === taskId);
  const [categoryId, setCategoryId] = useState(selected?.courseId ?? "");
  const [expanded, setExpanded] = useState(!selected);
  const [customOpen, setCustomOpen] = useState(false);
  const [title, setTitle] = useState("");
  useEffect(() => { if (selected) { setCategoryId(selected.courseId); setExpanded(false); } }, [taskId, selected?.courseId]);
  const visibleTasks = tasks.filter(task => task.courseId === categoryId);
  return <fieldset disabled={disabled} className="grid min-w-0 gap-3">
    <Field label="Category"><div className="flex flex-wrap gap-2">{categories.filter(category => (expanded || !categoryId || category.id === categoryId) && (!category.archived || category.id === categoryId || category.id === selected?.courseId)).map(category => <button key={category.id} type="button" aria-expanded={categoryId === category.id ? expanded : undefined} aria-pressed={categoryId === category.id} onClick={() => {
      if (categoryId === category.id && !expanded) { setExpanded(true); return; }
      setCategoryId(category.id); setExpanded(false); setCustomOpen(false); setTitle("");
      if (selected?.courseId !== category.id) onChange("");
    }} className={`flex max-w-full items-center gap-1.5 rounded-full border px-3 py-2 text-xs ${categoryId === category.id ? "border-slate-300 bg-slate-100" : "border-slate-100 bg-slate-50"}`}><CategoryIdentity category={category} compact wrap />{categoryId === category.id ? <ChevronRight className={`h-3 w-3 ${expanded ? "rotate-90" : ""}`} aria-hidden /> : null}</button>)}</div></Field>
    {categoryId ? <Field label="Task / project"><div className="grid max-h-52 min-w-0 gap-1.5 overflow-y-auto">
      {visibleTasks.map(task => <button type="button" key={task.id} aria-pressed={taskId === task.id} onClick={() => onChange(task.id)} className={`min-w-0 rounded-lg border px-3 py-2 text-left text-sm whitespace-normal break-words ${taskId === task.id ? "border-slate-900 bg-slate-100 text-slate-900" : "border-slate-100 bg-white text-slate-600"}`}>{task.title}</button>)}
      {!visibleTasks.length ? <p className="py-2 text-xs text-slate-400">{categoryId ? "No tasks available in this category." : "Select a category to choose a task."}</p> : null}
    </div></Field> : null}
    {categoryId ? <div className="grid gap-2">
      <button type="button" disabled={!customReady} onClick={() => setCustomOpen(value => !value)} className="flex min-h-10 w-fit items-center gap-1 text-xs font-medium text-slate-600 disabled:opacity-40"><Plus className="h-3.5 w-3.5" aria-hidden />Add custom task</button>
      {!customReady ? <p className="text-[11px] text-slate-400">Custom tasks unavailable. Check your connection and reopen this form to retry.</p> : null}
      {customOpen ? <div className="flex min-w-0 gap-2"><input aria-label="Custom task name" value={title} onChange={event => setTitle(event.target.value)} maxLength={200} className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-sm" /><button type="button" disabled={!title.trim()} onClick={async () => {
        const task = await onCreate(title.trim(), categoryId);
        if (task) { onChange(task.id); setCustomOpen(false); setTitle(""); }
      }} className="rounded-full bg-slate-900 px-4 text-xs font-medium text-white disabled:opacity-40">Add</button></div> : null}
    </div> : null}
  </fieldset>;
}

function loggerHourlySegments(logs: TimeLog[], day: string, lanePaddingMinutes = 48) {
  const dayMs = Date.parse(`${day}T00:00:00Z`);
  const segments = logs.flatMap(log => {
    if (!isClosedTimeLog(log) || !isTimeLogISODate(log.date)) return [];
    const startMinute = timeLogTimeToMinutes(log.startTime), endMinute = timeLogTimeToMinutes(log.endTime);
    const endDate = log.endDate || log.date;
    if (startMinute === null || endMinute === null || !isTimeLogISODate(endDate)) return [];
    const start = Date.parse(`${log.date}T00:00:00Z`) + startMinute * 60000;
    const end = Date.parse(`${endDate}T00:00:00Z`) + endMinute * 60000;
    if (end <= start || start >= dayMs + DAY_MS || end <= dayMs) return [];
    const from = Math.max(0, (start - dayMs) / 60000), to = Math.min(1440, (end - dayMs) / 60000);
    return [{ log, from, to, visualEnd: Math.max(to, from + lanePaddingMinutes), lane: 0, lanes: 1 }];
  }).sort((a,b)=>a.from-b.from || a.to-b.to || a.log.id.localeCompare(b.log.id));
  let group: typeof segments = [], ends: number[] = [], groupEnd = -1;
  const finish = () => { group.forEach(segment=>{segment.lanes=ends.length;}); group=[]; ends=[]; };
  for (const segment of segments) {
    if (segment.from >= groupEnd) { finish(); groupEnd=-1; }
    let lane=ends.findIndex(end=>end<=segment.from);
    if (lane<0) lane=ends.length;
    segment.lane=lane; ends[lane]=segment.visualEnd;
    groupEnd=Math.max(groupEnd,segment.visualEnd); group.push(segment);
  }
  finish();
  return segments;
}

function LoggerHourlyCalendar({ days, logs, tasks, categories, today, onEdit }: { days: string[]; logs: TimeLog[]; tasks: Record<string,Task>; categories: Record<string,Category>; today: string; onEdit: (log: TimeLog)=>void }) {
  const [detail, setDetail] = useState<TimeLog | null>(null);
  const [hint, setHint] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(timer); }, []);
  const day = days[0];
  const data = useMemo(() => {
    const segments = loggerHourlySegments(Array.from(new Map(logs.map(log => [log.id, log])).values()), day, 0);
    const histogram = Array.from({length:24}, () => new Map<string, number>());
    const grouped = new Map<string, { hours:number; logs:TimeLog[] }>();
    let total = 0;
    for (const segment of segments) {
      const log = segment.log;
      const working = calculateTimeLogWorkingDuration(log, log.endDate || log.date, log.endTime!);
      const gross = calculateTimeLogDurationHours(log.date, log.startTime!, log.endDate || log.date, log.endTime!);
      const hours = working?.hours ?? log.hours ?? 0;
      const ratio = gross && gross > 0 ? Math.min(1, hours / gross) : 0;
      const dailyHours = (segment.to - segment.from) / 60 * ratio;
      total += dailyHours;
      const group = grouped.get(log.taskId) ?? {hours:0, logs:[]};
      group.hours += dailyHours; group.logs.push(log); grouped.set(log.taskId, group);
      for (let hour=0; hour<24; hour++) histogram[hour].set(log.taskId, (histogram[hour].get(log.taskId) ?? 0) + Math.max(0, Math.min(segment.to,(hour+1)*60)-Math.max(segment.from,hour*60))/60*ratio);
    }
    const legacy = Array.from(new Map(logs.map(log => [log.id, log])).values()).filter(log => log.date === day && isClosedTimeLog(log) && (!log.startTime || !log.endTime));
    for (const log of legacy) {
      const hours = log.hours ?? 0; total += hours;
      const group = grouped.get(log.taskId) ?? {hours:0, logs:[]};
      group.hours += hours; group.logs.push(log); grouped.set(log.taskId,group);
    }
    return {segments, histogram, total, grouped:Array.from(grouped.entries()).sort((a,b)=>b[1].hours-a[1].hours)};
  }, [logs, day]);
  const colourClass = (id: string) => categoryHeaderColourClass(categories[tasks[id]?.courseId]?.colour);
  const taskTitle = (id: string) => tasks[id]?.title ?? "Archived task";
  const describe = (log: TimeLog) => `${taskTitle(log.taskId)} · ${categories[tasks[log.taskId]?.courseId]?.label ?? "Archived category"} · ${log.startTime ?? ""}–${log.endTime ?? ""} · ${formatLoggedTime(calculateTimeLogWorkingDuration(log,log.endDate||log.date,log.endTime||"")?.hours ?? log.hours ?? 0)}`;
  const first = Math.min(7, ...data.segments.map(s=>Math.floor(s.from/60)));
  const last = Math.max(23, ...data.segments.map(s=>Math.ceil(s.to/60)));
  const scale = 56, height = (last-first)*scale;
  const minute = now.getHours()*60+now.getMinutes();
  return <section className="order-2 mt-3 grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
    <div className="min-w-0 rounded-2xl border border-slate-100 bg-white p-3 sm:p-5">
      <div className="relative grid grid-cols-[44px_minmax(0,1fr)]" style={{height:height+16}}>
        <div className="relative">{Array.from({length:last-first+1},(_,i)=><span key={i} className="absolute right-2 text-[11px] tabular-nums text-slate-400" style={{top:i*scale}}>{String(first+i).padStart(2,"0")}:00</span>)}</div>
        <div className="relative">
          {Array.from({length:last-first+1},(_,i)=><div key={i} className="absolute inset-x-0 border-t border-slate-100" style={{top:i*scale+8}} />)}
          {data.segments.map(segment=>{
            const task=tasks[segment.log.taskId], category=task?categories[task.courseId]:null, tone=loggerCategoryTone(category?.colour);
            const working=calculateTimeLogWorkingDuration(segment.log,segment.log.endDate||segment.log.date,segment.log.endTime!);
            const duration=working?.hours ?? segment.log.hours ?? 0;
            return <button key={segment.log.id} type="button" onClick={()=>setDetail(segment.log)} onMouseEnter={()=>setHint(describe(segment.log))} onMouseLeave={()=>setHint("")} onFocus={()=>setHint(describe(segment.log))} onBlur={()=>setHint("")} title={`${task?.title ?? "Archived task"} · ${segment.log.startTime}–${segment.log.endTime} · ${formatLoggedTime(duration)}`} className={`absolute z-10 overflow-hidden rounded-xl border p-2 text-left ${tone.bg} ${tone.border}`} style={{top:(segment.from/60-first)*scale+8,height:Math.max(20,(segment.to-segment.from)/60*scale),left:`calc(${segment.lane/segment.lanes*100}% + 2px)`,width:`calc(${100/segment.lanes}% - 4px)`}}>
              <span className="block truncate text-xs font-semibold text-slate-900">{task?.title ?? "Archived task"}</span>
            </button>;
          })}
          {day===today && localDateISO(now)===day && minute>=first*60 && minute<=last*60 ? <div className="pointer-events-none absolute inset-x-0 z-20 border-t border-red-400" style={{top:(minute/60-first)*scale+8}}><span className="absolute -left-11 -top-2 rounded-full bg-red-400 px-1 text-[10px] text-white">{localTimeInput(now)}</span><span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-red-400" /></div>:null}
          {!data.grouped.length ? <div className="absolute inset-x-2 top-12 text-center text-xs text-slate-400">No sessions logged for this day.</div>:null}
        </div>
      </div>
    </div>
    <aside className="min-w-0 space-y-5">
      <div className="rounded-2xl border border-slate-100 bg-white p-5">
        <div className="relative mx-auto h-36 w-36">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-label="Working time by task">
            <circle cx="50" cy="50" r="40" fill="none" stroke="#f1f5f9" strokeWidth="12" />
            {data.grouped.map(([id,group],index)=>{
              const fraction=data.total ? group.hours/data.total : 0;
              const offset=data.grouped.slice(0,index).reduce((sum,[,g])=>sum+g.hours,0)/Math.max(data.total,0.001);
              const label=`${taskTitle(id)} · ${formatLoggedTime(group.hours)} · ${Math.round(fraction*100)}%`;
              return <circle key={id} cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="12" pathLength="100" strokeDasharray={`${fraction*100} ${100-fraction*100}`} strokeDashoffset={-offset*100} className={colourClass(id).replace("bg-","text-")} tabIndex={0} role="button" aria-label={label} onMouseEnter={()=>setHint(label)} onMouseLeave={()=>setHint("")} onFocus={()=>setHint(label)} onClick={()=>setHint(label)}><title>{label}</title></circle>;
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-lg font-semibold tabular-nums text-slate-900">{formatLoggedTime(data.total)}</div>
        </div>
        <div className="mt-6 flex h-20 items-end gap-1" aria-label="Hourly working time; pauses allocated proportionally">
          {data.histogram.map((values,hour)=><div key={hour} className="flex h-full min-w-0 flex-1 flex-col justify-end">
            {Array.from(values).filter(([,hours])=>hours>0).map(([id,hours])=>{
              const label=`${String(hour).padStart(2,"0")}:00 · ${taskTitle(id)} · ${formatLoggedTime(hours)}`;
              return <button key={id} type="button" aria-label={label} title={label} onMouseEnter={()=>setHint(label)} onMouseLeave={()=>setHint("")} onFocus={()=>setHint(label)} onClick={()=>setHint(label)} className={`w-full shrink-0 ${colourClass(id)}`} style={{height:`${hours/Math.max(1,...data.histogram.map(v=>Array.from(v.values()).reduce((a,b)=>a+b,0)))*100}%`}} />;
            })}
          </div>)}
        </div>
        <div className="mt-2 flex justify-between text-[10px] text-slate-400"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
        {hint ? <div role="status" className="mt-3 rounded-lg border border-slate-100 bg-white p-2 text-xs text-slate-600">{hint}</div>:null}
      </div>
      <div className="rounded-2xl border border-slate-100 bg-white p-5"><h3 className="mb-3 text-sm font-semibold text-slate-900">Tasks ({data.grouped.length})</h3>
        <div className="divide-y divide-slate-100">{data.grouped.map(([id,group])=>{
          const task=tasks[id],category=task?categories[task.courseId]:null;
          return <div key={id}><button type="button" aria-expanded={expanded===id} onClick={()=>setExpanded(expanded===id?null:id)} className="flex w-full min-w-0 items-center gap-2 py-3 text-left"><span className={`h-2.5 w-2.5 shrink-0 rounded-full ${colourClass(id)}`} /><span className="min-w-0 flex-1 truncate text-xs font-medium">{task?.title??"Archived task"}</span><span className="shrink-0 text-xs tabular-nums text-slate-500">{formatLoggedTime(group.hours)}</span></button>{expanded===id?<div className="space-y-1 pb-3">{group.logs.map(log=><button key={log.id} type="button" onClick={()=>onEdit(log)} className="block w-full rounded-lg bg-slate-50 px-2 py-2 text-left text-xs text-slate-500">{log.startTime && log.endTime ? `${log.startTime}–${log.endTime}`:"Duration-only session"} · {formatLoggedTime(log.hours??0)}</button>)}</div>:null}</div>;
        })}</div>
        {!data.grouped.length?<p className="text-xs text-slate-400">No tasks logged.</p>:null}
      </div>
    </aside>
    {detail ? <div className="fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-4" role="dialog" aria-label="Session details"><p className="text-sm text-slate-700">{describe(detail)}</p><div className="mt-3 flex gap-2"><button type="button" onClick={()=>{onEdit(detail);setDetail(null);}} className="rounded-lg bg-slate-900 px-3 py-2 text-xs text-white">Edit session</button><button type="button" onClick={()=>setDetail(null)} className="px-3 py-2 text-xs text-slate-500">Close</button></div></div>:null}
  </section>;
}

function LoggerWeeklyTimeline({ days, logs, tasks, categories, today, onEdit }: { days: string[]; logs: TimeLog[]; tasks: Record<string,Task>; categories: Record<string,Category>; today: string; onEdit: (log: TimeLog)=>void }) {
  const scroll = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(960);
  const weekKey = days.join(",");
  useEffect(() => {
    if (!scroll.current) return;
    const update = () => setWidth(Math.max(960, (scroll.current!.clientWidth - 72) * 24 / 18));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(scroll.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => { if (scroll.current) scroll.current.scrollLeft = width * 6 / 24; }, [weekKey, width]);
  return <section className="order-2 mt-3 min-w-0 bg-white pt-3">
    <div ref={scroll} className="max-w-full overflow-x-auto overscroll-x-contain" tabIndex={0} aria-label="Weekly work timeline; scroll horizontally for all 24 hours">
      <div style={{width:width+104,paddingInline:16}}>
        <div className="flex border-b border-slate-100">
          <div className="sticky left-0 z-20 w-[72px] shrink-0 bg-white" />
          <div className="relative h-7" style={{width}}>{Array.from({length:25},(_,hour)=><span key={hour} className="absolute text-[10px] tabular-nums text-slate-400" style={{left:hour/24*width,transform:hour===24?"translateX(-100%)":undefined}}>{String(hour).padStart(2,"0")}:00</span>)}</div>
        </div>
        {days.map(day=>{
          const segments=loggerHourlySegments(logs,day,0);
          const laneCount=Math.max(1,...segments.map(segment=>segment.lane+1));
          const height=Math.max(48,laneCount*34+12);
          return <div key={day} className="flex border-b border-slate-100" style={{height}}>
            <div className={`sticky left-0 z-20 flex w-[72px] shrink-0 flex-col justify-center border-r border-slate-100 bg-white px-2 text-xs ${day===today?"font-semibold text-slate-950":"text-slate-500"}`}><span>{formatLoggerWeekday(day)}</span><span className={`mt-1 w-fit text-[10px] tabular-nums ${day===today?"rounded-full bg-slate-900 px-1.5 py-0.5 text-white":"text-slate-400"}`}>{day.slice(8)} / {day.slice(5,7)}</span></div>
            <div className="relative bg-white" style={{width,height,backgroundImage:`repeating-linear-gradient(to right, #e9edf2 0, #e9edf2 1px, transparent 1px, transparent ${width/8}px), repeating-linear-gradient(to right, #f6f7f9 0, #f6f7f9 1px, transparent 1px, transparent ${width/24}px)`}}>
              {segments.map(segment=>{
                const task=tasks[segment.log.taskId],category=task?categories[task.courseId]:null,tone=loggerCategoryTone(category?.colour);
                const barWidth=(segment.to-segment.from)/1440*width;
                const label=`${task?.title ?? "Unlinked / archived task"} · ${segment.log.date} ${segment.log.startTime}–${segment.log.endDate || segment.log.date} ${segment.log.endTime} · ${formatLoggedTime(segment.log.hours ?? 0)}`;
                return <button key={segment.log.id} type="button" title={label} aria-label={label} onClick={()=>onEdit(segment.log)} className={`absolute overflow-hidden rounded-full border bg-white text-left focus:z-10 focus:outline focus:outline-2 focus:outline-slate-600 ${tone.border}`} style={{left:segment.from/1440*width,top:6+segment.lane*34,width:barWidth,height:28}}><span className={`pointer-events-none absolute inset-0 opacity-35 ${tone.accent}`} aria-hidden="true" />{barWidth>=72?<span className="relative flex min-w-0 items-center gap-1.5 px-2.5 text-[11px] font-medium text-slate-900">{category && barWidth>=96 ? <span className="shrink-0"><CategoryIdentity category={category} compact iconOnly /></span> : null}<span className="min-w-0 truncate">{task?.title ?? "Unlinked / archived task"}</span></span>:null}</button>;
              })}
            </div>
          </div>;
        })}
      </div>
    </div>
  </section>;
}

function AttentionWeightsPopover({ weights, onChange }: { weights: AttentionWeights; onChange: (weights: AttentionWeights) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape, true);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape, true); };
  }, [open]);
  return <div ref={root} className="relative" onBlur={event=>{if (!event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false);}}>
    <button ref={trigger} type="button" title="Attention weights" aria-label="Attention weights" aria-expanded={open} onClick={()=>setOpen(value=>!value)} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"><SlidersHorizontal className="h-4 w-4" /></button>
    {open ? <div role="group" aria-label="Attention weights" className="absolute right-0 top-full z-40 mt-1 grid w-60 max-w-[calc(100vw-2rem)] gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 shadow-lg">
      {(["time","priority","duration"] as const).map(key=><label key={key} className="grid gap-1"><span className="flex justify-between capitalize">{key}<span className="tabular-nums">{weights[key]}%</span></span><input type="range" aria-label={`${key} weight`} min="0" max="100" value={weights[key]} onChange={event=>onChange(redistributeAttentionWeight(weights,key,Number(event.target.value)))} /></label>)}
      <button type="button" onClick={()=>onChange({...DEFAULT_ATTENTION_WEIGHTS})} className="justify-self-end text-slate-400">Reset</button>
    </div> : null}
  </div>;
}

function TaskProgress({ estimate, logged }: { estimate?: number | null; logged: number }) {
  const valid = typeof estimate === "number" && Number.isFinite(estimate) && estimate > 0;
  const percent = valid ? logged / estimate * 100 : 0;
  return <div className="mt-2 min-w-0 text-[11px] font-normal text-slate-500">
    <div className="flex flex-wrap justify-between gap-x-3"><span>{taskTimeLabel(logged)} logged · {valid ? `${taskTimeLabel(estimate)} estimated` : "No estimate"}</span>{valid ? <span>{Number(percent.toFixed(1))}%</span> : null}</div>
    {valid ? <><div className="my-1 h-1 overflow-hidden rounded bg-slate-100"><div className={logged > estimate ? "h-full bg-amber-500" : "h-full bg-slate-500"} style={{ width: `${Math.min(100, percent)}%` }} /></div><span>{logged > estimate ? `Over estimate by ${taskTimeLabel(logged - estimate)}` : `${taskTimeLabel(Math.max(0, estimate - logged))} remaining`}</span></> : null}
  </div>;
}

type PushSubscriptionStatus =
  | "checking"
  | "not_supported"
  | "permission_required"
  | "ready"
  | "subscribed"
  | "error";

function vapidPublicKeyToUint8Array(publicKey: string) {
  const padding = "=".repeat((4 - (publicKey.length % 4)) % 4);
  const base64 = (publicKey + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const output = new Uint8Array(rawData.length);
  for (let index = 0; index < rawData.length; index += 1) {
    output[index] = rawData.charCodeAt(index);
  }
  return output;
}

type ReminderTimingKind = "timed_event" | "all_day_event" | "task_due_date" | "no_due_date";

function reminderOffsetLabel(amount: number, unit: ReminderOffsetUnit) {
  const unitLabel = amount === 1 ? unit.replace(/s$/, "") : unit;
  return `${amount} ${unitLabel} before`;
}

function reminderPreferenceLabel(preference: ReminderPreference | null | undefined, kind: ReminderTimingKind) {
  if (!preference || preference.reminderMode === "default") {
    if (kind === "timed_event") return "Default: 1 hour before";
    if (kind === "task_due_date") return "Default: 1 day before";
    if (kind === "no_due_date") return "Default: no fixed due date";
    return "Default: off for all-day events";
  }

  if (preference.reminderMode === "off") return "Off";
  if (preference.reminderMode === "at_start") return "At start time";
  if (preference.reminderMode === "offset" && preference.offsetAmount && preference.offsetUnit) {
    return reminderOffsetLabel(preference.offsetAmount, preference.offsetUnit);
  }

  return "Custom reminder";
}

function reminderPresetValue(preference: ReminderPreference | null | undefined) {
  if (!preference || preference.reminderMode === "default") return "default";
  if (preference.reminderMode === "off") return "off";
  if (preference.reminderMode === "at_start") return "at_start";
  if (preference.reminderMode === "offset") {
    const key = `${preference.offsetAmount}:${preference.offsetUnit}`;
    if (["5:minutes", "10:minutes", "30:minutes", "1:hours", "1:days"].includes(key)) return key;
    return "custom";
  }
  return "default";
}

function ReminderPreferenceControl({
  sourceType,
  sourceId,
  kind,
  preference,
  loading,
  saving,
  error,
  onSave,
  onReset,
}: {
  sourceType: ReminderSourceType;
  sourceId: string;
  kind: ReminderTimingKind;
  preference: ReminderPreference | null | undefined;
  loading: boolean;
  saving: boolean;
  error: string | null;
  onSave: (input: {
    sourceType: ReminderSourceType;
    sourceId: string;
    reminderMode: ReminderMode;
    offsetAmount?: number | null;
    offsetUnit?: ReminderOffsetUnit | null;
  }) => void;
  onReset: (sourceType: ReminderSourceType, sourceId: string) => void;
}) {
  const [customAmount, setCustomAmount] = useState("1");
  const [customUnit, setCustomUnit] = useState<ReminderOffsetUnit>(kind === "task_due_date" ? "days" : "minutes");
  const selectedValue = reminderPresetValue(preference);
  const dayOnly = kind === "task_due_date" || kind === "all_day_event" || kind === "no_due_date";

  useEffect(() => {
    if (preference?.reminderMode === "offset" && preference.offsetAmount && preference.offsetUnit) {
      setCustomAmount(String(preference.offsetAmount));
      setCustomUnit(preference.offsetUnit);
    } else if (dayOnly) {
      setCustomUnit("days");
    }
  }, [dayOnly, preference]);

  const saveOffset = (amount: number, unit: ReminderOffsetUnit) =>
    onSave({ sourceType, sourceId, reminderMode: "offset", offsetAmount: amount, offsetUnit: unit });

  return (
    <Field label="Remind me">
      <div className="grid gap-2 rounded-2xl border border-slate-100 bg-slate-50/60 p-2">
        <select
          value={selectedValue}
          disabled={loading || saving}
          onChange={(event) => {
            const value = event.target.value;
            if (value === "default") onReset(sourceType, sourceId);
            else if (value === "off") onSave({ sourceType, sourceId, reminderMode: "off" });
            else if (value === "at_start") onSave({ sourceType, sourceId, reminderMode: "at_start" });
            else if (value === "5:minutes") saveOffset(5, "minutes");
            else if (value === "10:minutes") saveOffset(10, "minutes");
            else if (value === "30:minutes") saveOffset(30, "minutes");
            else if (value === "1:hours") saveOffset(1, "hours");
            else if (value === "1:days") saveOffset(1, "days");
          }}
          className="h-9 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:ring-2 focus:ring-slate-200 disabled:opacity-60"
        >
          <option value="default">Use default</option>
          {!dayOnly ? <option value="at_start">At start time</option> : null}
          {!dayOnly ? <option value="5:minutes">5 minutes before</option> : null}
          {!dayOnly ? <option value="10:minutes">10 minutes before</option> : null}
          {!dayOnly ? <option value="30:minutes">30 minutes before</option> : null}
          {!dayOnly ? <option value="1:hours">1 hour before</option> : null}
          <option value="1:days">1 day before</option>
          <option value="custom">Custom...</option>
          <option value="off">Off</option>
        </select>

        {selectedValue === "custom" ? (
          <div className="grid grid-cols-[1fr_1.2fr_auto] gap-2">
            <input
              type="number"
              min="1"
              value={customAmount}
              onChange={(event) => setCustomAmount(event.target.value)}
              disabled={saving}
              className="h-9 min-w-0 rounded-[14px] border border-slate-200 bg-white px-3 text-xs outline-none focus:ring-2 focus:ring-slate-200"
            />
            <select
              value={customUnit}
              onChange={(event) => setCustomUnit(event.target.value as ReminderOffsetUnit)}
              disabled={saving || dayOnly}
              className="h-9 min-w-0 rounded-[14px] border border-slate-200 bg-white px-3 text-xs outline-none focus:ring-2 focus:ring-slate-200 disabled:opacity-60"
            >
              {!dayOnly ? <option value="minutes">minutes</option> : null}
              {!dayOnly ? <option value="hours">hours</option> : null}
              <option value="days">days</option>
            </select>
            <button
              type="button"
              disabled={saving || !Number.isInteger(Number(customAmount)) || Number(customAmount) <= 0}
              onClick={() => saveOffset(Number(customAmount), customUnit)}
              className="rounded-full bg-slate-900 px-3 text-xs font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              Save
            </button>
          </div>
        ) : null}

        <div className="text-[11px] text-slate-500">
          {loading ? "Loading reminder..." : saving ? "Saving..." : `Effective: ${reminderPreferenceLabel(preference, kind)}`}
        </div>
        {error ? <div className="text-[11px] text-rose-600">{error}</div> : null}
      </div>
    </Field>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-t border-slate-100 pt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
      {children}
    </div>
  );
}

function DeadlineField({
  due,
  deadlineMode,
  visionHorizon,
  onDateChange,
  onVisionChange,
}: {
  due?: string | null;
  deadlineMode?: DeadlineMode;
  visionHorizon?: VisionHorizon | null;
  onDateChange: (due: string) => void;
  onVisionChange: (horizon: VisionHorizon) => void;
}) {
  return (
    <Field label="Deadline">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.4fr)] sm:items-center">
        <input
          type="date"
          value={deadlineMode === "date" ? due ?? "" : ""}
          onChange={(e) => onDateChange(e.target.value)}
          className="h-10 w-full min-w-0 max-w-full rounded-[16px] border border-slate-200 bg-white px-3 text-base sm:text-sm outline-none focus:ring-2 focus:ring-slate-200"
        />
        <div className="hidden text-xs text-slate-300 sm:block">or</div>
        <div className="grid grid-cols-3 gap-2">
          {VISION_HORIZONS.map((option) => {
            const selected = deadlineMode === "vision" && visionHorizon === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onVisionChange(option.id)}
                className={`min-h-10 min-w-0 rounded-full border px-1 text-xs font-medium transition-colors ${
                  selected
                    ? "border-slate-200 bg-slate-100 text-slate-800"
                    : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    </Field>
  );
}

function ActivityTypeField({
  value,
  onChange,
}: {
  value?: ActivityType;
  onChange: (value: ActivityType | undefined) => void;
}) {
  return (
    <Field label="Activity type">
      <div className="grid gap-2 sm:grid-cols-3">
        {ACTIVITY_TYPES.map((option) => {
          const selected = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onChange(selected ? undefined : option.id)}
              className={`h-10 rounded-full border px-3 text-xs font-medium transition-colors ${
                selected
                  ? "border-slate-200 bg-slate-100 text-slate-800"
                  : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
              }`}
            >
              <span className="inline-flex items-center justify-center gap-1.5">
                <ActivityTypeIcon activityType={option.id} />
                <span>{option.label}</span>
              </span>
            </button>
          );
        })}
      </div>
    </Field>
  );
}

function inferredEffortLevel(durationHrs?: number | null): EffortLevel | null {
  if (durationHrs == null || !Number.isFinite(durationHrs)) return null;
  if (durationHrs <= 1) return "quick";
  if (durationHrs <= 4) return "moderate";
  return "extensive";
}

function taskDisplayEffortLevel(task: Task): EffortLevel | null {
  return task.effortLevel ?? inferredEffortLevel(task.durationHrs);
}

function effortLabel(value?: EffortLevel | null) {
  return EFFORT_LEVELS.find((option) => option.id === value)?.label ?? "—";
}

function effortRank(value?: EffortLevel | null) {
  if (value === "quick") return 0;
  if (value === "moderate") return 1;
  if (value === "extensive") return 2;
  return 999999;
}

function EffortLevelField({
  value,
  suggestedValue,
  onChange,
}: {
  value?: EffortLevel | null;
  suggestedValue?: EffortLevel | null;
  onChange: (value: EffortLevel) => void;
}) {
  const displayedValue = value ?? suggestedValue ?? null;

  return (
    <Field label="Effort">
      <IconSelectBox<EffortLevel>
        value={displayedValue}
        onChange={onChange}
        options={EFFORT_LEVELS}
        renderIcon={(effortLevel) => <EffortIcon effortLevel={effortLevel} />}
      />
    </Field>
  );
}

function IconSelectBox<T extends string>({
  value,
  onChange,
  options,
  renderIcon,
}: {
  value?: T | null;
  onChange: (v: T) => void;
  options: { id: T; label: string }[];
  renderIcon: (value: T) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const selected = options.find((option) => option.id === value) ?? null;

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="flex h-10 w-full items-center gap-2 rounded-[16px] border border-slate-200 bg-white px-3 text-left text-sm text-slate-700 outline-none transition-colors hover:bg-slate-50 focus:ring-2 focus:ring-slate-200"
      >
        {selected ? <span className="shrink-0 text-slate-400">{renderIcon(selected.id)}</span> : null}
        <span className="min-w-0 truncate">{selected?.label ?? "—"}</span>
      </button>
      {open ? (
        <div className="absolute left-0 top-full z-[1000] mt-1 w-full min-w-[132px] overflow-hidden rounded-[16px] border border-slate-200 bg-white py-1 text-sm shadow-xl ring-1 ring-slate-900/5">
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                onChange(option.id);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2 bg-white px-3 py-2 text-left transition-colors hover:bg-slate-50 ${
                option.id === value ? "text-slate-900" : "text-slate-600"
              }`}
            >
              <span className="shrink-0 text-slate-400">{renderIcon(option.id)}</span>
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function SelectBox<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { id: T; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
    >
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/* ----------------------------- Main ----------------------------- */

export default function MinimalTaskTracker() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [medicationEntries, setMedicationEntries] = useState<MedicationEntry[]>([]);
  const [alcoholEntries, setAlcoholEntries] = useState<AlcoholEntry[]>([]);
  const [alcoholEntriesLoading, setAlcoholEntriesLoading] = useState(!isDemoMode);
  const [alcoholEntriesCovered, setAlcoholEntriesCovered] = useState(isDemoMode);
  const [medicationTrackerLoad, setMedicationTrackerLoad] = useState<"loading" | "ready" | "unavailable">(isDemoMode ? "ready" : "loading");
  const [alcoholBreakdownDate, setAlcoholBreakdownDate] = useState<string | null>(null);
  const [trackerSignal, setTrackerSignal] = useState<TrackerSignal>("caffeine");
  const [hasMounted, setHasMounted] = useState(false);
  const [timeLogsLoaded, setTimeLogsLoaded] = useState(false);
  const [tasksLoaded, setTasksLoaded] = useState(false);
  const taskStoreRef = useRef<TaskStore | null>(null);
  const hasLoadedFromStore = useRef(false);
  const remoteLoadTrustedForDeleteRef = useRef(false);
  const allowNextEmptySaveRef = useRef(false);
  const allowNextDestructiveSaveRef = useRef(false);
  const deletedTaskIdsRef = useRef<string[]>([]);
  const skipNextTaskSaveRef = useRef(false);
  const skipNextTimeLogSaveRef = useRef(false);
  const timeLogsRef = useRef(timeLogs);
  const [mode, setMode] = useState<ViewMode>("board");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarPreferenceLoaded, setSidebarPreferenceLoaded] = useState(false);
  const [plannerView, setPlannerView] = useState<PlannerView>("week");
  const [plannerAnchorDate, setPlannerAnchorDate] = useState<string>("");
  const [plannerMobileSelectedDate, setPlannerMobileSelectedDate] = useState<string>("");
  const [plannerMobileMonthSelectedDate, setPlannerMobileMonthSelectedDate] = useState<string | null>(null);
  const [plannerEventModalOpen, setPlannerEventModalOpen] = useState(false);
  const [plannerEventModalMode, setPlannerEventModalMode] = useState<PlannerEventModalMode>("create");
  const [plannerEventDraft, setPlannerEventDraft] = useState<PlannerEventDraft | null>(null);
  const [plannerEventMoreDetailsOpen, setPlannerEventMoreDetailsOpen] = useState(false);
  const [plannerEventTypeChooserOpen, setPlannerEventTypeChooserOpen] = useState(false);
  const [plannerEventSaving, setPlannerEventSaving] = useState(false);
  const [plannerEventError, setPlannerEventError] = useState<string | null>(null);
  const [plannerInteraction, setPlannerInteraction] = useState<PlannerWeekInteraction | null>(null);
  const [plannerWorkActionSavingId, setPlannerWorkActionSavingId] = useState<string | null>(null);
  const [plannerLogSourceEventId, setPlannerLogSourceEventId] = useState<string | null>(null);
  const [smartImportOpen, setSmartImportOpen] = useState(false);
  const [smartImportRaw, setSmartImportRaw] = useState("");
  const [smartImportProposals, setSmartImportProposals] = useState<SmartImportProposal[]>([]);
  const [smartImportSaving, setSmartImportSaving] = useState(false);
  const [smartImportMessage, setSmartImportMessage] = useState<string | null>(null);
  const [googleCalendarConnectionMessage, setGoogleCalendarConnectionMessage] = useState<string | null>(null);
  const [googleCalendarConnections, setGoogleCalendarConnections] = useState<GoogleCalendarConnectionSummary[]>([]);
  const [googleCalendars, setGoogleCalendars] = useState<GoogleCalendarSummary[]>([]);
  const [googleCalendarEvents, setGoogleCalendarEvents] = useState<GoogleCalendarEvent[]>([]);
  const [googleCalendarManagerOpen, setGoogleCalendarManagerOpen] = useState(false);
  const [googleCalendarSaving, setGoogleCalendarSaving] = useState(false);
  const [googleCalendarSyncing, setGoogleCalendarSyncing] = useState(false);
  const [googleEventDetail, setGoogleEventDetail] = useState<GoogleCalendarEvent | null>(null);
  const [reminderPreferences, setReminderPreferences] = useState<Record<string, ReminderPreference | null>>({});
  const [reminderLoadingKeys, setReminderLoadingKeys] = useState<string[]>([]);
  const [reminderSavingKey, setReminderSavingKey] = useState<string | null>(null);
  const [reminderErrorByKey, setReminderErrorByKey] = useState<Record<string, string | null>>({});
  const [medsView, setMedsView] = useState<MedsView>("today");
  const [medsDetailsOpen, setMedsDetailsOpen] = useState(false);
  const [medsEntryLauncherOpen, setMedsEntryLauncherOpen] = useState(false);
  const [medsModalMode, setMedsModalMode] = useState<MedicationModalMode | null>(null);
  const [medsSaving, setMedsSaving] = useState(false);
  const [medsError, setMedsError] = useState<string | null>(null);
  const [editingMedicationEntry, setEditingMedicationEntry] = useState<MedicationEntry | null>(null);
  const [medsDeleteConfirm, setMedsDeleteConfirm] = useState(false);
  const [doseMedicationKind, setDoseMedicationKind] = useState<MedicationKind>("Vyvanse");
  const [doseCustomMedication, setDoseCustomMedication] = useState("");
  const [doseAmount, setDoseAmount] = useState("");
  const [doseUnit, setDoseUnit] = useState("mg");
  const [doseWhenMode, setDoseWhenMode] = useState<"now" | "manual">("now");
  const [doseDate, setDoseDate] = useState("");
  const [doseTime, setDoseTime] = useState("");
  const [feelingDefinitions, setFeelingDefinitions] = useState<FeelingDefinition[]>(DEFAULT_FEELING_DEFINITIONS);
  const [feelingDefinitionsEntryId, setFeelingDefinitionsEntryId] = useState<string | null>(null);
  const [selectedFeelingLogs, setSelectedFeelingLogs] = useState<Record<string, SelectedFeelingLog>>({});
  const [feelingManageOpen, setFeelingManageOpen] = useState(false);
  const [customFeelingOpen, setCustomFeelingOpen] = useState(false);
  const [newFeelingName, setNewFeelingName] = useState("");
  const [newFeelingIcon, setNewFeelingIcon] = useState<FeelingIconKey>("smile");
  const [newFeelingValence, setNewFeelingValence] = useState<FeelingValenceStable>("good");
  const [newFeelingCategory, setNewFeelingCategory] = useState<FeelingCategory>("state");
  const [feelingWhenMode, setFeelingWhenMode] = useState<"now" | "manual">("now");
  const [feelingDate, setFeelingDate] = useState("");
  const [feelingTime, setFeelingTime] = useState("");
  const [medsHistoryFilter, setMedsHistoryFilter] = useState<"all" | "Vyvanse" | "Prozac" | "Coffee" | "Creatine" | "alcohol" | "feelings">("all");
  const [medsTodayMode, setMedsTodayMode] = useState<"day" | "night">("day");
  const [signalsMobile, setSignalsMobile] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 639px)");
    const update = () => setSignalsMobile(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const signalsDayView = signalsMobile || medsTodayMode === "day";
  const visibleHistoryFilter = medsHistoryFilter;
  const [medsLevelRange, setMedsLevelRange] = useState<MedsLevelRange>("24h");
  const [medsRangeOffset, setMedsRangeOffset] = useState(0);
  const [mobileSignalGraph, setMobileSignalGraph] = useState<"vyvanse" | "caffeine">("vyvanse");
  const [signalAssumptions, setSignalAssumptions] = useState<SignalEstimateAssumptions>(EMPTY_SIGNAL_ASSUMPTIONS);
  const [signalMetricNowMs, setSignalMetricNowMs] = useState(0);
  useEffect(() => {
    if (mode !== "meds" || medsView !== "today") return;
    const refresh = () => setSignalMetricNowMs(Date.now());
    const visible = () => { if (document.visibilityState === "visible") refresh(); };
    refresh();
    const interval = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", visible);
    return () => { window.clearInterval(interval); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", visible); };
  }, [mode, medsView, signalsMobile]);
  useEffect(() => {
    try {
      const stored = localStorage.getItem(SIGNAL_ASSUMPTIONS_KEY);
      const normalized = stored ? normalizeSignalAssumptions(JSON.parse(stored)) : null;
      if (normalized) setSignalAssumptions(normalized);
    } catch { /* Optional personal estimates must never block logging. */ }
  }, []);
  function saveSignalAssumptions(next: SignalEstimateAssumptions) {
    try { localStorage.setItem(SIGNAL_ASSUMPTIONS_KEY, JSON.stringify(next)); setSignalAssumptions(next); return true; }
    catch { return false; }
  }
  const [caffeineDrinkId, setCaffeineDrinkId] = useState<CaffeineDrinkId>("iced_latte");
  const [caffeineQuantity, setCaffeineQuantity] = useState("1");
  const [caffeinePresetChanged, setCaffeinePresetChanged] = useState(false);
  const caffeinePreset = SELECTABLE_CAFFEINE_DRINKS.find((drink) => drink.id === caffeineDrinkId);
  const [caffeineMg, setCaffeineMg] = useState("120");
  const [caffeineWhenMode, setCaffeineWhenMode] = useState<"now" | "manual">("now");
  const [caffeineDate, setCaffeineDate] = useState("");
  const [caffeineTime, setCaffeineTime] = useState("");
  const [caffeineNote, setCaffeineNote] = useState("");
  const [alcoholDraftId, setAlcoholDraftId] = useState<string | null>(null);
  const [editingAlcoholEntry, setEditingAlcoholEntry] = useState<AlcoholEntry | null>(null);
  const [alcoholEstimateEdited, setAlcoholEstimateEdited] = useState(false);
  const [alcoholDrinkType, setAlcoholDrinkType] = useState<string>("Wine");
  const [alcoholQuantity, setAlcoholQuantity] = useState("1");
  const [alcoholServingSizeMl, setAlcoholServingSizeMl] = useState("");
  const [alcoholAbvPercent, setAlcoholAbvPercent] = useState("");
  const [alcoholStartedAt, setAlcoholStartedAt] = useState("");
  const [alcoholEndedAt, setAlcoholEndedAt] = useState("");
  const alcoholQuantityValue = Number(alcoholQuantity);
  const alcoholServingSizeValue = Number(alcoholServingSizeMl);
  const alcoholAbvValue = Number(alcoholAbvPercent);
  const estimatedAlcoholUnits =
    alcoholQuantityValue > 0 && alcoholServingSizeValue > 0 && alcoholAbvValue > 0
      ? (alcoholQuantityValue * alcoholServingSizeValue * alcoholAbvValue) / 1000
      : null;
  const displayedAlcoholUnits =
    editingAlcoholEntry && !alcoholEstimateEdited ? editingAlcoholEntry.alcoholUnits ?? null : estimatedAlcoholUnits;
  const [backupStatus, setBackupStatus] = useState({ label: "—", count: 0 });
  const [notificationSupported, setNotificationSupported] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  const [serviceWorkerStatus, setServiceWorkerStatus] = useState<"idle" | "registered" | "unavailable">("idle");
  const [pushSubscriptionStatus, setPushSubscriptionStatus] = useState<PushSubscriptionStatus>("checking");
  const [pushSubscriptionBusy, setPushSubscriptionBusy] = useState(false);
  const [pushSubscriptionError, setPushSubscriptionError] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const [attentionCategoryMenuOpen, setAttentionCategoryMenuOpen] = useState(false);
  const [attentionCategoryExcludedIds, setAttentionCategoryExcludedIds] = useState<string[]>([]);
  const [attentionActionTaskId, setAttentionActionTaskId] = useState<string | null>(null);
  const [attentionDeferrals, setAttentionDeferrals] = useState<Record<string, boolean>>({});
  const [attentionDeferralSavingId, setAttentionDeferralSavingId] = useState<string | null>(null);
  const [attentionDeferralError, setAttentionDeferralError] = useState<string | null>(null);
  const [savedFocus, setSavedFocus] = useState<{ config: FocusConfig | null; revision: number } | null>(null);
  const [focusLoaded, setFocusLoaded] = useState(false);
  const [focusId, setFocusId] = useState("all");
  const focusStripRef = useRef<HTMLDivElement>(null);
  const focusSelectionKey = `pineapple-attention-focus:${SYNC_CODE}`;
  useEffect(() => {
    let cancelled = false;
    setFocusId(localStorage.getItem(focusSelectionKey) ?? "all");
    void loadFocusGroups(SYNC_CODE).then((value) => {
      if (!cancelled) {
        setSavedFocus(value);
        setFocusLoaded(true);
      }
    });
    return () => { cancelled = true; };
  }, [focusSelectionKey]);
  const [dashboardView, setDashboardView] = useState<"attention" | "categories">("attention");
  const [dashboardCategoryId, setDashboardCategoryId] = useState<string | null>(null);
  useEffect(() => {
    if (localStorage.getItem(`${ACTIVE_TAB_STORAGE_KEY}:dashboard-view`) === "categories") setDashboardView("categories");
  }, []);

const [weights, setWeights] = useState(() => {
  if (typeof window === "undefined") {
    return DEFAULT_ATTENTION_WEIGHTS;
  }

  try {
    const saved = localStorage.getItem("attentionWeights");
    return saved ? normalizeAttentionWeights(JSON.parse(saved)) : DEFAULT_ATTENTION_WEIGHTS;
  } catch { return { ...DEFAULT_ATTENTION_WEIGHTS }; }
});

useEffect(() => {
  localStorage.setItem("attentionWeights", JSON.stringify(weights));
}, [weights]);

useEffect(() => {
  if (typeof window === "undefined") return;

  const supported =
    "serviceWorker" in navigator &&
    "Notification" in window &&
    "PushManager" in window;

  setNotificationSupported(supported);
  setNotificationPermission(supported ? Notification.permission : "unsupported");
  if (!supported) {
    setPushSubscriptionStatus("not_supported");
  }

  if (!("serviceWorker" in navigator)) {
    setServiceWorkerStatus("unavailable");
    return;
  }

  navigator.serviceWorker
    .register("/sw.js")
    .then(async (registration) => {
      setServiceWorkerStatus("registered");
      if (Notification.permission !== "granted") {
        setPushSubscriptionStatus("permission_required");
        return;
      }
      const subscription = await registration.pushManager.getSubscription();
      setPushSubscriptionStatus(subscription ? "subscribed" : "ready");
    })
    .catch((error) => {
      console.warn("Pineapple service worker registration failed:", error);
      setServiceWorkerStatus("unavailable");
      setPushSubscriptionStatus("error");
    });
}, []);

async function requestNotificationPermission() {
  if (!notificationSupported || typeof Notification === "undefined") return;
  const permission = await Notification.requestPermission();
  setNotificationPermission(permission);
  if (permission === "granted") {
    setPushSubscriptionStatus("ready");
  } else {
    setPushSubscriptionStatus("permission_required");
  }
}

async function subscribeToPushNotifications() {
  if (!notificationSupported || pushSubscriptionBusy) return;
  setPushSubscriptionBusy(true);
  setPushSubscriptionError(null);

  try {
    if (Notification.permission !== "granted") {
      setPushSubscriptionStatus("permission_required");
      return;
    }

    const registration = await navigator.serviceWorker.ready;
    const existing = await registration.pushManager.getSubscription();
    const keyResponse = await fetch("/api/push/public-key", { cache: "no-store" });
    const keyData = (await keyResponse.json()) as { ok?: boolean; publicKey?: string };
    if (!keyResponse.ok || keyData.ok !== true || !keyData.publicKey) {
      throw new Error("Missing VAPID public key.");
    }

    const subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidPublicKeyToUint8Array(keyData.publicKey),
      }));

    const response = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(subscription.toJSON()),
    });

    if (!response.ok) {
      if (!existing) await subscription.unsubscribe();
      throw new Error("Could not save subscription.");
    }

    setPushSubscriptionStatus("subscribed");
  } catch (error) {
    console.warn("Pineapple push subscription failed:", error);
    setPushSubscriptionStatus("error");
    setPushSubscriptionError("Could not subscribe this device.");
  } finally {
    setPushSubscriptionBusy(false);
  }
}

async function unsubscribeFromPushNotifications() {
  if (!notificationSupported || pushSubscriptionBusy) return;
  setPushSubscriptionBusy(true);
  setPushSubscriptionError(null);

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      setPushSubscriptionStatus(Notification.permission === "granted" ? "ready" : "permission_required");
      return;
    }

    const response = await fetch("/api/push/unsubscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    });
    if (!response.ok) throw new Error("Could not disable subscription.");

    await subscription.unsubscribe();
    setPushSubscriptionStatus("ready");
  } catch (error) {
    console.warn("Pineapple push unsubscribe failed:", error);
    setPushSubscriptionStatus("error");
    setPushSubscriptionError("Could not disable this device subscription.");
  } finally {
    setPushSubscriptionBusy(false);
  }
}

  const [query, setQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [dashboardTaskFilter, setDashboardTaskFilter] = useState<DashboardTaskFilter | null>(null);
  const [dashboardSettingsOpen, setDashboardSettingsOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>(fallbackCategories);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [categoryEmoji, setCategoryEmoji] = useState("");
  const [categoryColour, setCategoryColour] = useState<string>("slate");
  const [customCategoryColour, setCustomCategoryColour] = useState(false);
  const [categorySaving, setCategorySaving] = useState(false);

  // New task modal state
  const [newOpen, setNewOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCourseId, setNewCourseId] = useState<string>(fallbackCategories[0]?.id ?? "");
  const [newCommitment, setNewCommitment] = useState<Commitment>();
  const newCategory = categories.find(({ id }) => id === newCourseId);
  const newTemplate = newCategory?.editorTemplate ?? defaultCategoryTemplate(newCategory?.label);
  const effectiveNewCommitment: Commitment = newCommitment ?? { type: newTemplate.type };
  const [newStatus, setNewStatus] = useState<Status>("to_do");
  const [newPriority, setNewPriority] = useState<Priority>("normal");
  const [newDue, setNewDue] = useState<string>("");
  const [newDeadlineMode, setNewDeadlineMode] = useState<DeadlineMode | undefined>("vision");
  const [newVisionHorizon, setNewVisionHorizon] = useState<VisionHorizon | null>("mid");
  const [newActivityType, setNewActivityType] = useState<ActivityType | undefined>("activity");
  const [newEffortLevel, setNewEffortLevel] = useState<EffortLevel>("moderate");
  const [newDifficulty, setNewDifficulty] = useState<string>("3");
  const [newNotes, setNewNotes] = useState<string>("");
  const [newChecklist, setNewChecklist] = useState<NonNullable<Task["checklist"]>>([]);
  const [checklistReady, setChecklistReady] = useState(isDemoMode);
  useEffect(() => { let cancelled=false; if (!isDemoMode) void taskChecklistAvailable().then(ready=>{if (!cancelled) setChecklistReady(ready);}); return ()=>{cancelled=true;}; }, []);
  const [newEstimate, setNewEstimate] = useState<number | null>(null);
  const loggedHoursByTask = useMemo(() => {
    const totals: Record<string, number> = {};
    const seen = new Set<string>();
    for (const log of timeLogs) {
      if (seen.has(log.id) || !log.taskId || !isClosedTimeLog(log)) continue;
      seen.add(log.id);
      totals[log.taskId] = (totals[log.taskId] ?? 0) + log.hours;
    }
    return totals;
  }, [timeLogs]);

  // Time log modal state
  const [logOpen, setLogOpen] = useState(false);
  const [loggerOnlyTasks, setLoggerOnlyTasks] = useState<Task[]>([]);
  const [loggerOnlyReady, setLoggerOnlyReady] = useState(false);
  const [loggerTaskSaving, setLoggerTaskSaving] = useState(false);
  const loggerTaskSaveLock = useRef(false);
  const pendingLoggerTask = useRef<Task | null>(null);
  const pendingLogNow = useRef<{ date: string; time: string } | null>(null);
  const [logEntryMethod, setLogEntryMethod] = useState<"choose" | "open" | "completed">("choose");
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [editingLogSnapshot, setEditingLogSnapshot] = useState<TimeLog | null>(null);
  const [logTaskId, setLogTaskId] = useState<string>("");
  const [logDate, setLogDate] = useState<string>("");
  const [logStartTime, setLogStartTime] = useState<string>("");
  const [logEndDate, setLogEndDate] = useState<string>("");
  const [logEndTime, setLogEndTime] = useState<string>("");
  const [logHoursInput, setLogHoursInput] = useState<string>("");
  const [logNote, setLogNote] = useState<string>("");
  const [logSaving, setLogSaving] = useState(false);
  const logSubmitLock = useRef(false);
  const pendingLogId = useRef<string | null>(null);
  const [endingOpenLogId, setEndingOpenLogId] = useState<string | null>(null);
  const [pausingOpenLogId, setPausingOpenLogId] = useState<string | null>(null);
  const [timeLogPauseSupported, setTimeLogPauseSupported] = useState(false);
  const openSessionActionLock = useRef(false);
  const [deletingTimeLogId, setDeletingTimeLogId] = useState<string | null>(null);
  const [loggerActionError, setLoggerActionError] = useState<string | null>(null);
  const [loggerTaskFilter, setLoggerTaskFilter] = useState<string>("all");
  const [loggerValueMode, setLoggerValueMode] = useState<LoggerValueMode>("hours");
  const [loggerRangeMode, setLoggerRangeMode] = useState<LoggerRangeMode>("month");
  const [loggerBreakdownMode, setLoggerBreakdownMode] = useState<LoggerBreakdownMode>("tasks");
  const [loggerBreakdownExpanded, setLoggerBreakdownExpanded] = useState(false);
  const [loggerDetailsOpen, setLoggerDetailsOpen] = useState(false);
  const [loggerAnchorDate, setLoggerAnchorDate] = useState<string>("");
  const [loggerMobileSelectedDate, setLoggerMobileSelectedDate] = useState<string>("");
  const [customStartDate, setCustomStartDate] = useState<string>("");
  const [customEndDate, setCustomEndDate] = useState<string>("");
  const [clientToday, setClientToday] = useState<string>("");
  const [clientNowMs, setClientNowMs] = useState<number>(0);
  const [bacClockMs, setBacClockMs] = useState<number>(0);
  const loggerGridScrollRef = useRef<HTMLDivElement | null>(null);
  const plannerWeekScrollRef = useRef<HTMLDivElement | null>(null);
  const suppressPlannerEventClickRef = useRef(false);

  // Edit modal state
  const [editOpen, setEditOpen] = useState(false);
  const [draft, setDraft] = useState<Task | null>(null);
  const [editingPlannerTaskDeadline, setEditingPlannerTaskDeadline] = useState(false);

  // List sorting
  const [listSortKey, setListSortKey] = useState<
    "title" | "course" | "status" | "priority" | "due" | "timeLeft" | "effort" | "difficulty"
  >("due");
  const [listSortDir, setListSortDir] = useState<"asc" | "desc">("asc");
  const [openStatusTaskId, setOpenStatusTaskId] = useState<string | null>(null);
  const [openListFilter, setOpenListFilter] = useState<ListFilterMenu | null>(null);
  const [mobileTaskFiltersOpen, setMobileTaskFiltersOpen] = useState(false);
  const [statusFilters, setStatusFilters] = useState<Status[]>([]);
  const [priorityFilters, setPriorityFilters] = useState<Priority[]>([]);
  const [difficultyFilters, setDifficultyFilters] = useState<string[]>([]);
  const [timeLeftFilter, setTimeLeftFilter] = useState<{ min: number; max: number } | null>(null);

  // Attention score toggles
  const [scoreUseTime, setScoreUseTime] = useState(true);
  const [scoreUsePriority, setScoreUsePriority] = useState(true);
  const [scoreUseDuration, setScoreUseDuration] = useState(true);
  const [scoreUseDifficulty, setScoreUseDifficulty] = useState(true);

  const searchRef = useRef<HTMLInputElement | null>(null);

useEffect(() => {
  queueMicrotask(() => {
    setHasMounted(true);

    const today = todayISO();
    setClientToday(today);
    setClientNowMs(Date.now());
    setPlannerAnchorDate(today);
    setLoggerAnchorDate(today);
    setCustomStartDate(today);
    setCustomEndDate(today);
    setLogDate(today);
    setLogEndDate(today);
    setDoseDate(today);
    setFeelingDate(today);
    setDoseTime(timeInputFromTimestamp(new Date().toISOString()));
    setFeelingTime(timeInputFromTimestamp(new Date().toISOString()));
    const params = new URLSearchParams(window.location.search);
    const requestedTab = storedTabToMode(params.get("tab"));
    const storedSignalsView = localStorage.getItem(`${ACTIVE_TAB_STORAGE_KEY}:signals-view`);
    const signalsView = requestedTab === "meds" && params.get("signalsView") === "history" ? "history" : storedSignalsView;
    if (signalsView === "history" || signalsView === "tracker") setMedsView(signalsView);
    setTrackerSignal(readTrackerSignal(localStorage.getItem(`${ACTIVE_TAB_STORAGE_KEY}:tracker-signal`)));
    const googleCalendarStatus = params.get("googleCalendar");
    setMode(params.has("tab") ? requestedTab : storedTabToMode(localStorage.getItem(ACTIVE_TAB_STORAGE_KEY)));
    if (googleCalendarStatus === "connected") {
      setGoogleCalendarConnectionMessage("Google Calendar connected. Calendars were discovered.");
    } else if (googleCalendarStatus === "error") {
      setGoogleCalendarConnectionMessage("Google Calendar connection needs attention. Check server configuration and try again.");
    }
    setSidebarCollapsed(localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === "true");
    setSidebarPreferenceLoaded(true);
    setBackupStatus(getLatestLocalBackupLabel());

    const savedAttentionCategoryScope = localStorage.getItem(ATTENTION_CATEGORY_SCOPE_KEY);
    if (savedAttentionCategoryScope) {
      try {
        const parsed = JSON.parse(savedAttentionCategoryScope);
        if (Array.isArray(parsed)) {
          setAttentionCategoryExcludedIds(parsed.filter((item): item is string => typeof item === "string"));
        }
      } catch (error) {
        console.warn("Could not load Attention Score category scope:", error);
      }
    }

    void (async () => {
      const remoteLogs = await loadTimeLogs(SYNC_CODE);

      if (remoteLogs.ok) {
        setTimeLogPauseSupported(remoteLogs.pauseSupported);
        timeLogsRef.current = remoteLogs.logs;
        skipNextTimeLogSaveRef.current = true;
        setTimeLogs(remoteLogs.logs);
        localStorage.setItem(TIME_LOGS_STORAGE_KEY, JSON.stringify(remoteLogs.logs));
        setTimeLogsLoaded(true);
        return;
      }

      console.warn("Supabase time log load failed. Falling back to local Logger cache.");
      const savedLogs = localStorage.getItem(TIME_LOGS_STORAGE_KEY);
      if (savedLogs) {
        try {
          const restoredLogs = normalizeTimeLogs(JSON.parse(savedLogs));
          timeLogsRef.current = restoredLogs;
          skipNextTimeLogSaveRef.current = true;
          setTimeLogs(restoredLogs);
        } catch (error) {
          console.error("Error loading local cached time logs:", error);
        }
      }
      setTimeLogsLoaded(true);
    })();

    void (async () => {
      const remoteEvents = await loadCalendarEvents(SYNC_CODE);

      if (remoteEvents.ok) {
        setCalendarEvents(remoteEvents.events);
        return;
      }

      console.warn("Supabase calendar event load failed. Preserving current Planner event state.");
    })();

    void (async () => {
      const googleSettings = await loadGoogleCalendarSettings();
      if (googleSettings.ok) {
        setGoogleCalendarConnections(googleSettings.connections);
        setGoogleCalendars(googleSettings.calendars);
      }

      const googleEvents = await loadGoogleCalendarEvents();
      if (googleEvents.ok) {
        setGoogleCalendarEvents(googleEvents.events);
      }
    })();

    void (async () => {
      const remoteMedicationEntries = await loadMedicationEntries(SYNC_CODE);

      setMedicationTrackerLoad(remoteMedicationEntries.ok ? "ready" : "unavailable");
      if (remoteMedicationEntries.ok) {
        setMedicationEntries(remoteMedicationEntries.entries);
        return;
      }

      console.warn("Supabase medication entry load failed. Preserving current Signals state.");
    })();

    void (async () => {
      try {
        const remoteAlcoholEntries = await loadAlcoholEntries(SYNC_CODE);
        setAlcoholEntriesCovered(remoteAlcoholEntries.ok);
        if (remoteAlcoholEntries.ok) {
          setAlcoholEntries(remoteAlcoholEntries.entries);
        } else {
          console.warn("Supabase alcohol entry load failed. Preserving current Alcohol state.");
        }
      } finally {
        setAlcoholEntriesLoading(false);
      }
    })();
  });
}, []);

useEffect(() => {
  if (!hasMounted) return;
  localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, modeToStoredTab(mode));
}, [hasMounted, mode]);

useEffect(() => {
  if (!hasMounted || !sidebarPreferenceLoaded) return;
  localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, sidebarCollapsed ? "true" : "false");
}, [hasMounted, sidebarCollapsed, sidebarPreferenceLoaded]);

useEffect(() => {
  if (!hasMounted) return;
  localStorage.setItem(ATTENTION_CATEGORY_SCOPE_KEY, JSON.stringify(attentionCategoryExcludedIds));
}, [attentionCategoryExcludedIds, hasMounted]);

useEffect(() => {
  if (mode !== "list") setOpenStatusTaskId(null);
}, [mode]);

useEffect(() => {
  setBacClockMs(Date.now());
  const interval = window.setInterval(() => setBacClockMs(Date.now()), 60_000);
  return () => window.clearInterval(interval);
}, []);

useEffect(() => {
  if (!openStatusTaskId) return;

  function closeStatusDropdown() {
    setOpenStatusTaskId(null);
  }

  document.addEventListener("click", closeStatusDropdown);
  return () => document.removeEventListener("click", closeStatusDropdown);
}, [openStatusTaskId]);

useEffect(() => {
  if (mode !== "list") setOpenListFilter(null);
  if (mode !== "list") setMobileTaskFiltersOpen(false);
}, [mode]);

useEffect(() => {
  if (!openListFilter) return;

  function closeListFilter() {
    setOpenListFilter(null);
  }

  document.addEventListener("click", closeListFilter);
  return () => document.removeEventListener("click", closeListFilter);
}, [openListFilter]);

useEffect(() => {
  if (!attentionCategoryMenuOpen) return;

  function closeAttentionCategoryMenu() {
    setAttentionCategoryMenuOpen(false);
  }

  document.addEventListener("click", closeAttentionCategoryMenu);
  return () => document.removeEventListener("click", closeAttentionCategoryMenu);
}, [attentionCategoryMenuOpen]);

useEffect(() => {
  let cancelled = false;

  async function fetchCategories() {
    const loaded = await loadCategories(SYNC_CODE);
    if (cancelled) return;

    if (!loaded.ok || loaded.categories.length === 0) {
      console.warn("Using app/courses.ts category fallback.");
      return;
    }

    setCategories(loaded.categories);
  }

  void fetchCategories();

  return () => {
    cancelled = true;
  };
}, []);

useEffect(() => {
  let cancelled = false;

  async function fetchTasks() {
    const store = await getTaskStore();
    if (cancelled) return;

    taskStoreRef.current = store;
    const cachedTasks = loadLocalTaskCache();
    const loaded = await store.loadTasks(SYNC_CODE);
    if (cancelled) return;

    if (!loaded.ok) {
      console.warn("Task load failed. Keeping local task state/cache.");
      if (cachedTasks.length > 0) {
        setTasks(cachedTasks);
        hasLoadedFromStore.current = true;
      }
      setTasksLoaded(true);
      return;
    }

    remoteLoadTrustedForDeleteRef.current = loaded.tasks.length > 0;
    if (!isDemoMode && loaded.tasks.length === 0) {
      console.warn("Remote task load returned empty. Local cached tasks were not overwritten.");
      if (cachedTasks.length > 0) {
        setTasks(cachedTasks);
        hasLoadedFromStore.current = true;
        setTasksLoaded(true);
        return;
      }
    }

    skipNextTaskSaveRef.current = true;
    setTasks(loaded.tasks);
    saveLocalTaskCache(loaded.tasks);
    hasLoadedFromStore.current = true;
    setTasksLoaded(true);
  }

  fetchTasks();

  return () => {
    cancelled = true;
  };
}, []);

function refreshBackupStatus() {
  setBackupStatus(getLatestLocalBackupLabel());
}

useEffect(() => {
  let cancelled = false;
  if (!isDemoMode) void loadLoggerOnlyTasks(SYNC_CODE).then(result => {
    if (cancelled) return;
    setLoggerOnlyReady(result.supported);
    if (result.ok) setLoggerOnlyTasks(result.tasks);
  });
  return () => { cancelled = true; };
}, [logOpen]);

useEffect(() => {
  if (!tasksLoaded) return;
  if (skipNextTaskSaveRef.current) {
    skipNextTaskSaveRef.current = false;
    return;
  }

  const allowEmptyOverwrite = allowNextEmptySaveRef.current;
  const allowDestructiveSave = allowNextDestructiveSaveRef.current;
  allowNextEmptySaveRef.current = false;
  allowNextDestructiveSaveRef.current = false;

  async function persistTasks() {
    saveLocalTaskCache(tasks);
    const deletedTaskIds = deletedTaskIdsRef.current;

    const store = taskStoreRef.current ?? (await getTaskStore());
    taskStoreRef.current = store;

    console.info("persistTasks triggered", {
      taskCount: tasks.length,
      deletedTaskIds,
      syncCode: SYNC_CODE,
      sampleTask: tasks[0]
        ? {
            id: tasks[0].id,
            title: tasks[0].title,
            courseId: tasks[0].courseId,
            status: tasks[0].status,
            priority: tasks[0].priority,
          }
        : null,
    });

    const saved = await store.saveTasks(tasks, {
      syncCode: SYNC_CODE,
      timeLogs: timeLogsRef.current,
      allowEmptyOverwrite,
      allowDeleteAll: remoteLoadTrustedForDeleteRef.current || allowEmptyOverwrite || allowDestructiveSave,
      deletedTaskIds,
      onLocalBackup: (backupTasks, backupTimeLogs) => {
        createLocalBackup(backupTasks, backupTimeLogs);
        refreshBackupStatus();
      },
    });

    console.info("persistTasks saveTasks returned", { saved });

    if (saved && deletedTaskIds.length > 0) {
      deletedTaskIdsRef.current = deletedTaskIdsRef.current.filter((id) => !deletedTaskIds.includes(id));
    }

    if (!saved) {
      console.warn("Task save failed. Local task cache was kept, but Supabase was not updated.", {
        taskCount: tasks.length,
        deletedTaskIds,
      });
    }
  }

  void persistTasks();
}, [tasks, tasksLoaded]);

useEffect(() => {
  timeLogsRef.current = timeLogs;
  if (!timeLogsLoaded) return;
  if (skipNextTimeLogSaveRef.current) {
    skipNextTimeLogSaveRef.current = false;
    return;
  }
  localStorage.setItem(TIME_LOGS_STORAGE_KEY, JSON.stringify(timeLogs));
}, [timeLogs, timeLogsLoaded]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const isTyping =
        el &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.isContentEditable);

      if (isTyping) return;

      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        searchRef.current?.focus();
      }

      if ((e.key === "n" || e.key === "N") && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setNewOpen(true);
      }

      if (e.key === "Escape") {
        if (taskSubmitLock.current || logSubmitLock.current) return;
        setNewOpen(false);
        setEditOpen(false);
        setEditingPlannerTaskDeadline(false);
        pendingLogId.current = null;
        setLogOpen(false);
        setCategoryModalOpen(false);
        setEditingLogId(null);
        resetCategoryDraft();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const activeCategories = useMemo(() => {
    const active = categories.filter((category) => !category.archived);
    return categories.length > 0 ? active : fallbackCategories.filter((category) => !category.archived);
  }, [categories]);

  const archivedCategories = useMemo(() => {
    return categories.filter((category) => category.archived);
  }, [categories]);

  const firstCategoryId = activeCategories[0]?.id ?? fallbackCategories[0]?.id ?? "";

  const activeTasks = useMemo(() => tasks.filter((task) => !task.deletedAt && !task.loggerOnly), [tasks]);

  const attentionIncludedCategoryIds = useMemo(() => {
    return activeCategories
      .map((category) => category.id)
      .filter((id) => !attentionCategoryExcludedIds.includes(id));
  }, [activeCategories, attentionCategoryExcludedIds]);

  const attentionIncludedCategoryIdSet = useMemo(() => {
    return new Set(attentionIncludedCategoryIds);
  }, [attentionIncludedCategoryIds]);

  function courseLabel(id: string) {
    const category =
      categories.find((item) => item.id === id) ??
      fallbackCategories.find((item) => item.id === id);
    return category ? categoryDisplayLabel(category) : id;
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeTasks
      .filter((t) => {
        if (t.status === "completed") return false;
        if (courseFilter !== "all" && t.courseId !== courseFilter) return false;
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          (t.notes ?? "").toLowerCase().includes(q)
        );
      })
      .slice()
      .sort((a, b) => {
        const pr = priorityRank(a.priority) - priorityRank(b.priority);
        if (pr !== 0) return pr;

        const ad = a.due || "9999-12-31";
        const bd = b.due || "9999-12-31";
        if (ad !== bd) return ad.localeCompare(bd);

        return (b.createdAt ?? 0) - (a.createdAt ?? 0);
      });
  }, [activeTasks, query, courseFilter]);

  const completedRows = useMemo(() => {
    if (dashboardTaskFilter) return [];
    const q = query.trim().toLowerCase();
    return activeTasks
      .filter((t) => {
        if (!isRecoverableCompleted(t, clientNowMs)) return false;
        if (courseFilter !== "all" && t.courseId !== courseFilter) return false;
        if (statusFilters.length > 0 && !statusFilters.includes("completed")) return false;
        if (priorityFilters.length > 0 && !priorityFilters.includes(t.priority)) return false;
        if (difficultyFilters.length > 0 && !difficultyFilters.includes(String(t.difficulty ?? ""))) return false;
        if (!taskMatchesTimeLeftFilter(t, timeLeftFilter)) return false;
        if (!q) return true;
        return (
          t.title.toLowerCase().includes(q) ||
          (t.notes ?? "").toLowerCase().includes(q)
        );
      })
      .slice()
      .sort((a, b) => {
        const ad = a.completedAt ?? "";
        const bd = b.completedAt ?? "";
        if (ad !== bd) return bd.localeCompare(ad);
        return (b.createdAt ?? 0) - (a.createdAt ?? 0);
      });
  }, [dashboardTaskFilter, activeTasks, clientNowMs, courseFilter, difficultyFilters, priorityFilters, query, statusFilters, timeLeftFilter]);

  const recentlyDeletedTasks = useMemo(() => {
    return tasks
      .filter((task) => {
        if (!task.deletedAt) return false;
        const deletedMs = new Date(task.deletedAt).getTime();
        if (!Number.isFinite(deletedMs)) return false;
        const ageMs = clientNowMs - deletedMs;
        return ageMs >= 0 && ageMs < RECENTLY_DELETED_DAYS * DAY_MS;
      })
      .slice()
      .sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? ""));
  }, [clientNowMs, tasks]);

  const listRows = useMemo(() => {
    const rows = filtered.filter((task) => {
      if (dashboardTaskFilter && !matchesDashboardTaskFilter(task, dashboardTaskFilter, clientToday || todayISO())) return false;
      if (statusFilters.length > 0 && !statusFilters.includes(task.status)) return false;
      if (priorityFilters.length > 0 && !priorityFilters.includes(task.priority)) return false;
      if (difficultyFilters.length > 0 && !difficultyFilters.includes(String(task.difficulty ?? ""))) return false;
      if (!taskMatchesTimeLeftFilter(task, timeLeftFilter)) return false;
      return true;
    });
    const dir = listSortDir === "asc" ? 1 : -1;

    function get(t: Task): string | number {
      switch (listSortKey) {
        case "title":
          return (t.title ?? "").toLowerCase();
        case "course":
          return courseLabel(t.courseId).toLowerCase();
        case "status":
          return statusLabel(t.status).toLowerCase();
        case "priority":
          return priorityRank(t.priority);
        case "due":
          return t.due ?? "9999-12-31";
        case "timeLeft": {
          const d = t.due ? daysLeftFromISO(t.due) : null;
          return d === null ? 999999 : d;
        }
        case "effort":
          return effortRank(taskDisplayEffortLevel(t));
        case "difficulty":
          return t.difficulty == null ? 999999 : Number(t.difficulty);
        default:
          return 0;
      }
    }

    rows.sort((a, b) => {
      const av = get(a);
      const bv = get(b);

      if (av < bv) return -1 * dir;
      if (av > bv) return 1 * dir;
      return (b.createdAt ?? 0) - (a.createdAt ?? 0);
    });

    return rows;
  }, [dashboardTaskFilter, clientToday, difficultyFilters, filtered, listSortKey, listSortDir, priorityFilters, statusFilters, timeLeftFilter]);

  const activeTaskFilterCount =
    (courseFilter === "all" ? 0 : 1) +
    statusFilters.length +
    priorityFilters.length +
    difficultyFilters.length +
    (timeLeftFilter ? 1 : 0) + (dashboardTaskFilter ? 1 : 0);

  const closedTimeLogs = useMemo(() => timeLogs.filter(isClosedTimeLog), [timeLogs]);
  const feelingDefinitionsEntry = useMemo(
    () => medicationEntries.find(isFeelingDefinitionsEntry) ?? null,
    [medicationEntries]
  );
  const sortedMedicationEntries = useMemo(() => {
    return medicationEntries
      .filter((entry) => !isFeelingDefinitionsEntry(entry))
      .slice()
      .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  }, [medicationEntries]);
  useEffect(() => {
    if (!feelingDefinitionsEntry) return;
    setFeelingDefinitionsEntryId(feelingDefinitionsEntry.id);
    setFeelingDefinitions(normalizeFeelingDefinitions(feelingDefinitionsEntry.metadata?.definitions));
  }, [feelingDefinitionsEntry]);
  const todaysMedicationEntries = useMemo(() => {
    const today = clientToday || todayISO();
    return sortedMedicationEntries
      .filter((entry) => medicationLocalDate(entry) === today)
      .slice()
      .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  }, [clientToday, sortedMedicationEntries]);
  const medsVisibleRange = useMemo(
    () => buildMedsRange(medsLevelRange, medsRangeOffset, clientNowMs || Date.now()),
    [clientNowMs, medsLevelRange, medsRangeOffset]
  );
  const vyvanseEntries = useMemo(
    () => sortedMedicationEntries.filter(isVyvanseEntry),
    [sortedMedicationEntries]
  );
  const caffeineEntries = useMemo(
    () => sortedMedicationEntries.filter(isCaffeineEntry),
    [sortedMedicationEntries]
  );
  const focusIntakeTimes = useMemo(() => vyvanseEntries
    .filter(hasValidMgDose)
    .map((entry) => Date.parse(entry.timestamp)), [vyvanseEntries]);
  const mobileSignalMetrics = useMemo(() => deriveMobileSignalMetrics(sortedMedicationEntries, clientNowMs ? Math.max(signalMetricNowMs, Date.now()) : 0, signalAssumptions), [sortedMedicationEntries, clientNowMs, signalMetricNowMs, signalAssumptions]);
  const bedtimeXs = useMemo(() => bedtimeTimestamps(medsVisibleRange.startMs, medsVisibleRange.endMs)
    .map((timestamp) => medicationChartX(timestamp, medsVisibleRange.startMs, medsVisibleRange.endMs)),
    [medsVisibleRange.startMs, medsVisibleRange.endMs]);
  const vyvanseChartSeries = useMemo(
    () =>
      buildMedsCurveSeries({
        entries: vyvanseEntries,
        startMs: medsVisibleRange.startMs,
        endMs: medsVisibleRange.endMs,
        kind: "vyvanse",
      }),
    [medsVisibleRange.endMs, medsVisibleRange.startMs, vyvanseEntries]
  );
  const caffeineChartSeries = useMemo(
    () =>
      buildMedsCurveSeries({
        entries: caffeineEntries,
        startMs: medsVisibleRange.startMs,
        endMs: medsVisibleRange.endMs,
        kind: "caffeine",
      }),
    [caffeineEntries, medsVisibleRange.endMs, medsVisibleRange.startMs]
  );
  const vyvanseChartDots = useMemo(
    () =>
      medChartDots({
        entries: vyvanseEntries,
        startMs: medsVisibleRange.startMs,
        endMs: medsVisibleRange.endMs,
        kind: "vyvanse",
        points: vyvanseChartSeries.points,
      }),
    [medsVisibleRange.endMs, medsVisibleRange.startMs, vyvanseChartSeries.points, vyvanseEntries]
  );
  const caffeineChartDots = useMemo(
    () =>
      medChartDots({
        entries: caffeineEntries,
        startMs: medsVisibleRange.startMs,
        endMs: medsVisibleRange.endMs,
        kind: "caffeine",
        points: caffeineChartSeries.points,
      }),
    [caffeineChartSeries.points, caffeineEntries, medsVisibleRange.endMs, medsVisibleRange.startMs]
  );
  const medsNowX =
    clientNowMs >= medsVisibleRange.startMs && clientNowMs <= medsVisibleRange.endMs
      ? medicationChartX(clientNowMs, medsVisibleRange.startMs, medsVisibleRange.endMs)
      : null;
  const medsAxisLabels = useMemo(
    () =>
      Array.from({ length: 5 }, (_, index) =>
        formatMedsRangeTimeLabel(
          medsVisibleRange.startMs + ((medsVisibleRange.endMs - medsVisibleRange.startMs) * index) / 4,
          medsLevelRange
        )
      ),
    [medsLevelRange, medsVisibleRange.endMs, medsVisibleRange.startMs]
  );
  const latestVyvanseInRange = useMemo(
    () =>
      vyvanseEntries.find((entry) => {
        const timestamp = Date.parse(entry.timestamp);
        return hasValidMgDose(entry) && Number.isFinite(timestamp) && timestamp >= medsVisibleRange.startMs && timestamp <= medsVisibleRange.endMs;
      }) ?? null,
    [medsVisibleRange.endMs, medsVisibleRange.startMs, vyvanseEntries]
  );
  const latestCaffeineInRange = useMemo(
    () =>
      caffeineEntries.find((entry) => {
        const timestamp = Date.parse(entry.timestamp);
        return hasValidMgDose(entry) && Number.isFinite(timestamp) && timestamp >= medsVisibleRange.startMs && timestamp <= medsVisibleRange.endMs;
      }) ?? null,
    [caffeineEntries, medsVisibleRange.endMs, medsVisibleRange.startMs]
  );
  const caffeineTotalInRange = useMemo(
    () =>
      caffeineEntries.reduce((sum, entry) => {
        const timestamp = Date.parse(entry.timestamp);
        if (!Number.isFinite(timestamp) || timestamp < medsVisibleRange.startMs || timestamp > medsVisibleRange.endMs) return sum;
        return sum + (hasValidMgDose(entry) ? entry.amount! : 0);
      }, 0),
    [caffeineEntries, medsVisibleRange.endMs, medsVisibleRange.startMs]
  );
  const liveSignalReadout = useMemo(() => {
    const nowMs = clientNowMs || Date.now();
    const vyvanseLevel = estimatedMedsLevel(vyvanseEntries, nowMs, "vyvanse");
    const caffeineLevel = estimatedMedsLevel(caffeineEntries, nowMs, "caffeine");
    const bacSamples = calculateEstimatedBacSeries(alcoholEntries, nowMs - 48 * 60 * 60 * 1000, nowMs);
    const latestFeeling = sortedMedicationEntries.find((entry) => entry.entryType === "observation");
    const feelingLabel = latestFeeling ? feelingLogsFromEntry(latestFeeling)[0]?.name ?? latestFeeling.feeling ?? "—" : "—";
    return {
      vyvanseLevel,
      caffeineLevel,
      bac: bacSamples[bacSamples.length - 1]?.bac ?? 0,
      feelingLabel,
      updatedAt: formatMedicationTime(new Date(nowMs).toISOString()),
    };
  }, [alcoholEntries, caffeineEntries, clientNowMs, sortedMedicationEntries, vyvanseEntries]);
  const visibleSignalLevels = useMemo(() => {
    const nowMs = clientNowMs || Date.now();
    const sampleMs = nowMs >= medsVisibleRange.startMs && nowMs <= medsVisibleRange.endMs ? nowMs : medsVisibleRange.endMs;
    return {
      vyvanse: estimatedMedsLevel(vyvanseEntries, sampleMs, "vyvanse"),
      caffeine: estimatedMedsLevel(caffeineEntries, sampleMs, "caffeine"),
    };
  }, [caffeineEntries, clientNowMs, medsVisibleRange.endMs, medsVisibleRange.startMs, vyvanseEntries]);
  const medicationHistoryEntries = useMemo(() => {
    return sortedMedicationEntries.filter((entry) => {
      if (visibleHistoryFilter === "all") return true;
      if (visibleHistoryFilter === "feelings") return entry.entryType === "observation";
      return entry.entryType === "input" && entry.medication === visibleHistoryFilter;
    });
  }, [visibleHistoryFilter, sortedMedicationEntries]);
  const recentCoffeeIds = Array.from(new Set(sortedMedicationEntries
    .filter(isCaffeineEntry)
    .map((entry) => medicationMetadataValue(entry, "drinkType"))
    .filter((id) => id !== "custom" && SELECTABLE_CAFFEINE_DRINKS.some((drink) => drink.id === id))))
    .slice(0, 3);
  const [importedAlcoholHistory, setImportedAlcoholHistory] = useState<AlcoholHistoryTotal[]>([]);
  const [archiveDrinks, setArchiveDrinks] = useState<AlcoholHistoryResponse["drinks"]>([]);
  const [alcoholHistoryMode, setAlcoholHistoryMode] = useState<"individual" | "grouped">("individual");
  const [alcoholHistoryUnpaired, setAlcoholHistoryUnpaired] = useState(false);
  const [importedAlcoholCovered, setImportedAlcoholCovered] = useState(isDemoMode);
  const [alcoholHistoryLoading, setAlcoholHistoryLoading] = useState(!isDemoMode);
  const alcoholLoading = alcoholHistoryLoading || alcoholEntriesLoading;
  const showAlcoholTotals = !alcoholLoading || importedAlcoholHistory.length > 0;
  const historyIncludesAlcohol = visibleHistoryFilter === "all" || visibleHistoryFilter === "alcohol";
  const [alcoholHistoryRefresh, setAlcoholHistoryRefresh] = useState(0);
  useEffect(() => {
    if (hasMounted && mode === "meds") localStorage.setItem(`${ACTIVE_TAB_STORAGE_KEY}:signals-view`, medsView);
  }, [hasMounted, medsView, mode]);
  useEffect(() => {
    if ((medsView !== "history" && medsView !== "tracker") || mode !== "meds" || isDemoMode) return;
    const controller = new AbortController();
    let loading = false;
    const load = async () => {
      if (loading) return;
      loading = true;
      setAlcoholHistoryLoading(true);
      try {
        const response = await fetch("/api/signals/alcohol-history", {
          signal: controller.signal, cache: "no-store", credentials: "same-origin",
        });
        const history = response.ok ? await response.json() as AlcoholHistoryResponse : null;
        if (controller.signal.aborted) return;
        setAlcoholHistoryUnpaired(response.status === 401);
        if (history) {
          setImportedAlcoholCovered(true);
          setImportedAlcoholHistory(history.totals);
          setArchiveDrinks(history.drinks ?? []);
        } else if (response.status === 401) {
          setImportedAlcoholCovered(false);
          setImportedAlcoholHistory([]);
          setArchiveDrinks([]);
        }
      } catch {
        // Keep the last authenticated data during a transient refresh failure.
      } finally {
        loading = false;
        if (!controller.signal.aborted) setAlcoholHistoryLoading(false);
      }
    };
    const revalidate = () => { if (document.visibilityState === "visible") void load(); };
    void load();
    document.addEventListener("visibilitychange", revalidate);
    window.addEventListener("pageshow", revalidate);
    window.addEventListener("online", revalidate);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", revalidate);
      window.removeEventListener("pageshow", revalidate);
      window.removeEventListener("online", revalidate);
    };
  }, [alcoholHistoryRefresh, medsView, mode]);

  const archiveDates = useMemo(() => new Set(importedAlcoholHistory.map(({ date }) => date)), [importedAlcoholHistory]);
  const archiveDrinksByDate = useMemo(() => {
    const groups = new Map<string, AlcoholHistoryResponse["drinks"]>();
    for (const drink of archiveDrinks) {
      const group = groups.get(drink.date) ?? [];
      group.push(drink);
      groups.set(drink.date, group);
    }
    return groups;
  }, [archiveDrinks]);
  const timedAlcoholSessions = useMemo(() => groupAlcoholSessions(alcoholEntries), [alcoholEntries]);
  const alcoholEntriesBySessionDate = useMemo(() => {
    const groups = new Map<string, AlcoholEntry[]>();
    for (const session of timedAlcoholSessions) {
      const date = localDateISO(new Date(session[0].startedAt));
      groups.set(date, [...(groups.get(date) ?? []), ...session]);
    }
    return groups;
  }, [timedAlcoholSessions]);

  const medsHistoryItems = useMemo(() => {
    const medicationItems = medicationHistoryEntries.map((entry) => ({
      kind: "medication" as const,
      id: entry.id,
      timestamp: entry.timestamp,
      entry,
    }));
    const alcoholItems = (visibleHistoryFilter === "all" || visibleHistoryFilter === "alcohol")
      ? [...alcoholEntriesBySessionDate].flatMap(([sessionDate, entries]) => entries.map((entry) => ({
          kind: "alcohol" as const,
          id: entry.id,
          timestamp: entry.startedAt,
          sessionDate,
          entry,
        })))
      : [];

    return [...medicationItems, ...alcoholItems].sort(
      (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)
    );
  }, [alcoholEntriesBySessionDate, medicationHistoryEntries, visibleHistoryFilter]);
  const medsHistoryDays = useMemo(() => {
    const days = new Map<string, typeof medsHistoryItems>();
    for (const item of medsHistoryItems) {
      const date = item.kind === "alcohol" ? item.sessionDate : localDateISO(new Date(item.timestamp));
      const entries = days.get(date) ?? [];
      entries.push(item);
      days.set(date, entries);
    }
    const totals = new Map<string, AlcoholHistoryTotal>();
    if (visibleHistoryFilter === "all" || visibleHistoryFilter === "alcohol") {
      for (const total of importedAlcoholHistory) {
        totals.set(total.date, total);
        if (!days.has(total.date)) days.set(total.date, []);
      }
    }
    return [...days.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([date, items]) => {
      const alcohol = items.flatMap((item) => item.kind === "alcohol" ? [item.entry] : []);
      return { date, items, alcoholTotal: resolveAlcoholHistoryTotal(date, totals.get(date), alcohol) };
    });
  }, [importedAlcoholHistory, medsHistoryItems, visibleHistoryFilter]);

  const trackerToday = isValidISODate(clientToday) ? clientToday : todayISO();
  const trackerAlcoholSessions = useMemo(() => identifyAlcoholSessions(
    [...alcoholEntriesBySessionDate].flatMap(([date, entries]) => archiveDates.has(date) ? [] : entries),
    (date) => localDateISO(date),
  ).sessions, [alcoholEntriesBySessionDate, archiveDates]);
  const trackerTimedDrinksByDate = useMemo(() => {
    const dates = new Map<string, AlcoholEntry[]>();
    for (const session of trackerAlcoholSessions) {
      if (archiveDates.has(session.date)) continue;
      const drinks = dates.get(session.date) ?? [];
      drinks.push(...session.drinks);
      dates.set(session.date, drinks);
    }
    return dates;
  }, [trackerAlcoholSessions, archiveDates]);
  const trackerRecords = useMemo<TrackerRecord[]>(() => {
    if (trackerSignal === "alcohol") {
      const dates = new Set([...archiveDates, ...trackerTimedDrinksByDate.keys()]);
      return [...dates].flatMap((date) => archiveAlcoholDetail<TrackerRecord>(date, archiveDates,
        (archiveDrinksByDate.get(date) ?? []).map((drink) => ({
          date, timestamp: null, label: drink.name, category: drink.category, quantity: drink.quantity ?? undefined,
          amount: drink.knownUnits,
        })),
        (trackerTimedDrinksByDate.get(date) ?? []).map((entry) => ({
          date, timestamp: entry.startedAt, label: entry.drinkType, quantity: entry.quantity,
          amount: typeof entry.alcoholUnits === "number" && Number.isFinite(entry.alcoholUnits) && entry.alcoholUnits >= 0 ? entry.alcoholUnits : null,
        })),
      ).records);
    }
    const unit = trackerSignal === "creatine" ? "g" : "mg";
    return sortedMedicationEntries.filter((entry) => medicationTrackerIdentity(entry) === trackerSignal).flatMap((entry) => {
      const date = medicationLocalDate(entry);
      if (!isValidISODate(date)) return [];
      return [{
        date, timestamp: entry.timestamp, amount: trackerAmount(entry.amount, entry.unit, unit),
        label: trackerSignal === "caffeine"
          ? trackerCoffeeLabel(medicationMetadataValue(entry, "drinkLabel"), medicationMetadataValue(entry, "drinkType"),
              entry.medication, CAFFEINE_DRINK_DEFAULTS)
          : undefined,
      }];
    });
  }, [trackerTimedDrinksByDate, archiveDates, archiveDrinksByDate, sortedMedicationEntries, trackerSignal]);

  const trackerDays = useMemo((): Map<string, TrackerDay> => {
    if (trackerSignal !== "alcohol") return trackerDailyRecords(trackerRecords.filter(({ date }) => date <= trackerToday));
    const dates = new Set([...trackerTimedDrinksByDate.keys(), ...importedAlcoholHistory.map(({ date }) => date)]);
    const alcoholDays = buildAlcoholTrackerDays(importedAlcoholHistory, trackerTimedDrinksByDate, new Set([...dates].filter((date) => date <= trackerToday)));
    return new Map([...alcoholDays].map(([date, day]) => [date, {
      amount: day.knownUnits, count: trackerTimedDrinksByDate.get(date)?.length ?? 0,
      unknown: day.unknownCount > 0, detail: day.detail,
    }]));
  }, [trackerTimedDrinksByDate, importedAlcoholHistory, trackerRecords, trackerSignal, trackerToday]);

  const trackerCovered = trackerSignal === "alcohol" ? importedAlcoholCovered && alcoholEntriesCovered : medicationTrackerLoad === "ready";
  const trackerSubstance = useMemo<MedicationTrackerSubstance>(() => {
    const unit = trackerSignal === "alcohol" ? "UK units" : trackerSignal === "creatine" ? "g" : "mg";
    const scale = trackerSignal === "caffeine" || trackerSignal === "alcohol" ? trackerScale(trackerDays) : null;
    const maximum = scale?.at(-1) ?? 0;
    const values = scale ? [] : [...trackerDays.values()].map((day) => day.amount ?? day.count).sort((a, b) => a - b);
    const nearUniform = (values.at(-1) ?? 0) - (values[0] ?? 0) <= Math.max(0.001, (values.at(-1) ?? 0) * 0.05);
    const days = new Map<string, MedicationTrackerDay>();
    for (const [date, day] of trackerDays) {
      const intensity = scale ? trackerIntensity(day.amount, maximum)
        : nearUniform ? 3 : Math.ceil(values.filter((value) => value <= (day.amount ?? day.count)).length * 4 / values.length);
      const detail = day.detail ?? (day.unknown
        ? day.amount === null ? "Amount unavailable" : `${formatMedicationAmount(day.amount)} ${unit} + unknown`
        : undefined);
      days.set(date, { date, count: day.count, amount: day.amount, unit, intensity, detail });
    }
    return { key: trackerSignal, label: TRACKER_SIGNAL_LABELS[trackerSignal], color: medicationTrackerColor(trackerSignal), days,
      legend: scale ? { values: scale, unit } : undefined, covered: trackerCovered, firstTrackedDate: [...days.keys()].sort()[0] };
  }, [trackerCovered, trackerDays, trackerSignal]);

  const trackerDates = useMemo(() => {
    const oldest = [...trackerDays.keys()].sort()[0];
    const visibleStart = addDaysISO(trackerToday, -364);
    const start = startOfLoggerWeek(oldest && oldest < visibleStart ? oldest : visibleStart);
    const dayCount = Math.round((Date.parse(trackerToday) - Date.parse(start)) / 86400000) + 1;
    return Array.from({ length: dayCount }, (_, index) => addDaysISO(start, index));
  }, [trackerDays, trackerToday]);
  const trackerMobileDates = useMemo(() => {
    const start = addDaysISO(startOfLoggerWeek(trackerToday), -15 * 7);
    const dayCount = Math.round((Date.parse(trackerToday) - Date.parse(start)) / 86400000) + 1;
    return Array.from({ length: dayCount }, (_, index) => addDaysISO(start, index));
  }, [trackerToday]);
  const trackerMissingDetailDates = useMemo(() => new Set([...archiveDates].filter((date) => !archiveDrinksByDate.has(date))), [archiveDates, archiveDrinksByDate]);
  const trackerPending = trackerSignal === "alcohol" ? alcoholLoading : medicationTrackerLoad === "loading";
  const trackerShowingData = trackerSignal === "alcohol" ? showAlcoholTotals : !trackerPending || trackerDays.size > 0;
  const bacWindowModel = useMemo(() => {
    const nowMs = bacClockMs || clientNowMs;
    return {
      rangeStart: medsVisibleRange.startMs,
      rangeEnd: medsVisibleRange.endMs,
      nowMs:
        nowMs >= medsVisibleRange.startMs && nowMs <= medsVisibleRange.endMs
          ? nowMs
          : null,
      samples: calculateEstimatedBacSeries(
        alcoholEntries,
        medsVisibleRange.startMs,
        medsVisibleRange.endMs
      ),
    };
  }, [alcoholEntries, bacClockMs, clientNowMs, medsVisibleRange.endMs, medsVisibleRange.startMs]);

  function openDoseModal() {
    const now = new Date();
    setMedsError(null);
    setEditingMedicationEntry(null);
    setMedsDeleteConfirm(false);
    setDoseMedicationKind("Vyvanse");
    setDoseCustomMedication("");
    setDoseAmount("");
    setDoseUnit("mg");
    setDoseWhenMode("manual");
    setDoseDate(localDateISO(now));
    setDoseTime(timeInputFromTimestamp(now.toISOString()));
    setCaffeineWhenMode("manual");
    setCaffeineDate(localDateISO(now));
    setCaffeineTime(timeInputFromTimestamp(now.toISOString()));
    setCaffeineNote("");
    applyCaffeineDrinkDefaults("iced_latte");
    setMedsModalMode("dose");
  }

  function openCaffeineModal() {
    openDoseModal();
    setDoseMedicationKind("Coffee");
  }

  function openRoutineMedicationModal(medication: "Vyvanse" | "Prozac", amount: number) {
    openDoseModal();
    setDoseMedicationKind(medication);
    setDoseAmount(String(amount));
    setDoseUnit("mg");
  }

  function openCreatineModal() {
    openDoseModal();
    setDoseMedicationKind("Custom");
    setDoseCustomMedication("Creatine");
    setDoseUnit("g");
  }

  function openAlcoholModal() {
    const now = new Date();
    setMedsError(null);
    setMedsDeleteConfirm(false);
    setEditingAlcoholEntry(null);
    setAlcoholEstimateEdited(true);
    setAlcoholDraftId(createAlcoholEntryId());
    setAlcoholDrinkType("Wine");
    setAlcoholQuantity("1");
    setAlcoholServingSizeMl(ALCOHOL_DRINK_DEFAULTS.Wine.servingSizeMl);
    setAlcoholAbvPercent(ALCOHOL_DRINK_DEFAULTS.Wine.abvPercent);
    setAlcoholStartedAt(`${localDateISO(now)}T${timeInputFromTimestamp(now.toISOString())}`);
    setAlcoholEndedAt("");
    setMedsModalMode("alcohol");
  }

  function openAlcoholEntryEditor(entry: AlcoholEntry) {
    const startedAt = new Date(entry.startedAt);
    const endedAt = entry.endedAt ? new Date(entry.endedAt) : null;
    const defaults = entry.alcoholUnits !== null && entry.alcoholUnits !== undefined
      ? alcoholDefaultsForLabel(entry.drinkType)
      : null;
    const servingSize = defaults ? Number(defaults.servingSizeMl) : 0;
    const representedAbv =
      defaults && servingSize > 0 && entry.quantity > 0
        ? (entry.alcoholUnits! * 1000) / (entry.quantity * servingSize)
        : null;

    setMedsError(null);
    setMedsDeleteConfirm(false);
    setEditingAlcoholEntry(entry);
    setAlcoholEstimateEdited(false);
    setAlcoholDraftId(entry.id);
    setAlcoholDrinkType(entry.drinkType);
    setAlcoholQuantity(String(entry.quantity));
    setAlcoholServingSizeMl(defaults?.servingSizeMl ?? "");
    setAlcoholAbvPercent(representedAbv === null ? "" : String(Number(representedAbv.toFixed(3))));
    setAlcoholStartedAt(`${localDateISO(startedAt)}T${timeInputFromTimestamp(entry.startedAt)}`);
    setAlcoholEndedAt(
      endedAt && Number.isFinite(endedAt.getTime())
        ? `${localDateISO(endedAt)}T${timeInputFromTimestamp(entry.endedAt!)}`
        : ""
    );
    setMedsModalMode("alcohol");
  }

  async function submitAlcoholEntry() {
    if (medsSaving || !alcoholDraftId) return;

    const quantity = Number(alcoholQuantity);
    const startedAtMs = Date.parse(alcoholStartedAt);
    const endedAtMs = alcoholEndedAt ? Date.parse(alcoholEndedAt) : null;

    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      !Number.isFinite(startedAtMs) ||
      (endedAtMs !== null && (!Number.isFinite(endedAtMs) || endedAtMs < startedAtMs))
    ) {
      setMedsError("Add a valid quantity and time range.");
      return;
    }

    const entry: AlcoholEntry = {
      id: alcoholDraftId,
      signalType: "alcohol",
      drinkType: alcoholDrinkType,
      quantity,
      startedAt: new Date(startedAtMs).toISOString(),
      endedAt: endedAtMs === null ? null : new Date(endedAtMs).toISOString(),
      alcoholUnits: editingAlcoholEntry && !alcoholEstimateEdited
        ? editingAlcoholEntry.alcoholUnits ?? null
        : estimatedAlcoholUnits,
      feelingsSymptoms: editingAlcoholEntry?.feelingsSymptoms ?? null,
      createdAt: editingAlcoholEntry?.createdAt,
      updatedAt: editingAlcoholEntry?.updatedAt,
    };

    setMedsSaving(true);
    const saved = editingAlcoholEntry
      ? await updateAlcoholEntry(entry, SYNC_CODE)
      : await saveAlcoholEntry(entry, SYNC_CODE);
    setMedsSaving(false);

    if (!saved) {
      setMedsError("Could not save alcohol entry. Existing data was kept.");
      return;
    }

    setAlcoholEntries((current) => [entry, ...current.filter((existing) => existing.id !== entry.id)]);
    setMedsModalMode(null);
    setMedsError(null);
    setAlcoholDraftId(null);
    setEditingAlcoholEntry(null);
    setMedsDeleteConfirm(false);
  }

  async function removeEditingAlcoholEntry() {
    if (!editingAlcoholEntry || medsSaving) return;
    if (!medsDeleteConfirm) {
      setMedsDeleteConfirm(true);
      return;
    }

    setMedsSaving(true);
    const deleted = await deleteAlcoholEntry(editingAlcoholEntry.id, SYNC_CODE);
    setMedsSaving(false);
    if (!deleted) {
      setMedsError("Could not delete alcohol entry. Existing data was kept.");
      return;
    }

    setAlcoholEntries((current) => current.filter((entry) => entry.id !== editingAlcoholEntry.id));
    setEditingAlcoholEntry(null);
    setAlcoholDraftId(null);
    setMedsDeleteConfirm(false);
    setMedsError(null);
    setMedsModalMode(null);
  }

  function openFeelingModal() {
    const now = new Date();
    setMedsError(null);
    setEditingMedicationEntry(null);
    setMedsDeleteConfirm(false);
    setSelectedFeelingLogs({});
    setFeelingManageOpen(false);
    setCustomFeelingOpen(false);
    setNewFeelingName("");
    setNewFeelingIcon("smile");
    setNewFeelingValence("good");
    setNewFeelingCategory("state");
    setFeelingWhenMode("now");
    setFeelingDate(localDateISO(now));
    setFeelingTime(timeInputFromTimestamp(now.toISOString()));
    setMedsModalMode("feeling");
  }

  function applyCaffeineDrinkDefaults(drinkId: CaffeineDrinkId) {
    const drink = CAFFEINE_DRINK_DEFAULTS.find((option) => option.id === drinkId)!;
    setCaffeineDrinkId(drinkId);
    setCaffeineQuantity(String(drink.shots ?? 1));
    setCaffeineMg(drinkId === "custom" ? "" : String(caffeineMgForQuantity(drink)));
    setCaffeinePresetChanged(true);
  }

  async function submitCaffeineEntry() {
    if (medsSaving) return;

    const editingInput = editingMedicationEntry?.entryType === "input" ? editingMedicationEntry : null;
    const drink = CAFFEINE_DRINK_DEFAULTS.find((option) => option.id === caffeineDrinkId) ?? CAFFEINE_DRINK_DEFAULTS[0];
    const mg = Number(caffeineMg);
    const timestamp =
      caffeineWhenMode === "now" ? new Date().toISOString() : signalTimestampFromInputs(caffeineDate, caffeineTime);

    if (!timestamp || !Number.isFinite(mg) || mg <= 0) {
      setMedsError("Add a valid caffeine amount and time.");
      return;
    }

    const entry: MedicationEntry = {
      id: editingInput?.id ?? createMedicationEntryId(),
      entryType: "input",
      timestamp,
      medication: "Coffee",
      amount: mg,
      unit: "mg",
      metadata: {
        source: "meds_m2_caffeine",
        drinkType: caffeineDrinkId,
        drinkLabel: drink.label,
        ...(editingInput && !caffeinePresetChanged
          ? { size: editingInput.metadata?.size ?? null, shots: editingInput.metadata?.shots ?? null, servings: editingInput.metadata?.servings ?? null }
          : { shots: drink.shots === undefined ? null : Number(caffeineQuantity),
            servings: drink.shots === undefined && drink.id !== "custom" ? Number(caffeineQuantity) : null }),
        note: caffeineNote.trim() || null,
      },
    };

    setMedsSaving(true);
    const saved = editingInput
      ? await updateMedicationEntry(entry, SYNC_CODE)
      : await saveMedicationEntry(entry, SYNC_CODE);
    setMedsSaving(false);

    if (!saved) {
      setMedsError(
        editingInput
          ? "Could not update caffeine. Existing Signals history was kept."
          : "Could not save caffeine. Existing Signals history was kept."
      );
      return;
    }

    setMedicationEntries((prev) =>
      editingInput ? prev.map((existing) => (existing.id === entry.id ? entry : existing)) : [entry, ...prev]
    );
    setEditingMedicationEntry(null);
    setMedsDeleteConfirm(false);
    setMedsModalMode(null);
    setMedsError(null);
  }

  function openMedicationEntryEditor(entry: MedicationEntry) {
    const timestamp = new Date(entry.timestamp);
    setMedsError(null);
    setEditingMedicationEntry(entry);
    setMedsDeleteConfirm(false);

    if (entry.entryType === "input") {
      const knownMedication = MEDICATION_OPTIONS.find(
        (option) => option.id !== "Custom" && option.id === entry.medication
      );

      setDoseMedicationKind(knownMedication?.id ?? "Custom");
      setDoseCustomMedication(knownMedication ? "" : entry.medication ?? "");
      setDoseAmount(entry.amount !== null && entry.amount !== undefined ? formatMedicationAmount(entry.amount) : "");
      setDoseUnit(entry.unit ?? knownMedication?.unit ?? "");
      setDoseWhenMode("manual");
      setDoseDate(localDateISO(timestamp));
      setDoseTime(timeInputFromTimestamp(entry.timestamp));
      if (entry.medication === "Coffee" || isCaffeineEntry(entry)) {
        const metadataDrink = medicationMetadataValue(entry, "drinkType") as CaffeineDrinkId;
        const drink = CAFFEINE_DRINK_DEFAULTS.find((option) => option.id === metadataDrink);
        const count = entry.metadata?.[drink?.shots === undefined ? "servings" : "shots"];
        setCaffeineQuantity(typeof count === "number" && Number.isSafeInteger(count) && count > 0 ? String(count) : String(drink?.shots ?? 1));
        setCaffeinePresetChanged(false);
        setCaffeineDrinkId(drink?.id ?? "custom");
        setCaffeineMg(entry.amount !== null && entry.amount !== undefined ? String(entry.amount) : "");
        setCaffeineWhenMode("manual");
        setCaffeineDate(localDateISO(timestamp));
        setCaffeineTime(timeInputFromTimestamp(entry.timestamp));
        setCaffeineNote(medicationMetadataValue(entry, "note"));
      }
      setMedsModalMode("dose");
      return;
    }

    const feelingLogs = feelingLogsFromEntry(entry);
    if (feelingLogs.length) {
      setFeelingDefinitions((currentDefinitions) => {
        const existingIds = new Set(currentDefinitions.map((definition) => definition.id));
        const missingDefinitions = feelingLogs
          .filter((log) => !existingIds.has(log.id))
          .map((log) => ({
            id: log.id,
            name: log.name,
            icon: log.icon,
            valence: log.valence,
            category: "state" as FeelingCategory,
            active: true,
            custom: true,
          }));
        return missingDefinitions.length ? [...currentDefinitions, ...missingDefinitions] : currentDefinitions;
      });
    }
    setSelectedFeelingLogs(Object.fromEntries(feelingLogs.map((log) => [log.id, { intensity: log.intensity }])));
    setFeelingManageOpen(false);
    setNewFeelingName("");
    setNewFeelingIcon("smile");
    setNewFeelingValence("good");
    setNewFeelingCategory("state");
    setFeelingWhenMode("manual");
    setFeelingDate(localDateISO(timestamp));
    setFeelingTime(timeInputFromTimestamp(entry.timestamp));
    setMedsModalMode("feeling");
  }

  function closeMedsModal() {
    if (medsSaving) return;
    setMedsModalMode(null);
    setMedsError(null);
    setEditingMedicationEntry(null);
    setMedsDeleteConfirm(false);
    setAlcoholDraftId(null);
    setEditingAlcoholEntry(null);
    setAlcoholEstimateEdited(false);
  }

  function toggleStructuredFeeling(id: string) {
    setSelectedFeelingLogs((current) => {
      if (current[id]) {
        const next = { ...current };
        delete next[id];
        return next;
      }
      return { ...current, [id]: { intensity: 3 } };
    });
  }

  function setStructuredFeelingIntensity(id: string, intensity: number) {
    setSelectedFeelingLogs((current) => ({
      ...current,
      [id]: { intensity: clamp(intensity, 1, 5) },
    }));
  }

  async function persistFeelingDefinitions(nextDefinitions: FeelingDefinition[]) {
    const id = feelingDefinitionsEntryId ?? feelingDefinitionsEntry?.id ?? createMedicationEntryId();
    const entry: MedicationEntry = {
      id,
      entryType: "observation",
      timestamp: feelingDefinitionsEntry?.timestamp ?? new Date().toISOString(),
      feeling: FEELING_DEFINITIONS_MARKER,
      valence: "neutral",
      metadata: {
        source: FEELING_DEFINITIONS_SOURCE,
        definitions: nextDefinitions,
      },
      createdAt: feelingDefinitionsEntry?.createdAt,
      updatedAt: feelingDefinitionsEntry?.updatedAt,
    };

    setMedsSaving(true);
    const saved = feelingDefinitionsEntry
      ? await updateMedicationEntry(entry, SYNC_CODE)
      : await saveMedicationEntry(entry, SYNC_CODE);
    setMedsSaving(false);

    if (!saved) {
      setMedsError("Could not save feeling settings. Existing Signals history was kept.");
      return false;
    }

    setFeelingDefinitions(nextDefinitions);
    setFeelingDefinitionsEntryId(id);
    setMedicationEntries((prev) =>
      prev.some((existing) => existing.id === id)
        ? prev.map((existing) => (existing.id === id ? entry : existing))
        : [entry, ...prev]
    );
    setMedsError(null);
    return true;
  }

  async function addCustomFeelingDefinition() {
    const name = newFeelingName.trim();
    if (!name) {
      setMedsError("Add a feeling name first.");
      return;
    }

    const id = `custom_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${Date.now().toString(36)}`;
    const definition: FeelingDefinition = {
      id,
      name,
      icon: newFeelingIcon,
      valence: newFeelingValence,
      category: newFeelingCategory,
      active: true,
      custom: true,
    };
    const saved = await persistFeelingDefinitions([...feelingDefinitions, definition]);
    if (!saved) return;
    setNewFeelingName("");
    setNewFeelingIcon("smile");
    setNewFeelingValence("good");
    setNewFeelingCategory("state");
    setCustomFeelingOpen(false);
    setSelectedFeelingLogs((current) => ({ ...current, [id]: { intensity: 3 } }));
  }

  async function updateFeelingDefinition(id: string, patch: Partial<FeelingDefinition>) {
    const nextDefinitions = feelingDefinitions.map((definition) =>
      definition.id === id ? { ...definition, ...patch } : definition
    );
    await persistFeelingDefinitions(nextDefinitions);
  }

  async function submitDose() {
    if (medsSaving) return;

    const editingInput = editingMedicationEntry?.entryType === "input" ? editingMedicationEntry : null;
    const selected = MEDICATION_OPTIONS.find((option) => option.id === doseMedicationKind);
    const medication = doseMedicationKind === "Custom" ? doseCustomMedication.trim() : doseMedicationKind;
    const unit = doseUnit.trim() || selected?.unit || null;
    const amount = doseAmount.trim() ? Number(doseAmount) : null;
    const timestamp =
      doseWhenMode === "now" ? new Date().toISOString() : signalTimestampFromInputs(doseDate, doseTime);

    if (!medication || !timestamp || (amount !== null && (!Number.isFinite(amount) || amount <= 0))) {
      setMedsError("Add what you took, and use a valid amount/time.");
      return;
    }

    const entry: MedicationEntry = {
      id: editingInput?.id ?? createMedicationEntryId(),
      entryType: "input",
      timestamp,
      medication,
      amount,
      unit,
      metadata: editingInput?.metadata ?? { source: "meds_v1" },
      createdAt: editingInput?.createdAt,
      updatedAt: editingInput?.updatedAt,
    };

    setMedsSaving(true);
    const saved = editingInput
      ? await updateMedicationEntry(entry, SYNC_CODE)
      : await saveMedicationEntry(entry, SYNC_CODE);
    setMedsSaving(false);

    if (!saved) {
      setMedsError(
        editingInput ? "Could not update dose. Existing Signals history was kept." : "Could not save dose. Existing Signals history was kept."
      );
      return;
    }

    setMedicationEntries((prev) =>
      editingInput ? prev.map((existing) => (existing.id === entry.id ? entry : existing)) : [entry, ...prev]
    );
    setEditingMedicationEntry(null);
    setMedsDeleteConfirm(false);
    setMedsModalMode(null);
  }

  async function submitFeeling() {
    if (medsSaving) return;

    const editingObservation =
      editingMedicationEntry?.entryType === "observation" ? editingMedicationEntry : null;
    const timestamp =
      feelingWhenMode === "now" ? new Date().toISOString() : medicationTimestampFromInputs(feelingDate, feelingTime);
    const selectedLogs = Object.entries(selectedFeelingLogs)
      .map(([id, log]) => {
        const definition = feelingDefinitions.find((item) => item.id === id);
        if (!definition) return null;
        return { definition, intensity: log.intensity };
      })
      .filter((log): log is { definition: FeelingDefinition; intensity: number } => Boolean(log));

    if (!selectedLogs.length || !timestamp) {
      setMedsError("Select at least one feeling and a valid time.");
      return;
    }

    const feelingLogs = selectedLogs.map(({ definition, intensity }) => ({
      feelingId: definition.id,
      nameSnapshot: definition.name,
      iconSnapshot: definition.icon,
      valenceSnapshot: definition.valence,
      intensity,
    }));
    const baseMetadata = {
      source: "meds_structured_feelings",
      feelingLogs,
    };
    const primaryLog = selectedLogs[0];
    const entry: MedicationEntry = {
      id: editingObservation?.id ?? createMedicationEntryId(),
      entryType: "observation",
      timestamp,
      feeling: feelingLogs.map((log) => log.nameSnapshot).join(", "),
      valence:
        primaryLog.definition.valence === "good"
          ? "positive"
          : primaryLog.definition.valence === "bad"
            ? "negative"
            : "neutral",
      intensity: primaryLog.intensity <= 2 ? "low" : primaryLog.intensity >= 4 ? "high" : "medium",
      metadata: baseMetadata,
      createdAt: editingObservation?.createdAt,
      updatedAt: editingObservation?.updatedAt,
    };

    setMedsSaving(true);
    const saved = editingObservation
      ? await updateMedicationEntry(entry, SYNC_CODE)
      : await saveMedicationEntry(entry, SYNC_CODE);
    setMedsSaving(false);

    if (!saved) {
      setMedsError(
        editingObservation
          ? "Could not update feeling. Existing Signals history was kept."
          : "Could not save feeling. Existing Signals history was kept."
      );
      return;
    }

    setMedicationEntries((prev) =>
      editingObservation ? prev.map((existing) => (existing.id === entry.id ? entry : existing)) : [entry, ...prev]
    );
    setEditingMedicationEntry(null);
    setMedsDeleteConfirm(false);
    setMedsModalMode(null);
  }

  async function deleteEditingMedicationEntry() {
    if (!editingMedicationEntry || medsSaving) return;

    setMedsSaving(true);
    const deleted = await deleteMedicationEntry(editingMedicationEntry.id, SYNC_CODE);
    setMedsSaving(false);

    if (!deleted) {
      setMedsError("Could not delete entry. Existing Signals history was kept.");
      return;
    }

    setMedicationEntries((prev) => prev.filter((entry) => entry.id !== editingMedicationEntry.id));
    setEditingMedicationEntry(null);
    setMedsDeleteConfirm(false);
    setMedsError(null);
    setMedsModalMode(null);
  }

  const dashboardCommitments = useMemo(() => activeTasks
    .filter((task) => task.status !== "completed" && (task.status !== "frozen" || task.commitment?.type === "ongoing"))
    .map((task) => ({ task, total: urgencyScore(task, weights) }))
    .sort((a, b) => b.total - a.total ||
      (a.task.due || "9999-12-31").localeCompare(b.task.due || "9999-12-31") ||
      priorityRank(a.task.priority) - priorityRank(b.task.priority) ||
      (b.task.createdAt ?? 0) - (a.task.createdAt ?? 0)), [activeTasks, weights]);

  const dashboardRankedTasks = dashboardCommitments.filter(({ task }) => task.status !== "frozen");
  const attentionWeek = useMemo(() => clientToday ? plannerWeekDaysForAnchor(clientToday) : [], [clientToday]);
  const activityTotals = useMemo(() => commitmentLogTotals(timeLogs, attentionWeek), [timeLogs, attentionWeek]);

  const focusConfig = useMemo(() => savedFocus?.config ?? initialFocusConfig(categories), [savedFocus, categories]);
  const selectedFocusId = focusConfig.groups.some(({ id }) => id === focusId) ? focusId : "all";
  useEffect(() => {
    const strip = focusStripRef.current;
    const selected = strip?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!strip || !selected) return;
    const left = selected.offsetLeft - strip.clientWidth + selected.offsetWidth + 4;
    if (left > strip.scrollLeft) strip.scrollLeft = left;
    if (selected.offsetLeft < strip.scrollLeft) strip.scrollLeft = selected.offsetLeft;
  }, [selectedFocusId, dashboardView, focusConfig]);
  const inSelectedFocus = (task: Task) => matchesFocus(focusConfig, selectedFocusId, task.courseId);
  const isAttentionDeferred = (task: Task) => attentionDeferrals[task.id] ?? task.attentionDeferred === true;
  const deferredAttentionTasks = dashboardCommitments.filter(({ task }) => isAttentionDeferred(task) && inSelectedFocus(task));
  const visibleAttentionIds = new Set(filtered.map(({ id }) => id));
  const dashboardAttentionTasks = dashboardCommitments.filter(({ task }) =>
    !isAttentionDeferred(task) && inSelectedFocus(task) && visibleAttentionIds.has(task.id) && attentionIncludedCategoryIdSet.has(task.courseId));
  const attentionActionTask = dashboardAttentionTasks.find(({ task }) => task.id === attentionActionTaskId)?.task;
  const attentionActionCategory = activeCategories.find(({ id }) => id === attentionActionTask?.courseId);

  async function changeAttentionDeferral(taskId: string, deferred: boolean) {
    if (!tasksLoaded || attentionDeferralSavingId) return;
    setAttentionDeferralSavingId(taskId);
    setAttentionDeferralError(null);
    try {
      const store = taskStoreRef.current ?? await getTaskStore();
      if (!await store.setAttentionDeferred(SYNC_CODE, taskId, deferred)) throw new Error("Deferral was not saved");
      setAttentionDeferrals((previous) => ({ ...previous, [taskId]: deferred }));
      if (deferred) setAttentionActionTaskId(null);
    } catch {
      setAttentionDeferralError(deferred ? "Could not defer this task. Try again." : "Could not restore this task. Try again.");
    } finally {
      setAttentionDeferralSavingId(null);
    }
  }

  const dashboardCategories = useMemo(() => {
    const byId = new Map(activeCategories.map((category) => [category.id, {
      category, rows: [] as typeof dashboardRankedTasks, total: 0,
    }]));
    for (const row of dashboardRankedTasks) {
      const group = byId.get(row.task.courseId || firstCategoryId);
      if (!group) continue;
      group.rows.push(row);
      group.total += row.total;
    }
    return [...byId.values()].sort((a, b) => Number(!a.rows.length) - Number(!b.rows.length) || b.total - a.total);
  }, [activeCategories, dashboardRankedTasks, firstCategoryId]);

  function renderDashboardRows(rows: typeof dashboardRankedTasks, onSelect = openEdit, compact = false) {
    if (!rows.length) return <p className="py-5 text-sm text-slate-500">No tasks to show.</p>;
    const colours = visualAttentionScores(rows.map(({ total }) => total));
    return (
      <ol className="divide-y divide-slate-200/70">
        {rows.map(({ task, total }, index) => {
          const category = activeCategories.find(({ id }) => id === (task.courseId || firstCategoryId));
          const Icon = category ? categoryIcon(category) : Shapes;
          const appearance = categoryAppearance(category?.colour);
          const section = compact ? attentionSection(task) : null;
          const invested = activityTotals.get(task.id);
          const weeklyTarget = section === "ongoing" ? weeklyTargetFor(task.commitment, category?.editorTemplate) : null;
          const tone = dashboardScoreColour(colours[index].visualAttentionScore);
          return (
            <li key={task.id}>
              <button type="button" onClick={() => onSelect(task)}
                className={`grid w-full items-center gap-2 rounded-lg px-1 text-left hover:bg-slate-100/70 focus-visible:outline focus-visible:outline-slate-500 sm:gap-3 ${compact ? "min-h-12 grid-cols-[2ch_1.75rem_minmax(0,1fr)] py-1.5" : "min-h-16 grid-cols-[2ch_3rem_minmax(0,1fr)] py-2"}`}>
                <span className="text-right text-xs tabular-nums text-slate-500">{index + 1}</span>
                <span className="flex min-w-0 flex-col items-center gap-0.5">
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${appearance.className}`} style={appearance.style}>
                    <Icon className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  <span className={compact ? "sr-only" : "w-full text-center text-[9px] leading-tight text-slate-500 [overflow-wrap:anywhere]"}>{category ? categoryHeaderName(category) : courseLabel(task.courseId)}</span>
                </span>
                <span className="min-w-0">
                  <span className="block break-words text-[15px] font-semibold leading-snug text-slate-950 sm:text-base">{task.title}</span>
                  {section === "ongoing" ? (
                    <span className="mt-1 grid gap-1 text-xs text-slate-500">
                      <span>{task.status === "frozen" ? "Paused · " : ""}{invested?.lastDate ? `Last worked ${invested.lastDate}` : "No recorded work"} · {taskTimeLabel(invested?.hours ?? 0)} invested</span>
                      {weeklyTarget ? <>
                        <span>{taskTimeLabel(invested?.weekHours ?? 0)} / {taskTimeLabel(weeklyTarget)} this week</span>
                        <span role="progressbar" aria-label="Weekly time target" aria-valuenow={Math.min(weeklyTarget, invested?.weekHours ?? 0)} aria-valuemax={weeklyTarget} className="h-1 rounded-full bg-slate-200">
                          <span className="block h-full rounded-full bg-teal-500" style={{ width: `${Math.min(100, (invested?.weekHours ?? 0) / weeklyTarget * 100)}%` }} />
                        </span>
                      </> : null}
                    </span>
                  ) : <>
                  {section === "deadlines" && task.due ? <span className={`mt-0.5 block text-xs ${task.due <= clientToday ? "font-medium text-rose-700" : "text-slate-500"}`}>{deadlineCountdown(task.due, clientToday)}</span> : null}
                  <span className="mt-0.5 flex items-center gap-2">
                    <span className="block h-1 min-w-0 flex-1 rounded-full bg-slate-200/80" aria-hidden>
                      <span className={`block h-full rounded-full ${tone.bar}`} style={{ width: `${total}%` }} />
                    </span>
                    <span className={`text-sm font-semibold tabular-nums ${tone.text}`} aria-label={`Attention score ${Math.round(total)}`}>{Math.round(total)}</span>
                  </span>
                  </>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    );
  }

  const focusSummary = summarizeDashboardFocus(
    dashboardCommitments.filter(({ task }) => inSelectedFocus(task)),
    isAttentionDeferred,
    attentionWeek,
  );
  const focusTopCategories = dashboardCategories
    .filter(({ category, rows }) => rows.length && matchesFocus(focusConfig, selectedFocusId, category.id))
    .slice(0, 3);

  const selectedDashboardCategory = dashboardCategories.find(({ category }) => category.id === dashboardCategoryId);

  const plannerAnchor = isValidISODate(plannerAnchorDate)
    ? plannerAnchorDate
    : isValidISODate(clientToday)
      ? clientToday
      : "2026-08-23";
  const plannerWeekDays = useMemo(() => plannerWeekDaysForAnchor(plannerAnchor), [plannerAnchor]);
  const plannerWeekLabel = useMemo(() => formatPlannerWeekRange(plannerWeekDays), [plannerWeekDays]);
  const plannerMonthDays = useMemo(() => plannerMonthDaysForAnchor(plannerAnchor), [plannerAnchor]);
  const plannerMonthLabel = useMemo(() => formatPlannerMonthLabel(plannerAnchor), [plannerAnchor]);
  const plannerThreeMonths = useMemo(() => plannerThreeMonthsForAnchor(plannerAnchor), [plannerAnchor]);
  const plannerThreeMonthLabel = useMemo(() => formatPlannerThreeMonthLabel(plannerThreeMonths), [plannerThreeMonths]);
  const plannerThreeMonthVisibleRange = useMemo(() => plannerMonthsVisibleRange(plannerThreeMonths), [plannerThreeMonths]);
  const plannerYearMonths = useMemo(() => plannerYearMonthsForAnchor(plannerAnchor), [plannerAnchor]);
  const plannerYearLabel = useMemo(() => formatPlannerYearLabel(plannerAnchor), [plannerAnchor]);
  const plannerHours = useMemo(() => plannerHourLabels(), []);
  const plannerWeekStart = plannerWeekDays[0] ?? plannerAnchor;
  const plannerWeekEnd = plannerWeekDays[6] ?? plannerAnchor;
  const plannerVisibleRange = useMemo(() => {
    if (plannerView === "week") return { start: plannerWeekStart, end: plannerWeekEnd };
    if (plannerView === "month") {
      return {
        start: plannerMonthDays[0]?.date ?? plannerAnchor,
        end: plannerMonthDays[plannerMonthDays.length - 1]?.date ?? plannerAnchor,
      };
    }
    if (plannerView === "three_month") return plannerThreeMonthVisibleRange;
    return { start: `${plannerYearLabel}-01-01`, end: `${plannerYearLabel}-12-31` };
  }, [
    plannerAnchor,
    plannerMonthDays,
    plannerThreeMonthVisibleRange,
    plannerView,
    plannerWeekEnd,
    plannerWeekStart,
    plannerYearLabel,
  ]);
  const plannerCalendarBaseEventsForRender = useMemo(() => {
    if (!plannerInteraction) return calendarEvents;
    const hasRealEvent = calendarEvents.some((event) => event.id === plannerInteraction.eventId);
    const mapped = calendarEvents.map((event) =>
      event.id === plannerInteraction.eventId ? plannerInteraction.previewEvent : event
    );
    return hasRealEvent ? mapped : [...mapped, plannerInteraction.previewEvent];
  }, [calendarEvents, plannerInteraction]);
  const plannerCalendarEventsForRender = useMemo(() => {
    return expandRecurringPlannerEvents(
      plannerCalendarBaseEventsForRender,
      plannerVisibleRange.start,
      plannerVisibleRange.end
    );
  }, [plannerCalendarBaseEventsForRender, plannerVisibleRange]);
  const plannerGoogleEventsForRender = useMemo(() => {
    return googleCalendarEvents.filter((event) => {
      const span = googleEventDateSpan(event);
      return Boolean(span && span.start <= plannerVisibleRange.end && span.end >= plannerVisibleRange.start);
    });
  }, [googleCalendarEvents, plannerVisibleRange]);
  const plannerTaskDeadlinesByDate = useMemo(() => {
    return activeTasks.reduce<Record<string, Task[]>>((groups, task) => {
      const hasFixedDate =
        task.deadlineMode === "date" || (!task.deadlineMode && Boolean(task.due));
      if (
        task.status === "completed" ||
        !hasFixedDate ||
        !task.due ||
        !isValidISODate(task.due)
      ) {
        return groups;
      }

      groups[task.due] = [...(groups[task.due] ?? []), task];
      return groups;
    }, {});
  }, [activeTasks]);
  const plannerWeekEvents = useMemo(() => {
    return plannerCalendarEventsForRender.filter((event) => calendarEventIntersectsWeek(event, plannerWeekStart, plannerWeekEnd));
  }, [plannerCalendarEventsForRender, plannerWeekEnd, plannerWeekStart]);
  const plannerWeekGoogleEvents = useMemo(() => {
    return plannerGoogleEventsForRender.filter((event) => googleEventIntersectsWeek(event, plannerWeekStart, plannerWeekEnd));
  }, [plannerGoogleEventsForRender, plannerWeekEnd, plannerWeekStart]);
  const plannerTaskDeadlinesInWeekByDate = useMemo(() => {
    return plannerWeekDays.reduce<Record<string, Task[]>>((groups, day) => {
      groups[day] = plannerTaskDeadlinesByDate[day] ?? [];
      return groups;
    }, {});
  }, [plannerTaskDeadlinesByDate, plannerWeekDays]);
  const plannerWeekAllDaySpans = useMemo(() => {
    const items: PlannerDateItem[] = [
      ...plannerWeekEvents
        .filter((event) => plannerEventRendersAsAllDaySpan(event) && event.startDate)
        .map((event) => ({ sourceType: "calendar_event" as const, event })),
      ...plannerWeekGoogleEvents
        .filter((event) => event.allDay && event.startDate)
        .map((event) => ({ sourceType: "google_event" as const, event })),
      ...plannerWeekDays.flatMap((day) =>
        (plannerTaskDeadlinesInWeekByDate[day] ?? []).map((task) => ({
          sourceType: "task_deadline" as const,
          task,
          date: day,
        }))
      ),
    ];
    return plannerAllDaySpansForDays(plannerWeekDays, items);
  }, [plannerTaskDeadlinesInWeekByDate, plannerWeekDays, plannerWeekEvents, plannerWeekGoogleEvents]);
  const plannerTimedLayoutsByDate = useMemo(() => {
    return plannerWeekDays.reduce<
      Record<string, Array<ReturnType<typeof layoutPlannerTimedEvents>[number]>>
    >((groups, day) => {
      const dayEvents = plannerWeekEvents.filter((event) => {
        if (getCalendarEventTimeMode(event) === "daypart") {
          return event.startDate === day;
        }
        if (event.allDay || !event.startAt) return false;
        const startDate = eventLocalDate(event.startAt);
        const endDate = eventLocalDate(event.endAt) || startDate;
        return Boolean(startDate && endDate && startDate <= day && endDate >= day);
      });
      groups[day] = layoutPlannerTimedEvents(dayEvents, day);
      return groups;
    }, {});
  }, [plannerWeekDays, plannerWeekEvents]);
  const plannerGoogleTimedLayoutsByDate = useMemo(() => {
    return plannerWeekDays.reduce<
      Record<string, Array<ReturnType<typeof layoutPlannerTimedEvents>[number] & { googleEvent: GoogleCalendarEvent }>>
    >((groups, day) => {
      const dayEvents = plannerWeekGoogleEvents.filter((event) => {
        if (event.allDay || !event.startAt) return false;
        const startDate = eventLocalDate(event.startAt);
        const endDate = eventLocalDate(event.endAt) || startDate;
        return Boolean(startDate && endDate && startDate <= day && endDate >= day);
      });
      groups[day] = layoutPlannerTimedEvents(dayEvents.map(googleEventAsPlannerCalendarEvent), day).map((layout) => {
        const googleEvent = dayEvents.find((event) => `google:${event.id}` === layout.event.id) ?? dayEvents[0];
        return { ...layout, googleEvent };
      });
      return groups;
    }, {});
  }, [plannerWeekDays, plannerWeekGoogleEvents]);
  const plannerMobileWeekDate = plannerWeekDays.includes(plannerMobileSelectedDate)
    ? plannerMobileSelectedDate
    : plannerWeekDays.includes(clientToday)
      ? clientToday
      : plannerWeekDays[0] ?? plannerAnchor;
  const plannerMobileWeekItems = useMemo(() => {
    return plannerItemsForDate(
      plannerMobileWeekDate,
      plannerCalendarEventsForRender,
      plannerTaskDeadlinesByDate,
      plannerGoogleEventsForRender
    );
  }, [plannerCalendarEventsForRender, plannerGoogleEventsForRender, plannerMobileWeekDate, plannerTaskDeadlinesByDate]);
  const plannerMobileAllDayItems = useMemo(() => {
    return plannerMobileWeekItems.filter((item) => {
      if (item.sourceType === "task_deadline") return true;
      if (item.sourceType === "google_event") return item.event.allDay || !item.event.startAt;
      return (
        plannerEventRendersAsAllDaySpan(item.event) ||
        (!item.event.startAt && getCalendarEventTimeMode(item.event) !== "daypart")
      );
    });
  }, [plannerMobileWeekItems]);
  const plannerMobileTimedLayouts = plannerTimedLayoutsByDate[plannerMobileWeekDate] ?? [];
  const plannerMobileGoogleTimedLayouts = plannerGoogleTimedLayoutsByDate[plannerMobileWeekDate] ?? [];
  const plannerMobileTimedLayoutItems = useMemo(() => {
    return [
      ...plannerMobileTimedLayouts.map((layout) => ({ ...layout, sourceType: "calendar_event" as const })),
      ...plannerMobileGoogleTimedLayouts.map((layout) => ({ ...layout, sourceType: "google_event" as const })),
    ].sort((a, b) => a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes);
  }, [plannerMobileGoogleTimedLayouts, plannerMobileTimedLayouts]);
  const plannerMonthGrid = useMemo(() => {
    const month = plannerThreeMonths[0];
    return buildPlannerMonthGridData(
      month,
      plannerCalendarEventsForRender,
      plannerTaskDeadlinesByDate,
      plannerGoogleEventsForRender
    );
  }, [plannerCalendarEventsForRender, plannerGoogleEventsForRender, plannerTaskDeadlinesByDate, plannerThreeMonths]);
  const plannerMobileMonthDate = plannerMobileMonthSelectedDate && plannerMonthGrid.eventsByDate[plannerMobileMonthSelectedDate]
    ? plannerMobileMonthSelectedDate
    : null;
  const plannerMobileMonthSelectedItems = plannerMobileMonthDate
    ? plannerMonthGrid.eventsByDate[plannerMobileMonthDate] ?? []
    : [];
  const plannerThreeMonthGrids = useMemo(() => {
    return plannerThreeMonths.map((month) =>
      buildPlannerMonthGridData(month, plannerCalendarEventsForRender, plannerTaskDeadlinesByDate, plannerGoogleEventsForRender)
    );
  }, [plannerCalendarEventsForRender, plannerGoogleEventsForRender, plannerTaskDeadlinesByDate, plannerThreeMonths]);
  const plannerYearEventsByDate = useMemo(() => {
    const yearStart = `${plannerYearLabel}-01-01`;
    const yearEnd = `${plannerYearLabel}-12-31`;
    const groups: Record<string, PlannerDateItem[]> = {};

    plannerCalendarEventsForRender.forEach((event) => {
      const span = eventDateSpan(event);
      if (!span || span.end < yearStart || span.start > yearEnd) return;

      let cursor = span.start < yearStart ? yearStart : span.start;
      const end = span.end > yearEnd ? yearEnd : span.end;

      while (cursor <= end) {
        groups[cursor] = [...(groups[cursor] ?? []), { sourceType: "calendar_event", event }];
        cursor = addDaysISO(cursor, 1);
      }
    });

    plannerGoogleEventsForRender.forEach((event) => {
      const span = googleEventDateSpan(event);
      if (!span || span.end < yearStart || span.start > yearEnd) return;

      let cursor = span.start < yearStart ? yearStart : span.start;
      const end = span.end > yearEnd ? yearEnd : span.end;

      while (cursor <= end) {
        groups[cursor] = [...(groups[cursor] ?? []), { sourceType: "google_event", event }];
        cursor = addDaysISO(cursor, 1);
      }
    });

    Object.entries(plannerTaskDeadlinesByDate).forEach(([date, deadlineTasks]) => {
      if (date < yearStart || date > yearEnd) return;
      groups[date] = [
        ...(groups[date] ?? []),
        ...deadlineTasks.map((task) => ({ sourceType: "task_deadline" as const, task, date })),
      ];
    });

    return groups;
  }, [plannerCalendarEventsForRender, plannerGoogleEventsForRender, plannerTaskDeadlinesByDate, plannerYearLabel]);
  const plannerTaskOptions = useMemo(() => {
    const options = activeTasks
      .filter((task) => task.status !== "completed")
      .slice()
      .sort((a, b) => a.title.localeCompare(b.title));
    const selectedTask = plannerEventDraft?.taskId
      ? activeTasks.find((task) => task.id === plannerEventDraft.taskId)
      : null;

    if (selectedTask && !options.some((task) => task.id === selectedTask.id)) {
      return [selectedTask, ...options];
    }

    return options;
  }, [activeTasks, plannerEventDraft?.taskId]);
  const plannerDraftShowsEndDate = Boolean(
    plannerEventDraft &&
      (plannerEventDraft.eventType === "travel" ||
        plannerEventDraft.endDate > plannerEventDraft.date)
  );
  const plannerIsCurrentWeek = Boolean(clientToday && plannerWeekDays.includes(clientToday));
  const currentTimeTop =
    plannerIsCurrentWeek && clientNowMs
      ? (() => {
          const now = new Date(clientNowMs);
          const minutes = now.getHours() * 60 + now.getMinutes();
          const startMinutes = PLANNER_START_HOUR * 60;
          const endMinutes = PLANNER_END_HOUR * 60;
          if (minutes < startMinutes || minutes > endMinutes) return null;
          return ((minutes - startMinutes) / 60) * PLANNER_HOUR_HEIGHT;
        })()
      : null;

  useEffect(() => {
    if (mode !== "planner" || plannerView !== "week") return;

    plannerWeekScrollRef.current?.scrollTo({
      top: Math.max(0, (9 - PLANNER_START_HOUR) * PLANNER_HOUR_HEIGHT),
    });
  }, [mode, plannerView, plannerWeekDays[0]]);

  useEffect(() => {
    if (!plannerInteraction) return;

    function updatePreview(clientX: number, clientY: number) {
      setPlannerInteraction((current) => {
        if (!current) return current;

        const deltaX = clientX - current.pointerStartX;
        const deltaY = clientY - current.pointerStartY;
        const hasMoved = current.hasMoved || Math.abs(deltaX) > 4 || Math.abs(deltaY) > 4;
        const visibleStartMinutes = PLANNER_START_HOUR * 60;
        const visibleEndMinutes = PLANNER_END_HOUR * 60;
        const originalStartDate = eventLocalDate(current.originalEvent.startAt) ?? plannerWeekDays[0];
        let nextStartDate = originalStartDate;
        let nextStartMinutes = current.originalStartMinutes;
        let nextEndMinutes = current.originalEndMinutes;

        if (current.kind === "move") {
          const rawDayIndex = Math.floor((clientX - current.gridLeft - 64) / current.dayWidth);
          const dayIndex = clamp(rawDayIndex, 0, plannerWeekDays.length - 1);
          nextStartDate = plannerWeekDays[dayIndex] ?? originalStartDate;
          nextStartMinutes = snapPlannerMinutes(
            current.originalStartMinutes + (deltaY / PLANNER_HOUR_HEIGHT) * 60
          );
          nextStartMinutes = clamp(
            nextStartMinutes,
            visibleStartMinutes,
            visibleEndMinutes - current.originalDurationMinutes
          );
          nextEndMinutes = nextStartMinutes + current.originalDurationMinutes;
        } else {
          nextStartDate = originalStartDate;
          nextEndMinutes = snapPlannerMinutes(
            current.originalEndMinutes + (deltaY / PLANNER_HOUR_HEIGHT) * 60
          );
          nextEndMinutes = clamp(
            nextEndMinutes,
            current.originalStartMinutes + PLANNER_SNAP_MINUTES,
            visibleEndMinutes
          );
        }

        const startAt =
          current.kind === "move"
            ? isoFromLocalDateMinutes(nextStartDate, nextStartMinutes)
            : current.originalEvent.startAt;
        const endAt = isoFromLocalDateMinutes(nextStartDate, nextEndMinutes);

        if (!startAt || !endAt) return { ...current, hasMoved };

        return {
          ...current,
          hasMoved,
          previewEvent: {
            ...current.previewEvent,
            startAt,
            endAt,
          },
        };
      });
    }

    function onPointerMove(event: PointerEvent) {
      updatePreview(event.clientX, event.clientY);
    }

    function onPointerUp() {
      setPlannerInteraction((current) => {
        if (!current) return current;

        if (!current.hasMoved) {
          return null;
        }

        suppressPlannerEventClickRef.current = true;
        setTimeout(() => {
          suppressPlannerEventClickRef.current = false;
        }, 0);

        void (async () => {
          const eventToSave = exceptionEventForPlannerOccurrence(current.previewEvent);
          const savedEvent = await savePlannerCalendarEvent(eventToSave);

          if (!savedEvent) {
            console.warn("Failed to save moved/resized calendar event. Reverting preview.", {
              id: current.eventId,
            });
            return;
          }

          setCalendarEvents((prev) => {
            const exists = prev.some((event) => event.id === savedEvent.id);
            return exists
              ? prev.map((event) => (event.id === savedEvent.id ? savedEvent : event))
              : [...prev, savedEvent];
          });
        })();

        return null;
      });
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp, { once: true });

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [plannerInteraction, plannerWeekDays]);

  const loggerDateRange = useMemo(() => {
    return loggerDateRangeForMode(
      loggerRangeMode,
      loggerAnchorDate,
      customStartDate,
      customEndDate
    );
  }, [customEndDate, customStartDate, loggerAnchorDate, loggerRangeMode]);

  const loggerPeriodLabel = useMemo(() => {
    return formatLoggerPeriod(loggerRangeMode, loggerDateRange, loggerAnchorDate || todayISO());
  }, [loggerAnchorDate, loggerDateRange, loggerRangeMode]);

  const loggerDays = useMemo(() => {
    if (loggerRangeMode === "year") return [];
    return loggerDaysForRange(loggerDateRange);
  }, [loggerDateRange, loggerRangeMode]);
  const loggerMobileDate = loggerDays.includes(loggerMobileSelectedDate)
    ? loggerMobileSelectedDate
    : loggerDays.includes(clientToday)
      ? clientToday
      : loggerDays[0] ?? loggerDateRange.start;
  const useCompactLoggerGrid =
    loggerRangeMode === "month" || (loggerRangeMode === "custom" && loggerDays.length > 7);

  useEffect(() => {
    if (loggerRangeMode === "month" || loggerRangeMode === "custom") {
      loggerGridScrollRef.current?.scrollTo({ left: 0 });
    }
  }, [loggerDateRange.end, loggerDateRange.start, loggerRangeMode]);

  const logsInRange = useMemo(() => {
    return closedTimeLogs.filter((log) => log.date >= loggerDateRange.start && log.date <= loggerDateRange.end);
  }, [closedTimeLogs, loggerDateRange]);

  const openTimeLogs = useMemo(() => {
    return timeLogs
      .filter(isOpenTimeLog)
      .slice()
      .sort((a, b) => {
        const dateCompare = b.date.localeCompare(a.date);
        if (dateCompare !== 0) return dateCompare;
        return (b.startTime ?? "").localeCompare(a.startTime ?? "");
      });
  }, [timeLogs]);

  const calculatedLogHours = useMemo(() => {
    return calculateTimeLogWorkingDuration({ ...(editingLogSnapshot ?? {}), date: logDate, startTime: logStartTime } as TimeLog,
      logEndDate || logDate, logEndTime)?.hours ?? null;
  }, [editingLogSnapshot, logDate, logEndDate, logEndTime, logStartTime]);
  const isCalculatedLogDuration = calculatedLogHours !== null;
  const displayedLogHoursInput = isCalculatedLogDuration
    ? formatHourInput(calculatedLogHours)
    : logHoursInput;

  useEffect(() => {
    if (calculatedLogHours !== null) {
      setLogHoursInput(formatHourInput(calculatedLogHours));
    }
  }, [calculatedLogHours]);

  const loggerAllTasks = useMemo(() => [...tasks, ...loggerOnlyTasks], [tasks, loggerOnlyTasks]);
  const loggerTaskById = useMemo(() => Object.fromEntries(loggerAllTasks.map(task => [task.id, task])), [loggerAllTasks]);
  const loggerTaskNameById = useMemo(() => Object.fromEntries(loggerAllTasks.map(task => [task.id, task.title])), [loggerAllTasks]);
  const loggerVisibleTasks = useMemo(() => [...filtered, ...loggerOnlyTasks.filter(task => !task.deletedAt)], [filtered, loggerOnlyTasks]);
  const loggerTasks = useMemo(() => {
    const taskIdsWithLogs = new Set(closedTimeLogs.map((log) => log.taskId));

    return loggerVisibleTasks
      .filter((task) => loggerTaskFilter === "all" || task.id === loggerTaskFilter)
      .filter((task) => taskIdsWithLogs.has(task.id))
      .slice()
      .sort((a, b) => {
        const aHours = closedTimeLogs
            .filter((log) => log.taskId === a.id)
            .reduce((sum, log) => sum + (log.hours ?? 0), 0);
        const bHours = closedTimeLogs
            .filter((log) => log.taskId === b.id)
            .reduce((sum, log) => sum + (log.hours ?? 0), 0);

        if (bHours !== aHours) return bHours - aHours;
        return a.title.localeCompare(b.title);
      });
  }, [closedTimeLogs, loggerVisibleTasks, loggerTaskFilter]);

  const taskNameById = useMemo(() => {
    return Object.fromEntries(tasks.map((task) => [task.id, task.title]));
  }, [tasks]);

  const taskById = useMemo(() => {
    return Object.fromEntries(tasks.map((task) => [task.id, task]));
  }, [tasks]);

  const categoryById = useMemo(() => {
    return Object.fromEntries([...fallbackCategories, ...categories].map((category) => [category.id, category]));
  }, [categories]);

  function renderCategoryIdentity(categoryId: string, compact = true) {
    const category = categoryById[categoryId];
    return category ? <CategoryIdentity category={category} compact={compact} /> : <span>{categoryId}</span>;
  }

  const logTaskOptions = useMemo(() => {
    const options = loggerAllTasks.filter(task => !task.deletedAt)
      .filter((task) => task.status !== "completed")
      .slice()
      .sort((a, b) => a.title.localeCompare(b.title));
    const selectedTask = logTaskId ? loggerAllTasks.find((task) => task.id === logTaskId) : null;

    if (selectedTask && !options.some((task) => task.id === selectedTask.id)) {
      return [selectedTask, ...options];
    }

    return options;
  }, [loggerAllTasks, logTaskId]);

  const temporalLogRows = useMemo(() => {
    return logsInRange
      .filter((log) => loggerTaskFilter === "all" || log.taskId === loggerTaskFilter)
      .map((log) => {
        const task = loggerTaskById[log.taskId] ?? null;
        const category = task ? categoryById[task.courseId] ?? null : null;
        const exactDuration = exactTimeLogDuration(log);
        const startMinutes = timeLogTimeToMinutes(log.startTime);
        const bucket = exactDuration !== null ? timeOfDayBucketForLog(log) : null;
        return {
          log,
          task,
          taskTitle: task?.title ?? "Archived task",
          categoryId: category?.id ?? null,
          categoryLabel: category ? categoryHeaderName(category) : task ? courseLabel(task.courseId) : "Archived task",
          tone: loggerCategoryTone(category?.colour),
          exactDuration,
          startMinutes: startMinutes ?? Number.POSITIVE_INFINITY,
          bucket,
        };
      })
      .sort((a, b) => {
        const dateCompare = a.log.date.localeCompare(b.log.date);
        if (dateCompare !== 0) return dateCompare;
        if (a.startMinutes !== b.startMinutes) return a.startMinutes - b.startMinutes;
        return a.taskTitle.localeCompare(b.taskTitle);
      });
  }, [categoryById, courseLabel, loggerTaskFilter, logsInRange, loggerTaskById]);

  const dayTemporalRows = useMemo(() => {
    const dayRows = temporalLogRows.filter((row) => row.log.date === loggerDateRange.start);
    return {
      timed: dayRows.filter((row) => row.exactDuration !== null),
      exactByBucket: Object.fromEntries(
        LOGGER_TIME_OF_DAY_BUCKETS.map((bucket) => [
          bucket.id,
          dayRows.filter((row) => row.bucket === bucket.id),
        ])
      ) as Record<LoggerTimeOfDayBucket, typeof temporalLogRows>,
      unscheduled: dayRows.filter((row) => row.exactDuration === null),
    };
  }, [loggerDateRange.start, temporalLogRows]);

  const weekTemporalRows = useMemo(() => {
    const days = loggerRangeMode === "week" ? loggerDays : [];
    const daySet = new Set(days);
    const rows = temporalLogRows.filter((row) => daySet.has(row.log.date));
    return {
      days,
      exactByBucketAndDay: Object.fromEntries(
        LOGGER_TIME_OF_DAY_BUCKETS.map((bucket) => [
          bucket.id,
          Object.fromEntries(days.map((day) => [day, rows.filter((row) => row.log.date === day && row.bucket === bucket.id)])),
        ])
      ) as Record<LoggerTimeOfDayBucket, Record<string, typeof temporalLogRows>>,
      unscheduledByDay: Object.fromEntries(
        days.map((day) => [day, rows.filter((row) => row.log.date === day && row.exactDuration === null)])
      ) as Record<string, typeof temporalLogRows>,
    };
  }, [loggerDays, loggerRangeMode, temporalLogRows]);

  const logsByTaskDate = useMemo(() => {
    const map: Record<string, TimeLog[]> = {};
    for (const log of closedTimeLogs) {
      const key = `${log.taskId}:${log.date}`;
      map[key] = [...(map[key] ?? []), log];
    }
    return map;
  }, [closedTimeLogs]);

  const openLogsByTaskDate = useMemo(() => {
    const map: Record<string, TimeLog[]> = {};
    for (const log of openTimeLogs) {
      const key = `${log.taskId}:${log.date}`;
      map[key] = [...(map[key] ?? []), log];
    }
    return map;
  }, [openTimeLogs]);

  const editingTimeLog = useMemo(() => {
    return editingLogId && editingLogSnapshot?.id === editingLogId ? editingLogSnapshot : null;
  }, [editingLogId, editingLogSnapshot]);
  const logModalTitle = editingTimeLog && isOpenTimeLog(editingTimeLog)
    ? "Add end time"
    : editingLogId
      ? "Edit time log"
      : "Log time";

  const loggerRows = useMemo(() => {
    const visibleDates = new Set(loggerDays);
    return loggerTasks.map((task) => {
      const logs = closedTimeLogs.filter((log) => log.taskId === task.id && visibleDates.has(log.date));
      return {
        task,
        total: logs.reduce((sum, log) => sum + (log.hours ?? 0), 0),
      };
    });
  }, [closedTimeLogs, loggerDays, loggerTasks]);

  const filteredLoggerLogs = useMemo(() => logsInRange
    .filter((log) => loggerTaskFilter === "all" || log.taskId === loggerTaskFilter), [logsInRange, loggerTaskFilter]);

  const loggerRangeSummary = useMemo(() => {
    const totalHours = filteredLoggerLogs.reduce((sum, log) => sum + (log.hours ?? 0), 0);
    const activeDates = new Set(filteredLoggerLogs.map((log) => log.date));
    const averageHoursPerActiveDay = activeDates.size ? totalHours / activeDates.size : 0;
    const taskTotals = new Map<string, number>();
    const categoryTotals = new Map<string, number>();

    for (const log of filteredLoggerLogs) {
      const taskKey = log.taskId || "archived";
      taskTotals.set(taskKey, (taskTotals.get(taskKey) ?? 0) + (log.hours ?? 0));

      const task = log.taskId ? loggerTaskById[log.taskId] : null;
      const categoryKey = task?.courseId ?? "archived";
      categoryTotals.set(categoryKey, (categoryTotals.get(categoryKey) ?? 0) + (log.hours ?? 0));
    }

    const mostWorkedTaskEntry = Array.from(taskTotals.entries()).sort((a, b) => b[1] - a[1])[0] ?? null;
    const mostWorkedCategoryEntry = Array.from(categoryTotals.entries()).sort((a, b) => b[1] - a[1])[0] ?? null;
    const mostWorkedTask = mostWorkedTaskEntry
      ? {
          id: mostWorkedTaskEntry[0],
          title: loggerTaskById[mostWorkedTaskEntry[0]]?.title ?? "Archived task",
          hours: mostWorkedTaskEntry[1],
        }
      : null;
    const mostWorkedCategory = mostWorkedCategoryEntry
      ? {
          id: mostWorkedCategoryEntry[0],
          label:
            mostWorkedCategoryEntry[0] === "archived"
              ? "Archived category"
              : categoryById[mostWorkedCategoryEntry[0]]
                ? categoryHeaderName(categoryById[mostWorkedCategoryEntry[0]])
                : courseLabel(mostWorkedCategoryEntry[0]),
          hours: mostWorkedCategoryEntry[1],
        }
      : null;

    return {
      totalHours,
      activeDayCount: activeDates.size,
      averageHoursPerActiveDay,
      mostWorkedTask,
      mostWorkedCategory,
    };
  }, [categoryById, courseLabel, filteredLoggerLogs, loggerTaskById]);

  const activityMap = useMemo(() => {
    const { start: rawStart, end } = loggerDateRange;
    const activityLogs = filteredLoggerLogs;
    const totals = new Map<string, number>();
    const categoryTotalsByDate = new Map<string, Map<string, number>>();
    const unresolvedCategoryKey = "__unresolved__";
    for (const log of activityLogs) {
      const hours = log.hours ?? 0;
      totals.set(log.date, (totals.get(log.date) ?? 0) + hours);

      if (loggerTaskFilter === "all") {
        const task = loggerTaskById[log.taskId] ?? null;
        const category = task ? categoryById[task.courseId] ?? null : null;
        const categoryKey = category?.id ?? unresolvedCategoryKey;
        const dateTotals = categoryTotalsByDate.get(log.date) ?? new Map<string, number>();
        dateTotals.set(categoryKey, (dateTotals.get(categoryKey) ?? 0) + hours);
        categoryTotalsByDate.set(log.date, dateTotals);
      }
    }

    const selectedTask = loggerTaskFilter === "all" ? null : loggerTaskById[loggerTaskFilter] ?? null;
    const selectedCategory = selectedTask ? categoryById[selectedTask.courseId] ?? null : null;
    const colour = loggerTaskFilter === "all" ? null : selectedCategory?.colour ?? null;
    const dominantColourForDate = (date: string) => {
      if (loggerTaskFilter !== "all") return colour;
      const dateTotals = categoryTotalsByDate.get(date);
      if (!dateTotals?.size) return null;

      const dominant = Array.from(dateTotals.entries()).sort(([categoryA, hoursA], [categoryB, hoursB]) => {
        if (hoursB !== hoursA) return hoursB - hoursA;
        const orderA = categoryA === unresolvedCategoryKey ? Number.POSITIVE_INFINITY : categoryById[categoryA]?.sortOrder ?? Number.POSITIVE_INFINITY;
        const orderB = categoryB === unresolvedCategoryKey ? Number.POSITIVE_INFINITY : categoryById[categoryB]?.sortOrder ?? Number.POSITIVE_INFINITY;
        if (orderA !== orderB) return orderA - orderB;
        return categoryA.localeCompare(categoryB);
      })[0]?.[0];

      return dominant && dominant !== unresolvedCategoryKey ? categoryById[dominant]?.colour ?? null : null;
    };

    const days = loggerDaysForRange({ start: rawStart, end }).map((date) => ({
      date,
      hours: totals.get(date) ?? 0,
      colour: dominantColourForDate(date),
    }));
    const nonZeroHours = days.map((day) => day.hours).filter((hours) => hours > 0);
    const thresholds = loggerActivityThresholds(nonZeroHours);
    const compact = loggerRangeMode === "year" || days.length > 62;
    const displayMode =
      loggerRangeMode === "week" || (loggerRangeMode === "custom" && days.length <= 14)
        ? "strip"
        : loggerRangeMode === "month" || (loggerRangeMode === "custom" && days.length <= 62)
          ? "month"
          : "contribution";
    const alignStart = displayMode === "strip" ? rawStart : startOfLoggerWeek(rawStart);
    const weeks: { weekStart: string; days: { date: string; hours: number; colour: string | null }[] }[] = [];
    let cursor = alignStart;

    while (cursor <= end || weeks.length === 0) {
      const weekDays = Array.from({ length: 7 }, (_, dayIndex) => {
        const date = addDaysISO(cursor, dayIndex);
        return {
          date,
          hours: date >= rawStart && date <= end ? totals.get(date) ?? 0 : 0,
          colour: date >= rawStart && date <= end ? dominantColourForDate(date) : null,
        };
      });

      weeks.push({ weekStart: cursor, days: weekDays });
      cursor = addDaysISO(cursor, 7);
    }

    return { rawStart, end, days, weeks, compact, displayMode, thresholds, colour };
  }, [categoryById, loggerDateRange, loggerRangeMode, loggerTaskFilter, filteredLoggerLogs, loggerTaskById]);

  const loggerBreakdown = useMemo(() => {
    const scopedLogs = filteredLoggerLogs;
    const totalHours = scopedLogs.reduce((sum, log) => sum + (log.hours ?? 0), 0);
    const taskTotals = new Map<string, number>();
    const categoryTotals = new Map<string, number>();

    for (const log of scopedLogs) {
      const taskKey = log.taskId || "archived";
      taskTotals.set(taskKey, (taskTotals.get(taskKey) ?? 0) + (log.hours ?? 0));

      const task = loggerTaskById[log.taskId];
      const categoryKey = task?.courseId ?? "archived";
      categoryTotals.set(categoryKey, (categoryTotals.get(categoryKey) ?? 0) + (log.hours ?? 0));
    }

    const taskRows = Array.from(taskTotals.entries())
      .map(([taskId, hours]) => {
        const task = loggerTaskById[taskId];
        const category = task ? categoryById[task.courseId] ?? null : null;
        return {
          id: taskId,
          title: task?.title ?? "Archived task",
          subtitle: category ? categoryHeaderName(category) : task ? courseLabel(task.courseId) : "Archived / unknown category",
          categoryId: category?.id ?? null,
          hours,
          colour: category?.colour ?? null,
        };
      })
      .filter((row) => row.hours > 0)
      .sort((a, b) => b.hours - a.hours || a.title.localeCompare(b.title));

    const categoryRows = Array.from(categoryTotals.entries())
      .map(([categoryId, hours]) => {
        const category = categoryById[categoryId] ?? null;
        return {
          id: categoryId,
          title: category ? categoryHeaderName(category) : "Archived / unknown category",
          subtitle: categoryId === "archived" ? "Historical logs" : "Category",
          categoryId: category?.id ?? null,
          hours,
          colour: category?.colour ?? null,
        };
      })
      .filter((row) => row.hours > 0)
      .sort((a, b) => b.hours - a.hours || a.title.localeCompare(b.title));

    const rows = loggerBreakdownMode === "tasks" ? taskRows : categoryRows;
    return {
      totalHours,
      rows,
      maxHours: rows[0]?.hours ?? 0,
    };
  }, [categoryById, courseLabel, loggerBreakdownMode, filteredLoggerLogs, loggerTaskById]);

  useEffect(() => {
    setLoggerBreakdownExpanded(false);
  }, [loggerBreakdownMode, loggerDateRange.end, loggerDateRange.start, loggerTaskFilter]);

  function openNewTaskForCourse(courseId: string) {
    setNewCourseId(courseId);
    setNewOpen(true);
  }

  function resetCategoryDraft() {
    setEditingCategory(null);
    setCategoryName("");
    setCategoryEmoji("");
    setCategoryColour("slate");
    setCustomCategoryColour(false);
    setCategorySaving(false);
  }

  function openAddCategory() {
    resetCategoryDraft();
    setCategoryModalOpen(true);
  }

  function openEditCategory(category: Category) {
    setEditingCategory(category);
    setCategoryName(category.label);
    setCategoryEmoji(category.emoji);
    setCategoryColour(category.colour ?? "slate");
    setCustomCategoryColour(Boolean(category.colour?.startsWith("#") && !CATEGORY_HEX_SWATCHES.some((colour) => colour === category.colour)));
    setCategoryModalOpen(true);
  }

  function makeCategoryId(label: string) {
    const slug =
      label
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "") || "category";
    return `${slug}_${uid().slice(0, 8)}`;
  }

  async function submitCategory() {
    const label = categoryName.trim();
    if (!label || categorySaving) return;

    const emoji = categoryEmoji.trim();
    const colour = customCategoryColour ? normalizeCategoryHex(categoryColour) : categoryColour;
    if (!colour) return;

    setCategorySaving(true);

    if (editingCategory) {
      const saved = await updateCategory(SYNC_CODE, editingCategory.id, {
        label,
        emoji,
        colour,
      });

      if (!saved.ok || !saved.category) {
        setCategorySaving(false);
        window.alert("Category update failed. Existing categories were not changed.");
        return;
      }

      setCategories((prev) =>
        prev.map((category) => (category.id === editingCategory.id ? saved.category as Category : category))
      );
      setCategoryModalOpen(false);
      resetCategoryDraft();
      return;
    }

    const sortOrder =
      categories.reduce((max, category) => Math.max(max, category.sortOrder), -1) + 1;
    const saved = await createCategory(SYNC_CODE, {
      id: makeCategoryId(label),
      label,
      emoji,
      colour,
      sortOrder,
    });

    if (!saved.ok || !saved.category) {
      setCategorySaving(false);
      window.alert("Category creation failed. Existing categories were not changed.");
      return;
    }

    setCategories((prev) =>
      [...prev, saved.category as Category].sort((a, b) => a.sortOrder - b.sortOrder)
    );
    setCategoryModalOpen(false);
    resetCategoryDraft();
  }

  async function archiveCategory(category: Category) {
    if (categorySaving) return;

    const assignedCount = tasks.filter((task) => task.courseId === category.id).length;
    if (assignedCount > 0) {
      const confirmed = window.confirm(
        `This category still has ${assignedCount} tasks. Archiving will hide it from normal use but will not remove those tasks.`
      );
      if (!confirmed) return;
    }

    setCategorySaving(true);
    const saved = await updateCategoryArchived(SYNC_CODE, category.id, true);

    if (!saved.ok || !saved.category) {
      setCategorySaving(false);
      window.alert("Category archive failed. Existing categories and tasks were not changed.");
      return;
    }

    setCategories((prev) =>
      prev.map((item) => (item.id === category.id ? saved.category as Category : item))
    );
    if (courseFilter === category.id) setCourseFilter("all");
    setCategoryModalOpen(false);
    resetCategoryDraft();
  }

  async function restoreCategory(category: Category) {
    const saved = await updateCategoryArchived(SYNC_CODE, category.id, false);

    if (!saved.ok || !saved.category) {
      window.alert("Category restore failed. Existing categories and tasks were not changed.");
      return;
    }

    setCategories((prev) =>
      prev.map((item) => (item.id === category.id ? saved.category as Category : item))
    );
  }

  const taskSubmitLock = useRef(false);
  const newTaskSaveId = useRef<string | null>(null);
  const [taskFormSaving, setTaskFormSaving] = useState(false);
  const [taskFormError, setTaskFormError] = useState<string | null>(null);

  async function confirmTaskSave(task: Task) {
    if (taskSubmitLock.current) return false;
    taskSubmitLock.current = true;
    setTaskFormSaving(true);
    setTaskFormError(null);
    try {
      const store = taskStoreRef.current ?? (await getTaskStore());
      const records = isDemoMode
        ? [...tasks.filter((item) => item.id !== task.id), task]
        : [task];
      const saved = await store.saveTasks(records, {
        syncCode: SYNC_CODE,
        timeLogs: timeLogsRef.current,
        saveCommitment: true,
      });
      if (!saved) throw new Error("Task save failed");
      return true;
    } catch {
      setTaskFormError("Could not save task. Your inputs were kept. Press Save to retry.");
      return false;
    } finally {
      taskSubmitLock.current = false;
      setTaskFormSaving(false);
    }
  }

  async function submitNewTask() {
    if (taskSubmitLock.current) return;
    const title = newTitle.trim();
    if (!title) return;

    const diff = optionalFiniteNumber(newDifficulty);
    const deadlineMode = newDue ? "date" : newVisionHorizon ? "vision" : undefined;

    const t: Task = {
      id: newTaskSaveId.current ?? (newTaskSaveId.current = uid()),
      title,
      commitment: effectiveNewCommitment.type === "ongoing" || effectiveNewCommitment.weeklyTarget !== undefined ? effectiveNewCommitment : undefined,
      courseId: newCourseId || firstCategoryId,
      status: newStatus,
      priority: newPriority,
      due: deadlineMode === "date" ? newDue : deadlineMode === "vision" ? null : undefined,
      deadlineMode,
      visionHorizon: deadlineMode === "vision" ? newVisionHorizon : null,
      activityType: newActivityType,
      effortLevel: newEffortLevel,
      notes: newNotes.trim() || undefined,
      checklist: newChecklist,
      durationHrs: newEstimate,
      difficulty: diff,
      completedAt: newStatus === "completed" ? new Date().toISOString() : null,
      createdAt: Date.now(),
    };

    if (!(await confirmTaskSave(t))) return;
    setTasks((prev) => [t, ...prev.filter((item) => item.id !== t.id)]);
    newTaskSaveId.current = null;

    // reset
    setNewTitle("");
    setNewCommitment(undefined);
    setNewStatus("to_do");
    setNewPriority("normal");
    setNewDue("");
    setNewDeadlineMode("vision");
    setNewVisionHorizon("mid");
    setNewActivityType("activity");
    setNewEffortLevel("moderate");
    setNewDifficulty("3");
    setNewNotes("");
    setNewChecklist([]);
    setNewEstimate(null);
    setNewCourseId(firstCategoryId);

    setNewOpen(false);
  }

  function deleteTask(id: string) {
    createLocalBackup(tasks, timeLogsRef.current);
    refreshBackupStatus();
    const deletedAt = new Date().toISOString();
    setTasks((prev) => prev.map((task) => (task.id === id ? { ...task, deletedAt } : task)));
  }

  function updateTaskStatus(id: string, status: Status) {
    setTasks((prev) =>
      prev.map((task) => (task.id === id ? applyTaskStatus(task, status) : task))
    );
    setOpenStatusTaskId(null);
  }

  function completeTask(id: string) {
    updateTaskStatus(id, "completed");
  }

  function restoreTask(id: string) {
    updateTaskStatus(id, "to_do");
  }

  function restoreDeletedTask(id: string) {
    setTasks((prev) => prev.map((task) => (task.id === id ? { ...task, deletedAt: null } : task)));
  }

  function movePlannerWeek(direction: -1 | 1) {
    setPlannerAnchorDate(addDaysISO(plannerAnchor, direction * 7));
  }

  function movePlannerMonth(direction: -1 | 1) {
    setPlannerAnchorDate(addMonthsISO(plannerAnchor, direction));
  }

  function movePlannerThreeMonth(direction: -1 | 1) {
    setPlannerAnchorDate(addMonthsISO(plannerAnchor, direction));
  }

  function movePlannerYear(direction: -1 | 1) {
    setPlannerAnchorDate(addYearsISO(plannerAnchor, direction));
  }

  function returnPlannerToToday() {
    const today = todayISO();
    setClientToday(today);
    setClientNowMs(Date.now());
    setPlannerAnchorDate(today);
  }

  function openPlannerEventTypeChooser() {
    setPlannerEventModalMode("create");
    setPlannerEventDraft(defaultPlannerEventDraft("admin", clientToday || plannerWeekDays[0] || todayISO()));
    setPlannerEventMoreDetailsOpen(false);
    setPlannerEventTypeChooserOpen(false);
    setPlannerEventError(null);
    setPlannerEventModalOpen(true);
  }

  function openSmartImport() {
    setSmartImportOpen(true);
    setSmartImportMessage(null);
  }

  async function refreshGoogleCalendarState() {
    const settings = await loadGoogleCalendarSettings();
    if (settings.ok) {
      setGoogleCalendarConnections(settings.connections);
      setGoogleCalendars(settings.calendars);
    }

    const events = await loadGoogleCalendarEvents();
    if (events.ok) {
      setGoogleCalendarEvents(events.events);
    }
  }

  async function ensureReminderPreferenceLoaded(sourceType: ReminderSourceType, sourceId: string) {
    const key = reminderPreferenceKey(sourceType, sourceId);
    if (Object.prototype.hasOwnProperty.call(reminderPreferences, key) || reminderLoadingKeys.includes(key)) return;

    setReminderLoadingKeys((prev) => [...prev, key]);
    setReminderErrorByKey((prev) => ({ ...prev, [key]: null }));
    const result = await loadReminderPreference(sourceType, sourceId);
    if (result.ok) {
      setReminderPreferences((prev) => ({ ...prev, [key]: result.preference }));
    } else {
      setReminderErrorByKey((prev) => ({ ...prev, [key]: "Could not load reminder." }));
    }
    setReminderLoadingKeys((prev) => prev.filter((item) => item !== key));
  }

  async function saveReminderPreferenceLocal(input: {
    sourceType: ReminderSourceType;
    sourceId: string;
    reminderMode: ReminderMode;
    offsetAmount?: number | null;
    offsetUnit?: ReminderOffsetUnit | null;
  }) {
    const key = reminderPreferenceKey(input.sourceType, input.sourceId);
    if (reminderSavingKey) return;

    setReminderSavingKey(key);
    setReminderErrorByKey((prev) => ({ ...prev, [key]: null }));
    const result = await saveReminderPreference(input);
    if (result.ok && result.preference) {
      setReminderPreferences((prev) => ({ ...prev, [key]: result.preference }));
    } else {
      setReminderErrorByKey((prev) => ({ ...prev, [key]: "Could not save reminder." }));
    }
    setReminderSavingKey(null);
  }

  async function resetReminderPreferenceLocal(sourceType: ReminderSourceType, sourceId: string) {
    const key = reminderPreferenceKey(sourceType, sourceId);
    if (reminderSavingKey) return;

    setReminderSavingKey(key);
    setReminderErrorByKey((prev) => ({ ...prev, [key]: null }));
    const ok = await resetReminderPreference(sourceType, sourceId);
    if (ok) {
      setReminderPreferences((prev) => ({ ...prev, [key]: null }));
    } else {
      setReminderErrorByKey((prev) => ({ ...prev, [key]: "Could not reset reminder." }));
    }
    setReminderSavingKey(null);
  }

  useEffect(() => {
    if (!googleEventDetail) return;
    void ensureReminderPreferenceLoaded("google_event", googleEventDetail.id);
  }, [googleEventDetail?.id]);

  useEffect(() => {
    if (!plannerEventDraft || plannerEventModalMode !== "edit") return;
    void ensureReminderPreferenceLoaded(
      "calendar_event",
      plannerEventDraft.recurrenceParentId ?? plannerEventDraft.id
    );
  }, [plannerEventDraft?.id, plannerEventDraft?.recurrenceParentId, plannerEventModalMode]);

  useEffect(() => {
    if (!draft || !editOpen) return;
    void ensureReminderPreferenceLoaded("task", draft.id);
  }, [draft?.id, editOpen]);

  async function updateGoogleCalendarLocalSettings(
    calendarId: string,
    changes: { selected?: boolean; visibleInPlanner?: boolean; defaultCategory?: CalendarEventType }
  ) {
    if (googleCalendarSaving) return;
    setGoogleCalendarSaving(true);
    const saved = await updateGoogleCalendarSettings(calendarId, changes);
    if (saved) {
      setGoogleCalendars((prev) =>
        prev.map((calendar) => (calendar.id === calendarId ? { ...calendar, ...changes } : calendar))
      );
      if (typeof changes.selected === "boolean" || typeof changes.visibleInPlanner === "boolean" || changes.defaultCategory) {
        const events = await loadGoogleCalendarEvents();
        if (events.ok) setGoogleCalendarEvents(events.events);
      }
    }
    setGoogleCalendarSaving(false);
  }

  async function updateGoogleEventLocalCategory(event: GoogleCalendarEvent, categoryOverride: CalendarEventType | null) {
    if (googleCalendarSaving) return;
    setGoogleCalendarSaving(true);
    const result = await updateGoogleEventCategoryOverride(event.id, categoryOverride);
    if (result.ok && result.event) {
      setGoogleCalendarEvents((prev) =>
        prev.map((item) => (item.id === event.id ? result.event ?? item : item))
      );
      setGoogleEventDetail(result.event);
    }
    setGoogleCalendarSaving(false);
  }

  async function syncGoogleCalendarsNow() {
    if (googleCalendarSyncing) return;
    setGoogleCalendarSyncing(true);
    const result = await syncGoogleCalendarEvents();
    if (result.ok) {
      const events = await loadGoogleCalendarEvents();
      if (events.ok) setGoogleCalendarEvents(events.events);
      setGoogleCalendarConnectionMessage(
        `Google Calendar synced ${result.synced} event${result.synced === 1 ? "" : "s"}${
          result.errors ? ` · ${result.errors} calendar${result.errors === 1 ? "" : "s"} failed` : ""
        }.`
      );
    } else {
      setGoogleCalendarConnectionMessage("Google Calendar sync failed. Check server logs and configuration.");
    }
    setGoogleCalendarSyncing(false);
  }

  function closeSmartImport() {
    if (smartImportSaving) return;
    setSmartImportOpen(false);
    setSmartImportMessage(null);
  }

  function parseSmartImportInput() {
    const contextYear = smartImportContextYear(plannerAnchor);
    const proposals = parseSmartScheduleImport(smartImportRaw, contextYear);
    setSmartImportProposals(proposals);
    setSmartImportMessage(
      proposals.length
        ? `Parsed ${proposals.length} proposed event${proposals.length === 1 ? "" : "s"} using ${contextYear} where a year was not written.`
        : "No schedule items were found."
    );
  }

  function resetSmartImport() {
    if (smartImportSaving) return;
    setSmartImportRaw("");
    setSmartImportProposals([]);
    setSmartImportMessage(null);
  }

  function updateSmartImportProposal(id: string, patch: Partial<SmartImportProposal>) {
    setSmartImportProposals((prev) =>
      prev.map((proposal) => {
        if (proposal.id !== id) return proposal;
        const next = { ...proposal, ...patch };
        return {
          ...next,
          warnings: validateSmartImportProposal(next),
        };
      })
    );
  }

  async function confirmSmartImport() {
    if (smartImportSaving) return;

    const selected = smartImportProposals.filter((proposal) => proposal.include && !proposal.savedEventId);
    const invalid = selected.filter((proposal) => validateSmartImportProposal(proposal).length > 0);
    if (invalid.length) {
      setSmartImportMessage("Some selected events still need missing fields before they can be added.");
      return;
    }

    if (!selected.length) {
      setSmartImportMessage("No unsaved selected events to add.");
      return;
    }

    setSmartImportSaving(true);
    let savedCount = 0;
    const failedIds: string[] = [];
    const timezone = browserTimezone();

    for (const proposal of selected) {
      const event = smartImportProposalToCalendarEvent(proposal, timezone);
      if (!event) {
        failedIds.push(proposal.id);
        continue;
      }

      const savedEvent = await savePlannerCalendarEvent(event);
      if (!savedEvent) {
        failedIds.push(proposal.id);
        continue;
      }

      savedCount += 1;
      setCalendarEvents((prev) => [...prev, savedEvent]);
      setSmartImportProposals((prev) =>
        prev.map((item) =>
          item.id === proposal.id
            ? { ...item, savedEventId: savedEvent.id, include: false }
            : item
        )
      );
    }

    setSmartImportSaving(false);
    setSmartImportMessage(
      failedIds.length
        ? `Added ${savedCount}. ${failedIds.length} item${failedIds.length === 1 ? "" : "s"} failed and can be retried.`
        : `Added ${savedCount} event${savedCount === 1 ? "" : "s"}.`
    );
  }

  function startPlannerEventCreate(eventType: CalendarEventType) {
    setPlannerEventModalMode("create");
    setPlannerEventDraft(defaultPlannerEventDraft(eventType, clientToday || plannerWeekDays[0] || todayISO()));
    setPlannerEventMoreDetailsOpen(false);
    setPlannerEventTypeChooserOpen(false);
    setPlannerEventError(null);
  }

  function openPlannerEventEdit(event: CalendarEvent) {
    const parentId = parentIdForPlannerOccurrence(event);
    const parentEvent = parentId ? calendarEvents.find((item) => item.id === parentId) : null;
    const parentRule = parseWeeklyRecurrenceRule(parentEvent?.recurrenceRule);
    const draft = plannerDraftFromEvent(event);

    setPlannerEventModalMode("edit");
    const nextDraft = parentRule
      ? {
          ...draft,
          repeat: "weekly" as const,
          recurrenceWeekday: parentRule.weekday,
          recurrenceStartDate: parentRule.startDate,
          recurrenceEndDate: parentRule.endDate,
        }
      : draft;

    setPlannerEventDraft(nextDraft);
    setPlannerEventMoreDetailsOpen(plannerDraftHasMoreDetails(nextDraft));
    setPlannerEventTypeChooserOpen(false);
    setPlannerEventError(null);
    setPlannerEventModalOpen(true);
  }

  function closePlannerEventModal() {
    if (plannerEventSaving) return;
    setPlannerEventModalOpen(false);
    setPlannerEventDraft(null);
    setPlannerEventMoreDetailsOpen(false);
    setPlannerEventTypeChooserOpen(false);
    setPlannerEventError(null);
  }

  async function submitPlannerEvent() {
    if (!plannerEventDraft || plannerEventSaving) return;

    const { event, error } = calendarEventFromDraft(plannerEventDraft);
    if (!event || error) {
      setPlannerEventError(error ?? "Could not save this event.");
      return;
    }

    setPlannerEventSaving(true);
    setPlannerEventError(null);

    const parentEvent = plannerEventDraft.recurrenceParentId
      ? calendarEvents.find((item) => item.id === plannerEventDraft.recurrenceParentId)
      : null;
    const parentRule = parseWeeklyRecurrenceRule(parentEvent?.recurrenceRule);

    if (plannerEventDraft.recurrenceParentId && plannerEventDraft.recurrenceApplyScope === "all" && parentEvent) {
      const nextRule = parentRule
        ? stringifyWeeklyRecurrenceRule({
            ...parentRule,
            weekday: plannerEventDraft.recurrenceWeekday,
            startDate: plannerEventDraft.recurrenceStartDate,
            endDate: plannerEventDraft.recurrenceEndDate,
            startTime: plannerEventDraft.startTime,
            endTime: plannerEventDraft.endTime,
            timezone: plannerEventDraft.timezone || parentRule.timezone,
          })
        : parentEvent.recurrenceRule;
      const eventToSave: CalendarEvent = {
        ...event,
        id: parentEvent.id,
        recurrenceParentId: null,
        recurrenceExceptionDate: null,
        recurrenceStatus: null,
        recurrenceRule: nextRule,
      };
      const savedEvent = await savePlannerCalendarEvent(eventToSave);
      setPlannerEventSaving(false);

      if (!savedEvent) {
        setPlannerEventError("Could not save series. Please check the console for details.");
        return;
      }

      setCalendarEvents((prev) => prev.map((item) => (item.id === savedEvent.id ? savedEvent : item)));
      setPlannerEventModalOpen(false);
      setPlannerEventDraft(null);
      return;
    }

    if (
      plannerEventDraft.recurrenceParentId &&
      plannerEventDraft.recurrenceApplyScope === "future" &&
      parentEvent &&
      parentRule &&
      plannerEventDraft.recurrenceExceptionDate
    ) {
      const oldEndDate = addDaysISO(plannerEventDraft.recurrenceExceptionDate, -1);
      if (oldEndDate < parentRule.startDate) {
        setPlannerEventSaving(false);
        setPlannerEventError("Cannot split before the series start.");
        return;
      }

      const oldParent: CalendarEvent = {
        ...parentEvent,
        recurrenceRule: stringifyWeeklyRecurrenceRule({ ...parentRule, endDate: oldEndDate }),
      };
      const newParent: CalendarEvent = {
        ...event,
        id: createCalendarEventId(),
        recurrenceParentId: null,
        recurrenceExceptionDate: null,
        recurrenceStatus: null,
        recurrenceRule: stringifyWeeklyRecurrenceRule({
          ...parentRule,
          startDate: plannerEventDraft.recurrenceExceptionDate,
          endDate: parentRule.endDate,
          weekday: plannerEventDraft.recurrenceWeekday,
          startTime: plannerEventDraft.startTime,
          endTime: plannerEventDraft.endTime,
          timezone: plannerEventDraft.timezone || parentRule.timezone,
        }),
      };

      const savedNew = await savePlannerCalendarEvent(newParent);
      const savedOld = savedNew ? await savePlannerCalendarEvent(oldParent) : null;
      setPlannerEventSaving(false);

      if (!savedNew || !savedOld) {
        if (savedNew) {
          await deleteCalendarEvent(newParent.id, SYNC_CODE);
        }
        setPlannerEventError("Could not split this series safely. Please try again.");
        return;
      }

      setCalendarEvents((prev) => [
        ...prev.map((item) => (item.id === savedOld.id ? savedOld : item)),
        savedNew,
      ]);
      setPlannerEventModalOpen(false);
      setPlannerEventDraft(null);
      return;
    }

    const eventToSave = plannerEventDraft.recurrenceParentId
      ? exceptionEventForPlannerOccurrence(event)
      : event;
    const savedEvent = await savePlannerCalendarEvent(eventToSave);
    setPlannerEventSaving(false);

    if (!savedEvent) {
      setPlannerEventError("Could not save event. Please check the console for details.");
      return;
    }

    setCalendarEvents((prev) => {
      const exists = prev.some((item) => item.id === savedEvent.id);
      return exists
        ? prev.map((item) => (item.id === savedEvent.id ? savedEvent : item))
        : [...prev, savedEvent];
    });
    setPlannerEventModalOpen(false);
    setPlannerEventDraft(null);
  }

  async function removePlannerEvent() {
    if (!plannerEventDraft || plannerEventModalMode !== "edit" || plannerEventSaving) return;

    setPlannerEventSaving(true);
    setPlannerEventError(null);

    const deleted = await deleteCalendarEvent(plannerEventDraft.id, SYNC_CODE);
    setPlannerEventSaving(false);

    if (!deleted) {
      setPlannerEventError("Could not delete event. Please check the console for details.");
      return;
    }

    setCalendarEvents((prev) => prev.filter((event) => event.id !== plannerEventDraft.id));
    setPlannerEventModalOpen(false);
    setPlannerEventDraft(null);
  }

  async function cancelPlannerRecurringOccurrence() {
    if (
      !plannerEventDraft ||
      plannerEventModalMode !== "edit" ||
      !plannerEventDraft.recurrenceParentId ||
      !plannerEventDraft.recurrenceExceptionDate ||
      plannerEventSaving
    ) {
      return;
    }

    const { event, error } = calendarEventFromDraft(plannerEventDraft);
    if (!event || error) {
      setPlannerEventError(error ?? "Could not cancel this occurrence.");
      return;
    }

    const cancellation: CalendarEvent = {
      ...event,
      id: calendarEvents.some((item) => item.id === plannerEventDraft.id)
        ? plannerEventDraft.id
        : createCalendarEventId(),
      recurrenceRule: null,
      recurrenceParentId: plannerEventDraft.recurrenceParentId,
      recurrenceExceptionDate: plannerEventDraft.recurrenceExceptionDate,
      recurrenceStatus: "cancelled",
      metadata: {},
    };

    setPlannerEventSaving(true);
    setPlannerEventError(null);
    const savedEvent = await savePlannerCalendarEvent(cancellation);
    setPlannerEventSaving(false);

    if (!savedEvent) {
      setPlannerEventError("Could not cancel occurrence. Please check the console for details.");
      return;
    }

    setCalendarEvents((prev) => {
      const exists = prev.some((item) => item.id === savedEvent.id);
      return exists
        ? prev.map((item) => (item.id === savedEvent.id ? savedEvent : item))
        : [...prev, savedEvent];
    });
    setPlannerEventModalOpen(false);
    setPlannerEventDraft(null);
  }

  function beginPlannerEventInteraction(
    event: React.PointerEvent<HTMLDivElement>,
    calendarEvent: CalendarEvent,
    kind: "move" | "resize"
  ) {
    if (event.button !== 0 || calendarEvent.allDay || !calendarEvent.startAt || !calendarEvent.endAt) return;

    const startMinutes = localMinutesFromTimestamp(calendarEvent.startAt);
    const endMinutes = localMinutesFromTimestamp(calendarEvent.endAt);
    const startDate = eventLocalDate(calendarEvent.startAt);
    const endDate = eventLocalDate(calendarEvent.endAt);
    const grid = event.currentTarget.closest("[data-planner-week-grid='true']");

    if (
      startMinutes === null ||
      endMinutes === null ||
      !startDate ||
      !endDate ||
      startDate !== endDate ||
      !grid
    ) {
      return;
    }

    const duration = endMinutes - startMinutes;
    const visibleDuration = (PLANNER_END_HOUR - PLANNER_START_HOUR) * 60;
    if (duration < PLANNER_SNAP_MINUTES || duration > visibleDuration) return;

    const gridRect = grid.getBoundingClientRect();
    const dayWidth = (gridRect.width - 64) / 7;
    if (!Number.isFinite(dayWidth) || dayWidth <= 0) return;

    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);

    setPlannerInteraction({
      kind,
      eventId: calendarEvent.id,
      originalEvent: calendarEvent,
      previewEvent: calendarEvent,
      pointerStartX: event.clientX,
      pointerStartY: event.clientY,
      gridLeft: gridRect.left,
      dayWidth,
      originalStartMinutes: startMinutes,
      originalEndMinutes: endMinutes,
      originalDurationMinutes: duration,
      hasMoved: false,
    });
  }

  function openEdit(t: Task) {
    setTaskFormError(null);
    setEditingPlannerTaskDeadline(false);
    setDraft(t);
    setEditOpen(true);
  }

  function openPlannerTaskDeadlineEdit(task: Task) {
    setEditingPlannerTaskDeadline(true);
    setDraft(task);
    setEditOpen(true);
  }

  function closeTaskEdit() {
    if (taskSubmitLock.current) return;
    setEditOpen(false);
    setDraft(null);
    setEditingPlannerTaskDeadline(false);
  }

  function removeTaskDeadline(id: string) {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === id
          ? { ...task, due: null, deadlineMode: undefined, visionHorizon: null }
          : task
      )
    );
    closeTaskEdit();
  }

  async function saveEdit(next: Task) {
    if (taskSubmitLock.current) return;
    const current = tasks.find((task) => task.id === next.id);
    const savedTask = applyTaskStatus(
      { ...next, completedAt: next.completedAt ?? current?.completedAt ?? null },
      next.status
    );
    if (!(await confirmTaskSave(savedTask))) return;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === next.id
          ? applyTaskStatus(
              { ...next, completedAt: next.completedAt ?? t.completedAt ?? null },
              next.status
            )
          : t
      )
    );
    closeTaskEdit();
  }

  async function addLoggerTask(title: string, categoryId: string) {
    if (!loggerOnlyReady || loggerTaskSaveLock.current || logSubmitLock.current) return null;
    const existing = loggerOnlyTasks.find(task => !task.deletedAt && task.courseId === categoryId && task.title.trim().toLocaleLowerCase() === title.trim().toLocaleLowerCase());
    if (existing) return existing;
    if (!pendingLoggerTask.current || pendingLoggerTask.current.title !== title || pendingLoggerTask.current.courseId !== categoryId) {
      pendingLoggerTask.current = { id: uid(), title, courseId: categoryId, loggerOnly: true, status: "to_do", priority: "normal", createdAt: Date.now() };
    }
    loggerTaskSaveLock.current = true;
    setLoggerTaskSaving(true);
    setLoggerActionError(null);
    try {
      const result = await createLoggerOnlyTask(SYNC_CODE, pendingLoggerTask.current);
      if (!result.ok) { setLoggerActionError("Could not save custom task. Your name was kept; retry uses the same task ID."); return null; }
      setLoggerOnlyTasks(prev => [result.task, ...prev.filter(task => task.id !== result.task.id)]);
      pendingLoggerTask.current = null;
      return result.task;
    } finally { loggerTaskSaveLock.current = false; setLoggerTaskSaving(false); }
  }

  function openLogTime(taskId?: string, date = clientToday || todayISO(), log?: TimeLog) {
    pendingLogId.current = null;
    pendingLogNow.current = null;
    pendingLoggerTask.current = null;
    setLoggerActionError(null);
    const selectedTaskId = taskId ?? "";
    const existing = log ?? null;
    setEditingLogSnapshot(existing);
    const existingHoursInput = existing && isClosedTimeLog(existing) ? formatHourInput(existing.hours) : "";
    const startDate = existing?.date ?? date;

    setPlannerLogSourceEventId(null);
    setEditingLogId(existing?.id ?? null);
    setLogTaskId(existing?.taskId ?? selectedTaskId);
    setLogDate(startDate);
    setLogStartTime(existing?.startTime ?? "");
    setLogEndDate(existing?.endDate ?? startDate);
    setLogEndTime(existing?.endTime ?? "");
    setLogHoursInput(existingHoursInput);
    setLogNote(existing?.note ?? "");
    setLogEntryMethod(existing ? isOpenTimeLog(existing) ? "open" : "completed" : "choose");
    setLogOpen(true);
  }

  async function savePlannerWorkResolution(
    event: CalendarEvent,
    status: PlannerWorkResolutionStatus,
  loggedTimeLogId: string | null = null
) {
  const resolvedEvent = withPlannerWorkResolution(event, status, loggedTimeLogId);
  const savedEvent = await savePlannerCalendarEvent(resolvedEvent);

  if (!savedEvent) {
    console.warn("Failed to save Planner work resolution", {
      eventId: event.id,
      status,
        loggedTimeLogId,
      });
      return false;
  }

  setCalendarEvents((prev) =>
    prev.map((item) => (item.id === savedEvent.id ? savedEvent : item))
  );
  return true;
}

  async function logPlannerWorkAsPlanned(event: CalendarEvent) {
    if (plannerWorkActionSavingId || plannerWorkResolutionStatus(event)) return;
    const log = plannedWorkTimeLogFromEvent(event);

    if (!log || !event.taskId || !taskById[event.taskId]) {
      console.warn("Cannot log planned work without a linked task and valid planned time", { eventId: event.id });
      return;
    }

    setPlannerWorkActionSavingId(event.id);
    const savedLog = await saveSupabaseTimeLog(SYNC_CODE, log);

    if (!savedLog) {
      console.warn("Failed to save TimeLog from planned work", { eventId: event.id, logId: log.id });
      setPlannerWorkActionSavingId(null);
      return;
    }

    const savedResolution = await savePlannerWorkResolution(event, "logged", log.id);

    if (!savedResolution) {
      await deleteSupabaseTimeLog(SYNC_CODE, log.id);
      setPlannerWorkActionSavingId(null);
      return;
    }

    setTimeLogs((prev) => [log, ...prev]);
    setPlannerWorkActionSavingId(null);
  }

  function adjustPlannerWorkLog(event: CalendarEvent) {
    if (plannerWorkResolutionStatus(event)) return;
    const log = plannedWorkTimeLogFromEvent(event);

    if (!log || !event.taskId || !taskById[event.taskId]) {
      openPlannerEventEdit(event);
      return;
    }

    pendingLogId.current = null;
    pendingLogNow.current = null;
    setLogEntryMethod("completed");
    setEditingLogSnapshot(null);
    setPlannerLogSourceEventId(event.id);
    setEditingLogId(null);
    setLogTaskId(log.taskId);
    setLogDate(log.date);
    setLogStartTime(log.startTime ?? "");
    setLogEndDate(log.endDate ?? log.date);
    setLogEndTime(log.endTime ?? "");
    setLogHoursInput(formatHourInput(log.hours ?? 0));
    setLogNote(log.note);
    setLogOpen(true);
  }

  async function skipPlannerWorkEvent(event: CalendarEvent) {
    if (plannerWorkActionSavingId || plannerWorkResolutionStatus(event)) return;

    setPlannerWorkActionSavingId(event.id);
    await savePlannerWorkResolution(event, "skipped");
    setPlannerWorkActionSavingId(null);
  }

  function setLoggerAnchor(nextAnchor: string) {
    setLoggerAnchorDate(nextAnchor);
  }

  function moveLoggerSelectedRange(direction: -1 | 1) {
    if (loggerRangeMode === "custom") return;

    const anchor = isValidISODate(loggerAnchorDate)
      ? loggerAnchorDate
      : isValidISODate(clientToday)
        ? clientToday
        : todayISO();
    const nextAnchor =
      loggerRangeMode === "day"
        ? addDaysISO(anchor, direction)
        : loggerRangeMode === "week"
        ? addDaysISO(anchor, direction * 7)
        : loggerRangeMode === "month"
          ? addMonthsISO(anchor, direction)
          : addYearsISO(anchor, direction);

    setLoggerAnchor(nextAnchor);
  }

  function returnLoggerRangeToToday() {
    const today = todayISO();
    setClientToday(today);
    setLoggerAnchor(today);
  }

  async function persistTimeLogDraft(next: TimeLog, existing: TimeLog | null, sourcePlannerEvent: CalendarEvent | null) {
    let saved = false;
    let persisted = next;
    try {
      if (existing) {
        const result = await updateTimeLogIfUnchanged(SYNC_CODE, existing, next);
        if (result.ok === false && result.reason === "conflict") {
          setLoggerActionError("This session changed on another device. Your inputs were kept. Reload and reopen it before saving.");
          return false;
        }
        saved = result.ok;
        if (result.ok) persisted = result.log;
      } else saved = await saveSupabaseTimeLog(SYNC_CODE, next);
    } catch {
      saved = false;
    }

    if (!saved) {
      console.warn("Unexpected Supabase time log save failure:", {
        operation: existing ? "edit" : "create",
        id: next.id,
      });
      setLoggerActionError("Could not save time log. Your inputs were kept. Try the action again to retry.");
      return false;
    }

    if (sourcePlannerEvent) {
      const savedResolution = await savePlannerWorkResolution(sourcePlannerEvent, "logged", next.id);
      if (!savedResolution) {
        await deleteSupabaseTimeLog(SYNC_CODE, next.id);
        setLoggerActionError("Could not save linked work resolution. Your inputs were kept. Press Save to retry.");
        return false;
      }
    }

    setLoggerActionError(null);
    setTimeLogs((prev) => {
      if (!existing) return [persisted, ...prev.filter((entry) => entry.id !== persisted.id)];
      return prev.map((entry) => (entry.id === existing.id ? persisted : entry));
    });

    setEditingLogId(null);
    setEditingLogSnapshot(null);
    setPlannerLogSourceEventId(null);
    pendingLogId.current = null;
    pendingLogNow.current = null;
    setLogOpen(false);
    return true;
  }

  async function submitTimeLog() {
    if (logSubmitLock.current || openSessionActionLock.current || loggerTaskSaveLock.current) return;
    const preserveLegacy = isUnchangedLegacyLog(editingTimeLog, logDate, logStartTime, logEndDate, logEndTime);
    const hours = preserveLegacy ? editingTimeLog!.hours : calculatedLogHours;
    if ((!logTaskId && !editingTimeLog) || hours === null) return;

    const date = logDate || clientToday || todayISO();
    const existing = editingTimeLog;
    const working = calculateTimeLogWorkingDuration({ ...(existing ?? {}), date, startTime: logStartTime } as TimeLog, logEndDate || date, logEndTime);
    const next: TimeLog = preserveLegacy ? { ...existing!, taskId: logTaskId } : {
      id: existing?.id ?? pendingLogId.current ?? (pendingLogId.current = createTimeLogId()),
      taskId: logTaskId,
      date,
      startTime: logStartTime || undefined,
      endDate: logEndTime ? logEndDate || date : null,
      endTime: logEndTime || undefined,
      hours,
      note: existing?.note ?? logNote.trim(),
      pausedAt: null,
      pausedSeconds: working?.pausedSeconds ?? existing?.pausedSeconds ?? 0,
    };

    const sourcePlannerEvent = plannerLogSourceEventId
      ? calendarEvents.find((event) => event.id === plannerLogSourceEventId)
      : null;
    logSubmitLock.current = true;
    setLogSaving(true);
    try {
      await persistTimeLogDraft(next, existing, sourcePlannerEvent);
    } finally {
      logSubmitLock.current = false;
      setLogSaving(false);
    }
  }

  async function startOpenTimeLog(atNow = false) {
    if (logSubmitLock.current || openSessionActionLock.current || loggerTaskSaveLock.current) return;
    if (atNow && !pendingLogNow.current) { const now = new Date(); pendingLogNow.current = { date: localDateISO(now), time: localTimeInput(now) }; }
    const date = atNow ? pendingLogNow.current!.date : logDate || clientToday || todayISO();
    const startTime = atNow ? pendingLogNow.current!.time : logStartTime;
    if (!logTaskId || !isTimeLogISODate(date) || timeLogTimeToMinutes(startTime) === null) return;
    const now = new Date();
    if (!editingTimeLog && `${date}T${startTime}` > `${localDateISO(now)}T${localTimeInput(now)}`) { setLoggerActionError("Choose a start time that is not in the future."); return; }

    const existing = editingTimeLog;
    const next: TimeLog = {
      id: existing?.id ?? pendingLogId.current ?? (pendingLogId.current = createTimeLogId()),
      taskId: logTaskId,
      date,
      startTime,
      endDate: null,
      endTime: undefined,
      hours: null,
      note: existing?.note ?? logNote.trim(),
      pausedAt: existing?.pausedAt ?? null,
      pausedSeconds: existing?.pausedSeconds ?? 0,
    };

    if (!isOpenTimeLog(next)) return;

    logSubmitLock.current = true;
    setLogSaving(true);
    try {
      await persistTimeLogDraft(next, existing, null);
    } finally {
      logSubmitLock.current = false;
      setLogSaving(false);
    }
  }

  async function endOpenTimeLogNow(log: TimeLog) {
    if (openSessionActionLock.current || logSubmitLock.current) return;

    const now = new Date();
    const endDate = localDateISO(now);
    const endTime = localTimeInput(now);
    const working = calculateTimeLogWorkingDuration(log, endDate, endTime);

    if (!working) {
      setLoggerActionError("Could not end this session safely. Use Adjust to enter the end time.");
      return;
    }

    const next: TimeLog = {
      ...log,
      endDate,
      endTime,
      hours: working.hours,
      pausedAt: null,
      pausedSeconds: working.pausedSeconds,
    };

    setEndingOpenLogId(log.id);
    openSessionActionLock.current = true;
    setLoggerActionError(null);
    try {
      const result = await updateTimeLogIfUnchanged(SYNC_CODE, log, next);
      if (result.ok === false) {
        setLoggerActionError(result.reason === "conflict" ? "This session changed on another device. Reload before ending it." : "Could not end session. The open session was kept. Reload before retrying if the connection was interrupted.");
        return;
      }
      setTimeLogs((prev) => prev.map((entry) => (entry.id === log.id ? result.log : entry)));
    } finally {
      openSessionActionLock.current = false;
      setEndingOpenLogId(null);
    }
  }

  async function pauseOrResumeTimeLog(log: TimeLog) {
    if (openSessionActionLock.current || logSubmitLock.current || !timeLogPauseSupported) return;
    const next = toggleTimeLogPause(log, new Date());
    if (!next) {
      setLoggerActionError("Could not change pause state. Check the session start time and your device clock.");
      return;
    }
    openSessionActionLock.current = true;
    setPausingOpenLogId(log.id);
    setLoggerActionError(null);
    try {
      const result = await updateTimeLogIfUnchanged(SYNC_CODE, log, next);
      if (result.ok === false) {
        setLoggerActionError(result.reason === "conflict" ? "This session changed on another device. Reload before pausing or resuming." : "Could not confirm pause state. Reload before retrying; the existing session was kept.");
        return;
      }
      setTimeLogs((prev) => prev.map((entry) => entry.id === log.id ? result.log : entry));
    } finally {
      openSessionActionLock.current = false;
      setPausingOpenLogId(null);
    }
  }

  async function deleteTimeLog(id: string) {
    if (openSessionActionLock.current || logSubmitLock.current) return;
    const existing = editingTimeLog?.id === id ? editingTimeLog : timeLogs.find((log) => log.id === id);
    if (!existing) return;

    setDeletingTimeLogId(id);
    openSessionActionLock.current = true;
    setLoggerActionError(null);
    const result = await deleteTimeLogIfUnchanged(SYNC_CODE, existing);
    openSessionActionLock.current = false;
    setDeletingTimeLogId(null);

    if (result.ok === false) {
      console.warn("Time log delete failed. Local state was left unchanged.", {
        operation: "delete",
        id,
      });
      setLoggerActionError(result.reason === "conflict" ? "This session changed on another device. Reload before deleting it." : "Could not delete time log. Existing Logger history was kept.");
      return;
    }

    setTimeLogs((prev) => prev.filter((log) => log.id !== id));
    if (editingLogId === id) {
      pendingLogId.current = null;
      setEditingLogId(null);
      setLogOpen(false);
    }
  }

  function exportBackup() {
    const createdAt = new Date().toISOString();
    const backup = {
      createdAt,
      tasks: [...tasks, ...loggerOnlyTasks],
      timeLogs,
      attentionWeights: weights,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${isDemoMode ? "demo" : "yasmine"}-task-backup-${createdAt.slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importBackup(file: File) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch (error) {
      console.warn("Import backup failed: invalid JSON", error);
      window.alert("That backup file could not be read as JSON.");
      return;
    }

    if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as { tasks?: unknown }).tasks)) {
      console.warn("Import backup failed: backup does not contain a tasks array");
      window.alert("That backup is missing a tasks array.");
      return;
    }

    const incoming = parsed as {
      tasks: Array<Record<string, unknown>>;
      timeLogs?: unknown;
      attentionWeights?: unknown;
    };
    const nextTasks = incoming.tasks.map((task) => normalizeTask(task));
    const nextTimeLogs = normalizeTimeLogs(incoming.timeLogs);
    const confirmed = window.confirm(
      `Restore ${nextTasks.length} tasks from this backup? Current tasks and logs will be backed up first.`
    );

    if (!confirmed) return;

    createLocalBackup([...tasks, ...loggerOnlyTasks], timeLogsRef.current);
    refreshBackupStatus();

    const incomingLoggerTasks = nextTasks.filter(task => task.loggerOnly);
    if (incomingLoggerTasks.length && !loggerOnlyReady) {
      window.alert("This backup contains Logger-only tasks. Apply the Logger database update and reload before importing it.");
      return;
    }
    for (const task of incomingLoggerTasks) {
      const result = await createLoggerOnlyTask(SYNC_CODE, task);
      if (!result.ok) { window.alert("Could not confirm a Logger-only task restore. Existing tasks and logs were kept. Retrying uses the same task IDs."); return; }
      setLoggerOnlyTasks(prev => [result.task, ...prev.filter(item => item.id !== result.task.id)]);
    }

    if (incoming.attentionWeights && typeof incoming.attentionWeights === "object") {
      const restoredWeights = normalizeAttentionWeights(incoming.attentionWeights);
      setWeights(restoredWeights);
      localStorage.setItem("attentionWeights", JSON.stringify(restoredWeights));
    }

    timeLogsRef.current = nextTimeLogs;
    setTimeLogs(nextTimeLogs);
    localStorage.setItem(TIME_LOGS_STORAGE_KEY, JSON.stringify(nextTimeLogs));

    allowNextEmptySaveRef.current = true;
    allowNextDestructiveSaveRef.current = true;
    remoteLoadTrustedForDeleteRef.current = true;
    saveLocalTaskCache(nextTasks);
    setTasks(nextTasks.filter(task => !task.loggerOnly));
  }

  function renderListFilterMenu<T extends string>({
    id,
    label,
    count,
    options,
    selected,
    onToggle,
  }: {
    id: ListFilterMenu;
    label: string;
    count: number;
    options: { id: T; label: string }[];
    selected: T[];
    onToggle: (value: T) => void;
  }) {
    const isOpen = openListFilter === id;

    return (
      <div className="relative inline-flex" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={`h-9 rounded-xl border px-3 text-sm ${
            count
              ? "border-slate-300 bg-slate-50 text-slate-800"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
          onClick={(e) => {
            e.stopPropagation();
            setOpenStatusTaskId(null);
            setOpenListFilter((open) => (open === id ? null : id));
          }}
        >
          {label}
          {count ? <span className="text-slate-400"> · {count}</span> : null}
        </button>
        {isOpen ? (
          <div className="absolute left-0 top-full z-[1000] mt-1 min-w-[148px] overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-xs shadow-xl ring-1 ring-slate-900/5">
            {options.map((option) => {
              const active = selected.includes(option.id);
              return (
                <button
                  key={option.id}
                  type="button"
                  className={`block w-full whitespace-nowrap bg-white px-3 py-2 text-left ${
                    active ? "font-medium text-slate-900" : "text-slate-600"
                  } hover:bg-slate-50`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggle(option.id);
                  }}
                >
                  {active ? "✓ " : ""}
                  {option.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  }

  function renderCategoryFilter(fullWidth = false) {
    const selectedCategory = courseFilter === "all" ? null : categoryById[courseFilter] ?? null;
    const isOpen = openListFilter === "category";

    return (
      <div className={`relative ${fullWidth ? "w-full" : "inline-flex"}`} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={`flex h-9 items-center rounded-xl border px-3 text-sm ${
            fullWidth ? "w-full" : "w-[180px]"
          } ${selectedCategory ? "border-slate-300 bg-slate-50 text-slate-800" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
          onClick={(e) => {
            e.stopPropagation();
            setOpenStatusTaskId(null);
            setOpenListFilter((open) => (open === "category" ? null : "category"));
          }}
          aria-expanded={isOpen}
        >
          {selectedCategory ? <CategoryIdentity category={selectedCategory} compact /> : "Category"}
        </button>
        {isOpen ? (
          <div className="absolute left-0 top-full z-[1000] mt-1 min-w-full overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-xs shadow-xl ring-1 ring-slate-900/5">
            <button
              type="button"
              className={`block w-full whitespace-nowrap px-3 py-2 text-left hover:bg-slate-50 ${
                courseFilter === "all" ? "font-medium text-slate-900" : "text-slate-600"
              }`}
              onClick={() => {
                setCourseFilter("all");
                setOpenListFilter(null);
              }}
            >
              All categories
            </button>
            {activeCategories.map((category) => (
              <button
                key={category.id}
                type="button"
                className={`flex w-full items-center px-3 py-2 text-left hover:bg-slate-50 ${
                  courseFilter === category.id ? "font-medium text-slate-900" : "text-slate-600"
                }`}
                onClick={() => {
                  setCourseFilter(category.id);
                  setOpenListFilter(null);
                }}
              >
                <CategoryIdentity category={category} compact />
              </button>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  function renderRangeFilterMenu({
    id,
    buttonLabel,
    title,
    range,
    defaultRange,
    minValue,
    maxValue,
    formatValue,
    setRange,
    resetLabel,
    step = 1,
  }: {
    id: Extract<ListFilterMenu, "timeLeft">;
    buttonLabel: string;
    title: string;
    range: { min: number; max: number } | null;
    defaultRange: { min: number; max: number };
    minValue: number;
    maxValue: number;
    formatValue: (value: number) => string;
    setRange: React.Dispatch<React.SetStateAction<{ min: number; max: number } | null>>;
    resetLabel: string;
    step?: number;
  }) {
    const isOpen = openListFilter === id;
    const currentRange = range ?? defaultRange;
    const minPercent = ((currentRange.min - minValue) / (maxValue - minValue)) * 100;
    const maxPercent = ((currentRange.max - minValue) / (maxValue - minValue)) * 100;

    function snap(value: number) {
      return Number((Math.round(value / step) * step).toFixed(4));
    }

    function setMin(value: number) {
      const rawMin = snap(clamp(value, minValue, maxValue));
      setRange((current) => {
        const max = current?.max ?? maxValue;
        return { min: Math.min(rawMin, max), max };
      });
    }

    function setMax(value: number) {
      const rawMax = snap(clamp(value, minValue, maxValue));
      setRange((current) => {
        const min = current?.min ?? minValue;
        return { min, max: Math.max(rawMax, min) };
      });
    }

    function valueFromPointer(clientX: number, track: HTMLDivElement) {
      const rect = track.getBoundingClientRect();
      const percent = clamp((clientX - rect.left) / rect.width, 0, 1);
      return snap(minValue + percent * (maxValue - minValue));
    }

    function beginMinDrag(e: React.PointerEvent<HTMLDivElement>) {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      const track = e.currentTarget.parentElement;
      if (track instanceof HTMLDivElement) setMin(valueFromPointer(e.clientX, track));
    }

    function beginMaxDrag(e: React.PointerEvent<HTMLDivElement>) {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      const track = e.currentTarget.parentElement;
      if (track instanceof HTMLDivElement) setMax(valueFromPointer(e.clientX, track));
    }

    function dragMin(e: React.PointerEvent<HTMLDivElement>) {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
      const track = e.currentTarget.parentElement;
      if (track instanceof HTMLDivElement) setMin(valueFromPointer(e.clientX, track));
    }

    function dragMax(e: React.PointerEvent<HTMLDivElement>) {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
      const track = e.currentTarget.parentElement;
      if (track instanceof HTMLDivElement) setMax(valueFromPointer(e.clientX, track));
    }

    return (
      <div className="relative inline-flex" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={`h-9 rounded-xl border px-3 text-sm ${
            range
              ? "border-slate-300 bg-slate-50 text-slate-800"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
          onClick={(e) => {
            e.stopPropagation();
            setOpenStatusTaskId(null);
            setOpenListFilter((open) => (open === id ? null : id));
          }}
        >
          {buttonLabel}
        </button>
        {isOpen ? (
          <div className="absolute left-0 top-full z-[1000] mt-1 w-[230px] rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-xl ring-1 ring-slate-900/5">
            <div className="font-medium text-slate-700">{title}</div>

            <div className="mt-4">
              <div className="mb-2 flex justify-between tabular-nums text-slate-500">
                <span>{formatValue(currentRange.min)}</span>
                <span>{formatValue(currentRange.max)}</span>
              </div>
              <div className="relative h-7">
                <div className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-slate-200" />
                <div
                  className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-slate-900"
                  style={{ left: `${minPercent}%`, right: `${100 - maxPercent}%` }}
                />
                <div
                  className="absolute top-1/2 z-30 h-3 w-3 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full border border-slate-900 bg-slate-900 shadow-sm active:cursor-grabbing"
                  style={{ left: `${minPercent}%` }}
                  onPointerDown={beginMinDrag}
                  onPointerMove={dragMin}
                />
                <div
                  className="absolute top-1/2 z-40 h-3 w-3 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full border border-slate-900 bg-slate-900 shadow-sm active:cursor-grabbing"
                  style={{ left: `${maxPercent}%` }}
                  onPointerDown={beginMaxDrag}
                  onPointerMove={dragMax}
                />
                <input
                  type="range"
                  aria-label={`${title} minimum`}
                  min={minValue}
                  max={maxValue}
                  step={step}
                  value={currentRange.min}
                  onChange={(e) => setMin(Number(e.target.value))}
                  className="sr-only"
                />
                <input
                  type="range"
                  aria-label={`${title} maximum`}
                  min={minValue}
                  max={maxValue}
                  step={step}
                  value={currentRange.max}
                  onChange={(e) => setMax(Number(e.target.value))}
                  className="sr-only"
                />
              </div>
            </div>

            <button
              type="button"
              className="mt-2 rounded-full px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-50 hover:text-slate-600"
              onClick={(e) => {
                e.stopPropagation();
                setRange(null);
              }}
            >
              {resetLabel}
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  function renderTimeLeftFilterMenu() {
    const range = timeLeftFilter ?? { min: TIME_LEFT_MIN, max: TIME_LEFT_MAX };
    return renderRangeFilterMenu({
      id: "timeLeft",
      buttonLabel: timeLeftFilter ? `Time left · ${range.min}-${range.max}d` : "Time left",
      title: "Time left",
      range: timeLeftFilter,
      defaultRange: { min: TIME_LEFT_MIN, max: TIME_LEFT_MAX },
      minValue: TIME_LEFT_MIN,
      maxValue: TIME_LEFT_MAX,
      formatValue: (value) => `${value}d`,
      setRange: setTimeLeftFilter,
      resetLabel: "Reset time left",
      step: 1,
    });
  }

  function renderTemporalLogButton(row: (typeof temporalLogRows)[number], density: "day" | "week" | "timeline" = "day") {
    const isWeek = density === "week";
    const isTimeline = density === "timeline";
    const duration = formatDuration(row.log.hours ?? row.exactDuration ?? 0);
    const dayBlockHeight = row.exactDuration === null ? 48 : clamp(row.exactDuration * 48, 48, 184);
    const timelineStartMinutes =
      row.startMinutes < LOGGER_DAY_TIMELINE_START_MINUTES ? row.startMinutes + 24 * 60 : row.startMinutes;
    const timelineTop = ((timelineStartMinutes - LOGGER_DAY_TIMELINE_START_MINUTES) / 60) * LOGGER_DAY_TIMELINE_PX_PER_HOUR;
    const timelineHeight = Math.max(32, (row.exactDuration ?? 0) * LOGGER_DAY_TIMELINE_PX_PER_HOUR);
    const isCompactTimeline = isTimeline && timelineHeight < 64;
    const timeLabel =
      row.log.startTime && row.log.endTime
        ? `${row.log.startTime}-${row.log.endTime}`
        : row.log.startTime
          ? row.log.startTime
          : "Manual";

    return (
      <button
        key={row.log.id}
        type="button"
        onClick={() => openLogTime(row.log.taskId, row.log.date, row.log)}
        className={`group grid w-full grid-cols-[4px_1fr] overflow-hidden rounded-2xl border text-left transition-colors hover:bg-white ${
          row.tone.border
        } ${row.tone.bg} ${isWeek ? "min-h-16" : ""}`}
        style={
          isTimeline
            ? { position: "absolute", top: `${timelineTop}px`, left: 0, right: 0, height: `${timelineHeight}px`, minHeight: "32px" }
            : isWeek
              ? undefined
              : { height: `${dayBlockHeight}px`, minHeight: "48px" }
        }
      >
        <span className={row.tone.accent} aria-hidden="true" />
        <span
          className={
            isWeek
              ? "min-w-0 px-2.5 py-2"
              : isCompactTimeline
                ? "flex min-w-0 items-center gap-2 px-2 py-0"
                : "min-w-0 px-3 py-1"
          }
        >
          {isCompactTimeline ? (
            <>
              <span className={`shrink-0 text-[11px] tabular-nums ${row.tone.muted}`}>{timeLabel}</span>
              <span className={`min-w-0 flex-1 truncate text-xs font-semibold ${row.tone.text}`}>{row.taskTitle}</span>
              <span className="inline-flex min-w-0 max-w-[30%] truncate text-[10px] text-slate-400 sm:max-w-[34%]">
                {row.categoryId ? renderCategoryIdentity(row.categoryId) : row.categoryLabel}
              </span>
              <span className={`ml-auto shrink-0 text-[11px] font-semibold tabular-nums ${row.tone.muted}`}>{duration}</span>
            </>
          ) : isWeek ? (
            <>
              <span className={`block truncate text-xs font-semibold ${row.tone.text}`}>
                {row.taskTitle}
              </span>
              <span className={`mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums ${row.tone.muted}`}>
                <span>{timeLabel}</span>
                <span>{duration}</span>
              </span>
            </>
          ) : (
            <>
              <span className={`flex items-baseline justify-between gap-3 text-xs tabular-nums ${row.tone.muted}`}>
                <span>{timeLabel}</span>
                <span className="font-semibold">{duration}</span>
              </span>
              <span className={`mt-0.5 block truncate text-sm font-semibold leading-tight ${row.tone.text}`}>
                {row.taskTitle}
              </span>
              <span className="mt-0.5 hidden min-w-0 text-[11px] leading-none text-slate-400 sm:inline-flex">
                {row.categoryId ? renderCategoryIdentity(row.categoryId) : row.categoryLabel}
              </span>
            </>
          )}
        </span>
      </button>
    );
  }

  function renderSettingsUtilities() {
    return (
<div className="grid gap-3 text-sm text-slate-600">
          <details className="group/utility border-b border-slate-100"><summary className="flex cursor-pointer list-none items-center gap-2 py-2 text-xs font-medium [&::-webkit-details-marker]:hidden"><ChevronRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-open/utility:rotate-90" aria-hidden="true" />Keyboard</summary><p className="py-2 text-xs">Search: / · New task: N</p></details>
          <details className="group/utility border-b border-slate-100"><summary className="flex cursor-pointer list-none items-center gap-2 py-2 text-xs font-medium [&::-webkit-details-marker]:hidden"><ChevronRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-open/utility:rotate-90" aria-hidden="true" />Backups</summary><p className="mb-3 text-xs text-slate-400">Last backup: {hasMounted ? backupStatus.label : "—"} · {hasMounted ? backupStatus.count : "—"} retained</p>            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportBackup}
                className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Export backup
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Import backup
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) importBackup(file);
                  e.currentTarget.value = "";
                }}
              />
            </div></details>
          <details className="group/utility border-b border-slate-100"><summary className="flex cursor-pointer list-none items-center gap-2 py-2 text-xs font-medium [&::-webkit-details-marker]:hidden"><ChevronRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-open/utility:rotate-90" aria-hidden="true" />Notifications</summary>              <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs text-slate-500">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-medium text-slate-700">Notifications</div>
                    <div className="mt-0.5">
                      {notificationSupported
                        ? `Permission: ${notificationPermission}`
                        : "Not supported in this browser. On iPhone, open Pineapple from the Home Screen."}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Service worker: {serviceWorkerStatus}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Push:{" "}
                      {pushSubscriptionStatus === "not_supported"
                        ? "not supported"
                        : pushSubscriptionStatus === "permission_required"
                          ? "permission required"
                          : pushSubscriptionStatus === "ready"
                            ? "ready to subscribe"
                            : pushSubscriptionStatus === "subscribed"
                              ? "subscribed"
                              : pushSubscriptionStatus === "error"
                                ? "error"
                                : "checking"}
                    </div>
                    {pushSubscriptionError ? (
                      <div className="mt-1 text-[11px] text-rose-600">{pushSubscriptionError}</div>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    <button
                      type="button"
                      onClick={requestNotificationPermission}
                      disabled={!notificationSupported || notificationPermission === "granted"}
                      className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {notificationPermission === "granted" ? "Allowed" : "Allow notifications"}
                    </button>
                    {pushSubscriptionStatus === "subscribed" ? (
                      <button
                        type="button"
                        onClick={unsubscribeFromPushNotifications}
                        disabled={pushSubscriptionBusy}
                        className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {pushSubscriptionBusy ? "Saving..." : "Disable push"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={subscribeToPushNotifications}
                        disabled={
                          !notificationSupported ||
                          notificationPermission !== "granted" ||
                          serviceWorkerStatus !== "registered" ||
                          pushSubscriptionBusy
                        }
                        className="rounded-full bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        {pushSubscriptionBusy ? "Saving..." : "Subscribe device"}
                      </button>
                    )}
                  </div>
                </div>
              </div></details>
        </div>
    );
  }

  const pageTitle = modeLabel(mode);
  const pageSubtitle = modeSubtitle(mode);
  const plannerMobileHours = Array.from(
    { length: PLANNER_MOBILE_END_HOUR - PLANNER_MOBILE_START_HOUR + 1 },
    (_, index) => `${String(PLANNER_MOBILE_START_HOUR + index).padStart(2, "0")}:00`
  );

  function plannerDateItemKey(item: PlannerDateItem, prefix: string) {
    const id =
      item.sourceType === "calendar_event"
        ? item.event.id
        : item.sourceType === "google_event"
          ? item.event.id
          : item.task.id;
    return `${prefix}-${item.sourceType}-${id}`;
  }

  function openPlannerDateItem(item: PlannerDateItem) {
    if (item.sourceType === "calendar_event") openPlannerEventEdit(item.event);
    else if (item.sourceType === "google_event") setGoogleEventDetail(item.event);
    else openPlannerTaskDeadlineEdit(item.task);
  }

  function plannerDateItemTone(item: PlannerDateItem, date: string) {
    const temporalState = plannerItemTemporalState(item, clientToday, date);
    if (item.sourceType === "task_deadline") return plannerDeadlineTone(item.task, temporalState);
    return plannerEventTone(plannerYearItemEventType(item), temporalState);
  }

  function plannerItemTimeRangeLabel(item: PlannerDateItem, date: string) {
    if (item.sourceType === "task_deadline" || item.event.allDay) return "";
    const startAt = item.event.startAt;
    if (!startAt || eventLocalDate(startAt) !== date) return "";
    const start = formatPlannerEventTime(startAt);
    const end = item.event.endAt ? formatPlannerEventTime(item.event.endAt) : "";
    return end ? `${start}-${end}` : start;
  }

  function plannerMobilePeriodLabel() {
    if (plannerView === "week") return plannerWeekLabel;
    if (plannerView === "month") return plannerMonthLabel;
    if (plannerView === "three_month") return plannerThreeMonthLabel;
    return plannerYearLabel;
  }

  function movePlannerCurrentView(direction: -1 | 1) {
    if (plannerView === "week") movePlannerWeek(direction);
    else if (plannerView === "month") {
      setPlannerMobileMonthSelectedDate(null);
      movePlannerMonth(direction);
    } else if (plannerView === "three_month") movePlannerThreeMonth(direction);
    else movePlannerYear(direction);
  }

  function selectPlannerMobileWeekDate(day: string) {
    setPlannerMobileSelectedDate(day);
    if (!plannerWeekDays.includes(day)) setPlannerAnchorDate(day);
  }

  function formatPlannerSheetDate(date: string) {
    return new Intl.DateTimeFormat("en", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(`${date}T00:00:00`));
  }

  function plannerMobileLayoutPosition(layout: { startMinutes: number; endMinutes: number; columnIndex: number; columnCount: number }) {
    const rangeStart = PLANNER_MOBILE_START_HOUR * 60;
    const rangeEnd = PLANNER_MOBILE_END_HOUR * 60;
    const startMinutes = Math.max(layout.startMinutes, rangeStart);
    const endMinutes = Math.min(layout.endMinutes, rangeEnd);
    if (endMinutes <= startMinutes) return null;
    const gutter = 6;
    return {
      top: ((startMinutes - rangeStart) / 60) * PLANNER_MOBILE_HOUR_HEIGHT,
      height: Math.max(28, ((endMinutes - startMinutes) / 60) * PLANNER_MOBILE_HOUR_HEIGHT),
      left: `calc(${(layout.columnIndex * 100) / layout.columnCount}% + ${gutter / 2}px)`,
      width: `calc(${100 / layout.columnCount}% - ${gutter}px)`,
    };
  }

  function renderPlannerMobileWeek() {
    const selectedDate = new Date(`${plannerMobileWeekDate}T00:00:00`);
    const currentDate = clientNowMs ? localDateISO(new Date(clientNowMs)) : "";
    const currentDateTime = clientNowMs ? new Date(clientNowMs) : null;
    const currentMinutes = currentDateTime ? currentDateTime.getHours() * 60 + currentDateTime.getMinutes() : null;
    const showCurrentTime =
      plannerMobileWeekDate === currentDate &&
      currentMinutes !== null &&
      currentMinutes >= PLANNER_MOBILE_START_HOUR * 60 &&
      currentMinutes <= PLANNER_MOBILE_END_HOUR * 60;
    const currentTimeTop =
      currentMinutes === null
        ? null
        : ((currentMinutes - PLANNER_MOBILE_START_HOUR * 60) / 60) * PLANNER_MOBILE_HOUR_HEIGHT;

    return (
      <div className="md:hidden">
        <div className="grid grid-cols-7 gap-1">
          {plannerWeekDays.map((day) => {
            const date = new Date(`${day}T00:00:00`);
            const isToday = day === clientToday;
            const isSelected = day === plannerMobileWeekDate;
            const dayTemporalState = plannerTemporalStateForDate(day, clientToday);

            return (
              <button
                key={`mobile-week-${day}`}
                type="button"
                onClick={() => selectPlannerMobileWeekDate(day)}
                className="rounded-2xl px-1 py-1.5 text-center transition-colors"
              >
                <div className={`text-[9px] font-semibold uppercase tracking-[0.08em] ${isSelected ? "text-slate-900" : "text-slate-400"}`}>
                  {new Intl.DateTimeFormat("en", { weekday: "short" }).format(date)}
                </div>
                <div
                  className={`mx-auto mt-1 flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                    isSelected
                      ? "bg-slate-900 text-white"
                      : isToday
                        ? "bg-slate-100 text-slate-900"
                        : dayTemporalState === "past"
                          ? "text-slate-400"
                          : "text-slate-600"
                  }`}
                >
                  {date.getDate()}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-3 grid grid-cols-[48px_1fr] gap-2 border-y border-slate-100 py-2">
          <div className="pt-1 text-[11px] font-medium text-slate-400">All day</div>
          <div className="min-w-0 space-y-1">
            {plannerMobileAllDayItems.length ? (
              plannerMobileAllDayItems.map((item) => (
                <button
                  key={plannerDateItemKey(item, `mobile-all-day-${plannerMobileWeekDate}`)}
                  type="button"
                  onClick={() => openPlannerDateItem(item)}
                  className={`flex h-7 w-full min-w-0 items-center gap-1.5 rounded-lg border px-2 text-left text-[11px] font-medium ${plannerDateItemTone(
                    item,
                    plannerMobileWeekDate
                  )}`}
                >
                  {item.sourceType === "task_deadline" ? (
                    <Flag className="h-3 w-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <PlannerEventTypeIcon eventType={plannerYearItemEventType(item)} />
                  )}
                  <span className="truncate">{plannerItemTitle(item)}</span>
                  <ChevronRight className="ml-auto h-3 w-3 shrink-0 opacity-50" aria-hidden="true" />
                </button>
              ))
            ) : (
              <div className="h-7 rounded-lg border border-dashed border-slate-100 text-[11px] leading-7 text-slate-300">No all-day events</div>
            )}
          </div>
        </div>

        <div className="mt-3 overflow-hidden rounded-[18px] border border-slate-100 bg-white">
          <div
            className="relative grid grid-cols-[48px_1fr]"
            style={{ height: (PLANNER_MOBILE_END_HOUR - PLANNER_MOBILE_START_HOUR) * PLANNER_MOBILE_HOUR_HEIGHT }}
          >
            <div className="relative border-r border-slate-100 bg-white">
              {plannerMobileHours.slice(0, -1).map((hour, index) => (
                <div
                  key={`mobile-hour-${hour}`}
                  className="absolute right-2 -translate-y-2 text-[10px] tabular-nums text-slate-300"
                  style={{ top: index * PLANNER_MOBILE_HOUR_HEIGHT }}
                >
                  {hour}
                </div>
              ))}
            </div>
            <div className="relative bg-white">
              {plannerMobileHours.slice(0, -1).map((hour, index) => (
                <div
                  key={`mobile-grid-${hour}`}
                  className="absolute left-0 right-0 border-t border-slate-100/80"
                  style={{ top: index * PLANNER_MOBILE_HOUR_HEIGHT }}
                />
              ))}
              {showCurrentTime && currentTimeTop !== null ? (
                <div className="absolute left-0 right-2 z-30 flex items-center" style={{ top: currentTimeTop }}>
                  <span className="-ml-[46px] w-10 pr-1 text-right text-[10px] tabular-nums text-rose-500">
                    {localTimeInput(new Date(clientNowMs))}
                  </span>
                  <span className="h-2 w-2 rounded-full bg-rose-400" />
                  <span className="h-px flex-1 bg-rose-300" />
                </div>
              ) : null}
              {plannerMobileTimedLayoutItems.map((layout) => {
                const position = plannerMobileLayoutPosition(layout);
                if (!position) return null;
                const timeRange = `${formatPlannerEventTime(layout.event.startAt)}${
                  layout.event.endAt ? `-${formatPlannerEventTime(layout.event.endAt)}` : ""
                }`;
                const temporalState = plannerEventTemporalState(layout.event, clientToday);
                const googleEvent = layout.sourceType === "google_event" ? layout.googleEvent : null;
                return (
                  <button
                    key={`mobile-day-${layout.sourceType}-${layout.event.id}`}
                    type="button"
                    onClick={() => (googleEvent ? setGoogleEventDetail(googleEvent) : openPlannerEventEdit(layout.event))}
                    className={`absolute z-20 overflow-hidden rounded-xl border px-2 py-1.5 text-left text-[11px] ${plannerEventTone(
                      layout.event.eventType,
                      temporalState
                    )}`}
                    style={{
                      top: position.top,
                      height: position.height,
                      left: position.left,
                      width: position.width,
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-1 font-semibold leading-tight">
                      <PlannerEventTypeIcon eventType={layout.event.eventType} />
                      <span className="truncate">{layout.event.title}</span>
                    </div>
                    {position.height >= 38 ? (
                      <div className="mt-0.5 truncate text-[10px] opacity-70">{timeRange}</div>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  function renderPlannerMobileMonth() {
    const dotLimit = 4;
    return (
      <div className="md:hidden">
        <div className="overflow-hidden rounded-[18px] border border-slate-100 bg-white">
          <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/40">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((weekday) => (
              <div key={`mobile-month-${weekday}`} className="py-2 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                {weekday}
              </div>
            ))}
          </div>
          {plannerMonthGrid.weeks.map((week, weekIndex) => {
            const weekSpans = plannerMonthGrid.allDaySpansByWeek[weekIndex] ?? [];
            return (
              <div key={`mobile-month-week-${week[0]?.date ?? weekIndex}`} className="relative grid grid-cols-7">
                {week.map((day) => {
                  const items = plannerMonthGrid.eventsByDate[day.date] ?? [];
                  const dotItems = items.filter((item) => {
                    if (item.sourceType === "task_deadline") return true;
                    if (item.sourceType === "google_event") return !item.event.allDay;
                    return !plannerEventRendersAsAllDaySpan(item.event);
                  });
                  const visibleDots = dotItems.slice(0, dotLimit);
                  const hiddenCount = Math.max(0, dotItems.length - visibleDots.length);
                  const isToday = day.date === clientToday;
                  const isSelected = day.date === plannerMobileMonthDate;
                  const dayTemporalState = plannerTemporalStateForDate(day.date, clientToday);

                  return (
                    <button
                      key={`mobile-month-day-${day.date}`}
                      type="button"
                      onClick={() => setPlannerMobileMonthSelectedDate(day.date)}
                      className={`relative min-h-[76px] border-b border-r border-slate-100/80 px-1.5 py-1.5 text-left [&:nth-child(7n)]:border-r-0 ${
                        isSelected
                          ? "bg-slate-50 ring-1 ring-inset ring-slate-300"
                          : day.isCurrentMonth
                            ? "bg-white"
                            : "bg-slate-50/40"
                      }`}
                    >
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums ${
                          isToday
                            ? "bg-slate-900 text-white"
                            : day.isCurrentMonth
                              ? dayTemporalState === "past"
                                ? "text-slate-400"
                                : "text-slate-700"
                              : "text-slate-300"
                        }`}
                      >
                        {Number(day.date.slice(8, 10))}
                      </span>
                      <div className="mt-4 flex min-h-[12px] flex-wrap items-center gap-1">
                        {visibleDots.map((item) => (
                          <span
                            key={plannerDateItemKey(item, `mobile-month-dot-${day.date}`)}
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: PLANNER_EVENT_PALETTE[plannerYearItemEventType(item)].color }}
                          />
                        ))}
                        {hiddenCount ? <span className="text-[9px] font-medium text-slate-400">+{hiddenCount}</span> : null}
                      </div>
                    </button>
                  );
                })}
                {weekSpans.length ? (
                  <div
                    className="pointer-events-none absolute inset-x-0 top-8 grid grid-cols-7 gap-y-0.5 px-1"
                    style={{ gridTemplateRows: `repeat(${weekSpans.length}, 11px)` }}
                  >
                    {weekSpans.slice(0, 3).map((span, index) => (
                      <button
                        key={plannerAllDaySpanKey(span, `mobile-month-${weekIndex}`)}
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          openPlannerDateItem(span.item);
                        }}
                        className={`pointer-events-auto flex min-w-0 items-center gap-1 overflow-hidden border px-1 text-left text-[8px] font-medium leading-none ${
                          span.startsBefore ? "rounded-l-sm" : "rounded-l-full"
                        } ${span.endsAfter ? "rounded-r-sm" : "rounded-r-full"} ${plannerDateItemTone(span.item, week[span.startIndex]?.date ?? plannerAnchor)}`}
                        style={{
                          gridColumn: `${span.startIndex + 1} / span ${span.span}`,
                          gridRow: index + 1,
                        }}
                        title={plannerItemTitle(span.item)}
                      >
                        <span className="truncate">{plannerItemTitle(span.item)}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {plannerMobileMonthDate ? (
          <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[var(--mobile-navigation-height)]">
            <div className="mx-auto max-h-[46vh] max-w-lg overflow-hidden rounded-t-[24px] border border-slate-200 bg-white shadow-[0_-12px_32px_rgba(15,23,42,0.12)]">
              <div className="flex justify-center pt-2">
                <span className="h-1 w-9 rounded-full bg-slate-200" />
              </div>
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-950">{formatPlannerSheetDate(plannerMobileMonthDate)}</div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {plannerMobileMonthSelectedItems.length
                      ? `${plannerMobileMonthSelectedItems.length} item${plannerMobileMonthSelectedItems.length === 1 ? "" : "s"}`
                      : "No events"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPlannerMobileMonthSelectedDate(null)}
                  className="rounded-full border border-slate-200 px-2.5 py-1 text-xs text-slate-500"
                >
                  Close
                </button>
              </div>
              <div className="max-h-[34vh] overflow-y-auto px-4 py-2">
                {plannerMobileMonthSelectedItems.length ? (
                  <div className="divide-y divide-slate-100">
                    {plannerMobileMonthSelectedItems.map((item) => {
                      const timeRange = plannerItemTimeRangeLabel(item, plannerMobileMonthDate);
                      return (
                        <button
                          key={plannerDateItemKey(item, `mobile-month-sheet-${plannerMobileMonthDate}`)}
                          type="button"
                          onClick={() => openPlannerDateItem(item)}
                          className="flex w-full items-center gap-3 py-3 text-left"
                        >
                          {item.sourceType === "task_deadline" ? (
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#FE7877] text-white">
                              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                          ) : (
                            <PlannerEventTypeIcon eventType={plannerYearItemEventType(item)} />
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-slate-800">{plannerItemTitle(item)}</span>
                            {timeRange ? <span className="mt-0.5 block text-xs tabular-nums text-slate-400">{timeRange}</span> : null}
                          </span>
                          <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-8 text-center text-sm text-slate-400">No events for this date.</div>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  function renderPlannerEventLegend() {
    return (
      <div className="flex items-center gap-x-3 gap-y-1 overflow-x-auto px-1 pb-1 text-[10px] font-medium text-slate-500 sm:flex-wrap sm:overflow-visible sm:pb-0">
        {PLANNER_EVENT_TYPES.map((option) => (
          <div key={option.id} className="inline-flex shrink-0 items-center gap-1.5">
            <span
              className={`flex h-4 w-4 items-center justify-center rounded-full ${plannerYearMarkerTone(
                option.id
              )}`}
            >
              <PlannerYearMarkerIcon eventType={option.id} />
            </span>
            <span>{option.label}</span>
          </div>
        ))}
      </div>
    );
  }

  function renderPlannerMonthGrid(grid: PlannerMonthGridData, density: "normal" | "three_month" = "normal") {
    const compact = density === "three_month";
    const visibleLimit = compact ? 3 : 4;

    return (
      <div className="overflow-hidden rounded-[18px] border border-slate-200/70 bg-white">
        <div className="grid grid-cols-7 border-b border-slate-100/80 bg-slate-50/40">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((weekday) => (
            <div
              key={`${grid.month.id}-${weekday}`}
              className={`border-r border-slate-100/70 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 last:border-r-0 ${
                compact ? "px-1 py-1.5" : "px-2 py-1.5"
              }`}
            >
              {weekday}
            </div>
          ))}
        </div>

        <div>
          {grid.weeks.map((week, weekIndex) => {
            const weekSpans = grid.allDaySpansByWeek[weekIndex] ?? [];
            return (
              <div key={`${grid.month.id}-week-${week[0]?.date ?? weekIndex}`} className="relative grid grid-cols-7">
                {week.map((day) => {
                  const events = (grid.eventsByDate[day.date] ?? []).filter((item) => {
                    if (item.sourceType === "calendar_event") return !plannerEventRendersAsAllDaySpan(item.event);
                    if (item.sourceType === "google_event") return !item.event.allDay;
                    return true;
                  });
                  const visibleEvents = events.slice(0, visibleLimit);
                  const hiddenCount = Math.max(0, events.length - visibleEvents.length);
                  const isToday = day.date === clientToday;
                  const dayTemporalState = plannerTemporalStateForDate(day.date, clientToday);

                  return (
                    <div
                      key={day.date}
                      className={`border-r border-b border-slate-100/70 px-1.5 py-1.5 [&:nth-child(7n)]:border-r-0 ${
                        compact ? "min-h-[82px]" : "min-h-[96px]"
                      } ${
                        isToday
                          ? "bg-slate-50/80 ring-1 ring-inset ring-slate-200/80"
                          : day.isCurrentMonth
                            ? "bg-white"
                            : "bg-slate-50/40"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setPlannerAnchorDate(day.date);
                          setPlannerView("week");
                        }}
                        className={`flex items-center justify-center rounded-full font-semibold tabular-nums hover:bg-slate-100 ${
                          compact ? "h-4 w-4 text-[10px]" : "h-5 w-5 text-[11px]"
                        } ${
                          isToday
                            ? "bg-slate-900 text-white hover:bg-slate-800"
                            : day.isCurrentMonth
                              ? dayTemporalState === "past"
                                ? "text-slate-400"
                                : "text-slate-700"
                              : "text-slate-300"
                        }`}
                        aria-label={`Open week containing ${day.date}`}
                      >
                        {Number(day.date.slice(8, 10))}
                      </button>

                      <div
                        className="space-y-0.5"
                        style={{ marginTop: weekSpans.length ? weekSpans.length * (compact ? 16 : 18) + 6 : 4 }}
                      >
                        {visibleEvents.map((item) => {
                          const prefix = plannerItemPrefix(item, day.date);
                          const temporalState = plannerItemTemporalState(item, clientToday, day.date);
                          return (
                            <button
                              key={`${grid.month.id}-${day.date}-${
                                item.sourceType === "task_deadline" ? item.task.id : item.event.id
                              }`}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (item.sourceType === "calendar_event") openPlannerEventEdit(item.event);
                                else if (item.sourceType === "google_event") setGoogleEventDetail(item.event);
                                else openPlannerTaskDeadlineEdit(item.task);
                              }}
                              className={`flex w-full min-w-0 items-center gap-1 rounded-lg border px-1.5 py-0.5 text-left font-medium leading-4 ${
                                compact ? "text-[9px]" : "text-[10px]"
                              } ${
                                plannerDateItemTone(item, day.date)
                              }`}
                              title={plannerItemTitle(item)}
                            >
                              {prefix ? (
                                <span className="shrink-0 tabular-nums opacity-65">{prefix}</span>
                              ) : item.sourceType === "task_deadline" ? (
                                <Flag className="h-3 w-3 shrink-0" aria-hidden="true" />
                              ) : item.sourceType === "google_event" ? (
                                <PlannerEventTypeIcon eventType={googleEventPlannerCategory(item.event)} />
                              ) : (
                                <PlannerEventTypeIcon eventType={item.event.eventType} />
                              )}
                              <span className="truncate">{plannerItemTitle(item)}</span>
                            </button>
                          );
                        })}
                        {hiddenCount ? (
                          <div className="px-1 pt-0.5 text-[10px] font-medium text-slate-400">
                            +{hiddenCount} more
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
                {weekSpans.length ? (
                  <div
                    className="pointer-events-none absolute inset-x-0 top-7 grid grid-cols-7 gap-y-0.5 px-1.5"
                    style={{ gridTemplateRows: `repeat(${weekSpans.length}, ${compact ? 14 : 16}px)` }}
                  >
                    {weekSpans.map((span, index) => {
                      const timingLabel = plannerItemTimingLabel(span.item);
                      const temporalState = plannerItemTemporalState(span.item, clientToday);
                      return (
                        <button
                          key={plannerAllDaySpanKey(span, `${grid.month.id}-month-${weekIndex}`)}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (span.item.sourceType === "calendar_event") openPlannerEventEdit(span.item.event);
                            else if (span.item.sourceType === "google_event") setGoogleEventDetail(span.item.event);
                            else openPlannerTaskDeadlineEdit(span.item.task);
                          }}
                          className={`pointer-events-auto flex min-w-0 items-center gap-1 border px-1.5 py-0.5 text-left font-medium leading-4 ${
                            compact ? "text-[9px]" : "text-[10px]"
                          } ${span.startsBefore ? "rounded-l-sm" : "rounded-l-lg"} ${
                            span.endsAfter ? "rounded-r-sm" : "rounded-r-lg"
                          } ${
                              plannerDateItemTone(span.item, plannerWeekDays[span.startIndex] ?? plannerWeekStart)
                          }`}
                          style={{
                            gridColumn: `${span.startIndex + 1} / span ${span.span}`,
                            gridRow: index + 1,
                          }}
                          title={plannerItemTitle(span.item)}
                        >
                          {span.item.sourceType === "calendar_event" ? (
                            <PlannerEventTypeIcon eventType={span.item.event.eventType} />
                          ) : span.item.sourceType === "google_event" ? (
                            <PlannerEventTypeIcon eventType={googleEventPlannerCategory(span.item.event)} />
                          ) : (
                            <Flag className="h-3 w-3 shrink-0" aria-hidden="true" />
                          )}
                          {timingLabel ? (
                            <span className="shrink-0 opacity-70">{timingLabel}</span>
                          ) : null}
                          <span className="truncate">{plannerItemTitle(span.item)}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#f7f8f8] text-slate-900">
      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden border-r border-slate-200/80 bg-white/85 py-5 backdrop-blur transition-[width] duration-200 md:flex md:flex-col ${
          sidebarCollapsed ? "w-16 px-2" : "w-60 px-4"
        }`}
      >
        <div className={`flex items-center ${sidebarCollapsed ? "justify-center" : "gap-3 px-2"}`}>
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white">
            <div className="grid grid-cols-2 gap-0.5">
              <span className="h-2 w-2 rounded-sm bg-slate-900" />
              <span className="h-2 w-2 rounded-sm bg-slate-300" />
              <span className="h-2 w-2 rounded-sm bg-slate-300" />
              <span className="h-2 w-2 rounded-sm bg-slate-900" />
            </div>
          </div>
          {!sidebarCollapsed ? (
          <div className="min-w-0">
            <div className="text-sm font-semibold tracking-tight text-slate-900">
              {isDemoMode ? "Tracker Playground" : "Yasmine's Tracker"}
            </div>
            <div className="text-[11px] text-slate-400">Personal operating system</div>
          </div>
          ) : null}
        </div>

        <nav className="mt-8 grid gap-1">
          {APP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`group relative flex h-9 items-center rounded-xl text-sm transition-colors ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-500 hover:bg-slate-100/80 hover:text-slate-900"
                } ${sidebarCollapsed ? "justify-center px-0" : "gap-3 px-3"}`}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {!sidebarCollapsed ? <span>{item.label}</span> : null}
                {sidebarCollapsed ? (
                  <span className="pointer-events-none absolute left-full top-1/2 z-50 ml-2 -translate-y-1/2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                    {item.label}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          className={`mt-auto flex h-9 items-center rounded-xl text-sm text-slate-400 transition-colors hover:bg-slate-100/80 hover:text-slate-800 ${
            sidebarCollapsed ? "justify-center px-0" : "gap-2 px-3"
          }`}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          )}
          {!sidebarCollapsed ? <span>Collapse</span> : null}
        </button>
      </aside>

      <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 h-[var(--mobile-navigation-height)] px-3 pt-1.5 backdrop-blur md:hidden">
        <div className="grid grid-cols-5 gap-1">
          {APP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id)}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-0 flex-col items-center gap-1 rounded-xl px-0.5 py-1.5 sm:px-1 text-[10px] transition-colors ${
                  active ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden />
                <span className="max-w-full truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <main className={`min-h-screen pb-[var(--mobile-navigation-height)] transition-[margin] duration-200 md:pb-8 ${mode === "meds" ? "bg-[#f4f5f9]" : ""} ${sidebarCollapsed ? "md:ml-16" : "md:ml-60"}`}>
        <div className={`mx-auto max-w-[1440px] px-4 pb-5 ${mode === "meds" && medsView === "today" ? "pt-[calc(env(safe-area-inset-top)+0.5rem)]" : "pt-[calc(env(safe-area-inset-top)+1rem)]"} sm:px-6 sm:py-5 lg:px-8`}>
          {mode === "meds" ? null : (
          <div className={mode === "board" ? "" : `border-b border-slate-200/70 pb-4 ${mode === "logger" ? "hidden md:block" : ""}`}>
            <div className={mode === "board" ? "flex flex-wrap items-center justify-between gap-3" : "space-y-1"}>
              <div className={`text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400 ${mode === "board" ? "hidden" : ""}`}>
                {isDemoMode ? "Task Tracker Playground" : "Yasmine's Tracker"}
              </div>
              <h1 className={`font-semibold tracking-tight text-slate-950 ${mode === "board" ? "text-2xl" : "text-xl"}`}>{pageTitle}</h1>
              <p className={`max-w-xl text-sm text-slate-500 ${mode === "board" || mode === "logger" ? "hidden" : mode === "planner" ? "hidden md:block" : ""}`}>{pageSubtitle}</p>
{mode === "board" ? <div className="flex items-center gap-2"><button type="button" onClick={()=>setDashboardSettingsOpen(true)} title="Settings" aria-label="Settings" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"><Settings className="h-4 w-4" /></button><button type="button" onClick={()=>setNewOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white"><Plus className="h-3.5 w-3.5" />New task</button></div> : null}
            </div>
        </div>
          )}

        {/* Main */}
        {mode === "meds" ? (
          <div data-signals-dashboard={medsView === "today" ? "" : undefined} className={`mx-auto w-full min-w-0 md:mt-2 ${medsView === "tracker" ? "max-w-[920px]" : "max-w-[640px]"}`}>
            <div className={`flex items-start justify-between gap-4 ${medsView === "today" ? "pt-0 sm:pt-2" : "pt-2"}`}>
              <div>
                <h1 className="text-[26px] font-semibold leading-tight tracking-normal text-[#0c2037]">Signals</h1>
                <p className="mt-1 text-[13px] leading-[18px] text-[#63768f]">Personal telemetry and signals.</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={openFeelingModal}
                  className={`flex h-12 w-12 items-center justify-center rounded-full border bg-white text-slate-700 ${medsView === "today" ? "border-white shadow-[0_4px_12px_rgba(25,40,65,0.08)] sm:border-slate-200 sm:shadow-sm" : "border-slate-200 shadow-sm"}`}
                  aria-label="Log feeling"
                  title="Log feeling"
                >
                  <HeartPulse className="h-5 w-5" aria-hidden />
                </button>
                <div className="relative hidden sm:block">
                  <button
                    type="button"
                    onClick={() => setMedsEntryLauncherOpen((open) => !open)}
                    className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-950 text-white shadow-sm"
                    aria-label="Add entry"
                    title="Add entry"
                    aria-expanded={medsEntryLauncherOpen}
                  >
                    <Plus className="h-6 w-6" aria-hidden />
                  </button>
                  {medsEntryLauncherOpen ? (
                    <div className="absolute right-0 top-full z-30 mt-2 grid min-w-[170px] gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl ring-1 ring-slate-900/5">
                      <button
                        type="button"
                        onClick={() => {
                          setMedsEntryLauncherOpen(false);
                          openDoseModal();
                        }}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <PillIcon className="h-4 w-4 text-orange-500" aria-hidden />
                        Medication
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMedsEntryLauncherOpen(false);
                          openCaffeineModal();
                        }}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <Coffee className="h-4 w-4 text-amber-500" aria-hidden />
                        Caffeine
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMedsEntryLauncherOpen(false);
                          openAlcoholModal();
                        }}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <Wine className="h-4 w-4 text-rose-500" aria-hidden />
                        Alcohol
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <div className="grid grid-cols-3">
                {[
                  { id: "today", label: "Dashboard" },
                  { id: "history", label: "History" },
                  { id: "tracker", label: "Tracker" },
                ].map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setMedsView(option.id as MedsView)}
                    className={`relative min-w-0 border-b-2 border-transparent px-1 py-2 text-sm font-semibold transition-colors after:absolute after:inset-x-4 after:bottom-0 after:h-0.5 after:rounded-full ${medsView === option.id ? "text-[#10464b] after:bg-[#10464b]" : "text-[#a0aeb6] hover:text-slate-700"}`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {medsView === "today" ? (
              <div className="mt-3">
                <div className="mb-2 hidden w-[88px] grid-cols-2 rounded-full bg-slate-100 p-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-500 sm:inline-grid">
                  {(["day", "night"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setMedsTodayMode(mode)}
                      className={`rounded-full px-2 py-1 transition-colors ${
                        medsTodayMode === mode ? "bg-slate-950 text-white shadow-sm" : "hover:text-slate-800"
                      }`}
                    >
                      {mode === "day" ? "Day" : "Night"}
                    </button>
                  ))}
                </div>
                <div className="mb-3 hidden flex-wrap items-center gap-x-2 gap-y-1 border-y border-slate-200/70 py-2 font-mono text-[10px] tabular-nums text-slate-500 sm:flex">
                  <span><span className="text-slate-400">VYV</span> <strong style={{ color: SIGNAL_COLOURS.Vyvanse }}>{Math.round(liveSignalReadout.vyvanseLevel)}%</strong></span>
                  <span className="text-slate-300">·</span>
                  <span><span className="text-slate-400">CAF</span> <strong style={{ color: SIGNAL_COLOURS.Coffee }}>{Math.round(liveSignalReadout.caffeineLevel)} mg</strong></span>
                  <span className="text-slate-300">·</span>
                  <span><span className="text-slate-400">BAC</span> <strong className={medsTodayMode === "night" ? "text-cyan-700" : "text-slate-700"}>{liveSignalReadout.bac.toFixed(2)}%</strong></span>
                  <span className="text-slate-300">·</span>
                  <span className="min-w-0"><span className="text-slate-400">STATE</span> <strong className="text-slate-700">{liveSignalReadout.feelingLabel}</strong></span>
                  <span className="text-slate-300">·</span>
                  <span><span className="text-slate-400">UPDATED</span> <strong className="text-slate-700">{liveSignalReadout.updatedAt}</strong></span>
                </div>
                <div className="mb-2 mt-5 text-sm font-medium text-[#102038]">Quick log</div>
                <MobileSignalSelection recentCoffeeIds={recentCoffeeIds} loggedToday={mobileSignalMetrics.loggedToday} onSaved={(entry) => setMedicationEntries((current) => [entry, ...current.filter((existing) => existing.id !== entry.id)])} />
                {medsTodayMode === "night" ? <div className="mt-2 hidden sm:block">
                    <button
                      type="button"
                      onClick={openAlcoholModal}
                      className="flex shrink-0 items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-slate-800"
                    >
                      <Wine className="h-3.5 w-3.5 text-rose-500" aria-hidden />
                      Alcohol
                    </button>
                </div> : null}
              </div>
            ) : null}

            {medsView === "today" ? (
              <div className="mt-4 space-y-5">
                <div className="space-y-2">
                  <MobileSignalMetricCards metrics={mobileSignalMetrics} />
                  <FocusWindowCard intakeTimes={focusIntakeTimes} />
                </div>
                {medsError ? (
                  <div className="rounded-2xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {medsError}
                  </div>
                ) : null}
                <section>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 whitespace-nowrap text-xs font-semibold text-[#102038]"><ChartNoAxesColumnIncreasing className="h-4 w-4 text-[#63768f]" aria-hidden />Estimated levels</div>
                    </div>
                    <div className="grid grid-cols-4 rounded-lg p-0.5 text-[10px] font-semibold text-[#63768f]">
                      {(Object.keys(MEDS_RANGE_CONFIG) as MedsLevelRange[]).map((range) => (
                        <button
                          key={range}
                          type="button"
                          onClick={() => {
                            setMedsLevelRange(range);
                            setMedsRangeOffset(0);
                          }}
                          className={`rounded-full px-1.5 py-1 ${medsLevelRange === range ? "bg-slate-950 text-white shadow-sm" : ""}`}
                        >
                          {MEDS_RANGE_CONFIG[range].label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mb-3 flex justify-end">
                    <div className="inline-flex max-w-full items-center overflow-hidden rounded-full border border-slate-200/70 bg-white/70 p-0.5" role="group" aria-label="Chart time navigation">
                      <button type="button" onClick={() => setMedsRangeOffset((value) => value + 1)} aria-label="Previous range" className="flex h-7 w-7 shrink-0 items-center justify-center text-slate-600"><ChevronLeft className="h-3.5 w-3.5" aria-hidden /></button>
                      <button type="button" onClick={() => setMedsRangeOffset(0)} aria-label="Current range" title="Return to today" className="h-7 min-w-14 px-2 text-[11px] font-medium text-slate-700">{signalRangeReferenceLabel(medsVisibleRange.startMs, medsVisibleRange.endMs, medsRangeOffset)}</button>
                      <button type="button" onClick={() => setMedsRangeOffset((value) => Math.max(0, value - 1))} disabled={medsRangeOffset === 0} aria-label="Next range" className="flex h-7 w-7 shrink-0 items-center justify-center text-slate-600 disabled:text-slate-300"><ChevronRight className="h-3.5 w-3.5" aria-hidden /></button>
                    </div>
                  </div>
                  <div className="mb-3 flex gap-6" role="tablist" aria-label="Estimated level graph">
                    {([{ id: "vyvanse", label: "Vyvanse" }, { id: "caffeine", label: "Caffeine" }] as const).map((graph) => <button key={graph.id} id={`signals-${graph.id}-tab`} type="button" role="tab" aria-selected={mobileSignalGraph === graph.id} aria-controls={`signals-${graph.id}-graph`} onClick={() => setMobileSignalGraph(graph.id)} className={`border-b-2 pb-1.5 text-xs font-semibold ${mobileSignalGraph === graph.id ? "border-[#10464b] text-[#10464b]" : "border-transparent text-slate-400"}`}>{graph.label}</button>)}
                  </div>
                  <div className="sm:space-y-3">
                    {signalsDayView ? (
                      <>
                        <div id="signals-vyvanse-graph" role="tabpanel" aria-labelledby="signals-vyvanse-tab" className={mobileSignalGraph === "vyvanse" ? "" : "hidden"}>
                        <MedsChartCard
                          title="Vyvanse"
                          mobileDashboard
                          bedtimeXs={bedtimeXs}
                          subtitle={
                            latestVyvanseInRange
                              ? `LEVEL ${Math.round(visibleSignalLevels.vyvanse)}% · PEAK ~${signalPeakLabel(VYVANSE_REFERENCE_PEAK_HOURS)} · LAST ${formatMedicationTime(latestVyvanseInRange.timestamp)}`
                              : "No intake in this window"
                          }
                          meta={latestVyvanseInRange ? `${formatMedicationAmount(latestVyvanseInRange.amount!)} ${latestVyvanseInRange.unit ?? "mg"}` : "ESTIMATED"}
                          tone={SIGNAL_COLOURS.Vyvanse}
                          softTone={signalColourMix(SIGNAL_COLOURS.Vyvanse, 0.85)}
                          icon={<PillIcon className="h-4 w-4" aria-hidden />}
                          points={vyvanseChartSeries.points}
                          dots={vyvanseChartDots}
                          nowX={medsNowX}
                          axisLabels={medsAxisLabels}
                          maxPercent={vyvanseChartSeries.maxPercent}
                          onSwipePrevious={() => setMedsRangeOffset((value) => value + 1)}
                          onSwipeNext={
                            medsRangeOffset > 0
                              ? () => setMedsRangeOffset((value) => Math.max(0, value - 1))
                              : undefined
                          }
                        />
                        </div>

                        <div id="signals-caffeine-graph" role="tabpanel" aria-labelledby="signals-caffeine-tab" className={mobileSignalGraph === "caffeine" ? "" : "hidden"}>
                        <MedsChartCard
                          title="Caffeine"
                          mobileDashboard
                          unit="mg"
                          subtitle={latestCaffeineInRange ? `LEVEL ${Math.round(visibleSignalLevels.caffeine)} MG · PEAK ~${signalPeakLabel(CAFFEINE_REFERENCE_PEAK_HOURS)} · HALF-LIFE ~5H · LAST ${formatMedicationTime(latestCaffeineInRange.timestamp)}` : "No caffeine in this window"}
                          meta={caffeineTotalInRange > 0 ? `${Math.round(caffeineTotalInRange)} mg` : "ESTIMATED"}
                          tone={SIGNAL_COLOURS.Coffee}
                          softTone={signalColourMix(SIGNAL_COLOURS.Coffee, 0.85)}
                          icon={<Coffee className="h-4 w-4" aria-hidden />}
                          points={caffeineChartSeries.points}
                          dots={caffeineChartDots}
                          nowX={medsNowX}
                          axisLabels={medsAxisLabels}
                          maxPercent={caffeineChartSeries.maxPercent}
                          onSwipePrevious={() => setMedsRangeOffset((value) => value + 1)}
                          onSwipeNext={
                            medsRangeOffset > 0
                              ? () => setMedsRangeOffset((value) => Math.max(0, value - 1))
                              : undefined
                          }
                        />
                        </div>
                      </>
                    ) : (
                      <EstimatedBacCard
                        samples={bacWindowModel.samples}
                        rangeStart={bacWindowModel.rangeStart}
                        rangeEnd={bacWindowModel.rangeEnd}
                        nowMs={bacWindowModel.nowMs}
                        onSwipePrevious={() => setMedsRangeOffset((value) => value + 1)}
                        onSwipeNext={
                          medsRangeOffset > 0
                            ? () => setMedsRangeOffset((value) => Math.max(0, value - 1))
                            : undefined
                        }
                      />
                    )}
                  </div>
                </section>

                <section className="hidden pb-3 sm:block">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="text-base font-semibold text-slate-950">Today's log</div>
                  </div>
                  <div className="divide-y divide-slate-200/70">
                    {todaysMedicationEntries.length ? todaysMedicationEntries.map((entry) => {
                      const isCaffeine = isCaffeineEntry(entry);
                      const identity = signalIdentity(entry);
                      const EntryIcon = identity?.Icon ?? PillIcon;
                      const feelingLogs = entry.entryType === "observation" ? feelingLogsFromEntry(entry) : [];
                      const primaryFeelingLog = feelingLogs[0];
                      const PrimaryFeelingIcon = primaryFeelingLog ? feelingIconComponent(primaryFeelingLog.icon) : HeartPulse;
                      const title = entry.entryType === "observation" ? "Feeling" : isCaffeine ? caffeineDrinkLabel(entry) : isProzacEntry(entry) ? "Fluoxetine" : entry.medication ?? "Dose";
                      const detail =
                        entry.entryType === "observation"
                          ? ""
                          : isCaffeine
                            ? `Coffee · ~${formatMedicationAmount(entry.amount ?? 0)} mg caffeine`
                            : [entry.amount ? formatMedicationAmount(entry.amount) : "", entry.unit ?? ""].filter(Boolean).join(" ");
                      return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => openMedicationEntryEditor(entry)}
                        className="grid w-full grid-cols-[64px_42px_1fr_auto] items-center gap-3 py-3 text-left"
                      >
                        <div className="text-xs tabular-nums text-slate-400">{formatMedicationTime(entry.timestamp)}</div>
                        <div className="grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-slate-900" style={identity ? { backgroundColor: signalColourMix(identity.colour, 0.82), color: identity.colour } : undefined}>
                          {entry.entryType === "observation" ? (
                            <PrimaryFeelingIcon className="h-5 w-5 text-emerald-600" aria-hidden />
                          ) : (
                            <EntryIcon className="h-5 w-5" aria-hidden />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-slate-950">{title}</div>
                          {entry.entryType === "observation" ? (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {feelingLogs.length ? feelingLogs.map((log) => {
                                const FeelingIcon = feelingIconComponent(log.icon);
                                return (
                                  <span
                                    key={`${entry.id}-${log.id}`}
                                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${feelingValenceTone(log.valence)}`}
                                  >
                                    <FeelingIcon className="h-3 w-3" aria-hidden />
                                    {log.name} · {log.intensity}/5
                                  </span>
                                );
                              }) : (
                                <span className="text-xs text-slate-500">Feeling</span>
                              )}
                            </div>
                          ) : (
                            <div className="truncate text-xs text-slate-500">{detail}</div>
                          )}
                        </div>
                        <Ellipsis className="h-5 w-5 text-slate-400" aria-hidden />
                      </button>
                      );
                    }) : (
                      <div className="py-5 text-sm text-slate-400">No Signals entries logged today.</div>
                    )}
                  </div>

                </section>
              </div>
            ) : medsView === "history" ? (
              <div className="-mx-1 mt-4 space-y-3 px-1 sm:mx-0 sm:px-0">
                <div className="space-y-2 border-b border-slate-200/70 pb-3">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">History</div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {[
                      { id: "all", label: "All" },
                      { id: "Vyvanse", label: "Vyvanse" },
                      { id: "Prozac", label: "Fluoxetine" },
                      { id: "Coffee", label: "Coffee" },
                      { id: "Creatine", label: "Creatine" },
                      { id: "alcohol", label: "Alcohol" },
                      { id: "feelings", label: "Feelings" },
                    ].map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        style={option.id === "alcohol" ? { color: ALCOHOL_HISTORY_COLOUR } : undefined}
                        onClick={() => setMedsHistoryFilter(option.id as typeof medsHistoryFilter)}
                        className={`border-b py-1 text-xs font-medium transition-colors ${
                          visibleHistoryFilter === option.id
                            ? "border-slate-900 text-slate-900"
                            : "border-transparent text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                {historyIncludesAlcohol ? (
                  <div className="inline-flex rounded-full bg-slate-100 p-0.5 text-xs" role="group" aria-label="Alcohol history layout">
                    {(["individual", "grouped"] as const).map((view) => (
                      <button key={view} type="button" aria-pressed={alcoholHistoryMode === view}
                        className={`rounded-full px-3 py-1.5 capitalize ${alcoholHistoryMode === view ? "bg-white font-medium text-slate-900" : "text-slate-600"}`}
                        onClick={() => setAlcoholHistoryMode(view)}>{view}</button>
                    ))}
                  </div>
                ) : null}
                {historyIncludesAlcohol && alcoholLoading ? (
                  <p role="status" className="text-xs text-slate-500">Loading alcohol history…</p>
                ) : null}
                {alcoholHistoryUnpaired && historyIncludesAlcohol ? (
                  <AlcoholHistoryPairing onPaired={() => setAlcoholHistoryRefresh((value) => value + 1)} />
                ) : null}
                <div className="space-y-5">
                  {medsHistoryDays.length ? (
                    medsHistoryDays.map(({ date, items, alcoholTotal }) => {
                      const orderedItems = items.slice().sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
                      const archived = archiveDates.has(date);
                      const drinks = archiveDrinksByDate.get(date) ?? [];
                      const timed = orderedItems.flatMap((item) => item.kind === "alcohol" ? [item.entry] : []);
                      const renderDrink = (DrinkIcon: typeof Wine, name: string) => (
                        <>
                          <DrinkIcon data-drink-icon className="h-4 w-4 shrink-0" style={{ color: ALCOHOL_HISTORY_COLOUR }} aria-hidden />
                          <span className="min-w-0 break-words font-medium">{name}</span>
                        </>
                      );
                      const renderTimedDrink = (entry: AlcoholEntry) => {
                        const DrinkIcon = alcoholDrinkIcons[trackerDrinkCategory(entry.drinkType)];
                        return (
                          <button key={entry.id} type="button" onClick={() => openAlcoholEntryEditor(entry)}
                            className="flex w-full items-center gap-2 rounded-lg px-1 py-2 text-left text-sm hover:bg-slate-50/80">
                            {renderDrink(DrinkIcon, entry.drinkType)}
                          </button>
                        );
                      };
                      const timedDetail = alcoholHistoryMode === "individual" ? timed.map(renderTimedDrink)
                        : timedAlcoholSessions.filter((session) => localDateISO(new Date(session[0].startedAt)) === date).map((session) => (
                          <details key={session[0].id} className="border-t border-slate-200/60 py-2 text-sm">
                            <summary className="cursor-pointer">Timed session · {session.length} {session.length === 1 ? "entry" : "entries"}</summary>
                            {session.map(renderTimedDrink)}
                          </details>
                        ));
                      return (
                      <div key={date}>
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                            {formatMedicationDate(`${date}T12:00:00`)}
                          </div>
                        </div>
                        {showAlcoholTotals && alcoholTotal ? (
                          <div className="mt-2 flex items-center gap-2 px-1 py-1 text-sm">
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                              style={{ color: ALCOHOL_HISTORY_COLOUR, backgroundColor: signalColourMix(ALCOHOL_HISTORY_COLOUR, 0.92 - 0.42 * (alcoholTotal.knownUnits ?? 0) / ((alcoholTotal.knownUnits ?? 0) + 6)) }}
                            >
                              <Wine className="h-4 w-4" aria-hidden />
                            </span>
                            <span className="font-medium" style={{ color: ALCOHOL_HISTORY_COLOUR }}>Alcohol</span>
                          </div>
                        ) : null}
                        {archived && drinks.length ? (
                          <ul className="mt-2 divide-y divide-slate-200/60 border-t border-slate-200/60">
                            {drinks.map((drink) => (
                              <li key={drink.id} className="flex items-center gap-2 px-1 py-2 text-sm">
                                {renderDrink(alcoholDrinkIcons[drink.category] ?? Wine, drink.name)}
                              </li>
                            ))}
                          </ul>
                        ) : archived && !alcoholLoading ? <p className="text-xs text-slate-500">Historical drink details unavailable.</p> : null}
                        {archived && timed.length ? (
                          <details className="mt-2 rounded-lg bg-slate-50 px-2 py-1.5 text-xs text-slate-600">
                            <summary className="cursor-pointer">Timed records</summary>
                            {timedDetail}
                          </details>
                        ) : !archived && alcoholHistoryMode === "grouped" && timed.length ? timedDetail : null}
                        {orderedItems.length ? <div className="mt-2 divide-y divide-slate-200/60 border-t border-slate-200/60">
                          {orderedItems.map((item) => {
                              if (item.kind === "alcohol") {
                                if (archiveDates.has(date) || alcoholHistoryMode === "grouped") return null;
                                return renderTimedDrink(item.entry);
                              }

                              const entry = item.entry;
                              const feelingLogs = entry.entryType === "observation" ? feelingLogsFromEntry(entry) : [];
                              const identity = entry.entryType === "input" ? signalIdentity(entry) : null;
                              const EntryIcon = identity?.Icon ?? PillIcon;
                              return (
                                <button
                                  key={entry.id}
                                  type="button"
                                  onClick={() => openMedicationEntryEditor(entry)}
                                  className="grid w-full grid-cols-[48px_1fr] items-center gap-3 rounded-lg px-1 py-2.5 text-left text-sm transition-colors hover:bg-white/80"
                                >
                                  <div className="tabular-nums text-[12px] text-slate-400">{formatMedicationTime(entry.timestamp)}</div>
                                  {entry.entryType === "input" ? (
                                    <div className="flex min-w-0 items-center gap-2.5 text-slate-800">
                                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ color: identity?.colour ?? "#64748b", backgroundColor: identity ? signalColourMix(identity.colour, 0.82) : "#f1f5f9" }}><EntryIcon className="h-4 w-4" aria-hidden /></span>
                                      <span className="truncate">{medicationLabel(entry)}</span>
                                    </div>
                                  ) : (
                                    <div className="flex min-w-0 flex-wrap gap-1">
                                      {feelingLogs.length ? feelingLogs.map((log) => {
                                        const FeelingIcon = feelingIconComponent(log.icon);
                                        return (
                                          <span
                                            key={`${entry.id}-${log.id}`}
                                            className={`inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${feelingValenceTone(log.valence)}`}
                                          >
                                            <FeelingIcon className="h-3 w-3 shrink-0" aria-hidden />
                                            <span className="truncate">{log.name} · {log.intensity}/5</span>
                                          </span>
                                        );
                                      }) : (
                                        <span className="flex min-w-0 items-center gap-2 text-violet-800">
                                          <HeartPulse className="h-4 w-4 shrink-0 text-violet-600" aria-hidden />
                                          <span className="truncate">{medicationLabel(entry)}</span>
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                        </div> : null}
                      </div>
                      );
                    })
                  ) : historyIncludesAlcohol && alcoholLoading ? null : (
                    <div className="border-y border-dashed border-slate-200 px-1 py-5 text-sm text-slate-400">
                      No Signals history for this filter.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-4 min-w-0 max-w-full space-y-4 sm:space-y-5">
                <TrackerSignalSelector selected={trackerSignal} onSelect={(signal) => {
                  setAlcoholBreakdownDate(null);
                  setTrackerSignal(signal);
                  localStorage.setItem(`${ACTIVE_TAB_STORAGE_KEY}:tracker-signal`, signal);
                }} />
                {trackerPending ? <p role="status" className="text-xs text-slate-500">
                  {trackerSignal === "alcohol" ? "Loading alcohol activity…" : "Loading signal activity…"}
                </p> : null}
                {trackerShowingData ? (
                  <div key={trackerSignal} className="min-w-0 space-y-4" aria-busy={trackerPending}>
                    <div className="block min-w-0 max-w-full sm:hidden">
                      <MedsTrackerGrid substance={trackerSubstance} dates={trackerMobileDates} mobile breakdownDate={alcoholBreakdownDate} onSelectDate={trackerSignal === "alcohol" ? setAlcoholBreakdownDate : undefined} />
                    </div>
                    <div className="hidden sm:block">
                      <MedsTrackerGrid substance={trackerSubstance} dates={trackerDates} breakdownDate={alcoholBreakdownDate} onSelectDate={trackerSignal === "alcohol" ? setAlcoholBreakdownDate : undefined} />
                    </div>
                    <SignalsTrackerAnalytics signal={trackerSignal} colour={trackerSubstance.color} today={trackerToday}
                      days={trackerDays} records={trackerRecords} covered={trackerCovered}
                      alcoholSessions={trackerAlcoholSessions} missingDetailDates={trackerMissingDetailDates}
                      alcoholBreakdownDate={alcoholBreakdownDate} clearAlcoholBreakdownDate={() => setAlcoholBreakdownDate(null)} />
                  </div>
                ) : null}
              </div>
            )}
          </div>
        ) : mode === "list" ? (
          <>
            {dashboardTaskFilter ? <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500"><span>{dashboardTaskFilter === "correspondence" ? "Correspondence" : dashboardTaskFilter === "due7" ? "Due in 7 days · includes overdue" : "Due in 30 days · includes overdue"}</span><button type="button" onClick={()=>setDashboardTaskFilter(null)} className="px-2 py-1">Clear filter</button></div> : null}
            <div className="mt-5 hidden items-center justify-end gap-2 rounded-[18px] border border-slate-200/70 bg-white p-2 md:flex md:flex-wrap">
              {renderCategoryFilter()}

              {renderListFilterMenu<Status>({
                id: "status",
                label: "Status",
                count: statusFilters.length,
                options: LIST_STATUS_OPTIONS,
                selected: statusFilters,
                onToggle: (value) => setStatusFilters((prev) => toggleFilterValue(prev, value)),
              })}

              {renderListFilterMenu<Priority>({
                id: "priority",
                label: "Priority",
                count: priorityFilters.length,
                options: PRIORITIES,
                selected: priorityFilters,
                onToggle: (value) => setPriorityFilters((prev) => toggleFilterValue(prev, value)),
              })}

              {renderListFilterMenu<string>({
                id: "difficulty",
                label: "Difficulty",
                count: difficultyFilters.length,
                options: DIFFICULTY_FILTERS.map((value) => ({ id: value, label: value })),
                selected: difficultyFilters,
                onToggle: (value) => setDifficultyFilters((prev) => toggleFilterValue(prev, value)),
              })}

              {renderTimeLeftFilterMenu()}

              <div className="relative">
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search (press /)"
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200 lg:w-[260px]"
                />
              </div>

              <button
                onClick={() => setNewOpen(true)}
                className="h-9 rounded-xl bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
              >
                New
              </button>
            </div>

            <div className="mt-5 md:hidden">
              <div className="flex items-center gap-2">
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search tasks"
                  className="h-10 min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                />
                <button
                  type="button"
                  onClick={() => {
                    setMobileTaskFiltersOpen((open) => !open);
                    setOpenListFilter(null);
                  }}
                  className="h-10 rounded-2xl border border-slate-200 bg-white px-3 text-sm text-slate-600 hover:bg-slate-50"
                >
                  Filters
                  {activeTaskFilterCount ? <span className="text-slate-400"> · {activeTaskFilterCount}</span> : null}
                </button>
                <button
                  type="button"
                  onClick={() => setNewOpen(true)}
                  className="h-10 rounded-2xl bg-slate-900 px-3 text-sm font-medium text-white hover:bg-slate-800"
                >
                  New
                </button>
              </div>

              {mobileTaskFiltersOpen ? (
                <div className="mt-2 rounded-[18px] border border-slate-200 bg-white p-3 shadow-lg ring-1 ring-slate-900/5">
                  <div className="grid gap-2">
                    {renderCategoryFilter(true)}
                    <div className="flex flex-wrap gap-2">
                      {renderListFilterMenu<Status>({
                        id: "status",
                        label: "Status",
                        count: statusFilters.length,
                        options: LIST_STATUS_OPTIONS,
                        selected: statusFilters,
                        onToggle: (value) => setStatusFilters((prev) => toggleFilterValue(prev, value)),
                      })}

                      {renderListFilterMenu<Priority>({
                        id: "priority",
                        label: "Priority",
                        count: priorityFilters.length,
                        options: PRIORITIES,
                        selected: priorityFilters,
                        onToggle: (value) => setPriorityFilters((prev) => toggleFilterValue(prev, value)),
                      })}

                      {renderListFilterMenu<string>({
                        id: "difficulty",
                        label: "Difficulty",
                        count: difficultyFilters.length,
                        options: DIFFICULTY_FILTERS.map((value) => ({ id: value, label: value })),
                        selected: difficultyFilters,
                        onToggle: (value) => setDifficultyFilters((prev) => toggleFilterValue(prev, value)),
                      })}

                      {renderTimeLeftFilterMenu()}
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="mt-4 divide-y divide-slate-100 rounded-[18px] border border-slate-200/70 bg-white">
                {listRows.length ? (
                  listRows.map((t) => {
                    const days = t.due ? daysLeftFromISO(t.due) : null;
                    const deadlineLabel = days === null ? null : timeLeftLabel(days);
                    const effort = taskDisplayEffortLevel(t);
                    const showPriority = t.priority === "high" || t.priority === "low";
                    const statusMenuOpen = openStatusTaskId === t.id;

                    return (
                      <div
                        key={`mobile-task-${t.id}`}
                        className={`relative cursor-pointer bg-white px-3 py-3 hover:bg-slate-50/70 ${t.status === "frozen" ? "text-slate-400" : ""}`}
                        onClick={() => openEdit(t)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") openEdit(t);
                        }}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className={`truncate text-sm font-medium ${frozenTitleClass(t)}`}>{t.title}</div>
                            <TaskProgress estimate={t.durationHrs} logged={loggedHoursByTask[t.id] ?? 0} />
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                              <span className="min-w-0">{renderCategoryIdentity(t.courseId)}</span>
                              <span className="text-slate-300">·</span>
                              <button
                                type="button"
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${statusPill(t.status)}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenListFilter(null);
                                  setOpenStatusTaskId((id) => (id === t.id ? null : t.id));
                                }}
                              >
                                {statusLabel(t.status)}
                              </button>
                            </div>

                            <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-400">
                              {deadlineLabel ? (
                                <span className={days !== null && days <= 2 ? "text-rose-600" : ""}>{deadlineLabel}</span>
                              ) : null}
                              {effort ? <span>{effortLabel(effort)}</span> : null}
                              {showPriority ? <span>{priorityLabel(t.priority)}</span> : null}
                            </div>
                          </div>

                          <button
                            type="button"
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                            onClick={(e) => {
                              e.stopPropagation();
                              completeTask(t.id);
                            }}
                            aria-label="Mark completed"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        {statusMenuOpen ? (
                          <div
                            className="absolute left-3 top-14 z-[1000] min-w-[136px] overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-xs shadow-xl ring-1 ring-slate-900/5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {LIST_STATUS_OPTIONS.map((option) => (
                              <button
                                key={option.id}
                                type="button"
                                className="block w-full whitespace-nowrap bg-white px-3 py-2 text-left text-slate-600 hover:bg-slate-50"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateTaskStatus(t.id, option.id);
                                }}
                              >
                                {option.label}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })
                ) : (
                  <div className="px-3 py-8 text-center text-sm text-slate-400">No tasks match these filters.</div>
                )}
              </div>
            </div>

            <div className="mt-5 hidden overflow-x-auto overflow-y-visible rounded-[18px] border border-slate-200/70 bg-white md:block">
              <table className="w-full text-sm">
                <thead className="bg-slate-50/70 text-xs text-slate-500">
                  <tr>
                    {([
                      ["title", "Title"],
                      ["course", "Category"],
                      ["status", "Status"],
                      ["priority", "Priority"],
                      ["due", "Due"],
                      ["timeLeft", "Time left"],
                      ["effort", "Effort"],
                      ["difficulty", "Difficulty"],
                    ] as Array<[typeof listSortKey, string]>).map(([key, label]) => (
                      <th key={key} className="px-3 py-2 text-left font-medium">
                        <button
                          type="button"
                          className="hover:underline"
                          onClick={() => {
                            if (listSortKey === key) setListSortDir((d) => (d === "asc" ? "desc" : "asc"));
                            else {
                              setListSortKey(key);
                              setListSortDir("asc");
                            }
                          }}
                        >
                          {label} {listSortKey === key ? (listSortDir === "asc" ? "↑" : "↓") : ""}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {listRows.map((t) => {
                    const days = t.due ? daysLeftFromISO(t.due) : null;
                    const statusMenuOpen = openStatusTaskId === t.id;
                    return (
                      <tr
                        key={t.id}
                        className={`relative cursor-pointer border-t border-slate-100/80 hover:bg-slate-50/70 ${
                          statusMenuOpen ? "z-50" : "z-0"
                        }`}
                        onClick={() => openEdit(t)}
                      >
                        <td className={`max-w-[420px] truncate px-3 py-2.5 font-medium text-slate-900 ${frozenTitleClass(t)}`}>{t.title}<TaskProgress estimate={t.durationHrs} logged={loggedHoursByTask[t.id] ?? 0} /></td>
                        <td className={`px-3 py-2.5 ${t.status === "frozen" ? "text-slate-400" : "text-slate-500"}`}>
                          {renderCategoryIdentity(t.courseId)}
                        </td>
                        <td
                          className={`relative px-3 py-2.5 ${statusMenuOpen ? "z-[120]" : "z-0"}`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="relative z-[130] inline-flex">
                            <button
                              type="button"
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${statusPill(t.status)}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenListFilter(null);
                                setOpenStatusTaskId((id) => (id === t.id ? null : t.id));
                              }}
                            >
                              {statusLabel(t.status)}
                            </button>
                            {statusMenuOpen ? (
                              <div
                                className="absolute left-0 top-full z-[999] mt-1 min-w-[136px] overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-xs shadow-xl ring-1 ring-slate-900/5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {LIST_STATUS_OPTIONS.map((option) => (
                                  <button
                                    key={option.id}
                                    type="button"
                                    className="block w-full whitespace-nowrap bg-white px-3 py-2 text-left text-slate-600 hover:bg-slate-50"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      updateTaskStatus(t.id, option.id);
                                    }}
                                  >
                                    {option.label}
                                  </button>
                                ))}
                              </div>
                            ) : null}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-500">{priorityLabel(t.priority)}</td>
                        <td className="px-3 py-2.5 tabular-nums text-slate-500">{t.due ?? "—"}</td>
                        <td className={`px-3 py-2.5 tabular-nums ${days !== null && days <= 2 ? "text-red-600" : "text-slate-500"}`}>
                          {days === null ? "—" : timeLeftLabel(days)}
                        </td>
                        <td className="px-3 py-2.5 text-slate-500">{effortLabel(taskDisplayEffortLevel(t))}</td>
                        <td className="px-3 py-2.5 tabular-nums text-slate-500">{t.difficulty == null ? "—" : t.difficulty}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!listRows.length ? (
                <div className="border-t border-slate-100 px-3 py-8 text-center text-sm text-slate-400">
                  No tasks match these filters.
                </div>
              ) : null}
            </div>

            {completedRows.length ? (
              <details className="group/task-section mt-4 border-t border-slate-100 bg-white px-3 py-3">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-slate-700 [&::-webkit-details-marker]:hidden"><ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-open/task-section:rotate-90" aria-hidden="true" />Completed</summary>
                <div className="mt-1 text-xs text-slate-400">
                  Recoverable for {COMPLETED_RECOVERY_DAYS} days, then hidden from this list.
                </div>
                <div className="mt-3 divide-y divide-slate-100">
                  {completedRows.map((task) => (
                    <div key={task.id} className="flex items-center justify-between gap-3 py-2 opacity-70">
                      <button
                        type="button"
                        onClick={() => openEdit(task)}
                        className="min-w-0 text-left"
                      >
                        <div className="truncate text-sm font-medium text-slate-600">{task.title}</div>
                        <div className="mt-0.5 flex flex-wrap gap-2 text-xs text-slate-400">
                          <span>{renderCategoryIdentity(task.courseId)}</span>
                          <span>{task.completedAt ? `Completed ${task.completedAt.slice(0, 10)}` : "Completed date unknown"}</span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => restoreTask(task.id)}
                        className="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              </details>
            ) : null}

            {recentlyDeletedTasks.length ? (
              <details className="group/task-section mt-4 border-t border-slate-100 bg-white px-3 py-3">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-slate-700 [&::-webkit-details-marker]:hidden"><ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-open/task-section:rotate-90" aria-hidden="true" />Recently Deleted</summary>
                <div className="mt-1 text-xs text-slate-400">Recoverable here for 30 days.</div>
                <div className="mt-3 divide-y divide-slate-100">
                  {recentlyDeletedTasks.map((task) => (
                    <div key={task.id} className="flex items-center justify-between gap-3 py-2 opacity-70">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-600">{task.title}</div>
                        <div className="mt-0.5 flex flex-wrap gap-2 text-xs text-slate-400">
                          <span>{renderCategoryIdentity(task.courseId)}</span>
                          <span>
                            Deleted {task.deletedAt ? new Date(task.deletedAt).toLocaleString() : "date unknown"}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => restoreDeletedTask(task.id)}
                        className="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              </details>
            ) : null}
          </>
        ) : mode === "planner" ? (
          <div className="mt-2 md:mt-4">
            <div className="md:hidden">
              <div className="flex items-center justify-between">
                <div className="text-lg font-semibold tracking-tight text-slate-950">Planner</div>
                <button
                  type="button"
                  onClick={openPlannerEventTypeChooser}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-lg leading-none text-white"
                  aria-label="Add calendar event"
                >
                  +
                </button>
              </div>
              <div className="mt-3 grid grid-cols-4 rounded-full border border-slate-200 bg-white p-1">
                {([
                  { id: "week", label: "Week" },
                  { id: "month", label: "Month" },
                  { id: "three_month", label: "3 Months" },
                  { id: "year", label: "Year" },
                ] as Array<{ id: PlannerView; label: string }>).map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setPlannerView(option.id)}
                    className={`rounded-full px-2 py-1.5 text-[12px] font-medium ${
                      plannerView === option.id
                        ? "bg-slate-900 text-white"
                        : "text-slate-500 hover:bg-slate-50"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-3 px-1">
                <div className="inline-flex rounded-full border border-slate-200 bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => movePlannerCurrentView(-1)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-sm text-slate-600 hover:bg-slate-50"
                    aria-label="Previous period"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={() => movePlannerCurrentView(1)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-sm text-slate-600 hover:bg-slate-50"
                    aria-label="Next period"
                  >
                    ›
                  </button>
                </div>
                <div className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-700">{plannerMobilePeriodLabel()}</div>
                <button
                  type="button"
                  onClick={() => {
                    setPlannerMobileMonthSelectedDate(null);
                    returnPlannerToToday();
                  }}
                  className="rounded-full px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Today
                </button>
              </div>
            </div>

            <div className="hidden flex-wrap items-center justify-between gap-2 md:flex">
              <div className="inline-flex rounded-full border border-slate-200 bg-white p-1">
                  {([
                    { id: "week", label: "Week" },
                    { id: "month", label: "Month" },
                    { id: "three_month", label: "3 Months" },
                    { id: "year", label: "Year" },
                  ] as Array<{ id: PlannerView; label: string }>).map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setPlannerView(option.id)}
                      className={`rounded-full px-3 py-1.5 text-sm ${
                        plannerView === option.id
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={openSmartImport}
                  className="flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-sm text-slate-600 hover:bg-slate-50"
                >
                  <WandSparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Quick Add
                </button>

                {googleCalendarConnections.length ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setGoogleCalendarManagerOpen(true)}
                      className="flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-sm text-slate-600 hover:bg-slate-50"
                    >
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                      Manage calendars
                    </button>
                    <button
                      type="button"
                      onClick={syncGoogleCalendarsNow}
                      disabled={googleCalendarSyncing || !googleCalendars.some((calendar) => calendar.selected)}
                      className="flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-sm text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {googleCalendarSyncing ? "Syncing" : "Sync now"}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      window.location.assign("/api/google/auth/start");
                    }}
                    className="flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-sm text-slate-600 hover:bg-slate-50"
                  >
                    <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                    Connect Google Calendar
                  </button>
                )}

                <button
                  type="button"
                  onClick={openPlannerEventTypeChooser}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-lg leading-none text-slate-700 hover:bg-slate-50"
                  aria-label="Add calendar event"
                >
                  +
                </button>
              </div>
            </div>

            {googleCalendarConnectionMessage ? (
              <div className="mt-2 px-1 text-xs text-slate-500">
                {googleCalendarConnectionMessage}
              </div>
            ) : null}

            {plannerView === "week" ? (
              <div className="pt-3">
                <div className="mb-3 hidden flex-col gap-2 md:flex md:flex-row md:items-center md:justify-between">
                  <div className="text-xs font-medium text-slate-500">{plannerWeekLabel}</div>
                  <div className="inline-flex w-fit rounded-full border border-slate-200 bg-white p-1">
                    <button
                      type="button"
                      onClick={() => movePlannerWeek(-1)}
                      className="rounded-full px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                      aria-label="Previous week"
                    >
                      &lt;
                    </button>
                    <button
                      type="button"
                      onClick={returnPlannerToToday}
                      className="rounded-full px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => movePlannerWeek(1)}
                      className="rounded-full px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                      aria-label="Next week"
                    >
                      &gt;
                    </button>
	                  </div>
	                </div>
	                <div className="mb-3 hidden md:block">{renderPlannerEventLegend()}</div>
	                {renderPlannerMobileWeek()}

	                <div className="hidden">
                  <div className="grid grid-cols-7 gap-1">
                    {plannerWeekDays.map((day) => {
                      const date = new Date(day + "T00:00:00");
                      const isToday = day === clientToday;
                      const isSelected = day === plannerMobileWeekDate;
                      const dayTemporalState = plannerTemporalStateForDate(day, clientToday);

                      return (
                        <button
                          key={`mobile-week-${day}`}
                          type="button"
                          onClick={() => setPlannerMobileSelectedDate(day)}
                          className={`rounded-2xl border px-1 py-2 text-center transition-colors ${
                            isSelected
                              ? "border-slate-900 bg-white text-slate-950"
                              : "border-slate-200/80 bg-white/70 text-slate-500 hover:bg-white"
                          }`}
                        >
                          <div className="text-[9px] font-semibold uppercase tracking-[0.1em]">
                            {new Intl.DateTimeFormat("en", { weekday: "short" }).format(date)}
                          </div>
                          <div
                            className={`mx-auto mt-1 flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                              isToday
                                ? "bg-slate-900 text-white"
                                : dayTemporalState === "past"
                                  ? "text-slate-400"
                                  : ""
                            }`}
                          >
                            {date.getDate()}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 rounded-[18px] border border-slate-200/70 bg-white p-3">
                    {!plannerMobileAllDayItems.length && !plannerMobileTimedLayouts.length && !plannerMobileGoogleTimedLayouts.length ? (
                      <div className="py-1 text-xs text-slate-400">No events</div>
                    ) : (
                      <>
                        {plannerMobileAllDayItems.length ? (
                          <div className="mb-3 space-y-1.5">
                            {plannerMobileAllDayItems.map((item) => {
                              const timingLabel = plannerItemTimingLabel(item);
                              const temporalState = plannerItemTemporalState(item, clientToday, plannerMobileWeekDate);
                              return (
                                <button
                                  key={`mobile-all-day-${plannerMobileWeekDate}-${
                                    item.sourceType === "task_deadline" ? item.task.id : item.event.id
                                  }`}
                                  type="button"
                                  onClick={() =>
                                    item.sourceType === "calendar_event"
                                      ? openPlannerEventEdit(item.event)
                                      : item.sourceType === "google_event"
                                        ? setGoogleEventDetail(item.event)
                                        : openPlannerTaskDeadlineEdit(item.task)
                                  }
                                  className={`flex w-full min-w-0 items-center gap-2 rounded-xl border px-2 py-1.5 text-left text-xs font-medium ${
                                    plannerDateItemTone(item, plannerMobileWeekDate)
                                  }`}
                                >
                                  {item.sourceType === "calendar_event" ? (
                                    <PlannerEventTypeIcon eventType={item.event.eventType} />
                                  ) : item.sourceType === "google_event" ? (
                                    <PlannerEventTypeIcon eventType={googleEventPlannerCategory(item.event)} />
                                  ) : (
                                    <Flag className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  )}
                                  {timingLabel ? (
                                    <span className="shrink-0 opacity-70">{timingLabel}</span>
                                  ) : null}
                                  <span className="truncate">{plannerItemTitle(item)}</span>
                                </button>
                              );
                            })}
                          </div>
                        ) : null}

                        <div className="space-y-2">
                          {plannerMobileTimedLayouts.map((layout) => {
                            const timeRange = layout.displayOnly
                              ? ""
                              : `${formatPlannerEventTime(layout.event.startAt)}${
                                  layout.event.endAt ? `-${formatPlannerEventTime(layout.event.endAt)}` : ""
                                }`;
                            const inlineStartTime =
                              !layout.displayOnly && layout.event.startAt && !layout.event.endAt
                                ? formatPlannerEventTime(layout.event.startAt)
                                : "";
                            const temporalState = plannerEventTemporalState(layout.event, clientToday);
                            return (
                              <button
                                key={`mobile-timed-${plannerMobileWeekDate}-${layout.event.id}`}
                                type="button"
                                onClick={() => openPlannerEventEdit(layout.event)}
                                className={`flex w-full min-w-0 items-start gap-2 rounded-2xl border px-3 py-2 text-left text-xs ${plannerEventTone(
                                  layout.event.eventType,
                                  temporalState
                                )}`}
                              >
                                <PlannerEventTypeIcon eventType={layout.event.eventType} />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate font-medium">
                                    {inlineStartTime ? <span className="mr-1 tabular-nums opacity-70">{inlineStartTime}</span> : null}
                                    {layout.event.title}
                                  </span>
                                  {timeRange && layout.event.endAt ? (
                                    <span className="mt-0.5 block text-[11px] opacity-70">{timeRange}</span>
                                  ) : null}
                                </span>
                              </button>
                            );
                          })}
                          {plannerMobileGoogleTimedLayouts.map((layout) => {
                            const event = layout.googleEvent;
                            const timeRange = `${formatPlannerEventTime(event.startAt)}${
                              event.endAt ? `-${formatPlannerEventTime(event.endAt)}` : ""
                            }`;
                            const temporalState = googleEventTemporalState(event, clientToday);
                            return (
                              <button
                                key={`mobile-google-timed-${plannerMobileWeekDate}-${event.id}`}
                                type="button"
                                onClick={() => setGoogleEventDetail(event)}
                                className={`flex w-full min-w-0 items-start gap-2 rounded-2xl border px-3 py-2 text-left text-xs ${plannerEventTone(
                                  googleEventPlannerCategory(event),
                                  temporalState
                                )}`}
                              >
                                <PlannerEventTypeIcon eventType={googleEventPlannerCategory(event)} />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate font-medium">
                                    <span className="mr-1 tabular-nums opacity-70">{formatPlannerEventTime(event.startAt)}</span>
                                    {event.title}
                                  </span>
                                  {timeRange && event.endAt ? (
                                    <span className="mt-0.5 block text-[11px] opacity-70">{timeRange}</span>
                                  ) : null}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="hidden md:block md:overflow-x-auto">
                  <div className="min-w-[860px] overflow-hidden rounded-[18px] border border-slate-200/70 bg-white">
                    <div className="grid grid-cols-[64px_repeat(7,minmax(96px,1fr))] border-b border-slate-100/80 bg-white">
                      <div className="border-r border-slate-100/80" />
                      {plannerWeekDays.map((day) => {
                        const date = new Date(day + "T00:00:00");
                        const isToday = day === clientToday;
                        const dayTemporalState = plannerTemporalStateForDate(day, clientToday);

                        return (
                          <div
                            key={day}
                            className={`border-r border-slate-100/80 px-2 py-3 text-center last:border-r-0 ${
                              isToday ? "bg-slate-50/80 ring-1 ring-inset ring-slate-200/80" : ""
                            }`}
                          >
                            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                              {new Intl.DateTimeFormat("en", { weekday: "short" }).format(date)}
                            </div>
                            <div
                              className={`mx-auto mt-1 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${
                                isToday
                                  ? "bg-slate-900 text-white"
                                  : dayTemporalState === "past"
                                    ? "text-slate-400"
                                    : "text-slate-700"
                              }`}
                            >
                              {date.getDate()}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-[64px_1fr] border-b border-slate-100/80 bg-slate-50/30">
                      <div className="border-r border-slate-100/80 px-3 py-3 text-xs font-medium text-slate-400">
                        All day
                      </div>
                      <div
                        className="relative grid grid-cols-7"
                        style={{ minHeight: Math.max(48, 14 + plannerWeekAllDaySpans.length * 26) }}
                      >
                        {plannerWeekDays.map((day) => (
                          <div
                            key={`all-day-bg-${day}`}
                            className={`border-r border-slate-100/80 px-2 py-2 text-center text-sm text-slate-300 last:border-r-0 ${
                              day === clientToday ? "bg-slate-100/60 ring-1 ring-inset ring-slate-200/70" : ""
                            }`}
                          >
                            {!plannerWeekAllDaySpans.length ? "·" : null}
                          </div>
                        ))}
                        {plannerWeekAllDaySpans.length ? (
                          <div
                            className="absolute inset-x-0 top-1.5 grid grid-cols-7 gap-y-1 px-1.5"
                            style={{
                              gridTemplateRows: `repeat(${plannerWeekAllDaySpans.length}, 22px)`,
                            }}
                          >
                            {plannerWeekAllDaySpans.map((span, index) => {
                              const timingLabel = plannerItemTimingLabel(span.item);
                              const temporalState = plannerItemTemporalState(span.item, clientToday);
                              return (
                                <button
                                  key={plannerAllDaySpanKey(span, "week")}
                                  type="button"
                                  onClick={() =>
                                    span.item.sourceType === "calendar_event"
                                      ? openPlannerEventEdit(span.item.event)
                                      : span.item.sourceType === "google_event"
                                        ? setGoogleEventDetail(span.item.event)
                                        : openPlannerTaskDeadlineEdit(span.item.task)
                                  }
                                  className={`flex min-w-0 items-center gap-1 border px-2 py-1 text-left text-[11px] font-medium ${
                                    span.startsBefore ? "rounded-l-sm" : "rounded-l-lg"
                                  } ${span.endsAfter ? "rounded-r-sm" : "rounded-r-lg"} ${
                                    plannerDateItemTone(span.item, plannerWeekDays[span.startIndex] ?? plannerWeekStart)
                                  }`}
                                  style={{
                                    gridColumn: `${span.startIndex + 1} / span ${span.span}`,
                                    gridRow: index + 1,
                                  }}
                                  title={plannerItemTitle(span.item)}
                                >
                                  {span.item.sourceType === "calendar_event" ? (
                                    <PlannerEventTypeIcon eventType={span.item.event.eventType} />
                                  ) : span.item.sourceType === "google_event" ? (
                                    <PlannerEventTypeIcon eventType={googleEventPlannerCategory(span.item.event)} />
                                  ) : (
                                    <Flag className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  )}
                                  {timingLabel ? (
                                    <span className="shrink-0 opacity-70">{timingLabel}</span>
                                  ) : null}
                                  <span className="truncate">{plannerItemTitle(span.item)}</span>
                                </button>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div ref={plannerWeekScrollRef} className="max-h-[620px] overflow-y-auto">
                      <div
                        data-planner-week-grid="true"
                        className="relative grid grid-cols-[64px_repeat(7,minmax(96px,1fr))]"
                        style={{ height: (PLANNER_END_HOUR - PLANNER_START_HOUR) * PLANNER_HOUR_HEIGHT }}
                      >
                        <div className="relative border-r border-slate-100/80 bg-white">
                          {plannerHours.slice(0, -1).map((hour, index) => (
                            <div
                              key={hour}
                              className="absolute right-3 -translate-y-2 text-[10px] tabular-nums text-slate-400"
                              style={{ top: index * PLANNER_HOUR_HEIGHT }}
                            >
                              {hour}
                            </div>
                          ))}
                        </div>

                        {plannerWeekDays.map((day) => (
                          <div
                            key={`timed-${day}`}
                            className={`relative border-r border-slate-100/80 last:border-r-0 ${
                              day === clientToday ? "bg-slate-50/70 ring-1 ring-inset ring-slate-200/70" : "bg-white"
                            }`}
                          >
                            {plannerHours.slice(0, -1).map((hour, index) => (
                              <div
                                key={`${day}-${hour}`}
                                className="absolute left-0 right-0 border-t border-slate-100/80"
                                style={{ top: index * PLANNER_HOUR_HEIGHT }}
                              />
                            ))}
                            {day === clientToday && currentTimeTop !== null ? (
                              <div
                                className="absolute left-2 right-2 z-10 border-t border-rose-300"
                                style={{ top: currentTimeTop }}
                              >
                                <span className="absolute -left-1 -top-1.5 h-2.5 w-2.5 rounded-full bg-rose-300" />
                              </div>
                            ) : null}
                            {(plannerTimedLayoutsByDate[day] ?? []).map((layout) => {
                              const gutter = 8;
                              const width = `calc(${100 / layout.columnCount}% - ${gutter}px)`;
                              const left = `calc(${(layout.columnIndex * 100) / layout.columnCount}% + ${gutter / 2}px)`;
                              const timeRange = layout.displayOnly
                                ? ""
                                : `${formatPlannerEventTime(layout.event.startAt)}${
                                    layout.event.endAt ? `-${formatPlannerEventTime(layout.event.endAt)}` : ""
                                  }`;
                              const inlineStartTime =
                                !layout.displayOnly && layout.event.startAt && !layout.event.endAt
                                  ? formatPlannerEventTime(layout.event.startAt)
                                  : "";
                              const workResolution = plannerWorkResolutionStatus(layout.event);
                              const showWorkResolutionActions = isPastUnresolvedPlannerWorkEvent(
                                layout.event,
                                clientNowMs
                              );
                              const workActionSaving = plannerWorkActionSavingId === layout.event.id;
                              const temporalState = plannerEventTemporalState(layout.event, clientToday);

                              return (
                                <div
                                  key={`${day}-${layout.event.id}`}
                                  role="button"
                                  tabIndex={0}
                                  className={`absolute z-20 select-none overflow-hidden rounded-xl border px-2 py-1.5 text-[11px] ${
                                    layout.displayOnly ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"
                                  } ${
                                    plannerInteraction?.eventId === layout.event.id ? "ring-2 ring-slate-300" : ""
                                  } ${plannerEventTone(
                                    layout.event.eventType,
                                    temporalState
                                  )}`}
                                  style={{
                                    top: layout.top,
                                    height: layout.height,
                                    left,
                                    width,
                                  }}
                                  title={`${layout.event.title}${timeRange ? ` • ${timeRange}` : ""}`}
                                  onPointerDown={
                                    layout.displayOnly
                                      ? undefined
                                      : (e) => beginPlannerEventInteraction(e, layout.event, "move")
                                  }
                                  onClick={() => {
                                    if (suppressPlannerEventClickRef.current) return;
                                    openPlannerEventEdit(layout.event);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") openPlannerEventEdit(layout.event);
                                  }}
                                >
                                  <div className="flex min-w-0 items-center gap-1 font-medium leading-tight">
                                    <PlannerEventTypeIcon eventType={layout.event.eventType} />
                                    {inlineStartTime ? (
                                      <span className="shrink-0 tabular-nums opacity-70">{inlineStartTime}</span>
                                    ) : null}
                                    <span className="truncate">{layout.event.title}</span>
                                  </div>
                                  {layout.height >= 42 && timeRange ? (
                                    <div className="mt-0.5 truncate text-[10px] opacity-70">{timeRange}</div>
                                  ) : null}
                                  {workResolution ? (
                                    <div className="mt-1 inline-flex w-fit rounded-full bg-white/70 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                      {workResolution === "logged" ? "Logged" : "Skipped"}
                                    </div>
                                  ) : null}
                                  {showWorkResolutionActions ? (
                                    <div
                                      className="mt-1 flex flex-wrap gap-1"
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      {layout.event.taskId && taskById[layout.event.taskId] ? (
                                        <>
                                          <button
                                            type="button"
                                            disabled={workActionSaving}
                                            onClick={() => logPlannerWorkAsPlanned(layout.event)}
                                            className="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-white disabled:opacity-50"
                                          >
                                            Log as planned
                                          </button>
                                          <button
                                            type="button"
                                            disabled={workActionSaving}
                                            onClick={() => adjustPlannerWorkLog(layout.event)}
                                            className="rounded-full bg-white/70 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-white disabled:opacity-50"
                                          >
                                            Adjust
                                          </button>
                                        </>
                                      ) : (
                                        <button
                                          type="button"
                                          disabled={workActionSaving}
                                          onClick={() => openPlannerEventEdit(layout.event)}
                                          className="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-white disabled:opacity-50"
                                        >
                                          Link task to log
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        disabled={workActionSaving}
                                        onClick={() => skipPlannerWorkEvent(layout.event)}
                                        className="rounded-full bg-white/70 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 hover:bg-white disabled:opacity-50"
                                      >
                                        Skip
                                      </button>
                                    </div>
                                  ) : null}
                                  {!layout.displayOnly ? (
                                    <div
                                      className="absolute inset-x-2 bottom-0 h-2 cursor-ns-resize rounded-full"
                                      onPointerDown={(e) => {
                                        e.stopPropagation();
                                        beginPlannerEventInteraction(e, layout.event, "resize");
                                      }}
                                      aria-hidden="true"
                                    >
                                      <span className="mx-auto mt-1 block h-0.5 w-6 rounded-full bg-current opacity-25" />
                                    </div>
                                  ) : null}
                                </div>
                              );
                            })}
                            {(plannerGoogleTimedLayoutsByDate[day] ?? []).map((layout) => {
                              const gutter = 8;
                              const width = `calc(${100 / layout.columnCount}% - ${gutter}px)`;
                              const left = `calc(${(layout.columnIndex * 100) / layout.columnCount}% + ${gutter / 2}px)`;
                              const googleEvent = layout.googleEvent;
                              const timeRange = `${formatPlannerEventTime(googleEvent.startAt)}${
                                googleEvent.endAt ? `-${formatPlannerEventTime(googleEvent.endAt)}` : ""
                              }`;
                              const temporalState = googleEventTemporalState(googleEvent, clientToday);

                              return (
                                <div
                                  key={`${day}-${googleEvent.id}`}
                                  role="button"
                                  tabIndex={0}
                                  className={`absolute z-20 select-none overflow-hidden rounded-xl border px-2 py-1.5 text-[11px] ${plannerEventTone(
                                    googleEventPlannerCategory(googleEvent),
                                    temporalState
                                  )}`}
                                  style={{
                                    top: layout.top,
                                    height: layout.height,
                                    left,
                                    width,
                                  }}
                                  title={`${googleEvent.title}${timeRange ? ` • ${timeRange}` : ""}`}
                                  onClick={() => setGoogleEventDetail(googleEvent)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") setGoogleEventDetail(googleEvent);
                                  }}
                                >
                                  <div className="flex min-w-0 items-center gap-1 font-medium leading-tight">
                                    <PlannerEventTypeIcon eventType={googleEventPlannerCategory(googleEvent)} />
                                    {!googleEvent.endAt ? (
                                      <span className="shrink-0 tabular-nums opacity-70">{formatPlannerEventTime(googleEvent.startAt)}</span>
                                    ) : null}
                                    <span className="truncate">{googleEvent.title}</span>
                                  </div>
                                  {layout.height >= 42 && timeRange ? (
                                    <div className="mt-0.5 truncate text-[10px] opacity-70">{timeRange}</div>
                                  ) : null}
                                </div>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : plannerView === "month" ? (
              <div className="pt-3">
	                <div className="mb-2 hidden flex-col gap-2 md:flex md:flex-row md:items-center md:justify-between">
	                  <div className="px-1 text-xs font-semibold text-slate-600">{plannerMonthLabel}</div>
                  <div className="inline-flex w-fit rounded-full border border-slate-200 bg-white p-1">
                    <button
                      type="button"
                      onClick={() => movePlannerMonth(-1)}
                      className="rounded-full px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                      aria-label="Previous month"
                    >
                      &lt;
                    </button>
                    <button
                      type="button"
                      onClick={returnPlannerToToday}
                      className="rounded-full px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => movePlannerMonth(1)}
                      className="rounded-full px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                      aria-label="Next month"
                    >
                      &gt;
                    </button>
	                  </div>
	                </div>
	                <div className="mb-3 hidden md:block">{renderPlannerEventLegend()}</div>

	                {renderPlannerMobileMonth()}
	                <div className="hidden md:block">{renderPlannerMonthGrid(plannerMonthGrid)}</div>
              </div>
            ) : plannerView === "three_month" ? (
              <div className="pt-3">
                <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="px-1 text-xs font-semibold text-slate-600">{plannerThreeMonthLabel}</div>
                  <div className="inline-flex w-fit rounded-full border border-slate-200 bg-white p-1">
                    <button
                      type="button"
                      onClick={() => movePlannerThreeMonth(-1)}
                      className="rounded-full px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                      aria-label="Previous three-month window"
                    >
                      &lt;
                    </button>
                    <button
                      type="button"
                      onClick={returnPlannerToToday}
                      className="rounded-full px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => movePlannerThreeMonth(1)}
                      className="rounded-full px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                      aria-label="Next three-month window"
                    >
                      &gt;
                    </button>
	                  </div>
	                </div>
	                <div className="mb-3">{renderPlannerEventLegend()}</div>

	                <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
                  {plannerThreeMonthGrids.map((grid) => (
                    <div key={grid.month.id} className="min-w-0">
                      <div className="mb-1.5 px-1 text-xs font-semibold text-slate-600">
                        {formatPlannerMonthLabel(grid.month.anchorDate)}
                      </div>
                      {renderPlannerMonthGrid(grid, "three_month")}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="pt-3">
                <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs font-medium text-slate-500">{plannerYearLabel}</div>
                  <div className="inline-flex w-fit rounded-full border border-slate-200 bg-white p-1">
                    <button
                      type="button"
                      onClick={() => movePlannerYear(-1)}
                      className="rounded-full px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                      aria-label="Previous year"
                    >
                      &lt;
                    </button>
                    <button
                      type="button"
                      onClick={returnPlannerToToday}
                      className="rounded-full px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => movePlannerYear(1)}
                      className="rounded-full px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                      aria-label="Next year"
                    >
                      &gt;
                    </button>
                  </div>
                </div>

	                <div className="mb-3">{renderPlannerEventLegend()}</div>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {plannerYearMonths.map((month) => (
                    <div key={month.id} className="rounded-[18px] border border-slate-200/70 bg-white p-3">
                      <button
                        type="button"
                        onClick={() => {
                          setPlannerAnchorDate(month.anchorDate);
                          setPlannerView("month");
                        }}
                        className="text-sm font-semibold text-slate-700 hover:text-slate-950"
                      >
                        {month.label}
                      </button>

                      <div className="mt-2 grid grid-cols-7 gap-y-1">
                        {["M", "T", "W", "T", "F", "S", "S"].map((weekday, index) => (
                          <div
                            key={`${month.id}-${weekday}-${index}`}
                            className="text-center text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-300"
                          >
                            {weekday}
                          </div>
                        ))}
                      </div>

                      <div className="mt-1">
                        {Array.from({ length: Math.ceil(month.days.length / 7) }, (_, weekIndex) => {
                          const week = month.days.slice(weekIndex * 7, weekIndex * 7 + 7);
                          const currentMonthDays = week.filter((day) => day.isCurrentMonth);
                          const firstCurrentMonthIndex = week.findIndex((day) => day.isCurrentMonth);
                          const currentMonthDates = currentMonthDays.map((day) => day.date);
                          const monthItems: PlannerDateItem[] = currentMonthDates.flatMap((date) =>
                            (plannerYearEventsByDate[date] ?? []).filter((item) => {
                              const span = plannerItemDateSpan(item);
                              return Boolean(span && span.start < span.end);
                            })
                          );
                          const uniqueSpanItems = Array.from(
                            new Map(
                              monthItems.map((item) => [
                                item.sourceType === "task_deadline" ? item.task.id : item.event.id,
                                item,
                              ])
                            ).values()
                          );
                          const spanItems = plannerAllDaySpansForDays(currentMonthDates, uniqueSpanItems)
                            .filter((span) => span.item.sourceType === "calendar_event" || span.item.sourceType === "google_event")
                            .map((span) => ({
                              ...span,
                              startIndex: firstCurrentMonthIndex + span.startIndex,
                            }));
                          const visibleSpanItems = spanItems.slice(0, 2);

                          return (
                            <div
                              key={`${month.id}-week-${weekIndex}`}
                              className="relative grid grid-cols-7"
                              style={{ minHeight: Math.max(30, 24 + visibleSpanItems.length * 13) }}
                            >
                              {week.map((day) => {
                                const items = (plannerYearEventsByDate[day.date] ?? []).filter((item) => {
                                  const span = plannerItemDateSpan(item);
                                  return !span || span.start === span.end;
                                });
                                const markerTypes = Array.from(new Set(items.map(plannerYearItemEventType))).slice(0, 3);
                                const markerTemporalStates = new Map(
                                  markerTypes.map((eventType) => {
                                    const item = items.find((candidate) => plannerYearItemEventType(candidate) === eventType);
                                    return [eventType, item ? plannerItemTemporalState(item, clientToday, day.date) : plannerTemporalStateForDate(day.date, clientToday)];
                                  })
                                );
                                const isToday = day.date === clientToday;
                                const dayTemporalState = plannerTemporalStateForDate(day.date, clientToday);

                                if (!day.isCurrentMonth) {
                                  return (
                                    <div
                                      key={`${month.id}-${day.date}`}
                                      className="mx-auto h-7 w-7"
                                      aria-hidden="true"
                                    />
                                  );
                                }

                                return (
                                  <button
                                    key={`${month.id}-${day.date}`}
                                    type="button"
                                    onClick={() => {
                                      setPlannerAnchorDate(day.date);
                                      setPlannerView("week");
                                    }}
                                    className={`group relative mx-auto flex h-7 w-7 items-center justify-center rounded-full text-[10px] tabular-nums hover:bg-slate-100 ${
                                      isToday
                                        ? "bg-slate-900 text-white hover:bg-slate-800"
                                        : dayTemporalState === "past"
                                          ? "text-slate-400"
                                          : "text-slate-600"
                                    }`}
                                    title={
                                      items.length
                                        ? `${day.date}: ${items.length} item${items.length === 1 ? "" : "s"}`
                                        : day.date
                                    }
                                    aria-label={`Open week containing ${day.date}`}
                                  >
                                    {Number(day.date.slice(8, 10))}
                                    {markerTypes.length ? (
                                      <span className="absolute -bottom-1 left-1/2 flex -translate-x-1/2 gap-0.5">
                                        {markerTypes.map((eventType) => (
                                          <span
                                            key={eventType}
                                            className={`inline-flex ${plannerYearMarkerTone(
                                              eventType,
                                              markerTemporalStates.get(eventType) ?? plannerTemporalStateForDate(day.date, clientToday)
                                            )}`}
                                          >
                                            <PlannerYearMarkerIcon eventType={eventType} />
                                          </span>
                                        ))}
                                      </span>
                                    ) : null}
                                  </button>
                                );
                              })}
                              {visibleSpanItems.map((span, spanIndex) => {
                                const eventType = plannerYearItemEventType(span.item);
                                const temporalState = plannerItemTemporalState(span.item, clientToday);
                                return (
                                  <div
                                    key={plannerAllDaySpanKey(span, `${month.id}-year-${weekIndex}`)}
                                    className={`absolute grid h-3.5 min-w-0 grid-cols-[auto_1fr] items-center gap-0.5 overflow-hidden border px-1 text-[8px] font-medium leading-none ${
                                      span.startsBefore ? "rounded-l-sm" : "rounded-l-full"
                                    } ${span.endsAfter ? "rounded-r-sm" : "rounded-r-full"} ${plannerYearPillTone(eventType, temporalState)}`}
                                    style={{
                                      left: `calc(${(span.startIndex / 7) * 100}% + 2px)`,
                                      right: `calc(${((7 - span.startIndex - span.span) / 7) * 100}% + 2px)`,
                                      top: 25 + spanIndex * 13,
                                    }}
                                    title={plannerItemTitle(span.item)}
                                  >
                                    <PlannerYearMarkerIcon eventType={eventType} />
                                    {span.span >= 3 ? <span className="truncate">{plannerItemTitle(span.item)}</span> : null}
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : mode === "logger" ? (
          <div className="flex min-w-0 flex-col md:mt-4">
            <div className="grid min-w-0 gap-1.5 md:flex md:flex-col md:gap-3 md:rounded-[18px] md:border md:border-slate-200/70 md:bg-white md:p-3">
              <div className="contents md:grid md:gap-2 xl:flex xl:items-center xl:justify-between">
                <div className="contents md:flex md:flex-wrap md:items-center md:gap-2">
                  <div className="hidden text-xs font-medium text-slate-500 md:block">
                    {loggerPeriodLabel}
                  </div>
                  <div role="group" aria-label="Logger range" className="order-2 grid grid-cols-5 rounded-xl border border-slate-200 bg-white p-0.5 md:order-none md:inline-flex md:p-1">
                  {[
                    { id: "day", label: "Day" },
                    { id: "week", label: "Week" },
                    { id: "month", label: "Month" },
                    { id: "year", label: "Year" },
                    { id: "custom", label: "Custom" },
                  ].map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setLoggerRangeMode(option.id as LoggerRangeMode)}
                      aria-pressed={loggerRangeMode === option.id}
                      className={`min-h-10 rounded-lg px-1 text-xs font-medium md:min-h-0 md:px-3 md:py-1.5 md:text-sm ${
                        loggerRangeMode === option.id
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                </div>

                <div className="contents md:flex md:flex-wrap md:items-center md:gap-2">
                <select
                  aria-label="Filter logged tasks"
                  value={loggerTaskFilter}
                  onChange={(e) => setLoggerTaskFilter(e.target.value)}
                  className="order-5 h-11 min-w-0 max-w-full justify-self-start rounded-full border border-slate-200 bg-white px-3 text-base outline-none focus:ring-2 focus:ring-slate-200 md:order-none md:h-9 md:w-[220px] md:rounded-xl md:text-sm"
                >
                  <option value="all">All tasks</option>
                  {loggerVisibleTasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title}
                    </option>
                  ))}
                </select>

                <div className="order-1 flex min-w-0 items-center gap-1.5 md:contents">
                <h1 className="mr-auto text-xl font-semibold tracking-tight text-slate-950 md:hidden">Logger</h1>
                <button
                  type="button"
                  onClick={() => openLogTime()}
                  className="order-2 flex h-11 shrink-0 items-center gap-1 rounded-xl bg-slate-900 px-3 text-sm font-medium text-white hover:bg-slate-800 md:order-none md:h-9 md:px-4"
                >
                  <Plus className="h-4 w-4 md:hidden" aria-hidden />Log time
                </button>
                <button type="button" onClick={()=>setDashboardSettingsOpen(true)} title="Settings" aria-label="Logger settings" className="order-1 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 md:order-none md:h-9 md:w-9"><Settings className="h-4 w-4" /></button>
                </div>

                <div className="order-3 grid min-w-0 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center md:order-none md:inline-flex md:h-9 md:rounded-xl md:border md:border-slate-200 md:bg-white md:p-1">
                  <button
                    type="button"
                    onClick={() => moveLoggerSelectedRange(-1)}
                    disabled={loggerRangeMode === "custom"}
                    className="grid h-11 place-items-center rounded-lg text-sm text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300 md:h-auto md:px-2.5"
                    aria-label="Previous Logger range"
                  >
                    <ChevronLeft className="h-4 w-4 md:hidden" aria-hidden /><span className="hidden md:inline">&lt;</span>
                  </button>
                  <button
                    type="button"
                    onClick={returnLoggerRangeToToday}
                    aria-label="Today"
                    className="grid min-h-11 min-w-0 content-center justify-items-center rounded-lg px-1 text-center text-xs text-slate-600 hover:bg-slate-50 md:block md:min-h-0 md:px-3 md:text-sm"
                  >
                    <span className="font-semibold text-slate-700 md:hidden">{loggerPeriodLabel}</span>
                    <span>Today</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => moveLoggerSelectedRange(1)}
                    disabled={loggerRangeMode === "custom"}
                    className="grid h-11 place-items-center rounded-lg text-sm text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-300 md:h-auto md:px-2.5"
                    aria-label="Next Logger range"
                  >
                    <ChevronRight className="h-4 w-4 md:hidden" aria-hidden /><span className="hidden md:inline">&gt;</span>
                  </button>
                </div>

                </div>
              </div>

            {loggerRangeMode === "custom" ? (
              <div className="order-4 grid min-w-0 grid-cols-2 gap-2 text-xs text-slate-500 md:order-none md:flex md:flex-wrap md:gap-3">
                <label className="grid min-w-0 gap-1 md:flex md:items-center md:gap-2">
                  <span>From</span>
                  <input
                    type="date"
                    value={customStartDate}
                    max={customEndDate || undefined}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      if (!isValidISODate(nextStart)) return;
                      setCustomStartDate(nextStart);
                      if (!isValidISODate(customEndDate) || nextStart > customEndDate) {
                        setCustomEndDate(nextStart);
                      }
                    }}
                    className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-base text-slate-700 outline-none focus:ring-2 focus:ring-slate-200 md:h-8 md:w-auto md:px-3 md:text-xs"
                  />
                </label>
                <label className="grid min-w-0 gap-1 md:flex md:items-center md:gap-2">
                  <span>To</span>
                  <input
                    type="date"
                    value={customEndDate}
                    min={customStartDate || undefined}
                    onChange={(e) => {
                      const nextEnd = e.target.value;
                      if (!isValidISODate(nextEnd)) return;
                      setCustomEndDate(nextEnd);
                      if (!isValidISODate(customStartDate) || nextEnd < customStartDate) {
                        setCustomStartDate(nextEnd);
                      }
                    }}
                    className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-base text-slate-700 outline-none focus:ring-2 focus:ring-slate-200 md:h-8 md:w-auto md:px-3 md:text-xs"
                  />
                </label>
              </div>
            ) : null}

            </div>

            <section className="order-5 mt-3 grid grid-cols-3 gap-3 border-t border-slate-100 py-4">
              <div><div className="text-lg font-semibold tabular-nums text-slate-900">{formatLoggedTime(loggerRangeSummary.totalHours)}</div><div className="mt-1 text-[11px] text-slate-400">Total worked</div></div>
              <div><div className="text-lg font-semibold tabular-nums text-slate-900">{formatLoggedTime(loggerRangeSummary.averageHoursPerActiveDay)}</div><div className="mt-1 text-[11px] text-slate-400">Per active day</div></div>
              <div><div className="text-lg font-semibold tabular-nums text-slate-900">{loggerRangeSummary.activeDayCount}</div><div className="mt-1 text-[11px] text-slate-400">Active days</div></div>
            </section>

            {loggerActionError ? (
              <div className="order-2 mt-3 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-700 md:order-2">
                {loggerActionError}
              </div>
            ) : null}

            {openTimeLogs.length ? (
              <div className="order-1 mt-3 rounded-[18px] border border-cyan-100 bg-cyan-50/35 px-2.5 py-2.5 md:order-1 md:px-3 md:py-3">
                <div className="mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-cyan-700/70">
                  Open sessions
                </div>
                <div className="grid gap-2 lg:grid-cols-2">
                  {openTimeLogs.map((log) => (
                    <div
                      key={log.id}
                      className="grid gap-2 rounded-2xl bg-white/80 px-3 py-2 text-sm sm:flex sm:flex-wrap sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-cyan-700">
                          <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-medium text-slate-800">
                            {loggerTaskNameById[log.taskId] ?? "Archived task"}
                          </div>
                          <div className="text-xs text-cyan-700">
                            {formatOpenSessionStarted(log)} · {isPausedTimeLog(log) ? "Paused" : "Open"}
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5 sm:flex sm:items-center">
                        <button
                          type="button"
                          onClick={() => pauseOrResumeTimeLog(log)}
                          disabled={!timeLogPauseSupported || Boolean(pausingOpenLogId || endingOpenLogId || deletingTimeLogId) || logSaving}
                          title={!timeLogPauseSupported ? "Pause is unavailable until the pause-state migration is applied and this page is reloaded." : undefined}
                          className="rounded-full border border-cyan-100 bg-white px-3 py-1.5 text-xs font-medium text-cyan-700 hover:bg-cyan-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {pausingOpenLogId === log.id ? "Saving" : isPausedTimeLog(log) ? "Resume" : "Pause"}
                        </button>
                        <button
                          type="button"
                          onClick={() => endOpenTimeLogNow(log)}
                          disabled={Boolean(pausingOpenLogId || endingOpenLogId || deletingTimeLogId) || logSaving}
                          className="rounded-full bg-cyan-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-800 disabled:cursor-not-allowed disabled:bg-cyan-300"
                        >
                          {endingOpenLogId === log.id ? "Stopping" : "Stop"}
                        </button>
                        <button
                          type="button"
                          onClick={() => openLogTime(log.taskId, log.date, log)}
                          disabled={Boolean(pausingOpenLogId || endingOpenLogId || deletingTimeLogId) || logSaving}
                          className="rounded-full border border-cyan-100 bg-white px-3 py-1.5 text-xs font-medium text-cyan-700 hover:bg-cyan-50"
                        >
                          Adjust
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTimeLog(log.id)}
                          disabled={Boolean(pausingOpenLogId || endingOpenLogId || deletingTimeLogId) || logSaving}
                          className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {deletingTimeLogId === log.id ? "Deleting" : "Delete"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {loggerRangeMode === "day" ? <LoggerHourlyCalendar days={[loggerDateRange.start]} logs={closedTimeLogs.filter(log=>loggerTaskFilter === "all" || log.taskId === loggerTaskFilter)} tasks={loggerTaskById} categories={categoryById} today={clientToday} onEdit={log=>openLogTime(log.taskId,log.date,log)} /> : loggerRangeMode === "week" ? <LoggerWeeklyTimeline days={loggerDays} logs={closedTimeLogs.filter(log=>loggerTaskFilter === "all" || log.taskId === loggerTaskFilter)} tasks={loggerTaskById} categories={categoryById} today={clientToday} onEdit={log=>openLogTime(log.taskId,log.date,log)} /> : null}

            <details className="order-6 mt-3 border-t border-slate-100 py-3"><summary className="cursor-pointer text-sm font-medium text-slate-700">All logs</summary><div className="mt-2 divide-y divide-slate-100">{closedTimeLogs.filter(log=>loggerTaskFilter === "all" || log.taskId === loggerTaskFilter).slice().sort((a,b)=>b.date.localeCompare(a.date)||(b.startTime??"").localeCompare(a.startTime??"")).map(log=><div key={log.id} className="flex items-center justify-between gap-3 py-2 text-xs"><div className="min-w-0"><div className="break-words font-medium text-slate-700">{loggerTaskById[log.taskId]?.title ?? "Unlinked / archived task"}</div><div className="mt-1 text-[11px] tabular-nums text-slate-400">{formatLoggerDate(log.date)} {log.startTime ?? ""}{log.endTime ? `–${log.endDate && log.endDate !== log.date ? log.endDate + " " : ""}${log.endTime}` : ""} · {formatLoggedTime(log.hours ?? 0)}</div></div><button type="button" onClick={()=>openLogTime(log.taskId,log.date,log)} className="shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600">Edit</button></div>)}{!closedTimeLogs.length ? <p className="py-3 text-xs text-slate-400">No logs yet.</p>:null}</div></details>

            <div className="order-4 space-y-4 border-t border-slate-100 px-0 py-3 md:order-4 md:px-4 md:py-4">
              {loggerRangeMode !== "day" && loggerRangeMode !== "week" ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white px-3 py-2 md:px-4 md:py-3">
                <div className="w-full">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">Activity</div>
                    {loggerRangeMode === "month" ? <div className="mt-0.5 text-xs tabular-nums text-slate-600">{formatLoggedTime(loggerRangeSummary.totalHours)} this month</div> : null}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <span>Less</span>
                    {[0, 1, 2, 3, 4].map((level) => (
                      <span
                        key={level}
                        className={`h-3 w-3 rounded-[3px] border ${loggerActivityCellTone(activityMap.colour, level)}`}
                        aria-label={`Activity intensity ${level}`}
                      />
                    ))}
                    <span>More</span>
                  </div>
                </div>

                <div className={`mt-2.5 max-w-full pb-0.5 ${activityMap.displayMode === "month" ? "" : "overflow-x-auto overscroll-x-contain"}`}>
                  {loggerRangeMode === "month" ? (
                    <div className="mx-auto grid max-w-3xl grid-cols-7 gap-1" aria-label="Month activity calendar">
                      {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => (
                        <span key={day} aria-label={day} className="text-center text-[11px] text-slate-500">{day[0]}</span>
                      ))}
                      {activityMap.weeks.flatMap(({ days }) => days).map((day) => {
                        if (day.date < activityMap.rawStart || day.date > activityMap.end) return <span key={day.date} aria-hidden />;
                        const level = day.date > clientToday ? 0 : loggerActivityLevel(day.hours, activityMap.thresholds);
                        const customColour = level ? normalizeCategoryHex(day.colour ?? "") : null;
                        return <button key={day.date} type="button"
                          onClick={() => { setLoggerAnchor(day.date); setLoggerRangeMode("day"); }}
                          aria-label={`${day.date}: ${day.hours > 0 ? formatLoggedTime(day.hours) : "No time logged"}`}
                          aria-current={day.date === clientToday ? "date" : undefined}
                          className={`grid h-10 min-w-0 place-items-center rounded-lg border text-xs font-medium tabular-nums text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700 ${level ? loggerActivityCellTone(day.colour, level) : "border-slate-100 bg-slate-50"} ${day.date === clientToday ? "ring-1 ring-inset ring-slate-500" : ""}`}
                          style={customColour ? { backgroundColor: `color-mix(in srgb, ${customColour} ${level * 13}%, white)` } : undefined}>
                          {Number(day.date.slice(-2))}
                        </button>;
                      })}
                    </div>
                  ) : activityMap.displayMode === "strip" ? (
                    <div className="mx-auto grid max-w-3xl grid-cols-7 gap-1.5 sm:gap-2">
                      {activityMap.days.map((day) => {
                        const level = loggerActivityLevel(day.hours, activityMap.thresholds);
                        return (
                        <div key={day.date} className="grid min-w-0 gap-1 text-center">
                          <span className="text-[10px] uppercase tracking-[0.12em] text-slate-400">
                            {formatLoggerWeekday(day.date).slice(0, 3)}
                          </span>
                          <span
                            className={`mx-auto h-9 w-full max-w-11 rounded-lg border ${loggerActivityCellTone(day.colour, level)} ${
                              day.date === clientToday ? "ring-1 ring-slate-400 ring-offset-1" : ""
                            }`}
                            title={`${formatLoggerDate(day.date)} • ${
                              day.hours > 0 ? `${formatLoggedTime(day.hours)} worked` : "No time logged"
                            }`}
                            aria-label={`${day.date}: ${
                              day.hours > 0 ? `${formatLoggedTime(day.hours)} worked` : "No time logged"
                            }`}
                          />
                          <span className="text-[11px] tabular-nums text-slate-500">
                            {new Date(day.date + "T00:00:00").getDate()}
                          </span>
                        </div>
                        );
                      })}
                    </div>
                  ) : activityMap.displayMode === "month" ? (
                    <div
                      className="max-w-full overflow-x-auto overscroll-x-contain pb-1"
                    >
                      <div className="mx-auto grid w-max grid-cols-[28px_auto] gap-x-2">
                        <div />
                        <div className="flex h-3.5 gap-0.5 text-[9px] text-slate-400 md:h-4 md:text-[10px]">
                          {activityMap.weeks.map((week, index) => {
                            const month = new Date(`${week.weekStart}T00:00:00`).getMonth();
                            const previousMonth = index > 0
                              ? new Date(`${activityMap.weeks[index - 1].weekStart}T00:00:00`).getMonth()
                              : null;
                            return (
                              <div key={week.weekStart} className="relative w-3 shrink-0 md:w-4">
                                {index === 0 || month !== previousMonth ? (
                                  <span className="absolute left-0 whitespace-nowrap">
                                    {new Intl.DateTimeFormat("en", { month: "short" }).format(new Date(`${week.weekStart}T00:00:00`))}
                                  </span>
                                ) : null}
                              </div>
                            );
                          })}
                        </div>

                        <div className="grid grid-rows-7 gap-0.5 text-[9px] leading-3 text-slate-400 md:leading-4">
                          {["Mon", "", "Wed", "", "Fri", "", ""].map((label, index) => (
                            <div key={`${label}-${index}`} className="h-3 md:h-4">{label}</div>
                          ))}
                        </div>
                        <div className="flex gap-0.5">
                          {activityMap.weeks.map((week) => (
                            <div key={week.weekStart} className="grid grid-rows-7 gap-0.5">
                              {week.days.map((day) => {
                                const isInRange = day.date >= activityMap.rawStart && day.date <= activityMap.end;
                                const level = isInRange ? loggerActivityLevel(day.hours, activityMap.thresholds) : 0;
                                return (
                                  <button type="button" disabled={!isInRange} onClick={() => { setLoggerAnchor(day.date); setLoggerRangeMode("week"); }}
                                    key={day.date}
                                    className={`h-3 w-3 rounded-[3px] border md:h-4 md:w-4 md:rounded-[4px] ${
                                      isInRange
                                        ? loggerActivityCellTone(day.colour, level)
                                        : "border-transparent bg-transparent"
                                    } ${isInRange && day.date === clientToday ? "ring-1 ring-slate-400 ring-offset-1" : ""}`}
                                    title={`${formatLoggerDate(day.date)} • ${
                                      isInRange && day.hours > 0 ? `${formatLoggedTime(day.hours)} worked` : "No time logged"
                                    }`}
                                    aria-label={`${day.date}: ${
                                      isInRange && day.hours > 0 ? `${formatLoggedTime(day.hours)} worked` : "No time logged"
                                    }`}
                                  />
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className={activityMap.displayMode === "contribution" ? "mx-auto w-fit min-w-max" : "w-full"}>
                      <div className="grid grid-cols-[28px_1fr] gap-x-2">
                        <div />
                        <div
                          className="grid h-4 text-[10px] text-slate-400"
                          style={{
                            columnGap: activityMap.compact ? "3px" : "4px",
                            gridTemplateColumns: `repeat(${activityMap.weeks.length}, ${
                              activityMap.compact ? "12px" : "minmax(0, 1fr)"
                            })`,
                          }}
                        >
                          {activityMap.weeks.map((week, index) => {
                            const month = new Date(week.weekStart + "T00:00:00").getMonth();
                            const previousMonth =
                              index > 0
                                ? new Date(activityMap.weeks[index - 1].weekStart + "T00:00:00").getMonth()
                                : null;
                            return (
                              <div key={week.weekStart} className="relative">
                                {index === 0 || month !== previousMonth ? (
                                  <span className="absolute left-0 whitespace-nowrap">
                                    {new Intl.DateTimeFormat("en", { month: "short" }).format(
                                      new Date(week.weekStart + "T00:00:00")
                                    )}
                                  </span>
                                ) : null}
                              </div>
                            );
                          })}
                        </div>

                        <div
                          className={`grid grid-rows-7 ${
                            activityMap.compact ? "gap-[3px]" : "gap-1"
                          } text-[10px] leading-3 text-slate-400`}
                        >
                          {["Mon", "", "Wed", "", "Fri", "", ""].map((label, index) => (
                            <div key={`${label}-${index}`} className={activityMap.compact ? "h-3" : "h-5"}>
                              {label}
                            </div>
                          ))}
                        </div>
                        <div className={`flex ${activityMap.compact ? "gap-[3px]" : "gap-1"}`}>
                          {activityMap.weeks.map((week) => (
                            <div
                              key={week.weekStart}
                              className={`grid grid-rows-7 ${activityMap.compact ? "gap-[3px]" : "gap-1"}`}
                            >
                              {week.days.map((day) => {
                                const isInRange = day.date >= activityMap.rawStart && day.date <= activityMap.end;
                                const level = isInRange ? loggerActivityLevel(day.hours, activityMap.thresholds) : 0;
                                return (
                                  <button type="button" disabled={!isInRange} onClick={() => { setLoggerAnchor(day.date); setLoggerRangeMode("week"); }}
                                    key={day.date}
                                    className={`border ${
                                      activityMap.compact ? "h-3 w-3 rounded-[3px]" : "h-5 w-full rounded-md"
                                    } ${
                                      isInRange ? loggerActivityCellTone(day.colour, level) : "border-transparent bg-transparent"
                                    } ${
                                      isInRange && day.date === clientToday ? "ring-1 ring-slate-400 ring-offset-1" : ""
                                    }`}
                                    title={`${formatLoggerDate(day.date)} • ${
                                      isInRange && day.hours > 0 ? `${formatLoggedTime(day.hours)} worked` : "No time logged"
                                    }`}
                                    aria-label={`${day.date}: ${
                                      isInRange && day.hours > 0 ? `${formatLoggedTime(day.hours)} worked` : "No time logged"
                                    }`}
                                  />
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                </div>
              </div>
              ) : null}

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 md:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold">Where my time went</div>
                  <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
                    {[
                      { id: "tasks", label: "Tasks" },
                      { id: "categories", label: "Categories" },
                    ].map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setLoggerBreakdownMode(option.id as LoggerBreakdownMode)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                          loggerBreakdownMode === option.id
                            ? "bg-slate-900 text-white"
                            : "text-slate-500 hover:bg-slate-50"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3 max-w-3xl space-y-2 md:max-w-none md:space-y-3">
                  {loggerBreakdown.rows.length ? (
                    <>
                      {(loggerBreakdownExpanded ? loggerBreakdown.rows : loggerBreakdown.rows.slice(0, 10)).map((row, index) => {
                        const share = loggerBreakdown.totalHours > 0 ? (row.hours / loggerBreakdown.totalHours) * 100 : 0;
                        const barPercent = loggerBreakdown.maxHours > 0 ? (row.hours / loggerBreakdown.maxHours) * 100 : 0;
                        const tone = loggerCategoryTone(row.colour);
                        const editable = loggerBreakdownMode === "tasks" && loggerTaskById[row.id] && !loggerTaskById[row.id].loggerOnly;
                        return (
                          <div key={row.id}>
                            <div className="grid min-w-0 gap-1 text-xs md:hidden">
                              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2">
                                <div className="flex min-w-0 items-baseline gap-1.5 font-medium text-slate-800">
                                  <span className={`h-1.5 w-1.5 shrink-0 self-center rounded-full ${tone.accent}`} style={categoryAppearance(row.colour).style} aria-hidden />
                                  {editable ? <button type="button" onClick={() => openEdit(loggerTaskById[row.id])} title="Edit task" className="min-w-0 truncate text-left hover:underline">{row.title}</button> :
                                    <span className="min-w-0 truncate">{row.title}</span>}
                                </div>
                                <span className="font-medium tabular-nums text-slate-600">{formatDuration(row.hours)}</span>
                              </div>
                              <div className="flex items-center gap-2 pl-3">
                                <div className="h-1 min-w-0 flex-1 rounded-full bg-slate-100" role="progressbar" aria-label={`${row.title} share of logged time`} aria-valuenow={share}>
                                  <div className={`h-full rounded-full ${tone.accent}`} style={{ ...categoryAppearance(row.colour).style, width: `${share}%` }} />
                                </div>
                                <span className="w-8 shrink-0 text-right text-[10px] tabular-nums text-slate-500">{Math.round(share)}%</span>
                              </div>
                            </div>
                            <div className="hidden gap-1.5 md:grid">
                            <div className="grid grid-cols-[24px_1fr] gap-2 text-xs sm:grid-cols-[28px_1fr_auto_auto] sm:items-baseline sm:gap-3">
                              <div className="tabular-nums text-slate-400">{index + 1}</div>
                              <div className="min-w-0">
                                <div className="truncate font-medium text-slate-800">
                                  {loggerBreakdownMode === "categories" && row.categoryId
                                    ? renderCategoryIdentity(row.categoryId)
                                    : loggerBreakdownMode === "tasks" && loggerTaskById[row.id] && !loggerTaskById[row.id].loggerOnly
                                      ? <button type="button" onClick={()=>openEdit(loggerTaskById[row.id])} title="Edit task" className="text-left hover:underline">{row.title}</button>
                                      : row.title}
                                </div>
                                <div className="truncate text-[11px] text-slate-400">
                                  {loggerBreakdownMode === "tasks" && row.categoryId
                                    ? renderCategoryIdentity(row.categoryId)
                                    : row.subtitle}
                                </div>
                              </div>
                              <div className="col-start-2 flex items-center justify-between gap-3 tabular-nums text-slate-600 sm:col-start-auto sm:block">
                                <span>{formatDuration(row.hours)}</span>
                                <span className="sm:hidden">{Math.round(share)}%</span>
                              </div>
                              <div className="hidden tabular-nums text-slate-500 sm:block">{Math.round(share)}%</div>
                            </div>
                            <div className="ml-8 h-2 rounded-full bg-slate-100 sm:ml-10">
                              <div
                                className={`h-2 rounded-full ${tone.accent}`}
                                style={{ width: `${barPercent > 0 ? Math.max(3, barPercent) : 0}%` }}
                              />
                            </div>
                            </div>
                          </div>
                        );
                      })}

                      {loggerBreakdown.rows.length > 10 ? (
                        <button
                          type="button"
                          onClick={() => setLoggerBreakdownExpanded((expanded) => !expanded)}
                          className="rounded-full px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                        >
                          {loggerBreakdownExpanded
                            ? "Show less"
                            : `Show ${loggerBreakdown.rows.length - 10} more`}
                        </button>
                      ) : null}
                    </>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-200 px-3 py-4 text-sm text-slate-400">
                      No logged time in this period.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-3 min-w-0 xl:grid xl:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] xl:items-start xl:gap-8">
            <div className="min-w-0">
            <div className="grid max-w-sm grid-cols-2 rounded-full bg-slate-200/80 p-1" role="group" aria-label="Dashboard view">
              {(["attention", "categories"] as const).map((view) => (
                <button key={view} type="button" aria-pressed={dashboardView === view}
                  onClick={() => {
                    setDashboardView(view);
                    setDashboardCategoryId(null);
                    localStorage.setItem(`${ACTIVE_TAB_STORAGE_KEY}:dashboard-view`, view);
                  }}
                  className={`min-h-9 rounded-full px-3 text-sm font-medium capitalize focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-500 ${dashboardView === view ? "bg-slate-900 text-white" : "text-slate-700"}`}>
                  {view}
                </button>
              ))}
            </div>

            {dashboardView === "attention" ? (
              <section className="mt-3 w-full min-w-0 max-w-3xl" aria-label="Ranked attention list">
                <div ref={focusStripRef} role="group" aria-label="Focus groups" className="relative -mx-0.5 mb-2 flex max-w-full gap-1.5 overflow-x-auto overscroll-x-contain px-0.5 py-1">
                  {[{ id: "all", name: "All" }, ...focusConfig.groups].map(({ id, name }) => (
                    <button key={id} type="button" aria-pressed={selectedFocusId === id}
                      className={`min-h-8 shrink-0 whitespace-nowrap rounded-full px-3 text-xs font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-500 ${selectedFocusId === id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}
                      onClick={() => {
                        setFocusId(id);
                        setAttentionDeferralError(null);
                        localStorage.setItem(focusSelectionKey, id);
                      }}>{name}</button>
                  ))}
                </div>
                <div className="flex items-center justify-between border-b border-slate-200/70 pb-1">
                  <span className="text-xs font-medium text-slate-600">Priority order</span>
                  <AttentionWeightsPopover weights={weights} onChange={setWeights} />
                </div>
                {([
                  ["deadlines", "Deadlines"], ["actions", "Actions"], ["ongoing", "Ongoing activities"],
                ] as const).map(([section, title]) => (
                  <section key={section} aria-label={title} className="mt-3">
                    <h2 className="border-b border-slate-200/70 pb-1 text-xs font-semibold text-slate-700">{title}</h2>
                    {renderDashboardRows(
                      dashboardAttentionTasks.filter(({ task }) => attentionSection(task) === section),
                      (task) => {
                        setAttentionDeferralError(null);
                        setAttentionActionTaskId(task.id);
                      }, true,
                    )}
                  </section>
                ))}
                {deferredAttentionTasks.length > 0 ? (
                  <details className="mt-4 rounded-2xl bg-slate-50 px-3">
                    <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium text-slate-700">
                      Deferred tasks <span className="ml-1 rounded-full bg-slate-200 px-2 py-0.5 text-xs tabular-nums">{deferredAttentionTasks.length}</span>
                    </summary>
                    <ul className="divide-y divide-slate-200">
                      {deferredAttentionTasks.map(({ task }) => (
                        <li key={task.id} className="flex items-center justify-between gap-2 py-2">
                          <span className="min-w-0 break-words text-sm text-slate-800">{task.title}</span>
                          <button type="button" aria-label={`Restore ${task.title}`} disabled={Boolean(attentionDeferralSavingId)}
                            className="min-h-9 shrink-0 rounded-full bg-white px-3 text-xs font-medium text-slate-700 disabled:opacity-50"
                            onClick={() => void changeAttentionDeferral(task.id, false)}>Restore</button>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
                {!attentionActionTask && attentionDeferralError ? <p role="alert" className="mt-2 text-xs text-rose-700">{attentionDeferralError}</p> : null}
              </section>
            ) : selectedDashboardCategory ? (
              <section className="mt-4 max-w-3xl" aria-label="Ranked category tasks">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2">
                  <button type="button" onClick={() => setDashboardCategoryId(null)}
                    className="flex min-h-10 items-center gap-1 text-sm font-semibold text-slate-800">
                    <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden />
                    <span className="break-words">{categoryHeaderName(selectedDashboardCategory.category)}</span>
                  </button>
                  <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-lg hover:bg-slate-100"
                    aria-label="New task in this category" onClick={() => openNewTaskForCourse(selectedDashboardCategory.category.id)}>
                    <Plus className="h-4 w-4" aria-hidden />
                  </button>
                </div>
                {renderDashboardRows(selectedDashboardCategory.rows)}
              </section>
            ) : (
              <section className="mt-4 grid auto-rows-fr grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-4" aria-label="Active categories">
                {dashboardCategories.map(({ category, rows, total }) => {
                  const Icon = categoryIcon(category);
                  const appearance = categoryAppearance(category.colour);
                  const swatch = categoryHeaderColourClass(category.colour).slice(3);
                  const assignedColour = appearance.style?.backgroundColor ??
                    (swatch.startsWith("[") ? swatch.slice(1, -1) : `var(--color-${swatch})`);
                  const isEmpty = rows.length === 0;
                  const cardStyle = isEmpty
                    ? { backgroundColor: `color-mix(in srgb, ${assignedColour} 20%, white)` }
                    : appearance.style;
                  return (
                    <button key={category.id} type="button" onClick={() => setDashboardCategoryId(category.id)}
                      className={`flex min-h-[104px] min-w-0 flex-col justify-between gap-3 rounded-[18px] p-3 text-left hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700 sm:min-h-[120px] sm:p-4 ${isEmpty ? "text-slate-600" : appearance.className}`} style={cardStyle}>
                      <span className="flex min-w-0 items-start gap-2">
                        <span className="mt-0.5 grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-white" aria-hidden>
                          <Icon className="h-3 w-3 [filter:drop-shadow(0_0_0.45px_#334155)]" style={{ color: assignedColour }} />
                        </span>
                        <span className="min-w-0 text-[15px] font-semibold leading-snug [overflow-wrap:anywhere] sm:text-base">{categoryHeaderName(category)}</span>
                      </span>
                      <span className="flex flex-wrap items-center justify-between gap-x-1 gap-y-1 text-[11px] font-medium tabular-nums sm:text-xs">
                        <span>{rows.length} {rows.length === 1 ? "task" : "tasks"}</span>
                        <span className="inline-flex items-center gap-1" aria-label={`Combined attention score ${Math.round(total)}`}>
                          <Activity className="h-3.5 w-3.5" aria-hidden />{Math.round(total)}
                        </span>
                      </span>
                    </button>
                  );
                })}
                {!dashboardCategories.length ? <p className="col-span-2 py-4 text-sm text-slate-500">No active categories.</p> : null}
              </section>
            )}
            </div>
            <aside aria-label="Dashboard summary" className="hidden min-w-0 self-start rounded-2xl border border-slate-200/70 bg-slate-50/60 px-5 xl:block">
              <section className="py-4">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Target className="h-4 w-4 text-slate-500" aria-hidden />Focus</h2>
                {focusSummary.top ? (
                  <div className="mt-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500">Highest attention</div>
                      <div className="mt-1 break-words text-sm font-medium text-slate-900">{focusSummary.top.task.title}</div>
                    </div>
                    <span className={`rounded-full bg-white px-2 py-0.5 text-sm font-semibold tabular-nums ${dashboardScoreColour(focusSummary.top.total).text}`}>{Math.round(focusSummary.top.total)}</span>
                  </div>
                ) : <p className="mt-2 text-xs text-slate-500">No tasks in focus</p>}
              </section>
              <section className="border-t border-slate-200/70 py-4">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800"><CalendarDays className="h-4 w-4 text-slate-500" aria-hidden />This week</h2>
                <dl className="mt-2 grid gap-2 text-sm text-slate-600">
                  {[
                    ["Due this week", focusSummary.due],
                    ["Actions", focusSummary.actions],
                    ["Ongoing activities", focusSummary.ongoing],
                    ["In progress", focusSummary.inProgress],
                    ["Deferred", focusSummary.deferred],
                  ].map(([label, count]) => (
                    <div key={label} className="flex justify-between gap-2">
                      <dt>{label}</dt><dd className="font-medium tabular-nums text-slate-900">{count}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              <section className="border-t border-slate-200/70 py-4">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Activity className="h-4 w-4 text-slate-500" aria-hidden />Top categories</h2>
                {focusTopCategories.length ? (
                  <ol className="mt-2 grid gap-2">
                    {focusTopCategories.map(({ category, total }) => (
                      <li key={category.id} className="flex min-w-0 items-center justify-between gap-2 text-xs text-slate-700">
                        <CategoryIdentity category={category} compact wrap />
                        <span className="shrink-0 font-medium tabular-nums text-slate-900" aria-label={`Combined attention score ${Math.round(total)}`}>{Math.round(total)}</span>
                      </li>
                    ))}
                  </ol>
                ) : <p className="mt-2 text-xs text-slate-500">No active categories in focus</p>}
              </section>
            </aside>
          </div>
        )}

        {(mode === "board" || mode === "logger") ? <Modal open={dashboardSettingsOpen} title="Settings" onClose={()=>setDashboardSettingsOpen(false)}>{mode === "board" ? (<>
          <details className="mb-3 rounded-xl bg-slate-50 p-3">
            <summary className="cursor-pointer text-sm font-semibold text-slate-800">Focus group management</summary>
            {savedFocus ? <FocusGroupManagement config={focusConfig} categories={categories.map((category) => ({ id: category.id, label: categoryHeaderName(category) }))}
              onSave={async (config) => {
                const revision = await saveFocusGroups(SYNC_CODE, config, savedFocus.revision);
                if (revision === null) return false;
                setSavedFocus({ config, revision });
                if (focusId !== "all" && !config.groups.some(({ id }) => id === focusId)) {
                  setFocusId("all");
                  localStorage.setItem(focusSelectionKey, "all");
                }
                return true;
              }} /> : <p role="status" className="mt-2 text-xs text-slate-600">{focusLoaded ? "Focus group settings are unavailable. Reload to try again." : "Loading Focus groups…"}</p>}
          </details>
          <details className="mb-3 rounded-xl bg-slate-50 p-3">
            <summary className="cursor-pointer text-sm font-semibold text-slate-800">Category management</summary>
            <button type="button" onClick={() => { setDashboardSettingsOpen(false); openAddCategory(); }}
              className="mt-3 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white">New category</button>
            <ul className="mt-2 divide-y divide-slate-200">
              {activeCategories.map((category) => <li key={category.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <CategoryIdentity category={category} compact wrap />
                <button type="button" aria-label={`Edit ${categoryHeaderName(category)}`} onClick={() => { setDashboardSettingsOpen(false); openEditCategory(category); }}
                  className="rounded-lg px-2 py-1 text-xs text-slate-700 hover:bg-slate-200">Edit</button>
              </li>)}
            </ul>
            <details className="mt-3 border-t border-slate-200 pt-2">
              <summary className="cursor-pointer text-xs font-semibold text-slate-700">Editor templates</summary>
              {activeCategories.map((category) => (
                <details key={category.id} className="mt-2 rounded-lg bg-slate-100 p-2">
                  <summary className="cursor-pointer text-sm">{categoryHeaderName(category)}</summary>
                  <CategoryTemplateEditor template={category.editorTemplate ?? defaultCategoryTemplate(category.label)}
                    onSave={async (editorTemplate) => {
                      if (!await saveCategoryTemplate(SYNC_CODE, category.id, editorTemplate)) return false;
                      setCategories((previous) => previous.map((item) => item.id === category.id ? { ...item, editorTemplate } : item));
                      return true;
                    }} />
                </details>
              ))}
            </details>
            {archivedCategories.length ? <div className="mt-3">
              <h3 className="text-xs font-semibold text-slate-700">Archived categories</h3>
              <ul className="mt-1 divide-y divide-slate-200">
                {archivedCategories.map((category) => <li key={category.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <CategoryIdentity category={category} compact wrap />
                  <button type="button" aria-label={`Restore ${categoryHeaderName(category)}`} onClick={() => restoreCategory(category)}
                    className="rounded-lg px-2 py-1 text-xs text-slate-700 hover:bg-slate-200">Restore</button>
                </li>)}
              </ul>
            </div> : null}
          </details>
        </>) : null}{renderSettingsUtilities()}<button type="button" onClick={()=>setDashboardSettingsOpen(false)} className="mt-3 rounded-lg border border-slate-200 px-3 py-2 text-xs">Close</button></Modal> : mode === "list" ? <details className="group/task-settings mt-4 border-t border-slate-100 bg-white px-3 py-3"><summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-slate-700 [&::-webkit-details-marker]:hidden"><ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-open/task-settings:rotate-90" aria-hidden="true" />Settings &amp; Utilities</summary><div className="pt-2">{renderSettingsUtilities()}</div></details> : <>        {/* Keyboard reminder */}
        {mode !== "meds" ? (
        <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="font-medium text-slate-900">Keyboard</div>
              <div className="mt-1">
                Press <span className="rounded border px-1">/</span> to search,{" "}
                <span className="rounded border px-1">n</span> to create a task.
              </div>
              <div className="mt-2 text-xs text-slate-500">
                Last local backup: {hasMounted ? backupStatus.label : "—"} · Backups kept:{" "}
                {hasMounted ? backupStatus.count : "—"}
              </div>
              <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs text-slate-500">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-medium text-slate-700">Notifications</div>
                    <div className="mt-0.5">
                      {notificationSupported
                        ? `Permission: ${notificationPermission}`
                        : "Not supported in this browser. On iPhone, open Pineapple from the Home Screen."}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Service worker: {serviceWorkerStatus}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Push:{" "}
                      {pushSubscriptionStatus === "not_supported"
                        ? "not supported"
                        : pushSubscriptionStatus === "permission_required"
                          ? "permission required"
                          : pushSubscriptionStatus === "ready"
                            ? "ready to subscribe"
                            : pushSubscriptionStatus === "subscribed"
                              ? "subscribed"
                              : pushSubscriptionStatus === "error"
                                ? "error"
                                : "checking"}
                    </div>
                    {pushSubscriptionError ? (
                      <div className="mt-1 text-[11px] text-rose-600">{pushSubscriptionError}</div>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    <button
                      type="button"
                      onClick={requestNotificationPermission}
                      disabled={!notificationSupported || notificationPermission === "granted"}
                      className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {notificationPermission === "granted" ? "Allowed" : "Allow notifications"}
                    </button>
                    {pushSubscriptionStatus === "subscribed" ? (
                      <button
                        type="button"
                        onClick={unsubscribeFromPushNotifications}
                        disabled={pushSubscriptionBusy}
                        className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {pushSubscriptionBusy ? "Saving..." : "Disable push"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={subscribeToPushNotifications}
                        disabled={
                          !notificationSupported ||
                          notificationPermission !== "granted" ||
                          serviceWorkerStatus !== "registered" ||
                          pushSubscriptionBusy
                        }
                        className="rounded-full bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        {pushSubscriptionBusy ? "Saving..." : "Subscribe device"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportBackup}
                className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Export backup
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Import backup
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) importBackup(file);
                  e.currentTarget.value = "";
                }}
              />
            </div>
          </div>
        </div>
        ) : null}</>}
        </div>
      </main>

      <div className="hidden sm:block">
      <Modal open={medsModalMode === "alcohol"} title={editingAlcoholEntry ? "Edit alcohol" : "Log alcohol"} onClose={closeMedsModal}>
        <div className="grid gap-3">
          {medsError ? (
            <div className="rounded-2xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {medsError}
            </div>
          ) : null}

          <Field label="Drink type">
            <div className="grid grid-cols-3 gap-2">
              {ALCOHOL_DRINK_TYPES.map((drinkType) => (
                <button
                  key={drinkType.id}
                  type="button"
                  onClick={() => {
                    const defaults = ALCOHOL_DRINK_DEFAULTS[drinkType.id];
                    setAlcoholDrinkType(drinkType.id);
                    setAlcoholServingSizeMl(defaults.servingSizeMl);
                    setAlcoholAbvPercent(defaults.abvPercent);
                    setAlcoholEstimateEdited(true);
                  }}
                  className={`grid min-h-[66px] place-items-center gap-1 rounded-[16px] border px-2 py-2 text-center text-[12px] font-medium transition-colors ${
                    alcoholDrinkType === drinkType.id
                      ? "border-rose-200 bg-rose-50 text-slate-950"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <drinkType.Icon className="h-5 w-5 text-rose-500" aria-hidden />
                  <span>{drinkType.id}</span>
                </button>
              ))}
              {!ALCOHOL_DRINK_TYPES.some((option) => option.id === alcoholDrinkType) ? (
                <button
                  type="button"
                  className="grid min-h-[66px] place-items-center gap-1 rounded-[16px] border border-rose-200 bg-rose-50 px-2 py-2 text-center text-[12px] font-medium text-slate-950"
                >
                  <Wine className="h-5 w-5 text-rose-500" aria-hidden />
                  <span className="max-w-full truncate">{alcoholDrinkType}</span>
                </button>
              ) : null}
            </div>
          </Field>

          <Field label="Quantity (drinks)">
            <input
              type="number"
              min="0.1"
              step="0.1"
              value={alcoholQuantity}
              onChange={(event) => {
                setAlcoholQuantity(event.target.value);
                setAlcoholEstimateEdited(true);
              }}
              className="h-11 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
              aria-label="Number of drinks"
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Serving size (ml)">
              <input
                type="number"
                min="0"
                step="1"
                value={alcoholServingSizeMl}
                onChange={(event) => {
                  setAlcoholServingSizeMl(event.target.value);
                  setAlcoholEstimateEdited(true);
                }}
                className="h-11 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                inputMode="decimal"
              />
            </Field>
            <Field label="ABV (%)">
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={alcoholAbvPercent}
                onChange={(event) => {
                  setAlcoholAbvPercent(event.target.value);
                  setAlcoholEstimateEdited(true);
                }}
                className="h-11 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                inputMode="decimal"
              />
            </Field>
          </div>

          {displayedAlcoholUnits !== null ? (
            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="text-xs font-medium text-slate-500">Estimated alcohol</span>
              <span className="text-sm font-semibold text-slate-900">{displayedAlcoholUnits.toFixed(1)} units</span>
            </div>
          ) : null}

          {editingAlcoholEntry?.feelingsSymptoms ? (
            <div className="text-[11px] text-slate-500">Attached feelings/symptoms metadata will be preserved.</div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Start time">
              <input
                type="datetime-local"
                value={alcoholStartedAt}
                onChange={(event) => setAlcoholStartedAt(event.target.value)}
                className="h-11 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
              />
            </Field>
            <Field label="End time (optional)">
              <input
                type="datetime-local"
                value={alcoholEndedAt}
                min={alcoholStartedAt || undefined}
                onChange={(event) => setAlcoholEndedAt(event.target.value)}
                className="h-11 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
              />
            </Field>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <div>
              {editingAlcoholEntry ? (
                <button
                  type="button"
                  onClick={removeEditingAlcoholEntry}
                  disabled={medsSaving}
                  className="rounded-full px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                >
                  {medsDeleteConfirm ? "Confirm delete" : "Delete"}
                </button>
              ) : null}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={closeMedsModal}
                disabled={medsSaving}
                className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitAlcoholEntry}
                disabled={medsSaving}
                className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:bg-slate-300"
              >
                {medsSaving ? "Saving" : "Save"}
              </button>
            </div>
          </div>
        </div>
      </Modal>

      </div>

      {/* Medication dose modal */}
      <Modal
        open={medsModalMode === "dose"}
        title={editingMedicationEntry?.entryType === "input" ? "Edit dose" : "Add entry"}
        onClose={closeMedsModal}
        keyboardSafe
      >
        <div className="grid gap-3">
          {medsError ? (
            <div className="rounded-2xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {medsError}
            </div>
          ) : null}

          {doseMedicationKind !== "Coffee" ? (
          <Field label="What">
            <div className="grid grid-cols-2 gap-2">
              {MEDICATION_OPTIONS.filter((option) => option.id !== "Coffee").map((option) => {
                const selected = doseMedicationKind === option.id;
                const tones = {
                  Vyvanse: selected
                    ? "border-orange-200 bg-orange-50/90 text-orange-600"
                    : "border-transparent bg-slate-50 text-orange-500 hover:bg-orange-50/60",
                  Prozac: selected
                    ? "border-violet-200 bg-violet-50/90 text-violet-600"
                    : "border-transparent bg-slate-50 text-violet-500 hover:bg-violet-50/60",
                  Coffee: selected
                    ? "border-amber-200 bg-amber-50/90 text-amber-600"
                    : "border-transparent bg-slate-50 text-amber-500 hover:bg-amber-50/60",
                  Custom: selected
                    ? "border-slate-300 bg-slate-100 text-slate-800"
                    : "border-transparent bg-slate-50 text-slate-600 hover:bg-slate-100",
                } as const;
                const Icon = option.id === "Custom" ? Plus : PillIcon;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      setDoseMedicationKind(option.id);
                      setDoseUnit(option.unit);
                    }}
                    className={`flex h-14 items-center gap-3 rounded-[17px] border px-3 text-left transition-colors ${tones[option.id]}`}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/80 shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
                      <Icon className="h-[18px] w-[18px]" aria-hidden />
                    </span>
                    <span className="text-sm font-semibold text-slate-900">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </Field>
          ) : null}

          {doseMedicationKind === "Custom" ? (
            <Field label="Custom name">
              <input
                value={doseCustomMedication}
                onChange={(e) => setDoseCustomMedication(e.target.value)}
                className="h-11 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                placeholder="Name"
              />
            </Field>
          ) : null}

          {doseMedicationKind === "Coffee" ? (
            <>
              <Field label="Drink type">
                {caffeineDrinkId === "iced_americano" ? <div className="text-xs text-slate-500">Iced Americano</div> : null}
                {recentCoffeeIds.length ? <div className="flex flex-wrap gap-2" aria-label="Recent coffee choices">
                  {recentCoffeeIds.map((id) => {
                    const drink = CAFFEINE_DRINK_DEFAULTS.find((option) => option.id === id)!;

                    return <button key={id} type="button" onClick={() => applyCaffeineDrinkDefaults(drink.id)} aria-pressed={caffeineDrinkId === id} className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 text-xs font-medium ${caffeineDrinkId === id ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-slate-50"}`}><CoffeeDrinkIcon drinkId={drink.id} className="h-4 w-4 text-amber-600" />{drink.label}</button>;
                  })}
                </div> : null}
                <div className="text-[11px] text-slate-500">All drinks</div>
                <div className="grid grid-cols-3 gap-2">
                  {SELECTABLE_CAFFEINE_DRINKS.map((drink) => {

                    return (
                      <button
                        key={drink.id}
                        type="button"
                        onClick={() => applyCaffeineDrinkDefaults(drink.id)}
                        className={`grid min-h-[74px] place-items-center gap-1 rounded-[16px] border px-2 py-2 text-center text-[12px] font-medium ${
                          caffeineDrinkId === drink.id
                            ? "border-amber-300 bg-amber-50 text-slate-950"
                            : "border-slate-200 bg-white text-slate-700"
                        }`}
                      >
                        <CoffeeDrinkIcon drinkId={drink.id} className="h-5 w-5" color={SIGNAL_COLOURS.Coffee} />
                        <span>{drink.label}</span>
                      </button>
                    );
                  })}
                </div>
              </Field>

              {caffeinePreset && caffeineDrinkId !== "custom" ? (
                <Field label={caffeinePreset.shots === undefined ? "Servings" : "Espresso shots"}>
                  <input type="number" inputMode="numeric" min="1" step="1" value={caffeineQuantity} onChange={(event) => {
                    const value = event.target.value;
                    const count = Number(value);
                    setCaffeineQuantity(value);
                    setCaffeinePresetChanged(true);
                    setCaffeineMg(Number.isSafeInteger(count) && count > 0 ? String(caffeineMgForQuantity(caffeinePreset, count)) : "");
                  }} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" />
                </Field>
              ) : null}
              <Field label="Caffeine (mg)"><input readOnly={caffeineDrinkId !== "custom" && (!editingMedicationEntry || caffeinePresetChanged)} type="number" min="0.001" step="any" inputMode="decimal" value={caffeineMg} onChange={(e) => setCaffeineMg(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" /></Field>
              <SignalTimestampInput date={caffeineDate} time={caffeineTime} onChange={(date, time) => { setCaffeineWhenMode("manual"); setCaffeineDate(date); setCaffeineTime(time); }} />

            </>
          ) : (
            <>
              <div className="grid grid-cols-[1fr_96px] gap-3">
                <Field label="Amount">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={doseAmount}
                    onChange={(e) => setDoseAmount(e.target.value)}
                    className="h-11 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                    placeholder="30"
                  />
                </Field>
                <Field label="Unit">
                  <input
                    value={doseUnit}
                    onChange={(e) => setDoseUnit(e.target.value)}
                    className="h-11 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                    placeholder="mg"
                  />
                </Field>
              </div>

              <SignalTimestampInput date={doseDate} time={doseTime} onChange={(date, time) => { setDoseWhenMode("manual"); setDoseDate(date); setDoseTime(time); }} />
            </>
          )}

          <div className="sticky bottom-0 z-10 -mx-1 flex justify-end gap-2 border-t border-slate-100 bg-white px-1 py-3">
            <button
              type="button"
              onClick={closeMedsModal}
              disabled={medsSaving}
              className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={doseMedicationKind === "Coffee" ? submitCaffeineEntry : submitDose}
              disabled={medsSaving}
              className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:bg-slate-300"
            >
              {medsSaving ? "Saving" : editingMedicationEntry?.entryType === "input" ? "Save changes" : doseMedicationKind === "Coffee" ? "Log caffeine" : "Save"}
            </button>
          </div>

          {editingMedicationEntry?.entryType === "input" ? (
            <div className="border-t border-slate-100 pt-3">
              {medsDeleteConfirm ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm text-slate-600">Delete this entry?</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setMedsDeleteConfirm(false)}
                      disabled={medsSaving}
                      className="rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={deleteEditingMedicationEntry}
                      disabled={medsSaving}
                      className="rounded-full bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700 disabled:bg-rose-200"
                    >
                      {medsSaving ? "Deleting" : "Delete"}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setMedsDeleteConfirm(true)}
                  disabled={medsSaving}
                  className="text-sm font-medium text-rose-600 hover:text-rose-700 disabled:opacity-50"
                >
                  Delete entry
                </button>
              )}
            </div>
          ) : null}
        </div>
      </Modal>

      {/* Medication feeling modal */}
      <Modal
        open={medsModalMode === "feeling"}
        title={editingMedicationEntry?.entryType === "observation" ? "Edit feeling" : "Add feeling"}
        onClose={closeMedsModal}
      >
        <div className="grid gap-3">
          {medsError ? (
            <div className="rounded-2xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {medsError}
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-950">Feelings</div>
              <div className="mt-0.5 text-xs text-slate-500">Select one or more, then set intensity.</div>
            </div>
            <button
              type="button"
              onClick={() => setFeelingManageOpen((open) => !open)}
              className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              {feelingManageOpen ? "Done" : "Manage"}
            </button>
          </div>

          <div className="grid gap-3">
            <div className="grid gap-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">Feeling / State</div>
              <FeelingSelectionGrid
                definitions={feelingDefinitions.filter((definition) => definition.active && definition.category === "state")}
                selectedFeelingLogs={selectedFeelingLogs}
                onToggle={toggleStructuredFeeling}
              />
            </div>
            <div className="grid gap-2">
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">Symptoms</div>
              <FeelingSelectionGrid
                definitions={feelingDefinitions.filter((definition) => definition.active && definition.category === "symptom")}
                selectedFeelingLogs={selectedFeelingLogs}
                onToggle={toggleStructuredFeeling}
              />
            </div>
          </div>

          {Object.keys(selectedFeelingLogs).length ? (
            <div className="grid gap-2 rounded-[16px] border border-slate-200/70 bg-slate-50/80 p-2.5">
              <div className="text-xs font-semibold text-slate-500">Selected</div>
              {feelingDefinitions
                .filter((definition) => selectedFeelingLogs[definition.id])
                .map((definition) => {
                  const Icon = feelingIconComponent(definition.icon);
                  const iconColor = feelingVisualIconColor(definition);
                  return (
                    <div key={definition.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-xl bg-white text-slate-700 ring-1 ring-slate-200/70">
                          <Icon className={`h-4 w-4 ${iconColor}`} aria-hidden />
                        </span>
                        <span className="truncate text-sm font-medium text-slate-800">{definition.name}</span>
                      </div>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((intensity) => (
                          <button
                            key={intensity}
                            type="button"
                            onClick={() => setStructuredFeelingIntensity(definition.id, intensity)}
                            className={`h-7 w-7 rounded-full text-xs font-semibold ${
                              selectedFeelingLogs[definition.id]?.intensity === intensity
                                ? "bg-slate-950 text-white"
                                : "bg-white text-slate-500 ring-1 ring-slate-200"
                            }`}
                          >
                            {intensity}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
            </div>
          ) : null}

          <div className="rounded-[18px] border border-slate-200 bg-slate-50/70 p-3">
            <button
              type="button"
              onClick={() => setCustomFeelingOpen((open) => !open)}
              className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-600"
            >
              <span>Add custom feeling</span>
              <Plus className={`h-4 w-4 transition-transform ${customFeelingOpen ? "rotate-45" : ""}`} aria-hidden />
            </button>
            {customFeelingOpen ? (
              <div className="mt-3 grid gap-2">
                <input
                  value={newFeelingName}
                  onChange={(e) => setNewFeelingName(e.target.value)}
                  className="h-10 rounded-[14px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                  placeholder="Feeling name"
                />
                <FeelingIconPicker value={newFeelingIcon} onChange={setNewFeelingIcon} />
                <div className="grid gap-2">
                  <select
                    value={newFeelingCategory}
                    onChange={(e) => setNewFeelingCategory(e.target.value as FeelingCategory)}
                    className="h-10 rounded-[14px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                  >
                    <option value="state">Feeling / State</option>
                    <option value="symptom">Symptom</option>
                  </select>
                  <select
                    value={newFeelingValence}
                    onChange={(e) => setNewFeelingValence(e.target.value as FeelingValenceStable)}
                    className="h-10 rounded-[14px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                  >
                    {FEELING_VALENCE_OPTIONS.map((option) => (
                      <option key={option.id} value={option.id}>{option.label}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={addCustomFeelingDefinition}
                  disabled={medsSaving}
                  className="h-10 rounded-full bg-white text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-50"
                >
                  Add feeling
                </button>
              </div>
            ) : null}
          </div>

          {feelingManageOpen ? (
            <div className="rounded-[18px] border border-slate-200 bg-white p-3">
              <div className="text-xs font-semibold text-slate-500">Manage feelings</div>
              <div className="mt-3 grid gap-2">
                {feelingDefinitions.map((definition) => {
                  const Icon = feelingIconComponent(definition.icon);
                  return (
                    <div key={definition.id} className="grid gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-2">
                      <div className="flex items-center gap-2">
                        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border ${feelingValenceTone(definition.valence)}`}>
                          <Icon className="h-4 w-4" aria-hidden />
                        </span>
                        <input
                          value={definition.name}
                          onChange={(e) => updateFeelingDefinition(definition.id, { name: e.target.value })}
                          className="h-9 min-w-0 flex-1 rounded-[12px] border border-slate-200 bg-white px-2 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                        />
                      </div>
                      <FeelingIconPicker
                        value={definition.icon}
                        onChange={(icon) => updateFeelingDefinition(definition.id, { icon })}
                      />
                      <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
                        <select
                          value={definition.category}
                          onChange={(e) => updateFeelingDefinition(definition.id, { category: e.target.value as FeelingCategory })}
                          className="h-9 min-w-0 rounded-[12px] border border-slate-200 bg-white px-2 text-xs outline-none focus:ring-2 focus:ring-slate-200"
                        >
                          <option value="state">State</option>
                          <option value="symptom">Symptom</option>
                        </select>
                        <select
                          value={definition.valence}
                          onChange={(e) => updateFeelingDefinition(definition.id, { valence: e.target.value as FeelingValenceStable })}
                          className="h-9 rounded-[12px] border border-slate-200 bg-white px-2 text-xs outline-none focus:ring-2 focus:ring-slate-200"
                        >
                          {FEELING_VALENCE_OPTIONS.map((option) => (
                            <option key={option.id} value={option.id}>{option.label}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => updateFeelingDefinition(definition.id, { active: !definition.active })}
                          className="h-9 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600"
                        >
                          {definition.active ? "Archive" : "Enable"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          <Field label="Timestamp">
            <div className="grid gap-2">
              <div className="inline-flex w-fit rounded-full border border-slate-200 bg-slate-50 p-1">
                {[
                  { id: "now", label: "Now" },
                  { id: "manual", label: "Choose time" },
                ].map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setFeelingWhenMode(option.id as "now" | "manual")}
                    className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                      feelingWhenMode === option.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {feelingWhenMode === "manual" ? (
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="date"
                    value={feelingDate}
                    onChange={(e) => setFeelingDate(e.target.value)}
                    className="h-11 rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                  />
                  <input
                    type="time"
                    value={feelingTime}
                    onChange={(e) => setFeelingTime(e.target.value)}
                    className="h-11 rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                  />
                </div>
              ) : null}
            </div>
          </Field>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={closeMedsModal}
              disabled={medsSaving}
              className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submitFeeling}
              disabled={medsSaving}
              className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:bg-slate-300"
            >
              {medsSaving ? "Saving" : editingMedicationEntry?.entryType === "observation" ? "Save changes" : "Save"}
            </button>
          </div>

          {editingMedicationEntry?.entryType === "observation" ? (
            <div className="border-t border-slate-100 pt-3">
              {medsDeleteConfirm ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm text-slate-600">Delete this entry?</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setMedsDeleteConfirm(false)}
                      disabled={medsSaving}
                      className="rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={deleteEditingMedicationEntry}
                      disabled={medsSaving}
                      className="rounded-full bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700 disabled:bg-rose-200"
                    >
                      {medsSaving ? "Deleting" : "Delete"}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setMedsDeleteConfirm(true)}
                  disabled={medsSaving}
                  className="text-sm font-medium text-rose-600 hover:text-rose-700 disabled:opacity-50"
                >
                  Delete entry
                </button>
              )}
            </div>
          ) : null}
        </div>
      </Modal>

      <Modal open={smartImportOpen} title="Smart schedule import" onClose={closeSmartImport}>
        <div className="grid gap-4">
          <Field label="Paste schedule">
            <textarea
              value={smartImportRaw}
              onChange={(e) => setSmartImportRaw(e.target.value)}
              className="min-h-[150px] w-full rounded-[18px] border border-slate-200 bg-white p-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
              placeholder="Thesis meeting every Tuesday 11-1pm room 103 between October 1 and December 12"
            />
          </Field>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={parseSmartImportInput}
              disabled={!smartImportRaw.trim() || smartImportSaving}
              className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              Parse schedule
            </button>
            {smartImportMessage ? (
              <div className="text-right text-xs text-slate-500">{smartImportMessage}</div>
            ) : null}
          </div>

          {smartImportProposals.length || smartImportRaw.trim() ? (
            <div className="flex flex-wrap items-center gap-2">
              {smartImportProposals.length ? (
                <button
                  type="button"
                  onClick={parseSmartImportInput}
                  disabled={!smartImportRaw.trim() || smartImportSaving}
                  className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Retry parse
                </button>
              ) : null}
              <button
                type="button"
                onClick={resetSmartImport}
                disabled={smartImportSaving}
                className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-50 disabled:opacity-50"
              >
                Start over
              </button>
            </div>
          ) : null}

          {smartImportProposals.length ? (
            <div className="grid max-h-[48vh] gap-3 overflow-y-auto pr-1">
              {smartImportProposals.map((proposal) => {
                const warnings = validateSmartImportProposal(proposal);
                const possibleDuplicate = smartImportDuplicateWarning(proposal, calendarEvents);
                return (
                  <div
                    key={proposal.id}
                    className={`rounded-2xl border p-3 ${
                      proposal.savedEventId
                        ? "border-green-100 bg-green-50/60"
                        : warnings.length
                          ? "border-amber-100 bg-amber-50/40"
                          : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <label className="flex min-w-0 items-center gap-2 text-sm font-medium text-slate-800">
                        <input
                          type="checkbox"
                          checked={proposal.include}
                          disabled={Boolean(proposal.savedEventId)}
                          onChange={(e) => updateSmartImportProposal(proposal.id, { include: e.target.checked })}
                          className="h-4 w-4 rounded border-slate-300"
                        />
                        <span className="truncate">{proposal.title || "Untitled event"}</span>
                      </label>
                      <div className="flex shrink-0 items-center gap-1">
                        {proposal.savedEventId ? (
                          <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-medium text-green-700">
                            Added
                          </span>
                        ) : null}
                        {possibleDuplicate && !proposal.savedEventId ? (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                            Possible duplicate
                          </span>
                        ) : null}
                        {warnings.length ? (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                            Needs review
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <Field label="Title">
                        <input
                          value={proposal.title}
                          onChange={(e) => updateSmartImportProposal(proposal.id, { title: e.target.value })}
                          className="h-9 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                        />
                      </Field>
                      <Field label="Type">
                        <select
                          value={proposal.eventType}
                          onChange={(e) =>
                            updateSmartImportProposal(proposal.id, {
                              eventType: e.target.value as CalendarEventType,
                              allDay:
                                (e.target.value === "travel" && !proposal.startTime) ||
                                e.target.value === "milestone" ||
                                proposal.allDay,
                            })
                          }
                          className="h-9 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                        >
                          {PLANNER_EVENT_TYPES.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                      <Field label="Recurrence">
                        <select
                          value={proposal.recurrence}
                          onChange={(e) =>
                            updateSmartImportProposal(proposal.id, {
                              recurrence: e.target.value as SmartImportRecurrence,
                            })
                          }
                          className="h-9 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                        >
                          <option value="none">One-off</option>
                          <option value="weekly">Weekly</option>
                        </select>
                      </Field>
                      <Field label={proposal.recurrence === "weekly" ? "Start date" : "Date"}>
                        <input
                          type="date"
                          value={proposal.date}
                          onChange={(e) =>
                            updateSmartImportProposal(proposal.id, {
                              date: e.target.value,
                              endDate: proposal.endDate < e.target.value ? e.target.value : proposal.endDate,
                              weekday:
                                proposal.recurrence === "weekly" && isValidISODate(e.target.value)
                                  ? isoWeekday(e.target.value)
                                  : proposal.weekday,
                            })
                          }
                          className="h-9 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                        />
                      </Field>
                      <Field label={proposal.recurrence === "weekly" || proposal.allDay ? "End date" : "End date"}>
                        <input
                          type="date"
                          value={proposal.endDate}
                          min={proposal.date}
                          onChange={(e) =>
                            updateSmartImportProposal(proposal.id, {
                              endDate: e.target.value < proposal.date ? proposal.date : e.target.value,
                            })
                          }
                          className="h-9 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                        />
                      </Field>
                    </div>

                    {proposal.recurrence === "weekly" ? (
                      <div className="mt-3 grid gap-3 sm:grid-cols-3">
                        <Field label="Weekday">
                          <select
                            value={proposal.weekday}
                            onChange={(e) => updateSmartImportProposal(proposal.id, { weekday: Number(e.target.value) })}
                            className="h-9 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                          >
                            {PLANNER_WEEKDAY_OPTIONS.map((option) => (
                              <option key={option.id} value={option.id}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </Field>
                      </div>
                    ) : null}

                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                      <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-600">
                        <input
                          type="checkbox"
                          checked={proposal.allDay}
                          onChange={(e) => updateSmartImportProposal(proposal.id, { allDay: e.target.checked })}
                          className="h-4 w-4 rounded border-slate-300"
                        />
                        All day
                      </label>
                      <Field label="Start time">
                        <input
                          type="time"
                          value={proposal.startTime}
                          disabled={proposal.allDay}
                          onChange={(e) => updateSmartImportProposal(proposal.id, { startTime: e.target.value })}
                          className="h-9 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200 disabled:bg-slate-50 disabled:text-slate-400"
                        />
                      </Field>
                      <Field label="End time">
                        <input
                          type="time"
                          value={proposal.endTime}
                          disabled={proposal.allDay}
                          onChange={(e) => updateSmartImportProposal(proposal.id, { endTime: e.target.value })}
                          className="h-9 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200 disabled:bg-slate-50 disabled:text-slate-400"
                        />
                      </Field>
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <Field label="Location">
                        <input
                          value={proposal.location}
                          onChange={(e) => updateSmartImportProposal(proposal.id, { location: e.target.value })}
                          className="h-9 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                        />
                      </Field>
                      <Field label="Notes">
                        <input
                          value={proposal.notes}
                          onChange={(e) => updateSmartImportProposal(proposal.id, { notes: e.target.value })}
                          className="h-9 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                        />
                      </Field>
                    </div>

                    {proposal.eventType === "travel" ? (
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <Field label="Origin">
                          <input
                            value={proposal.origin}
                            onChange={(e) => updateSmartImportProposal(proposal.id, { origin: e.target.value })}
                            className="h-9 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                          />
                        </Field>
                        <Field label="Destination">
                          <input
                            value={proposal.destination}
                            onChange={(e) => updateSmartImportProposal(proposal.id, { destination: e.target.value })}
                            className="h-9 w-full rounded-[14px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                          />
                        </Field>
                      </div>
                    ) : null}

                    <div className="mt-2 text-[11px] text-slate-400">
                      Source: {proposal.sourceText}
                    </div>
                    {warnings.length ? (
                      <div className="mt-2 text-xs text-amber-700">
                        {warnings.join(" · ")}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={closeSmartImport}
              disabled={smartImportSaving}
              className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Close
            </button>
            <button
              type="button"
              onClick={confirmSmartImport}
              disabled={
                smartImportSaving ||
                !smartImportProposals.some((proposal) => proposal.include && !proposal.savedEventId) ||
                smartImportProposals.some(
                  (proposal) =>
                    proposal.include &&
                    !proposal.savedEventId &&
                    validateSmartImportProposal(proposal).length > 0
                )
              }
              className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {smartImportSaving ? "Adding" : "Add selected events"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={googleCalendarManagerOpen}
        title="Google Calendar"
        onClose={() => {
          if (!googleCalendarSaving && !googleCalendarSyncing) setGoogleCalendarManagerOpen(false);
        }}
      >
        <div className="grid gap-3">
          <div className="rounded-2xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs text-slate-500">
            Connected{googleCalendarConnections[0]?.googleEmail ? ` as ${googleCalendarConnections[0].googleEmail}` : ""}.
            Choose which calendars Pineapple syncs, shows, and how they appear locally.
          </div>

          <div className="grid max-h-[46vh] gap-2 overflow-y-auto pr-1">
            {googleCalendars.length ? (
              googleCalendars.map((calendar) => (
                <div
                  key={calendar.id}
                  className="grid gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-slate-200"
                        style={{ backgroundColor: calendar.backgroundColor ?? "#94a3b8" }}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-slate-700">{calendar.summary}</span>
                        <span className="block text-[11px] text-slate-400">
                          {calendar.primary ? "Primary" : calendar.accessRole ?? "Calendar"}
                          {calendar.timezone ? ` · ${calendar.timezone}` : ""}
                        </span>
                      </span>
                    </span>
                    <label className="flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-slate-500">
                      Sync
                      <input
                        type="checkbox"
                        checked={calendar.selected}
                        disabled={googleCalendarSaving}
                        onChange={(e) => updateGoogleCalendarLocalSettings(calendar.id, { selected: e.target.checked })}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                    </label>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-[auto_1fr] sm:items-center">
                    <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                      Show
                      <input
                        type="checkbox"
                        checked={calendar.visibleInPlanner}
                        disabled={googleCalendarSaving || !calendar.selected}
                        onChange={(e) => updateGoogleCalendarLocalSettings(calendar.id, { visibleInPlanner: e.target.checked })}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                    </label>
                    <label className="grid gap-1 text-[11px] font-medium text-slate-500 sm:grid-cols-[auto_1fr] sm:items-center">
                      <span>Category</span>
                      <select
                        value={calendar.defaultCategory}
                        disabled={googleCalendarSaving || !calendar.selected}
                        onChange={(e) =>
                          updateGoogleCalendarLocalSettings(calendar.id, {
                            defaultCategory: e.target.value as CalendarEventType,
                          })
                        }
                        className="h-8 min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-xs text-slate-700 outline-none focus:ring-2 focus:ring-slate-200"
                      >
                        {PLANNER_EVENT_TYPES.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-slate-100 bg-white px-3 py-4 text-sm text-slate-500">
                No Google calendars discovered yet.
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => {
                window.location.assign("/api/google/auth/start");
              }}
              className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
            >
              Reconnect
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={refreshGoogleCalendarState}
                disabled={googleCalendarSaving || googleCalendarSyncing}
                className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Refresh
              </button>
              <button
                type="button"
                onClick={syncGoogleCalendarsNow}
                disabled={googleCalendarSyncing || !googleCalendars.some((calendar) => calendar.selected)}
                className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {googleCalendarSyncing ? "Syncing" : "Sync now"}
              </button>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(googleEventDetail)}
        title="Google Calendar event"
        onClose={() => setGoogleEventDetail(null)}
      >
        {googleEventDetail ? (
          <div className="grid gap-3">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs text-slate-500">
              Read-only from {googleEventDetail.calendarSummary}
            </div>
            <Field label="Pineapple category">
              <select
                value={googleEventDetail.categoryOverride ?? ""}
                disabled={googleCalendarSaving}
                onChange={(e) =>
                  updateGoogleEventLocalCategory(
                    googleEventDetail,
                    e.target.value ? (e.target.value as CalendarEventType) : null
                  )
                }
                className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
              >
                <option value="">
                  Calendar default ({plannerEventTypeLabel(googleEventDetail.calendarDefaultCategory)})
                </option>
                {PLANNER_EVENT_TYPES.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                <PlannerEventTypeIcon eventType={googleEventPlannerCategory(googleEventDetail)} />
                <span>Currently shown as {plannerEventTypeLabel(googleEventPlannerCategory(googleEventDetail))}</span>
              </div>
            </Field>
            <ReminderPreferenceControl
              sourceType="google_event"
              sourceId={googleEventDetail.id}
              kind={googleEventDetail.allDay ? "all_day_event" : "timed_event"}
              preference={reminderPreferences[reminderPreferenceKey("google_event", googleEventDetail.id)]}
              loading={reminderLoadingKeys.includes(reminderPreferenceKey("google_event", googleEventDetail.id))}
              saving={reminderSavingKey === reminderPreferenceKey("google_event", googleEventDetail.id)}
              error={reminderErrorByKey[reminderPreferenceKey("google_event", googleEventDetail.id)] ?? null}
              onSave={saveReminderPreferenceLocal}
              onReset={resetReminderPreferenceLocal}
            />
            <div>
              <div className="text-base font-semibold text-slate-900">{googleEventDetail.title}</div>
              <div className="mt-1 text-sm text-slate-500">
                {googleEventDetail.allDay
                  ? `${googleEventDetail.startDate}${googleEventDetail.endDate && googleEventDetail.endDate !== googleEventDetail.startDate ? ` - ${googleEventDetail.endDate}` : ""}`
                  : `${formatPlannerEventTime(googleEventDetail.startAt)}${googleEventDetail.endAt ? ` - ${formatPlannerEventTime(googleEventDetail.endAt)}` : ""}`}
              </div>
            </div>
            {googleEventDetail.location ? (
              <div className="text-sm text-slate-600">
                <span className="font-medium text-slate-700">Location:</span> {googleEventDetail.location}
              </div>
            ) : null}
            {googleEventDetail.description ? (
              <div className="max-h-40 overflow-y-auto rounded-2xl border border-slate-100 bg-white p-3 text-sm text-slate-600">
                {googleEventDetail.description}
              </div>
            ) : null}
            {googleEventDetail.htmlLink ? (
              <a
                href={googleEventDetail.htmlLink}
                target="_blank"
                rel="noreferrer"
                className="w-fit rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Open in Google Calendar
              </a>
            ) : null}
          </div>
        ) : null}
      </Modal>

      {/* Planner event modal */}
      <Modal
        open={plannerEventModalOpen}
        title={plannerEventDraft ? (plannerEventModalMode === "edit" ? "Edit event" : "New event") : "New event"}
        onClose={closePlannerEventModal}
      >
        {plannerEventDraft ? (
          <div className="grid gap-3">
            <div className="grid gap-2">
              <button
                type="button"
                onClick={() => setPlannerEventTypeChooserOpen((open) => !open)}
                className={`flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${plannerEventTone(
                  plannerEventDraft.eventType
                )}`}
              >
                <PlannerEventTypeIcon eventType={plannerEventDraft.eventType} />
                <span>{plannerEventTypeLabel(plannerEventDraft.eventType)}</span>
                <ChevronRight
                  className={`h-3.5 w-3.5 transition-transform ${plannerEventTypeChooserOpen ? "rotate-90" : ""}`}
                  aria-hidden="true"
                />
              </button>

              {plannerEventTypeChooserOpen ? (
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {plannerEventTypeOptionsForDraft(plannerEventDraft).map((option) => {
                    const selected = plannerEventDraft.eventType === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          setPlannerEventDraft(plannerDraftWithEventType(plannerEventDraft, option.id));
                          setPlannerEventTypeChooserOpen(false);
                        }}
                        className={`flex min-w-0 items-center gap-1.5 rounded-[14px] border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                          selected
                            ? plannerEventTone(option.id)
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <PlannerEventTypeIcon eventType={option.id} />
                        <span className="truncate">{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            <Field label="Title">
              <input
                value={plannerEventDraft.title}
                onChange={(e) => setPlannerEventDraft({ ...plannerEventDraft, title: e.target.value })}
                className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                placeholder="Event title"
              />
            </Field>

            {plannerEventError ? (
              <div className="rounded-2xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {plannerEventError}
              </div>
            ) : null}

            {plannerEventDraft.recurrenceParentId ? (
              <Field label="Apply changes to">
                <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1">
                  {[
                    { id: "this", label: "This event" },
                    { id: "future", label: "This and future" },
                    { id: "all", label: "All events" },
                  ].map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() =>
                        setPlannerEventDraft({
                          ...plannerEventDraft,
                          recurrenceApplyScope: option.id as PlannerEventDraft["recurrenceApplyScope"],
                        })
                      }
                      className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                        plannerEventDraft.recurrenceApplyScope === option.id
                          ? "bg-white text-slate-900 shadow-sm"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </Field>
            ) : null}

            <Field label="When">
              <div className="flex flex-wrap gap-1.5">
                {PLANNER_WHEN_OPTIONS.map((option) => {
                  const selected = plannerWhenChoiceFromDraft(plannerEventDraft) === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setPlannerEventDraft(plannerDraftWithWhenChoice(plannerEventDraft, option.id))}
                      disabled={plannerEventDraft.eventType === "milestone" && option.id !== "all_day"}
                      className={`rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        selected
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </Field>

            {plannerDraftShowsEndDate ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={plannerEventDraft.eventType === "travel" || plannerEventDraft.allDay ? "Start date" : "Date"}>
                  <input
                    type="date"
                    value={plannerEventDraft.date}
                    onChange={(e) => {
                      const date = e.target.value;
                      setPlannerEventDraft({
                        ...plannerEventDraft,
                        date,
                        endDate: plannerEventDraft.endDate < date ? date : plannerEventDraft.endDate,
                      });
                    }}
                    className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                  />
                </Field>
                <Field label="End date">
                  <input
                    type="date"
                    value={plannerEventDraft.endDate}
                    min={plannerEventDraft.date}
                    onChange={(e) =>
                      setPlannerEventDraft({
                        ...plannerEventDraft,
                        endDate: e.target.value < plannerEventDraft.date ? plannerEventDraft.date : e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                  />
                </Field>
              </div>
            ) : (
              <div className="grid gap-2">
                <Field label="Date">
                  <input
                    type="date"
                    value={plannerEventDraft.date}
                    onChange={(e) => {
                      const date = e.target.value;
                      setPlannerEventDraft({
                        ...plannerEventDraft,
                        date,
                        endDate: plannerEventDraft.endDate < date ? date : plannerEventDraft.endDate,
                        recurrenceStartDate:
                          plannerEventDraft.eventType === "class" && plannerEventDraft.repeat === "weekly"
                            ? date
                            : plannerEventDraft.recurrenceStartDate,
                        recurrenceEndDate:
                          plannerEventDraft.eventType === "class" &&
                          plannerEventDraft.repeat === "weekly" &&
                          plannerEventDraft.recurrenceEndDate < date
                            ? date
                            : plannerEventDraft.recurrenceEndDate,
                        recurrenceWeekday:
                          plannerEventDraft.eventType === "class" && isValidISODate(date)
                            ? isoWeekday(date)
                            : plannerEventDraft.recurrenceWeekday,
                      });
                    }}
                    className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                  />
                </Field>
                {(plannerEventDraft.eventType === "travel" ||
                  plannerEventDraft.allDay ||
                  plannerEventDraft.endDate > plannerEventDraft.date) &&
                plannerEventDraft.eventType !== "milestone" ? (
                  <button
                    type="button"
                    onClick={() => setPlannerEventDraft({ ...plannerEventDraft, endDate: addDaysISO(plannerEventDraft.date, 1) })}
                    className="w-fit rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50"
                  >
                    Add end date
                  </button>
                ) : null}
              </div>
            )}

            {plannerWhenChoiceFromDraft(plannerEventDraft) === "at_time" ? (
              <Field label={plannerEventDraft.eventType === "deadline" ? "Time" : "Time"}>
                <input
                  type="time"
                  value={plannerEventDraft.startTime}
                  onChange={(e) =>
                    setPlannerEventDraft({
                      ...plannerEventDraft,
                      startTime: e.target.value,
                      daypart: "",
                      allDay: false,
                    })
                  }
                  className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                />
              </Field>
            ) : null}

            {plannerWhenChoiceFromDraft(plannerEventDraft) === "time_range" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Start time">
                  <input
                    type="time"
                    value={plannerEventDraft.startTime}
                    onChange={(e) =>
                      setPlannerEventDraft({
                        ...plannerEventDraft,
                        startTime: e.target.value,
                        daypart: "",
                        allDay: false,
                      })
                    }
                    className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                  />
                </Field>
                <Field label="End time">
                  <input
                    type="time"
                    value={plannerEventDraft.endTime}
                    onChange={(e) =>
                      setPlannerEventDraft({
                        ...plannerEventDraft,
                        endTime: e.target.value,
                        daypart: "",
                        allDay: false,
                      })
                    }
                    className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                  />
                </Field>
              </div>
            ) : null}

            {plannerEventModalMode === "edit" ? (
              <ReminderPreferenceControl
                sourceType="calendar_event"
                sourceId={plannerEventDraft.recurrenceParentId ?? plannerEventDraft.id}
                kind={
                  plannerEventDraft.allDay || !plannerEventDraft.startTime
                    ? "all_day_event"
                    : "timed_event"
                }
                preference={
                  reminderPreferences[
                    reminderPreferenceKey(
                      "calendar_event",
                      plannerEventDraft.recurrenceParentId ?? plannerEventDraft.id
                    )
                  ]
                }
                loading={reminderLoadingKeys.includes(
                  reminderPreferenceKey(
                    "calendar_event",
                    plannerEventDraft.recurrenceParentId ?? plannerEventDraft.id
                  )
                )}
                saving={
                  reminderSavingKey ===
                  reminderPreferenceKey(
                    "calendar_event",
                    plannerEventDraft.recurrenceParentId ?? plannerEventDraft.id
                  )
                }
                error={
                  reminderErrorByKey[
                    reminderPreferenceKey(
                      "calendar_event",
                      plannerEventDraft.recurrenceParentId ?? plannerEventDraft.id
                    )
                  ] ?? null
                }
                onSave={saveReminderPreferenceLocal}
                onReset={resetReminderPreferenceLocal}
              />
            ) : null}

            {plannerEventDraft.eventType === "work" ? (
              <Field label="Tracker task">
                <select
                  value={plannerEventDraft.taskId}
                  onChange={(e) => setPlannerEventDraft({ ...plannerEventDraft, taskId: e.target.value })}
                  className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                >
                  <option value="">No linked task</option>
                  {plannerTaskOptions.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}

            {plannerEventDraft.eventType === "deadline" ? (
              <Field label="Linked task">
                <select
                  value={plannerEventDraft.taskId}
                  onChange={(e) => setPlannerEventDraft({ ...plannerEventDraft, taskId: e.target.value })}
                  className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                >
                  <option value="">No linked task</option>
                  {plannerTaskOptions.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}

            {plannerEventDraft.eventType === "meeting" ? (
              <Field label="Who">
                <input
                  value={plannerEventDraft.who}
                  onChange={(e) => setPlannerEventDraft({ ...plannerEventDraft, who: e.target.value })}
                  className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                />
              </Field>
            ) : null}

            {plannerEventDraft.eventType === "travel" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Origin">
                  <input
                    value={plannerEventDraft.origin}
                    onChange={(e) => setPlannerEventDraft({ ...plannerEventDraft, origin: e.target.value })}
                    className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                  />
                </Field>
                <Field label="Destination">
                  <input
                    value={plannerEventDraft.destination}
                    onChange={(e) => setPlannerEventDraft({ ...plannerEventDraft, destination: e.target.value })}
                    className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                  />
                </Field>
              </div>
            ) : null}

            {plannerEventDraft.eventType === "active" ? (
              <Field label="Intensity">
                <div className="flex flex-wrap gap-1.5">
                  {PLANNER_ACTIVE_INTENSITY_OPTIONS.map((option) => {
                    const selected = plannerEventDraft.activeIntensity === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() =>
                          setPlannerEventDraft({
                            ...plannerEventDraft,
                            activeIntensity: selected ? "" : option.id,
                          })
                        }
                        className={`rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          selected
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </Field>
            ) : null}

            <button
              type="button"
              onClick={() => setPlannerEventMoreDetailsOpen((open) => !open)}
              className="flex w-fit items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              More details {plannerEventMoreDetailsOpen ? "▲" : "▼"}
            </button>

            {plannerEventMoreDetailsOpen ? (
              <div className="grid gap-3 border-t border-slate-100 pt-3">
                {plannerEventDraft.eventType === "work" ? (
                  <Field label="Focus">
                    <input
                      value={plannerEventDraft.description}
                      onChange={(e) => setPlannerEventDraft({ ...plannerEventDraft, description: e.target.value })}
                      className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                      placeholder="Optional focus"
                    />
                  </Field>
                ) : null}

                {plannerEventDraft.eventType === "class" ? (
                  <div className="grid gap-3">
                    <Field label="Repeat">
                      <select
                        value={plannerEventDraft.repeat}
                        onChange={(e) => {
                          const repeat = e.target.value as PlannerEventDraft["repeat"];
                          setPlannerEventDraft({
                            ...plannerEventDraft,
                            repeat,
                            recurrenceWeekday: isoWeekday(plannerEventDraft.date),
                            recurrenceStartDate: plannerEventDraft.date,
                            recurrenceEndDate:
                              plannerEventDraft.recurrenceEndDate < plannerEventDraft.date
                                ? plannerEventDraft.date
                                : plannerEventDraft.recurrenceEndDate,
                          });
                        }}
                        className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                      >
                        <option value="none">Does not repeat</option>
                        <option value="weekly">Weekly</option>
                      </select>
                    </Field>

                    {plannerEventDraft.repeat === "weekly" ? (
                      <div className="grid gap-3 sm:grid-cols-3">
                        <Field label="Weekday">
                          <select
                            value={plannerEventDraft.recurrenceWeekday}
                            onChange={(e) =>
                              setPlannerEventDraft({
                                ...plannerEventDraft,
                                recurrenceWeekday: Number(e.target.value),
                              })
                            }
                            className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                          >
                            {PLANNER_WEEKDAY_OPTIONS.map((option) => (
                              <option key={option.id} value={option.id}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <Field label="Series start">
                          <input
                            type="date"
                            value={plannerEventDraft.recurrenceStartDate}
                            onChange={(e) => {
                              const recurrenceStartDate = e.target.value;
                              setPlannerEventDraft({
                                ...plannerEventDraft,
                                recurrenceStartDate,
                                recurrenceEndDate:
                                  plannerEventDraft.recurrenceEndDate < recurrenceStartDate
                                    ? recurrenceStartDate
                                    : plannerEventDraft.recurrenceEndDate,
                              });
                            }}
                            className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                          />
                        </Field>
                        <Field label="Series end">
                          <input
                            type="date"
                            value={plannerEventDraft.recurrenceEndDate}
                            min={plannerEventDraft.recurrenceStartDate}
                            onChange={(e) =>
                              setPlannerEventDraft({
                                ...plannerEventDraft,
                                recurrenceEndDate:
                                  e.target.value < plannerEventDraft.recurrenceStartDate
                                    ? plannerEventDraft.recurrenceStartDate
                                    : e.target.value,
                              })
                            }
                            className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                          />
                        </Field>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {plannerEventDraft.eventType === "class" ||
                plannerEventDraft.eventType === "meeting" ||
                plannerEventDraft.eventType === "personal" ||
                plannerEventDraft.eventType === "date" ||
                plannerEventDraft.eventType === "social" ||
                plannerEventDraft.eventType === "active" ||
                plannerEventDraft.eventType === "admin" ? (
                  <Field label="Location">
                    <input
                      value={plannerEventDraft.location}
                      onChange={(e) => setPlannerEventDraft({ ...plannerEventDraft, location: e.target.value })}
                      className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                    />
                  </Field>
                ) : null}

                {plannerEventDraft.eventType === "meeting" ? (
                  <Field label="Video link">
                    <input
                      value={plannerEventDraft.videoUrl}
                      onChange={(e) => setPlannerEventDraft({ ...plannerEventDraft, videoUrl: e.target.value })}
                      className="h-10 w-full rounded-[16px] border border-slate-200 bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                    />
                  </Field>
                ) : null}

                <Field label="Notes">
                  <textarea
                    value={plannerEventDraft.notes}
                    onChange={(e) => setPlannerEventDraft({ ...plannerEventDraft, notes: e.target.value })}
                    className="min-h-[72px] w-full rounded-[18px] border border-slate-200 bg-white p-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                  />
                </Field>
              </div>
            ) : null}

            <div className="flex items-center justify-between pt-2">
              {plannerEventModalMode === "edit" ? (
                <button
                  type="button"
                  onClick={
                    plannerEventDraft.recurrenceParentId
                      ? cancelPlannerRecurringOccurrence
                      : removePlannerEvent
                  }
                  disabled={plannerEventSaving}
                  className="rounded-full border border-slate-200 px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  {plannerEventDraft.recurrenceParentId ? "Cancel occurrence" : "Delete"}
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closePlannerEventModal}
                  disabled={plannerEventSaving}
                  className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={submitPlannerEvent}
                  disabled={plannerEventSaving}
                  className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {plannerEventSaving ? "Saving" : "Save"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* New Task modal */}
      <Modal
        open={newOpen}
        title="New task"
        ariaLabel="New task"
        keyboardSafe
        footer={<div className="flex items-center justify-end gap-2">
            <button
              className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              onClick={() => { if (!taskSubmitLock.current) setNewOpen(false); }}
            >
              Cancel
            </button>
            <button
              className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              onClick={submitNewTask}
              disabled={taskFormSaving}
            >
{taskFormSaving ? "Saving..." : taskFormError ? "Retry save" : "Save"}
            </button>
          </div>}
        onClose={() => { if (!taskSubmitLock.current) setNewOpen(false); }}
      >
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
          <TaskEditorFields task={{ commitment:effectiveNewCommitment, title:newTitle, courseId:newCourseId, status:newStatus, durationHrs:newEstimate, difficulty:optionalFiniteNumber(newDifficulty), priority:newPriority, due:newDue, deadlineMode:newDeadlineMode, visionHorizon:newVisionHorizon, activityType:newActivityType, notes:newNotes, checklist:newChecklist }} categories={activeCategories} logged={0} checklistReady={checklistReady} disabled={taskFormSaving} onChange={changes=>{
            if (changes.commitment) setNewCommitment(changes.commitment);
            if ('title' in changes) setNewTitle(changes.title ?? '');
            if ('courseId' in changes) setNewCourseId(changes.courseId!);
            if ('status' in changes) setNewStatus(changes.status!);
            if ('durationHrs' in changes) setNewEstimate(changes.durationHrs ?? null);
            if ('difficulty' in changes) setNewDifficulty(changes.difficulty == null ? '' : String(changes.difficulty));
            if ('priority' in changes) setNewPriority(changes.priority!);
            if ('due' in changes) setNewDue(changes.due ?? '');
            if ('deadlineMode' in changes) setNewDeadlineMode(changes.deadlineMode);
            if ('visionHorizon' in changes) setNewVisionHorizon(changes.visionHorizon ?? null);
            if ('activityType' in changes) setNewActivityType(changes.activityType);
            if ('notes' in changes) setNewNotes(changes.notes ?? '');
            if ('checklist' in changes) setNewChecklist(changes.checklist ?? []);
          }} />


          {taskFormError ? <div role="alert" className="text-xs text-rose-600">{taskFormError}</div> : null}
        </div>
      </Modal>

      {/* Category modal */}
      <Modal
        open={categoryModalOpen}
        title={editingCategory ? "Edit category" : "Add category"}
        onClose={() => {
          if (categorySaving) return;
          setCategoryModalOpen(false);
          resetCategoryDraft();
        }}
      >
        <div className="grid gap-3">
          <Field label="Category name">
            <input
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
              placeholder="e.g. Bloomberg Lab"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-200"
            />
          </Field>

          <Field label="Icon">
            <div className="grid grid-cols-7 gap-1 sm:grid-cols-10" role="group" aria-label="Category icon">
              {[...CATEGORY_ICON_OPTIONS, ...CATEGORY_LUCIDE_ICONS].map(({ value, label, Icon }) => (
                <button key={value} type="button" title={label} aria-label={label}
                  aria-pressed={categoryHeaderEmoji({ label: categoryName, emoji: categoryEmoji }) === value}
                  onClick={() => setCategoryEmoji(value)}
                  className="grid aspect-square min-h-9 place-items-center rounded-lg bg-slate-50 text-slate-700 hover:bg-slate-100 aria-pressed:bg-slate-900 aria-pressed:text-white">
                  <Icon className="h-4 w-4" aria-hidden />
                </button>
              ))}
            </div>
          </Field>

          <Field label="Colour">
            <div className="grid grid-cols-8 gap-1 sm:grid-cols-12" role="group" aria-label="Category colour">
              {[...CATEGORY_COLOURS.map(({ id, label }) => ({ id, label })), ...CATEGORY_HEX_SWATCHES.map((hex) => ({ id: hex, label: hex }))].map(({ id, label }) => {
                const appearance = categoryAppearance(id);
                const selected = !customCategoryColour && categoryColour === id;
                return (
                  <button key={id} type="button" aria-label={label} title={label} aria-pressed={selected}
                    onClick={() => { setCustomCategoryColour(false); setCategoryColour(id); }}
                    className="grid aspect-square min-w-0 place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-700">
                    <span className={`grid h-6 w-6 place-items-center rounded-full ${appearance.className} ${selected ? "ring-2 ring-slate-900 ring-offset-2" : ""}`} style={appearance.style}>
                      {selected ? <Check className="h-3.5 w-3.5" aria-hidden /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
            <button type="button" aria-pressed={customCategoryColour}
              onClick={() => {
                setCustomCategoryColour(true);
                if (!normalizeCategoryHex(categoryColour)) setCategoryColour("#35557F");
              }}
              className="w-fit rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-800 aria-pressed:bg-slate-900 aria-pressed:text-white">
              Custom HEX
            </button>
            {customCategoryColour ? <input aria-label="Custom HEX colour" placeholder="#35557F" value={categoryColour}
              maxLength={7} aria-invalid={!normalizeCategoryHex(categoryColour)}
              onChange={(event) => setCategoryColour(event.target.value)}
              className="h-10 w-full min-w-0 rounded-lg border border-slate-200 px-3 font-mono text-base" /> : null}
          </Field>

          {(() => {
            const preview = { label: categoryName || "Category", emoji: categoryEmoji };
            const Icon = categoryIcon(preview);
            const appearance = categoryAppearance(customCategoryColour ? normalizeCategoryHex(categoryColour) : categoryColour);
            return (
              <div aria-label="Category card preview" className={`flex min-h-[104px] w-full max-w-[190px] flex-col justify-between rounded-[18px] p-3 ${appearance.className}`} style={appearance.style}>
                <span className="flex items-start gap-2 text-[15px] font-semibold">
                  <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0" aria-hidden />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{categoryHeaderName(preview)}</span>
                </span>
                <span className="flex justify-between gap-2 text-[11px]"><span>0 tasks</span><span className="flex items-center gap-1"><Activity className="h-3.5 w-3.5" aria-hidden />0</span></span>
              </div>
            );
          })()}

          {loggerActionError ? <div role="alert" className="text-xs text-rose-600">{loggerActionError}</div> : null}
          <div className="flex items-center justify-between gap-2 pt-1">
            {editingCategory ? (
              <button
                type="button"
                className="rounded-full border border-slate-200 px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={categorySaving}
                onClick={() => archiveCategory(editingCategory)}
              >
                Archive
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={categorySaving}
                onClick={() => {
                  setCategoryModalOpen(false);
                  resetCategoryDraft();
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                disabled={!categoryName.trim() || categorySaving || (customCategoryColour && !normalizeCategoryHex(categoryColour))}
                onClick={submitCategory}
              >
                {editingCategory ? "Save" : "Add"}
              </button>
            </div>
          </div>
        </div>
      </Modal>

      <Modal open={Boolean(attentionActionTask)} title="Task actions" ariaLabel="Task actions" compact hideHeader
        onClose={() => { if (!attentionDeferralSavingId) setAttentionActionTaskId(null); }}>
        {attentionActionTask ? (
          <div className="grid min-w-0 gap-3">
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
              {attentionActionCategory ? <CategoryIdentity category={attentionActionCategory} iconOnly /> : <Shapes className="h-5 w-5" aria-hidden />}
              <h2 className="min-w-0 text-sm font-semibold text-slate-950 [overflow-wrap:anywhere]">{attentionActionTask.title}</h2>
              <button type="button" aria-label="Close task actions" disabled={Boolean(attentionDeferralSavingId)}
                className="grid h-9 w-9 place-items-center rounded-full text-slate-600 hover:bg-slate-100"
                onClick={() => setAttentionActionTaskId(null)}><X className="h-4 w-4" aria-hidden /></button>
            </div>
            {[
              { label: "Edit task", Icon: SquarePen, action: () => openEdit(attentionActionTask) },
              { label: "Mark as completed", Icon: CircleCheck, action: () => completeTask(attentionActionTask.id) },
              { label: "Log time", Icon: Clock3, action: () => openLogTime(attentionActionTask.id) },
              { label: "Defer task", Icon: Pause, action: null },
            ].map(({ label, Icon, action }) => (
              <button key={label} type="button" disabled={Boolean(attentionDeferralSavingId) || (!action && !tasksLoaded)}
                className="flex min-h-10 items-center gap-2 rounded-full bg-slate-100 px-3 text-left text-sm font-medium text-slate-800 hover:bg-slate-200 disabled:opacity-50"
                onClick={() => {
                  if (!action) { void changeAttentionDeferral(attentionActionTask.id, true); return; }
                  setAttentionActionTaskId(null);
                  action();
                }}><Icon className="h-4 w-4 shrink-0" aria-hidden />{label}</button>
            ))}
            {attentionDeferralError ? <p role="alert" className="text-xs text-rose-700">{attentionDeferralError}</p> : null}
          </div>
        ) : null}
      </Modal>

      {/* Log Time modal */}
      <Modal open={logOpen} title={logModalTitle} ariaLabel="Logger entry" keyboardSafe onClose={() => {
        if (logSubmitLock.current || loggerTaskSaveLock.current) return;
        pendingLogId.current = null; pendingLogNow.current = null; pendingLoggerTask.current = null;
        setEditingLogId(null); setEditingLogSnapshot(null); setPlannerLogSourceEventId(null); setLogOpen(false);
      }}>
        <div className="grid min-w-0 gap-4">
          <LoggerTaskSelector key={editingLogId ?? "new-log"} tasks={logTaskOptions} categories={categories} taskId={logTaskId} onChange={setLogTaskId} disabled={logSaving || loggerTaskSaving} customReady={loggerOnlyReady} onCreate={addLoggerTask} />
          {editingTimeLog && !loggerTaskById[editingTimeLog.taskId] ? <p className="text-xs text-slate-400">Unlinked / archived task</p> : null}

          {logTaskId && !editingTimeLog && !plannerLogSourceEventId ? (
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Logging method">
              <button type="button" disabled={logSaving || loggerTaskSaving} onClick={() => void startOpenTimeLog(true)} className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-slate-900 px-1 text-xs font-medium text-white disabled:opacity-40"><Zap className="h-4 w-4" aria-hidden />Log now</button>
              <button type="button" aria-pressed={logEntryMethod === "open"} disabled={logSaving || loggerTaskSaving} onClick={() => { setLogEntryMethod("open"); setLoggerActionError(null); if (!logStartTime) { const now = new Date(); setLogDate(localDateISO(now)); setLogStartTime(localTimeInput(now)); } }} className={logEntryMethod === "open" ? "flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-cyan-100 px-1 text-xs font-medium text-cyan-900" : "flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-slate-50 px-1 text-xs font-medium text-slate-600"}><Clock3 className="h-4 w-4" aria-hidden />Log time</button>
              <button type="button" aria-pressed={logEntryMethod === "completed"} disabled={logSaving || loggerTaskSaving} onClick={() => { setLogEntryMethod("completed"); setLoggerActionError(null); if (!logStartTime) { const now = new Date(); setLogDate(localDateISO(now)); setLogEndDate(localDateISO(now)); setLogStartTime(localTimeInput(now)); } }} className={logEntryMethod === "completed" ? "flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-cyan-100 px-1 text-xs font-medium text-cyan-900" : "flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl bg-slate-50 px-1 text-xs font-medium text-slate-600"}><CircleCheck className="h-4 w-4" aria-hidden />Log completed</button>
            </div>
          ) : null}

          {logEntryMethod !== "choose" || editingTimeLog || plannerLogSourceEventId ? <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Start date"><input aria-label="Start date" type="date" value={logDate} disabled={logSaving} onChange={event => { setLogDate(event.target.value); if (!logEndDate || logEndDate < event.target.value) setLogEndDate(event.target.value); }} className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-sm" /></Field>
              <Field label="Start time"><input aria-label="Start time" type="time" value={logStartTime} disabled={logSaving} onChange={event => setLogStartTime(event.target.value)} className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-sm" /></Field>
            </div>
            {logEntryMethod === "completed" || editingTimeLog || plannerLogSourceEventId ? <div className="grid grid-cols-2 gap-3">
              <Field label="End date"><input aria-label="End date" type="date" min={logDate || undefined} value={logEndDate} disabled={logSaving} onChange={event => setLogEndDate(event.target.value)} className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-sm" /></Field>
              <Field label="End time"><input aria-label="End time" type="time" value={logEndTime} disabled={logSaving} onChange={event => setLogEndTime(event.target.value)} className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-sm" /></Field>
            </div> : null}
            {calculatedLogHours !== null && (logEntryMethod === "completed" || Boolean(editingTimeLog)) ? <div className="text-xs tabular-nums text-slate-500">Working time · {formatLoggedTime(calculatedLogHours)}</div> : null}
            {editingTimeLog && isClosedTimeLog(editingTimeLog) && exactTimeLogDuration(editingTimeLog) === null ? <div className="text-xs tabular-nums text-slate-500">Recorded working time · {formatLoggedTime(editingTimeLog.hours ?? 0)}</div> : null}
          </> : null}

          {loggerActionError ? <div role="alert" className="text-xs text-rose-600">{loggerActionError}</div> : null}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            {editingLogId ? <button type="button" onClick={() => deleteTimeLog(editingLogId)} disabled={logSaving || deletingTimeLogId === editingLogId} className="rounded-full px-3 py-2 text-xs text-red-600">Delete</button> : <span />}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" disabled={logSaving || loggerTaskSaving} onClick={() => {
                pendingLogId.current = null; pendingLogNow.current = null; pendingLoggerTask.current = null;
                setEditingLogId(null); setEditingLogSnapshot(null); setPlannerLogSourceEventId(null); setLogOpen(false);
              }} className="min-h-10 rounded-full border border-slate-200 px-4 text-sm text-slate-600">Cancel</button>
              {editingTimeLog && isOpenTimeLog(editingTimeLog) ? <button type="button" disabled={logSaving || !logTaskId || !isTimeLogISODate(logDate) || timeLogTimeToMinutes(logStartTime) === null || Boolean(logEndTime)} onClick={() => void startOpenTimeLog()} className="min-h-10 rounded-full bg-cyan-50 px-4 text-xs font-medium text-cyan-800">Save open session</button> : null}
              {(logEntryMethod !== "choose" || editingTimeLog || plannerLogSourceEventId) ? <button type="button" disabled={logSaving || loggerTaskSaving || (!logTaskId && !editingTimeLog) || (
                logEntryMethod === "open" && !editingTimeLog ? !isTimeLogISODate(logDate) || timeLogTimeToMinutes(logStartTime) === null :
                calculatedLogHours === null && !isUnchangedLegacyLog(editingTimeLog, logDate, logStartTime, logEndDate, logEndTime)
              )} onClick={() => { if (logEntryMethod === "open" && !editingTimeLog && !plannerLogSourceEventId) void startOpenTimeLog(); else void submitTimeLog(); }} className="min-h-10 rounded-full bg-slate-900 px-4 text-sm font-medium text-white disabled:opacity-40">{logSaving ? "Saving…" : editingTimeLog && isOpenTimeLog(editingTimeLog) ? "Close session" : editingTimeLog ? "Save" : "Confirm"}</button> : null}
            </div>
          </div>
        </div>
      </Modal>
      {/* Edit modal */}
      <Modal
        open={editOpen}
        title="Edit task"
        ariaLabel="Edit task"
        keyboardSafe
        footer={draft ? <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                aria-label={editingPlannerTaskDeadline ? "Remove deadline" : "Delete task"}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-rose-700 hover:bg-rose-50"
                onClick={() => {
                  if (editingPlannerTaskDeadline) removeTaskDeadline(draft.id);
                  else {
                    deleteTask(draft.id);
                    closeTaskEdit();
                  }
                }}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>

              <div className="flex items-center gap-2">
                <button
                  className="rounded-full border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  onClick={closeTaskEdit}
                >
                  Cancel
                </button>

                <button
                  className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                  onClick={() => {
                    if (!draft.title.trim()) return;
                    saveEdit({ ...draft, title: draft.title.trim() });
                  }}
                  disabled={taskFormSaving}
                >
                  {taskFormSaving ? "Saving..." : taskFormError ? "Retry save" : "Save"}
                </button>
              </div>
            </div> : undefined}
        onClose={closeTaskEdit}
      >
        {!draft ? null : (
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
            <TaskEditorFields task={draft} categories={categories.filter(c=>!c.archived||c.id===draft.courseId)} logged={loggedHoursByTask[draft.id] ?? 0} checklistReady={checklistReady} disabled={taskFormSaving} onChange={changes=>setDraft(changes.status ? applyTaskStatus({...draft,...changes},changes.status) : {...draft,...changes})} />


            {taskFormError ? <div role="alert" className="text-xs text-rose-600">{taskFormError}</div> : null}
          </div>
        )}
      </Modal>
    </div>
  );
}
