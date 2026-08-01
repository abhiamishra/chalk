// Starter strength template — offered in the setup wizard as a *starting
// point* the user can then edit (§7, §11). weekday follows JS Date#getDay():
// 0 = Sunday ... 6 = Saturday.

export type SeedExercise = {
  name: string;
  targetSets: number;
  targetReps: number;
  targetWeight?: number;
};

export type SeedDay = {
  weekday: number;
  name: string;
  isRest: boolean;
  exercises: SeedExercise[];
};

export const starterPreset: SeedDay[] = [
  { weekday: 0, name: "Rest", isRest: true, exercises: [] },
  {
    weekday: 1,
    name: "Push",
    isRest: false,
    exercises: [
      { name: "Bench press", targetSets: 4, targetReps: 8 },
      { name: "Overhead press", targetSets: 3, targetReps: 10 },
      { name: "Triceps pushdown", targetSets: 3, targetReps: 12 },
    ],
  },
  { weekday: 2, name: "Rest", isRest: true, exercises: [] },
  {
    weekday: 3,
    name: "Pull",
    isRest: false,
    exercises: [
      { name: "Deadlift", targetSets: 3, targetReps: 5 },
      { name: "Barbell row", targetSets: 4, targetReps: 8 },
      { name: "Biceps curl", targetSets: 3, targetReps: 12 },
    ],
  },
  { weekday: 4, name: "Rest", isRest: true, exercises: [] },
  {
    weekday: 5,
    name: "Legs",
    isRest: false,
    exercises: [
      { name: "Back squat", targetSets: 4, targetReps: 8 },
      { name: "Romanian deadlift", targetSets: 3, targetReps: 10 },
      { name: "Calf raise", targetSets: 3, targetReps: 15 },
    ],
  },
  { weekday: 6, name: "Rest", isRest: true, exercises: [] },
];
