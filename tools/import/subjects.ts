import type { Branch } from './schema';

export interface SubjectDef { id: string; name: string; short: string; branch: Branch; law?: string; accent: string; icon: string }

// Order = order on the home screen.
export const SUBJECTS: SubjectDef[] = [
  { id: 'ithbat', name: 'قانون الإثبات', short: 'الإثبات', branch: 'الإجراءات', law: 'القانون رقم 107 لسنة 1979', accent: '#6EE7B7', icon: 'scales' },
  { id: 'murafaat', name: 'قانون المرافعات المدنية', short: 'المرافعات', branch: 'الإجراءات', law: 'القانون رقم 83 لسنة 1969', accent: '#F9A8B4', icon: 'doc' },
  { id: 'usul', name: 'أصول المحاكمات الجزائية', short: 'الأصول الجزائية', branch: 'الإجراءات', law: 'القانون رقم 23 لسنة 1971', accent: '#93C5FD', icon: 'search' },
  { id: 'qada', name: 'القضاء الإداري', short: 'القضاء الإداري', branch: 'القانون العام', accent: '#5EEAD4', icon: 'columns' },
  { id: 'umada', name: 'القضاء الإداري — منهج لجنة العمداء', short: 'الإداري — العمداء', branch: 'القانون العام', accent: '#E9C46A', icon: 'columns' },
  { id: 'sharikat', name: 'قانون الشركات التجارية', short: 'الشركات', branch: 'القانون الخاص', law: 'القانون رقم 21 لسنة 1997', accent: '#FCD34D', icon: 'brief' },
  { id: 'muhamat', name: 'قانون المحاماة العراقي', short: 'المحاماة', branch: 'المهنة', law: 'القانون رقم 173 لسنة 1965', accent: '#7DD3FC', icon: 'shield' },
  { id: 'dawli', name: 'القانون الدولي العام', short: 'الدولي العام', branch: 'القانون العام', accent: '#A5B4FC', icon: 'globe' },
  { id: 'mahkama', name: 'المحكمة الافتراضية', short: 'المحكمة الافتراضية', branch: 'الإجراءات', accent: '#C4B5FD', icon: 'gavel' },
  { id: 'bahth', name: 'أصول البحث القانوني', short: 'أصول البحث', branch: 'المهنة', accent: '#BEF264', icon: 'book' },
  { id: 'uqubat', name: 'قانون العقوبات — القسم الخاص', short: 'العقوبات الخاص', branch: 'القانون العام', law: 'القانون رقم 111 لسنة 1969', accent: '#FCA5A5', icon: 'lock' },
  { id: 'uqud', name: 'العقود المسماة', short: 'العقود المسماة', branch: 'القانون الخاص', accent: '#E2E8F0', icon: 'pen' },
  { id: 'mawarith', name: 'المواريث', short: 'المواريث', branch: 'القانون الخاص', accent: '#FDBA74', icon: 'tree' },
];
