import {
  Goal,
  NegotiationProposal,
  ProtectedGoalAllocation,
  ReducedGoalAllocation,
  PausedGoalAllocation,
  SimulationResult,
  SimulationTrajectoryPoint,
  MoneyHealth,
  FinancialSummary,
} from '../types.ts';

/**
 * Calculates months remaining between today and targetDate
 */
export function calculateMonthsRemaining(targetDateStr: string, fromDateStr?: string): number {
  const fromDate = fromDateStr ? new Date(fromDateStr) : new Date();
  const targetDate = new Date(targetDateStr);

  const diffTime = targetDate.getTime() - fromDate.getTime();
  const diffDays = diffTime / (1000 * 60 * 60 * 24);

  // Exact fractional months (30.4375 days average per month)
  const months = diffDays / 30.4375;

  // Floor at 0.1 to prevent division by zero for today or past dates
  return Math.max(0.1, Math.round(months * 10) / 10);
}

/**
 * Adds months to a date and returns formatted YYYY-MM-DD
 */
export function addMonthsToDate(dateStr: string, monthsToAdd: number): string {
  const date = new Date(dateStr);
  const totalDays = Math.round(monthsToAdd * 30.4375);
  date.setDate(date.getDate() + totalDays);
  return date.toISOString().split('T')[0];
}

/**
 * Computes deterministic monthly requirement for a goal
 */
export function computeMonthlyRequired(targetAmount: number, currentAmount: number, targetDateStr: string): number {
  if (currentAmount >= targetAmount) {
    return 0;
  }
  const remainingAmount = targetAmount - currentAmount;
  const monthsRemaining = calculateMonthsRemaining(targetDateStr);
  const monthly = remainingAmount / monthsRemaining;
  return Math.ceil(monthly);
}

/**
 * Updates a goal with recalculations
 */
export function refreshGoalCalculations(goal: Goal): Goal {
  const monthsRemaining = calculateMonthsRemaining(goal.target_date);
  const monthlyRequired = computeMonthlyRequired(goal.target_amount, goal.current_amount, goal.target_date);
  const remainingAmount = Math.max(0, goal.target_amount - goal.current_amount);

  const isCompleted = goal.current_amount >= goal.target_amount;
  const status = isCompleted ? 'completed' : goal.status === 'completed' ? 'active' : goal.status;

  // Projected date assuming current monthly savings rate or required rate
  let projectedDate = goal.target_date;
  if (monthlyRequired > 0 && goal.status === 'active') {
    const projectedMonths = Math.ceil(remainingAmount / monthlyRequired);
    projectedDate = addMonthsToDate(new Date().toISOString().split('T')[0], projectedMonths);
  }

  return {
    ...goal,
    status,
    months_remaining: monthsRemaining,
    monthly_required: monthlyRequired,
    on_track: goal.status !== 'paused' && (isCompleted || monthlyRequired > 0),
    projected_completion_date: projectedDate,
  };
}

/**
 * Deterministic Scenario Simulation: "What if I save ₹X more/less a month?"
 */
