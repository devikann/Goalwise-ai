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
  Contribution,
} from '../src/types.ts';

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
 * This is the centerpiece calculation engine.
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

  // If budget covers all goals without deficit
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
        reasoning: 'Budget is fully sufficient.',
        priority: g.priority,
      })),
      reduced_goals: [],
      paused_goals: [],
      affected_goal_ids: [],
      status: 'accepted',
    };
  }

  // Priority weighting hierarchy:
  // 1. Safety net / Emergency Fund is always protected first (Financial Coach best practice)
  // 2. Explicit locked constraints (e.g. 'wedding trip cannot move', strict deadline)
  // 3. Critical & High priority goals
  // 4. Medium priority goals (reduced timeline extension)
  // 5. Low priority / discretionary goals (paused or delayed)

  const protectedAllocations: ProtectedGoalAllocation[] = [];
  const reducedAllocations: ReducedGoalAllocation[] = [];
  const pausedAllocations: PausedGoalAllocation[] = [];
  const affectedGoalIds: string[] = [];

  let remainingBudget = monthlyBudget;

  // Step 1: Separate goals into tiers
  const tier1Protected: Goal[] = []; // Safety nets & explicitly locked goals
  const tier2Flexible: Goal[] = [];  // High / Medium priority or flexible
  const tier3Discretionary: Goal[] = []; // Low priority or lowest urgency

  for (const goal of activeGoals) {
    const isEmergency = goal.category === 'safety_net' || goal.name.toLowerCase().includes('emergency') || goal.name.toLowerCase().includes('safety');
    const isExplicitlyProtected = lockedConstraints[goal.id] === 'protect' || lockedConstraints[goal.id] === 'keep_date';

    if (isEmergency || isExplicitlyProtected || goal.priority === 'critical') {
      tier1Protected.push(goal);
    } else if (goal.priority === 'low') {
      tier3Discretionary.push(goal);
    } else {
      tier2Flexible.push(goal);
    }
  }

  // Step 2: Fully fund Tier 1
  for (const goal of tier1Protected) {
    const needed = goal.monthly_required;
    const allocation = Math.min(needed, remainingBudget);
    remainingBudget -= allocation;

    const isEmergency = goal.category === 'safety_net' || goal.name.toLowerCase().includes('emergency');
    const reasoning = isEmergency
      ? 'Fully protected as essential financial safety net and emergency buffer.'
      : lockedConstraints[goal.id] === 'keep_date'
      ? 'Protected on schedule per your immovable deadline requirement.'
      : 'Protected due to high priority commitment.';

    protectedAllocations.push({
      goal_id: goal.id,
      name: goal.name,
      monthly_allocation: allocation,
      target_date: goal.target_date,
      reasoning,
      priority: goal.priority,
    });
    affectedGoalIds.push(goal.id);
  }

  // Step 3: Handle Tier 2 and Tier 3
  const candidateGoals = [...tier2Flexible, ...tier3Discretionary];
  const totalCandidateNeeded = candidateGoals.reduce((sum, g) => sum + g.monthly_required, 0);

  if (remainingBudget <= 0) {
    // Zero budget remaining for flexible/discretionary goals -> pause them
    for (const goal of candidateGoals) {
      pausedAllocations.push({
        goal_id: goal.id,
        name: goal.name,
        old_monthly_required: goal.monthly_required,
        reasoning: `Temporarily paused while higher-priority goals are being funded within the ₹${monthlyBudget.toLocaleString()} monthly ceiling.`,
        priority: goal.priority,
      });
      affectedGoalIds.push(goal.id);
    }
  } else if (remainingBudget >= totalCandidateNeeded) {
    // Remaining budget is enough for the rest!
    for (const goal of candidateGoals) {
      protectedAllocations.push({
        goal_id: goal.id,
        name: goal.name,
        monthly_allocation: goal.monthly_required,
        target_date: goal.target_date,
        reasoning: 'Fully funded within available remaining monthly budget.',
        priority: goal.priority,
      });
    }
  } else {
    // Proportional or prioritized allocation across candidate goals
    // If discretionary goals exist and remaining budget is tight, pause discretionary and fund flexible
    const flexibleNeeded = tier2Flexible.reduce((sum, g) => sum + g.monthly_required, 0);

    let goalsToFund = tier2Flexible;
    if (flexibleNeeded <= remainingBudget && tier3Discretionary.length > 0) {
      // We can fully fund Tier 2 and give remainder to Tier 3
      // ...
    }

    if (tier2Flexible.length > 0) {
      // Distribute remainingBudget among tier2Flexible
      const factor = remainingBudget / flexibleNeeded;

      for (const goal of tier2Flexible) {
        const newAllocation = Math.max(500, Math.floor(goal.monthly_required * factor));
        const remainingAmount = Math.max(0, goal.target_amount - goal.current_amount);
        const newMonthsNeeded = Math.ceil(remainingAmount / newAllocation);
        const monthsExtended = Math.max(1, Math.round((newMonthsNeeded - goal.months_remaining) * 10) / 10);
        const newTargetDate = addMonthsToDate(new Date().toISOString().split('T')[0], newMonthsNeeded);

        reducedAllocations.push({
          goal_id: goal.id,
          name: goal.name,
          old_monthly_required: goal.monthly_required,
          new_monthly_allocation: newAllocation,
          old_target_date: goal.target_date,
          new_target_date: newTargetDate,
          months_extended: monthsExtended,
          reasoning: `Allocated ~${Math.round(factor * 100)}% (₹${newAllocation.toLocaleString()}/mo), extending completion by ~${monthsExtended} months to maintain budget balance.`,
          priority: goal.priority,
        });
        affectedGoalIds.push(goal.id);
      }

      // Pause discretionary tier 3
      for (const goal of tier3Discretionary) {
        pausedAllocations.push({
          goal_id: goal.id,
          name: goal.name,
          old_monthly_required: goal.monthly_required,
          reasoning: `Paused temporarily until ${tier2Flexible[0]?.name || 'higher priority goals'} reach funding milestones.`,
          priority: goal.priority,
        });
        affectedGoalIds.push(goal.id);
      }
    } else {
      // Only discretionary goals in candidate list
      const factor = remainingBudget / totalCandidateNeeded;
      for (const goal of tier3Discretionary) {
        const newAllocation = Math.max(500, Math.floor(goal.monthly_required * factor));
        const remainingAmount = Math.max(0, goal.target_amount - goal.current_amount);
        const newMonthsNeeded = Math.ceil(remainingAmount / newAllocation);
        const monthsExtended = Math.max(1, Math.round((newMonthsNeeded - goal.months_remaining) * 10) / 10);
        const newTargetDate = addMonthsToDate(new Date().toISOString().split('T')[0], newMonthsNeeded);

        reducedAllocations.push({
          goal_id: goal.id,
          name: goal.name,
          old_monthly_required: goal.monthly_required,
          new_monthly_allocation: newAllocation,
          old_target_date: goal.target_date,
          new_target_date: newTargetDate,
          months_extended: monthsExtended,
          reasoning: `Scaled down to ₹${newAllocation.toLocaleString()}/mo, extending timeline by ~${monthsExtended} months.`,
          priority: goal.priority,
        });
        affectedGoalIds.push(goal.id);
      }
    }
  }

  // Craft clear summary
  let summary = `Combined active goals require ₹${totalMonthlyRequired.toLocaleString()}/month, exceeding your ₹${monthlyBudget.toLocaleString()} monthly budget by ₹${deficit.toLocaleString()}. `;
  if (protectedAllocations.length > 0) {
    summary += `Recommended: Protect ${protectedAllocations.map((p) => p.name).join(' & ')}. `;
  }
  if (reducedAllocations.length > 0) {
    summary += `Adjust ${reducedAllocations.map((r) => `${r.name} to ₹${r.new_monthly_allocation.toLocaleString()}/mo (+${r.months_extended} mo)`).join(', ')}. `;
  }
  if (pausedAllocations.length > 0) {
    summary += `Temporarily pause ${pausedAllocations.map((p) => p.name).join(', ')}.`;
  }

  return {
    id: proposalId,
    timestamp,
    monthly_budget: monthlyBudget,
    total_monthly_required: totalMonthlyRequired,
    deficit,
    recommendation_summary: summary.trim(),
    protected_goals: protectedAllocations,
    reduced_goals: reducedAllocations,
    paused_goals: pausedAllocations,
    affected_goal_ids: Array.from(new Set(affectedGoalIds)),
    status: 'pending',
  };
}

