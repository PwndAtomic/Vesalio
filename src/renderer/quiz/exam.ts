// The rules of a practical exam (point 16 of the plan). An exam is a quiz run with stricter rules (see quiz/QuizRun.tsx and quiz/session.ts):
// every station highlights one structure on the model and asks for its name, one try, a time limit, no hints, no sound or colour that tells right from wrong, and the result only at the end.
export interface ExamConfig { title: string; secondsPerStation: number; passPct: number; count: number }
export const defaultExam = (title = ''): ExamConfig => ({ title, secondsPerStation: 45, passPct: 55, count: 20 });