export function simulateScenario(goal: Goal, monthlyDelta: number): SimulationResult {
  const remainingAmount = Math.max(0, goal.target_amount - goal.current_amount);
  const monthsRemaining = Math.max(0.5, calculateMonthsRemaining(goal.target_date));
  const currentMonthly = Math.ceil(remainingAmount / monthsRemaining);
  const newMonthly = Math.max(100, currentMonthly + monthlyDelta);

  const newMonthsRequired = Math.max(0.5, Math.ceil(remainingAmount / newMonthly));
  const monthsSaved = Math.round((monthsRemaining - newMonthsRequired) * 10) / 10;

  const todayStr = new Date().toISOString().split('T')[0];
  const currentCompletionDate = addMonthsToDate(todayStr, monthsRemaining);
  const newCompletionDate = addMonthsToDate(todayStr, newMonthsRequired);

  // Generate trajectory points for Recharts visualization
  const trajectory: SimulationTrajectoryPoint[] = [];
  const maxMonths = Math.min(24, Math.max(Math.ceil(monthsRemaining), Math.ceil(newMonthsRequired), 6));

  for (let i = 0; i <= maxMonths; i++) {
    const pointDate = addMonthsToDate(todayStr, i);
    const monthLabel = new Date(pointDate).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });

    const baseAccumulated = Math.min(goal.target_amount, Math.round(goal.current_amount + currentMonthly * i));
    const simAccumulated = Math.min(goal.target_amount, Math.round(goal.current_amount + newMonthly * i));

    trajectory.push({
      month: monthLabel,
      baseline: baseAccumulated,
      simulated: simAccumulated,
      target: goal.target_amount,
    });
  }

  return {
    goal_id: goal.id,
    goal_name: goal.name,
    target_amount: goal.target_amount,
    current_amount: goal.current_amount,
    target_date: goal.target_date,
    current_monthly: currentMonthly,
    monthly_delta: monthlyDelta,
    new_monthly: newMonthly,
    current_completion_date: currentCompletionDate,
    new_completion_date: newCompletionDate,
    months_saved: monthsSaved,
    trajectory,
  };
}

/**
 * Deterministic Goal Negotiation & Budget Reallocation
 */
