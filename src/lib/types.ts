export type Source = "canvas" | "classroom" | "aeries" | "ical" | "manual";

export const SOURCE_LABELS: Record<Source, string> = {
  canvas: "Canvas",
  classroom: "Google Classroom",
  aeries: "Aeries",
  ical: "Calendar feed",
  manual: "Manual",
};

export interface Course {
  id: string;
  source: Source;
  name: string;
  teacher?: string;
  percent?: number;
  letter?: string;
  /** True when the grade was estimated by SchoolHub rather than reported by the school system. */
  estimated?: boolean;
  url?: string;
}

export type AssignmentStatus = "missing" | "late" | "submitted" | "graded" | "upcoming";

export interface Assignment {
  id: string;
  source: Source;
  courseName: string;
  title: string;
  due?: string; // ISO date string
  status: AssignmentStatus;
  score?: number;
  pointsPossible?: number;
  url?: string;
}

export interface SchoolEmail {
  id: string;
  from: string;
  subject: string;
  snippet: string;
  date?: string;
  url: string;
}

export interface ProviderResult {
  courses: Course[];
  assignments: Assignment[];
}

export interface DashboardData {
  user: { name?: string; email: string; picture?: string };
  courses: Course[];
  assignments: Assignment[];
  emails: SchoolEmail[];
  errors: { source: string; message: string }[];
  connected: string[];
}
