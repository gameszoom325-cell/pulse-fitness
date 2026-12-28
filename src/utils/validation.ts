const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Email address is required.';
  if (!EMAIL_REGEX.test(trimmed)) return 'Please enter a valid email address.';
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Password is required.';
  if (password.length < 8) return 'Password must be at least 8 characters.';
  return null;
}

export function validateProfileInput(input: {
  displayName?: string;
  age?: string;
  heightCm?: string;
  weightKg?: string;
  dailyStepGoal?: string;
}): string | null {
  if (input.displayName !== undefined && input.displayName.trim().length > 60) {
    return 'Display name must be 60 characters or fewer.';
  }
  if (input.age !== undefined && input.age.trim() !== '') {
    const n = Number(input.age);
    if (!Number.isFinite(n) || n < 13 || n > 120) {
      return 'Age must be between 13 and 120.';
    }
  }
  if (input.heightCm !== undefined && input.heightCm.trim() !== '') {
    const n = Number(input.heightCm);
    if (!Number.isFinite(n) || n < 50 || n > 280) {
      return 'Height must be between 50 cm and 280 cm.';
    }
  }
  if (input.weightKg !== undefined && input.weightKg.trim() !== '') {
    const n = Number(input.weightKg);
    if (!Number.isFinite(n) || n < 20 || n > 400) {
      return 'Weight must be between 20 kg and 400 kg.';
    }
  }
  if (input.dailyStepGoal !== undefined && input.dailyStepGoal.trim() !== '') {
    const n = Number(input.dailyStepGoal);
    if (!Number.isFinite(n) || n < 500 || n > 100000) {
      return 'Daily step goal must be between 500 and 100,000.';
    }
  }
  return null;
}

export function validateExerciseInput(input: {
  name: string;
  defaultSets: number;
  defaultReps: number;
  defaultRestSec: number;
}): string | null {
  if (!input.name.trim()) return 'Exercise name is required.';
  if (input.name.trim().length > 80) return 'Exercise name is too long.';
  if (!Number.isFinite(input.defaultSets) || input.defaultSets < 1 || input.defaultSets > 30) {
    return 'Sets must be between 1 and 30.';
  }
  if (!Number.isFinite(input.defaultReps) || input.defaultReps < 0 || input.defaultReps > 500) {
    return 'Reps must be between 0 and 500.';
  }
  if (!Number.isFinite(input.defaultRestSec) || input.defaultRestSec < 0 || input.defaultRestSec > 600) {
    return 'Rest time must be between 0 and 600 seconds.';
  }
  return null;
}

export function validateRoutineInput(name: string, exerciseCount: number): string | null {
  if (!name.trim()) return 'Routine name is required.';
  if (exerciseCount < 1) return 'Add at least one exercise to your routine.';
  return null;
}

export function validateReminderInput(input: {
  title: string;
  hour: number;
  minute: number;
  daysOfWeek: number[];
}): string | null {
  if (!input.title.trim()) return 'Reminder title is required.';
  if (input.hour < 0 || input.hour > 23) return 'Hour must be between 0 and 23.';
  if (input.minute < 0 || input.minute > 59) return 'Minute must be between 0 and 59.';
  if (input.daysOfWeek.length === 0) return 'Select at least one day.';
  return null;
}