export function suggestReallocation(
  goals: Goal[],
  monthlyBudget: number,
  lockedConstraints: Record<string, 'protect' | 'keep_date' | 'flexible'> = {}
): NegotiationProposal {
  const activeGoals = goals
    .filter((g) => g.status !== 'completed' && g.status !== 'archived')
    .map(refreshGoalCalculations);

  const totalMonthlyRequired = activeGoals.reduce((sum, g) => sum + g.monthly_required, 0);
  const deficit = Math.max(0, totalMonthlyRequired - monthlyBudget);

  const proposalId = `prop_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const timestamp = new Date().toISOString();

  if (deficit === 0) {
    return {
      id: proposalId,
      timestamp,
      monthly_budget: monthlyBudget,
      total_monthly_required: totalMonthlyRequired,
      deficit: 0,
      recommendation_summary: `Your monthly budget of ₹${monthlyBudget.toLocaleString()} fully covers all active goals (total requirement is ₹${totalMonthlyRequired.toLocaleString()}). No trade-offs required!`,
      protected_goals: activeGoals.map((g) => ({
        goal_id: g.id,
        name: g.name,
        monthly_allocation: g.monthly_required,
        target_date: g.target_date,
        reasoning: 'Fully funded within current budget limits.',
        priority: g.priority,
      })),
      reduced_goals: [],
      paused_goals: [],
      affected_goal_ids: [],
      status: 'pending',
    };
  }

  const priorityWeight: Record<string, number> = {
    critical: 4,
    high: 3,
    medium: 2,
    low: 1,
  };

  const sortedGoals = [...activeGoals].sort((a, b) => {
    const pDiff = (priorityWeight[b.priority] || 1) - (priorityWeight[a.priority] || 1);
    if (pDiff !== 0) return pDiff;
    return new Date(a.target_date).getTime() - new Date(b.target_date).getTime();
  });

  const protectedGoals: ProtectedGoalAllocation[] = [];
  const reducedGoals: ReducedGoalAllocation[] = [];
  const pausedGoals: PausedGoalAllocation[] = [];
  const affectedIds: string[] = [];

  let remainingBudget = monthlyBudget;

  // Phase 1: Allocate full requirement to protected or critical goals
  for (const goal of sortedGoals) {
    const isExplicitlyProtected = lockedConstraints[goal.id] === 'protect';
    const isCritical = goal.priority === 'critical';

    if (isExplicitlyProtected || isCritical) {
      const allocated = Math.min(goal.monthly_required, remainingBudget);
      remainingBudget -= allocated;

      if (allocated >= goal.monthly_required) {
        protectedGoals.push({
          goal_id: goal.id,
          name: goal.name,
          monthly_allocation: allocated,
          target_date: goal.target_date,
          reasoning: isCritical ? 'Safety-net & critical goals are fully protected.' : 'Explicitly protected by user preference.',
          priority: goal.priority,
        });
      } else {
        const remainingToSave = goal.target_amount - goal.current_amount;
        const adjustedMonths = allocated > 0 ? Math.ceil(remainingToSave / allocated) : 999;
        const adjustedDate = addMonthsToDate(new Date().toISOString().split('T')[0], adjustedMonths);

        reducedGoals.push({
          goal_id: goal.id,
          name: goal.name,
          old_monthly_required: goal.monthly_required,
          new_monthly_allocation: allocated,
          old_target_date: goal.target_date,
          new_target_date: adjustedDate,
          months_extended: Math.max(0, adjustedMonths - goal.months_remaining),
          reasoning: 'Reduced to match remaining budget cap.',
          priority: goal.priority,
        });
        affectedIds.push(goal.id);
      }
    }
  }

  // Phase 2: Allocate remaining budget to other goals by priority
  const nonCriticalGoals = sortedGoals.filter(
    (g) => !protectedGoals.some((p) => p.goal_id === g.id) && !reducedGoals.some((r) => r.goal_id === g.id)
  );

  for (const goal of nonCriticalGoals) {
    if (remainingBudget <= 0) {
      pausedGoals.push({
        goal_id: goal.id,
        name: goal.name,
        old_monthly_required: goal.monthly_required,
        reasoning: `Paused temporarily to ensure higher priority goals (${protectedGoals.map((p) => p.name).join(', ')}) remain fully funded.`,
        priority: goal.priority,
      });
      affectedIds.push(goal.id);
      continue;
    }

    if (remainingBudget >= goal.monthly_required) {
      remainingBudget -= goal.monthly_required;
      protectedGoals.push({
        goal_id: goal.id,
        name: goal.name,
        monthly_allocation: goal.monthly_required,
        target_date: goal.target_date,
        reasoning: 'Funded with available budget surplus.',
        priority: goal.priority,
      });
    } else {
      const allocated = remainingBudget;
      remainingBudget = 0;
      const remainingToSave = goal.target_amount - goal.current_amount;
      const adjustedMonths = allocated > 0 ? Math.ceil(remainingToSave / allocated) : 999;
      const adjustedDate = addMonthsToDate(new Date().toISOString().split('T')[0], adjustedMonths);

      reducedGoals.push({
        goal_id: goal.id,
        name: goal.name,
        old_monthly_required: goal.monthly_required,
        new_monthly_allocation: allocated,
        old_target_date: goal.target_date,
        new_target_date: adjustedDate,
        months_extended: Math.max(0, adjustedMonths - goal.months_remaining),
        reasoning: 'Monthly allocation reduced to prevent deficit.',
        priority: goal.priority,
      });
      affectedIds.push(goal.id);
    }
  }

  const primaryDelayGoal = reducedGoals[0] || pausedGoals[0];
  const delaySummary = primaryDelayGoal
    ? `Delayed "${primaryDelayGoal.name}" by ${'months_extended' in primaryDelayGoal ? primaryDelayGoal.months_extended : 'a few'} months to stay within ₹${monthlyBudget.toLocaleString()}/mo.`
    : '';

  const recommendationSummary = `Your monthly savings demand is ₹${totalMonthlyRequired.toLocaleString()}, exceeding your ₹${monthlyBudget.toLocaleString()} budget by ₹${deficit.toLocaleString()}/mo. ${delaySummary}`;

  return {
    id: proposalId,
    timestamp,
    monthly_budget: monthlyBudget,
    total_monthly_required: totalMonthlyRequired,
    deficit,
    recommendation_summary: recommendationSummary,
    protected_goals: protectedGoals,
    reduced_goals: reducedGoals,
    paused_goals: pausedGoals,
    affected_goal_ids: affectedIds,
    status: 'pending',
  };
}

/**
 * Computes Money Health Score & Safety Net Ratio
 */
export function computeMoneyHealth(
  goals: Goal[],
  monthlyBudget: number,
  monthlyIncome: number = 75000,
  monthlyExpenses: number = 45000
): MoneyHealth {
  const activeGoals = goals.filter((g) => g.status !== 'archived').map(refreshGoalCalculations);
  const totalMonthlyRequired = activeGoals.reduce((sum, g) => sum + g.monthly_required, 0);

  const emergencyGoal = activeGoals.find((g) => g.category === 'safety_net' || g.name.toLowerCase().includes('emergency'));
  const safetyNetSaved = emergencyGoal ? emergencyGoal.current_amount : 0;
  const targetSafetyNet = monthlyExpenses * 6; // 6 months of expenses

  const safetyNetRatio = targetSafetyNet > 0 ? Math.min(1, safetyNetSaved / targetSafetyNet) : 0;
  const budgetCoverageRatio = totalMonthlyRequired > 0 ? Math.min(1.5, monthlyBudget / totalMonthlyRequired) : 1.0;
  const goalCompletionRatio =
    activeGoals.length > 0
      ? activeGoals.reduce((sum, g) => sum + Math.min(1, g.current_amount / Math.max(1, g.target_amount)), 0) / activeGoals.length
      : 1.0;

  // Composite health score (0 to 100)
  const healthScore = Math.min(
    100,
    Math.max(
      15,
      Math.round(safetyNetRatio * 40 + Math.min(1, budgetCoverageRatio) * 35 + goalCompletionRatio * 25)
    )
  );

  let label: 'Excellent' | 'Strong' | 'Needs Rebalancing' | 'At Risk' = 'Strong';
  if (healthScore >= 80) label = 'Excellent';
  else if (healthScore >= 60) label = 'Strong';
  else if (healthScore >= 45) label = 'Needs Rebalancing';
  else label = 'At Risk';

  let emergencyStatus: 'Healthy' | 'Building' | 'Missing' = 'Missing';
  if (emergencyGoal) {
    emergencyStatus = emergencyGoal.current_amount >= targetSafetyNet * 0.5 ? 'Healthy' : 'Building';
  }

  const utilization = monthlyBudget > 0 ? Math.round((totalMonthlyRequired / monthlyBudget) * 100) : 0;

  return {
    score: healthScore,
    label,
    on_track_ratio: goalCompletionRatio,
    emergency_fund_status: emergencyStatus,
    monthly_budget_utilization: utilization,
    description: `Budget utilization is ${utilization}%. Safety net coverage is at ${Math.round(safetyNetRatio * 100)}%.`,
  };
}

/**
 * Computes Overall Financial Summary
 */
export function computeFinancialSummary(
  goals: Goal[],
  monthlyBudget: number = 30000,
  monthlyIncome: number = 75000,
  monthlyExpenses: number = 45000
): FinancialSummary {
  const activeGoals = goals.filter((g) => g.status !== 'archived').map(refreshGoalCalculations);

  const totalTarget = activeGoals.reduce((sum, g) => sum + g.target_amount, 0);
  const totalSaved = activeGoals.reduce((sum, g) => sum + g.current_amount, 0);
  const totalMonthlyRequired = activeGoals.reduce((sum, g) => (g.status === 'active' ? sum + g.monthly_required : sum), 0);

  const activeCount = activeGoals.filter((g) => g.status === 'active').length;
  const completedCount = activeGoals.filter((g) => g.status === 'completed').length;

  const health = computeMoneyHealth(goals, monthlyBudget, monthlyIncome, monthlyExpenses);

  return {
    total_saved: totalSaved,
    total_target: totalTarget,
    total_monthly_required: totalMonthlyRequired,
    monthly_budget: monthlyBudget,
    active_goals_count: activeCount,
    completed_goals_count: completedCount,
    health,
  };
}
