import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  getDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase.ts';
import { Goal, Contribution, FinancialSummary } from '../types.ts';

export interface UserProfileData {
  userId: string;
  email?: string;
  displayName?: string;
  monthlyBudget: number;
  currency: string;
  updatedAt: string;
}

/**
 * Save / Update User Profile in Firestore
 */
export async function syncUserProfile(profile: UserProfileData): Promise<void> {
  const userId = auth.currentUser?.uid;
  if (!userId) return;

  const path = `users/${userId}`;
  try {
    const userRef = doc(db, 'users', userId);
    await setDoc(
      userRef,
      {
        userId,
        email: profile.email || auth.currentUser?.email || '',
        displayName: profile.displayName || auth.currentUser?.displayName || 'User',
        monthlyBudget: profile.monthlyBudget,
        currency: profile.currency,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Sync all goals to Firestore
 */
export async function syncGoalsToFirestore(goals: Goal[]): Promise<void> {
  const userId = auth.currentUser?.uid;
  if (!userId) return;

  const path = `users/${userId}/goals`;
  try {
    const batch = writeBatch(db);
    goals.forEach((goal) => {
      const goalRef = doc(db, 'users', userId, 'goals', goal.id);
      batch.set(
        goalRef,
        {
          id: goal.id,
          userId,
          name: goal.name,
          target_amount: Number(goal.target_amount),
          current_amount: Number(goal.current_amount),
          target_date: goal.target_date,
          priority: goal.priority,
          category: goal.category,
          status: goal.status,
          monthly_required: Number(goal.monthly_required || 0),
          months_remaining: Number(goal.months_remaining || 0),
          on_track: Boolean(goal.on_track),
          projected_completion_date: goal.projected_completion_date || '',
          created_at: goal.created_at || new Date().toISOString(),
          notes: goal.notes || '',
        },
        { merge: true }
      );
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Sync a single goal to Firestore
 */
export async function saveGoalToFirestore(goal: Goal): Promise<void> {
  const userId = auth.currentUser?.uid;
  if (!userId) return;

  const path = `users/${userId}/goals/${goal.id}`;
  try {
    const goalRef = doc(db, 'users', userId, 'goals', goal.id);
    await setDoc(
      goalRef,
      {
        id: goal.id,
        userId,
        name: goal.name,
        target_amount: Number(goal.target_amount),
        current_amount: Number(goal.current_amount),
        target_date: goal.target_date,
        priority: goal.priority,
        category: goal.category,
        status: goal.status,
        monthly_required: Number(goal.monthly_required || 0),
        months_remaining: Number(goal.months_remaining || 0),
        on_track: Boolean(goal.on_track),
        projected_completion_date: goal.projected_completion_date || '',
        created_at: goal.created_at || new Date().toISOString(),
        notes: goal.notes || '',
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Delete a goal from Firestore
 */
export async function deleteGoalFromFirestore(goalId: string): Promise<void> {
  const userId = auth.currentUser?.uid;
  if (!userId) return;

  const path = `users/${userId}/goals/${goalId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'goals', goalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Save a contribution to Firestore
 */
export async function saveContributionToFirestore(contribution: Contribution): Promise<void> {
  const userId = auth.currentUser?.uid;
  if (!userId) return;

  const path = `users/${userId}/contributions/${contribution.id}`;
  try {
    const contribRef = doc(db, 'users', userId, 'contributions', contribution.id);
    await setDoc(contribRef, {
      id: contribution.id,
      userId,
      goal_id: contribution.goal_id,
      amount: Number(contribution.amount),
      date: contribution.date,
      note: contribution.note || '',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Listen to user goals in real-time from Firestore
 */
export function subscribeToGoals(
  userId: string,
  onUpdate: (goals: Goal[]) => void,
  onError?: (error: any) => void
) {
  const path = `users/${userId}/goals`;
  const goalsCol = collection(db, 'users', userId, 'goals');

  return onSnapshot(
    goalsCol,
    (snapshot) => {
      const fetchedGoals: Goal[] = [];
      snapshot.forEach((docSnap) => {
        fetchedGoals.push(docSnap.data() as Goal);
      });
      onUpdate(fetchedGoals);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

/**
 * Listen to user contributions in real-time from Firestore
 */
export function subscribeToContributions(
  userId: string,
  onUpdate: (contributions: Contribution[]) => void,
  onError?: (error: any) => void
) {
  const path = `users/${userId}/contributions`;
  const contribCol = collection(db, 'users', userId, 'contributions');

  return onSnapshot(
    contribCol,
    (snapshot) => {
      const fetchedContribs: Contribution[] = [];
      snapshot.forEach((docSnap) => {
        fetchedContribs.push(docSnap.data() as Contribution);
      });
      onUpdate(fetchedContribs);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}
