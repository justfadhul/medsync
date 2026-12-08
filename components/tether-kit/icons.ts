import {
  ActivityIcon,
  BabyIcon,
  BedDoubleIcon,
  CalendarIcon,
  ClipboardListIcon,
  ClockIcon,
  DropletsIcon,
  FileTextIcon,
  FlagIcon,
  FlaskConicalIcon,
  FootprintsIcon,
  HeartPulseIcon,
  LockIcon,
  PenLineIcon,
  PillIcon,
  ShieldAlertIcon,
  StethoscopeIcon,
  SyringeIcon,
  TriangleAlertIcon,
  UserIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react";

/**
 * One icon per meaning, everywhere (rulebook section 1, idea 5). A screen that needs "allergy" takes `IC.allergy`;
 * it does not choose its own. An icon never stands for two things.
 */
export const IC = {
  allergy: TriangleAlertIcon,
  bed: BedDoubleIcon,
  date: CalendarIcon,
  dose: SyringeIcon,
  flag: FlagIcon,
  fluid: DropletsIcon,
  isolation: ShieldAlertIcon,
  falls: FootprintsIcon,
  pregnancy: BabyIcon,
  medicine: PillIcon,
  note: FileTextIcon,
  order: ClipboardListIcon,
  patient: UserIcon,
  payment: WalletIcon,
  restricted: LockIcon,
  result: FlaskConicalIcon,
  resus: HeartPulseIcon,
  signature: PenLineIcon,
  staff: UsersIcon,
  time: ClockIcon,
  visit: StethoscopeIcon,
  vitals: ActivityIcon,
} as const;
export type IconMeaning = keyof typeof IC;
