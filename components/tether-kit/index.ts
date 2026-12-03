/**
 * The Tether kit: one component library for every Tether surface (docs/tether-kit/gate-a-proposal.md), built
 * one set at a time. Set 1: buttons, tags, surfaces; Set 1.1: the state system and pressable cards. Set 2: typing.
 * Set 3: choosing. Set 4: interrupting. Set 5: menus and lookups. Set 6: date and time.
 * Set 7: data. Set 8: Tether's own (Note, EmptyState, Skeleton, SectionHead, TextLink, IconMark; Ticket, Steps; IdCard, Receipt, PlanCard; PatientBand; care mode; danger interrupts; readings; booking; symptom pickers). Set 9: Tier 4, the ward plan and bed board; prescribing; the triage desk.
 * Wrap a surface in `KitRoot` (or give its root `data-pw` and `data-density`) and build only from these parts.
 */
export { KitRoot, useDensity } from "./root";
export { ICON, type Density } from "./core";
export {
  Button,
  ButtonLink,
  IconButton,
  buttonClass,
  type ButtonTone,
  type ButtonSize,
} from "./button";
export { Tag, StatusTag, type TagTone, type StatusTone, type Area } from "./tag";
export { Card, Band } from "./surface";
export { CardLink, CardButton } from "./card-action";
export { Field, Input, Textarea, NumberInput } from "./field";
export { UNITS, convertUnit, isExactConversion, type UnitOption } from "./units";
export { RichTextarea, RICH_COLOURS, type RichTool } from "./rich-text";
export {
  Select,
  Segments,
  RadioCards,
  Checkbox,
  CheckboxGroup,
  Switch,
  ChipGroup,
  Tabs,
  type Option,
} from "./choose";
export { Dialog, DangerDialog, Sheet, CloseButton, ToastProvider, useToast } from "./interrupt";
export {
  Combobox,
  Menu,
  Popover,
  Tooltip,
  TooltipProvider,
  CodeField,
  PhoneField,
  COUNTRIES,
  phoneDigits,
  groupPhone,
  type LookupOption,
  type MenuEntry,
  type CountryId,
} from "./lookup";
export {
  Calendar,
  DateField,
  MemorableDate,
  TimeSlots,
  WeeklyHours,
  checkHours,
  timesBetween,
  DAYS,
  type DayId,
  type HoursRange,
  type WeekHours,
  checkDate,
  slotLabel,
  shortDate,
  longDate,
  monthGrid,
  addDays,
  addMonths,
  isoOf,
  today,
  type ISODate,
  type QuickPick,
  type Slot,
} from "./dates";
export {
  Table,
  Avatar,
  Pager,
  StatCard,
  StatStrip,
  StatLine,
  TileGrid,
  compactNumber,
  trendTone,
  type Column,
  type Better,
  type StatItem,
  type TileItem,
  type TileSummary,
} from "./data";
export {
  Note,
  EmptyState,
  Skeleton,
  Loading,
  SectionHead,
  TextLink,
  IconMark,
  Ticket,
  TicketLine,
  Steps,
  spokenCode,
  IdCard,
  Receipt,
  PlanCard,
  PatientBand,
  type PatientBandProps,
  type PatientName,
  type CardMaterial,
  type IdCardRow,
  type TicketProps,
  type Step,
  type NoteTone,
  type EmptyKind,
  type IconMarkTone,
} from "./own";
export {
  ProgressRing,
  TodayCard,
  DayStrip,
  CarePlan,
  WeekTrack,
  MoodFace,
  MoodPicker,
  PlateGuide,
  type StripDay,
  type CareKind,
  type CareItem,
  type TrackDay,
  type Mood,
} from "./care";
export {
  DangerReading,
  SignsCheck,
  CareCard,
  HelpActions,
  SelfCareStep,
  RecheckTimer,
  CalmPanel,
  type CareLevel,
  type HelpAction,
} from "./danger";
export {
  Sparkline,
  ReadingTile,
  ReadingChart,
  ReadingCheck,
  SugarDiary,
  VitalInput,
  type VitalPart,
  type Judgement,
} from "./readings";
export {
  FlowHeader,
  WhoPicker,
  PathCard,
  PlaceCard,
  ReviewList,
  ActionBar,
  BookedHeader,
} from "./book";
export {
  SignTiles,
  AreaGrid,
  SymptomList,
  SymptomRow,
  FollowUp,
  ChosenTray,
  type SignTile,
  type SymptomArea,
} from "./symptom";
export {
  WardPlan,
  BedGrid,
  BedLegend,
  BedSwatch,
  OccupancyBar,
  NeedFinder,
  BedPanel,
  type BedWords,
  type BedTile,
} from "./ward";
export {
  RxFacts,
  DrugList,
  RegimenPick,
  ChangedFrom,
  WillRead,
  RxCheck,
  CheckRest,
  RxLine,
  RateReadout,
  type RxFact,
  type DrugItem,
  type RegimenOption,
} from "./rx";
export {
  LevelTag,
  TriageStep,
  ThreatCheck,
  VitalVerdict,
  TriageOutcome,
  LevelPick,
  TriageQueue,
  NextUp,
  TriagePerson,
  BpClass,
  GcsInput,
  LevelWhy,
  SendSplit,
  IndicatorTiles,
  type Indicator,
  type BpTone,
  type GcsPart,
  type PersonFact,
  type Level,
  type VitalTone,
  type QueuePerson,
} from "./triage";
