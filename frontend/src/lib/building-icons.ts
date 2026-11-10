import {
  AtomIcon,
  BookOpenIcon,
  BriefcaseIcon,
  Building2Icon,
  CogIcon,
  CoffeeIcon,
  DumbbellIcon,
  FlaskConicalIcon,
  GraduationCapIcon,
  HeartPulseIcon,
  MountainIcon,
  PaletteIcon,
  ScaleIcon,
  WheatIcon,
  type LucideIcon,
} from 'lucide-react'

/** Building icons keyed by the stable codes in the buildings seed data. */
export const BUILDING_ICONS_BY_CODE: Record<string, LucideIcon> = {
  ARTS: PaletteIcon,
  THORV: FlaskConicalIcon,
  ENGR: CogIcon,
  MURRAY: BookOpenIcon,
  RIEL: CoffeeIcon,
  EDUC: GraduationCapIcon,
  AGRIC: WheatIcon,
  PHYS: AtomIcon,
  HLTH: HeartPulseIcon,
  GEOL: MountainIcon,
  PAC: DumbbellIcon,
  LAW: ScaleIcon,
  ESB: BriefcaseIcon,
}

export { Building2Icon }
