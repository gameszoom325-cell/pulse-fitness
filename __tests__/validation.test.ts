import { describe, expect, it } from 'vitest';
import {
  validateEmail,
  validateExerciseInput,
  validatePassword,
  validateProfileInput,
  validateReminderInput,
  validateRoutineInput,
} from '../src/utils/validation';

describe('Validation rules', () => {
  it('validates email format', () => {
    expect(validateEmail('')).not.toBeNull();
    expect(validateEmail('not-an-email')).not.toBeNull();
    expect(validateEmail('athlete@pulse.app')).toBeNull();
  });

  it('validates password strength', () => {
    expect(validatePassword('short')).not.toBeNull();
    expect(validatePassword('strongpass123')).toBeNull();
  });

  it('validates profile bounds', () => {
    expect(validateProfileInput({ age: '10' })).not.toBeNull();
    expect(validateProfileInput({ heightCm: '400' })).not.toBeNull();
    expect(validateProfileInput({ weightKg: '5' })).not.toBeNull();
    expect(validateProfileInput({ dailyStepGoal: '100' })).not.toBeNull();
    expect(
      validateProfileInput({
        displayName: 'Alex',
        age: '28',
        heightCm: '175',
        weightKg: '72',
        dailyStepGoal: '10000',
      })
    ).toBeNull();
  });

  it('validates custom exercise, routine, and reminder inputs', () => {
    expect(validateExerciseInput({ name: '', defaultSets: 3, defaultReps: 10, defaultRestSec: 60 })).not.toBeNull();
    expect(validateExerciseInput({ name: 'Squat', defaultSets: 3, defaultReps: 10, defaultRestSec: 60 })).toBeNull();

    expect(validateRoutineInput('', 2)).not.toBeNull();
    expect(validateRoutineInput('Leg Day', 0)).not.toBeNull();
    expect(validateRoutineInput('Leg Day', 3)).toBeNull();

    expect(validateReminderInput({ title: 'Run', hour: 25, minute: 0, daysOfWeek: [1] })).not.toBeNull();
    expect(validateReminderInput({ title: 'Run', hour: 7, minute: 30, daysOfWeek: [] })).not.toBeNull();
    expect(validateReminderInput({ title: 'Run', hour: 7, minute: 30, daysOfWeek: [1, 3, 5] })).toBeNull();
  });
});
