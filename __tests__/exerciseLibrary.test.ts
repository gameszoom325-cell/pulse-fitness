import { describe, expect, it } from 'vitest';
import { EXERCISE_CATEGORIES, MUSCLE_GROUPS } from '../src/config/constants';
import { BUILT_IN_EXERCISES } from '../src/data/exerciseLibrary';

describe('Exercise Library coverage', () => {
  it('covers every required muscle group', () => {
    const groups = new Set(BUILT_IN_EXERCISES.map((e) => e.muscleGroup));
    for (const required of MUSCLE_GROUPS) {
      expect(groups.has(required), `Missing muscle group: ${required}`).toBe(true);
    }
  });

  it('covers every required exercise category', () => {
    const categories = new Set(BUILT_IN_EXERCISES.map((e) => e.category));
    for (const required of EXERCISE_CATEGORIES) {
      expect(categories.has(required), `Missing category: ${required}`).toBe(true);
    }
  });

  it('has unique IDs and complete metadata for every exercise', () => {
    const ids = new Set<string>();
    for (const ex of BUILT_IN_EXERCISES) {
      expect(ids.has(ex.id), `Duplicate ID: ${ex.id}`).toBe(false);
      ids.add(ex.id);
      expect(ex.name.trim().length).toBeGreaterThan(2);
      expect(ex.instructions.trim().length).toBeGreaterThan(20);
      expect(ex.defaultSets).toBeGreaterThanOrEqual(1);
      expect(ex.metValue).toBeGreaterThan(0);
    }
  });
});