/**
 * Computes Money Health Score (0 - 100) based on savings consistency, emergency fund, and on-track goals
 */
export function calculateMoneyHealth(
  goals: Goal[],
  monthlyBudget: number,
  contributions: Contribution[] = []
): MoneyHealth {
  if (goals.length === 0) {
    return {
      score: 50,
      label: 'Needs Rebalancing',
      on_track_ratio: 0,
      emergency_fund_status: 'Missing',
      monthly_budget_utilization: 0,
      description: 'Create your first goal or emergency fund to build your health score.',
    };
  }

  const activeGoals = goals.filter((g) => g.status === 'active' || g.status === 'completed');
  const onTrackGoals = activeGoals.filter((g) => g.on_track || g.status === 'completed');
  const onTrackRatio = activeGoals.length > 0 ? onTrackGoals.length / activeGoals.length : 1;

  // Emergency fund check
  const hasEmergencyFund = goals.some(
    (g) => (g.category === 'safety_net' || g.name.toLowerCase().includes('emergency') || g.name.toLowerCase().includes('safety')) && g.status !== 'archived'
  );
  const emergencyGoal = goals.find((g) => g.category === 'safety_net' || g.name.toLowerCase().includes('emergency'));
  const emergencyFundStatus = !hasEmergencyFund
    ? 'Missing'
    : emergencyGoal && emergencyGoal.current_amount >= emergencyGoal.target_amount
    ? 'Healthy'
    : 'Building';

  // Budget coverage
  const totalMonthlyRequired = activeGoals.reduce((sum, g) => sum + g.monthly_required, 0);
  const budgetUtilization = monthlyBudget > 0 ? (totalMonthlyRequired / monthlyBudget) * 100 : 100;

  // Score components
  let score = 0;

  // 1. On-track ratio (40 points max)
  score += Math.round(onTrackRatio * 40);

  // 2. Emergency fund status (30 points max)
  if (emergencyFundStatus === 'Healthy') score += 30;
  else if (emergencyFundStatus === 'Building') score += 18;
  else score += 0;

  // 3. Budget alignment (20 points max)
  if (budgetUtilization <= 100 && budgetUtilization > 0) score += 20;
  else if (budgetUtilization <= 120) score += 12;
  else if (budgetUtilization <= 150) score += 5;
  else score += 0;

  // 4. Contribution activity (10 points max)
  if (contributions.length >= 3) score += 10;
  else if (contributions.length >= 1) score += 5;

  score = Math.min(100, Math.max(10, score));

  let label: 'Excellent' | 'Strong' | 'Needs Rebalancing' | 'At Risk' = 'Strong';
  if (score >= 85) label = 'Excellent';
  else if (score >= 70) label = 'Strong';
  else if (score >= 45) label = 'Needs Rebalancing';
  else label = 'At Risk';

  let description = '';
  if (label === 'Excellent') description = 'All active goals are well-funded and balanced within your budget.';
  else if (label === 'Strong') description = 'Solid financial plan. Keep contributing on schedule.';
  else if (label === 'Needs Rebalancing') description = 'Monthly commitments exceed current budget. Trade-off reallocation recommended.';
  else description = 'High goal deficit detected. Use Goal Negotiation to establish achievable timelines.';

  return {
    score,
    label,
    on_track_ratio: Math.round(onTrackRatio * 100),
    emergency_fund_status: emergencyFundStatus,
    monthly_budget_utilization: Math.round(budgetUtilization),
    description,
  };
}

/**
 * Calculates complete FinancialSummary
 */
export function computeFinancialSummary(
  goals: Goal[],
  monthlyBudget: number,
  contributions: Contribution[] = []
): FinancialSummary {
  const activeGoals = goals.filter((g) => g.status === 'active');
  const completedGoals = goals.filter((g) => g.status === 'completed');

  const totalSaved = goals.filter((g) => g.status !== 'archived').reduce((sum, g) => sum + g.current_amount, 0);
  const totalTarget = goals.filter((g) => g.status !== 'archived').reduce((sum, g) => sum + g.target_amount, 0);
  const totalMonthlyRequired = activeGoals.reduce((sum, g) => sum + g.monthly_required, 0);

  const health = calculateMoneyHealth(goals, monthlyBudget, contributions);

  return {
    total_saved: totalSaved,
    total_target: totalTarget,
    total_monthly_required: totalMonthlyRequired,
    monthly_budget: monthlyBudget,
    active_goals_count: activeGoals.length,
    completed_goals_count: completedGoals.length,
    health,
  };
}
