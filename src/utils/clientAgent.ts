import {
  Goal,
  Contribution,
  NegotiationProposal,
  FinancialSummary,
  ToolCallExecution,
  GoalCategory,
} from '../types.ts';
import {
  refreshGoalCalculations,
  suggestReallocation,
  simulateScenario,
  computeFinancialSummary,
  addMonthsToDate,
} from './mathEngine.ts';
import {
  parseSpokenAmount,
  parseSpokenDuration,
} from './formatters.ts';

const LOCAL_STORAGE_KEY_GOALS = 'goalwise_goals_data';
const LOCAL_STORAGE_KEY_CONTRIBS = 'goalwise_contributions_data';
const LOCAL_STORAGE_KEY_BUDGET = 'goalwise_monthly_budget';

export function getLocalStoredGoals(): Goal[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY_GOALS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(refreshGoalCalculations);
      }
    }
  } catch (e) {
    console.warn('Failed to parse local goals:', e);
  }
  return [
    refreshGoalCalculations({
      id: 'goal-emergency-fund',
      name: 'Emergency Safety Net (3 Months)',
      target_amount: 135000,
      current_amount: 45000,
      target_date: addMonthsToDate(new Date().toISOString().split('T')[0], 6),
      priority: 'critical',
      category: 'safety_net',
      status: 'active',
      monthly_required: 15000,
      months_remaining: 6,
      on_track: true,
      created_at: new Date().toISOString(),
      notes: 'Essential liquidity cushion covering 3 months of baseline living expenses.',
    }),
  ];
}

export function saveLocalGoals(goals: Goal[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY_GOALS, JSON.stringify(goals));
  } catch (e) {
    console.warn('Failed to save local goals:', e);
  }
}

export function getLocalBudget(): number {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY_BUDGET);
    if (raw && !isNaN(Number(raw))) {
      return Number(raw);
    }
  } catch {}
  return 30000;
}

export function saveLocalBudget(budget: number) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY_BUDGET, String(budget));
  } catch {}
}

export function getLocalContributions(): Contribution[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY_CONTRIBS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function saveLocalContributions(contribs: Contribution[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY_CONTRIBS, JSON.stringify(contribs));
  } catch {}
}

/**
 * Intelligent Client Financial Agent
 * Supports multi-turn negotiation, budget updates, constraint locking ("wedding cannot move"),
 * goal creation, simulation, and deposits deterministically.
 */
export function processClientAgentMessage(
  message: string,
  currentGoals: Goal[],
  currentBudget: number = 30000,
  activeProposal: NegotiationProposal | null = null
): {
  reply: string;
  goals: Goal[];
  summary: FinancialSummary;
  negotiationProposal?: NegotiationProposal;
  toolExecutions?: ToolCallExecution[];
} {
  const text = message.trim();
  const lower = text.toLowerCase();
  let updatedGoals = [...currentGoals];
  let updatedBudget = currentBudget;
  const toolExecutions: ToolCallExecution[] = [];
  let negotiationProposal: NegotiationProposal | undefined = undefined;
  let reply = '';

  // Helper: Extract currency amount using advanced spoken parser
  const extractAmount = (str: string): number | null => {
    const spoken = parseSpokenAmount(str);
    if (spoken !== null && spoken > 0) return spoken;

    const lakhMatch = str.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs)/i);
    if (lakhMatch) return Math.round(parseFloat(lakhMatch[1]) * 100000);

    const kMatch = str.match(/(\d+(?:\.\d+)?)\s*(?:k|thousand)/i);
    if (kMatch) return Math.round(parseFloat(kMatch[1]) * 1000);

    const numMatch = str.match(/(?:₹|\$|rs\.?|inr)?\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]+)?|[0-9]+)/i);
    if (numMatch) {
      const clean = numMatch[1].replace(/,/g, '');
      const parsed = parseFloat(clean);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    return null;
  };

  // Helper: Extract timeline months using advanced spoken parser
  const extractMonths = (str: string): number | null => {
    const spoken = parseSpokenDuration(str);
    if (spoken !== null && spoken > 0) return spoken;

    const monthMatch = str.match(/(\d+)\s*(?:months?|mo|m)/i);
    if (monthMatch) return parseInt(monthMatch[1], 10);

    const yearMatch = str.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?|yr)/i);
    if (yearMatch) return Math.round(parseFloat(yearMatch[1]) * 12);

    return null;
  };

  // 1. Check for Negotiation / Budget Constraint (e.g. "I have ₹15,000 spare a month, negotiate my goals")
  const isNegotiationRequest =
    lower.includes('negotiate') ||
    lower.includes('spare') ||
    lower.includes('trade off') ||
    lower.includes('trade-off') ||
    lower.includes('reallocate') ||
    (lower.includes('budget') && (lower.includes('have') || lower.includes('change') || lower.includes('set')));

  // 2. Check for Pushback / Constraint Locking (e.g. "Actually the trip is a wedding, it cannot move")
  const isPushbackOrLock =
    lower.includes('cannot move') ||
    lower.includes("can't move") ||
    lower.includes('must keep') ||
    lower.includes('do not delay') ||
    lower.includes("don't delay") ||
    lower.includes('priority') ||
    lower.includes('wedding') ||
    lower.includes('protect');

  // 3. Check for Scenario Simulation ("What if I save ₹5000 more?")
  const isWhatIf = lower.includes('what if') || lower.includes('simulate');

  // 4. Check for Contribution / Deposit
  const isContribution =
    (lower.includes('deposit') || lower.includes('contribute') || lower.includes('add') || lower.includes('saved')) &&
    !lower.includes('want to save');

  // 5. Check for Goal Creation
  const isGoalCreation =
    (lower.includes('save') || lower.includes('buy') || lower.includes('goal') || lower.includes('plan') || lower.includes('target')) &&
    !isNegotiationRequest &&
    !isPushbackOrLock &&
    !isContribution;

  if (isPushbackOrLock) {
    // User wants to lock a specific goal date or protect it
    // Find target goal (e.g. "trip", "wedding", "laptop", "emergency")
    let matchedGoal = updatedGoals.find(
      (g) =>
        lower.includes(g.name.toLowerCase()) ||
        (lower.includes('trip') && g.category === 'travel') ||
        (lower.includes('wedding') && (g.category === 'travel' || g.category === 'lifestyle')) ||
        (lower.includes('laptop') && g.category === 'electronics') ||
        (lower.includes('emergency') && g.category === 'safety_net')
    );

    if (!matchedGoal && updatedGoals.length > 0) {
      matchedGoal = updatedGoals[updatedGoals.length - 1]; // pick latest
    }

    if (matchedGoal) {
      matchedGoal.priority = 'critical';
      matchedGoal = refreshGoalCalculations(matchedGoal);
      updatedGoals = updatedGoals.map((g) => (g.id === matchedGoal!.id ? matchedGoal! : g));

      toolExecutions.push({
        name: 'lock_constraint',
        args: { goal_id: matchedGoal.id, constraint: 'protect', reasoning: text },
        result: { locked: true, priority: 'critical' },
      });

      const constraints: Record<string, 'protect' | 'keep_date' | 'flexible'> = {
        [matchedGoal.id]: 'protect',
      };

      negotiationProposal = suggestReallocation(updatedGoals, updatedBudget, constraints);

      const otherDelayed = negotiationProposal.reduced_goals.map((r) => r.name).concat(negotiationProposal.paused_goals.map((p) => p.name));

      reply = `Understood. I have **locked "${matchedGoal.name}" as non-negotiable** (retaining target date ${new Date(matchedGoal.target_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}).

To respect this hard deadline while keeping total savings at ₹${updatedBudget.toLocaleString()}/mo, the trade-off has shifted to ${otherDelayed.length > 0 ? `**${otherDelayed.join(', ')}**` : 'other secondary goals'}. Review the updated proposal below.`;
    } else {
      reply = `I have noted that constraint. Please make sure the goal is created so I can lock its target timeline for you.`;
    }
  } else if (isNegotiationRequest) {
    const specifiedBudget = extractAmount(text);
    if (specifiedBudget && specifiedBudget > 0) {
      updatedBudget = specifiedBudget;
      saveLocalBudget(updatedBudget);
    }

    negotiationProposal = suggestReallocation(updatedGoals, updatedBudget);

    toolExecutions.push({
      name: 'evaluate_negotiation',
      args: { monthly_budget: updatedBudget },
      result: { deficit: negotiationProposal.deficit, protected_count: negotiationProposal.protected_goals.length },
    });

    if (negotiationProposal.deficit > 0) {
      reply = `With a monthly budget of **₹${updatedBudget.toLocaleString()}**, your goals require **₹${negotiationProposal.total_monthly_required.toLocaleString()}** (a **₹${negotiationProposal.deficit.toLocaleString()}/mo deficit**).

I have prepared a deterministic trade-off allocation below:
- **Protected**: ${negotiationProposal.protected_goals.map((p) => `${p.name} (₹${p.monthly_allocation.toLocaleString()}/mo)`).join(', ')}
${negotiationProposal.reduced_goals.length > 0 ? `- **Extended Timelines**: ${negotiationProposal.reduced_goals.map((r) => `${r.name} (+${r.months_extended} mo)`).join(', ')}` : ''}
${negotiationProposal.paused_goals.length > 0 ? `- **Paused**: ${negotiationProposal.paused_goals.map((p) => p.name).join(', ')}` : ''}`;
    } else {
      reply = `Great news! Your **₹${updatedBudget.toLocaleString()}/month** budget fully accommodates all your active goals (total requirement: **₹${negotiationProposal.total_monthly_required.toLocaleString()}/mo**). No trade-offs or delays required.`;
    }
  } else if (isWhatIf && updatedGoals.length > 0) {
    const delta = extractAmount(text) || 2000;
    let targetGoal = updatedGoals.find((g) =>
      lower.includes(g.name.toLowerCase()) ||
      (lower.includes('laptop') && g.category === 'electronics') ||
      (lower.includes('emergency') && g.category === 'safety_net') ||
      (lower.includes('trip') && g.category === 'travel')
    ) || updatedGoals[0];

    const sim = simulateScenario(targetGoal, delta);

    toolExecutions.push({
      name: 'simulate_scenario',
      args: { goal_id: targetGoal.id, monthly_delta: delta },
      result: { months_saved: sim.months_saved, new_completion_date: sim.new_completion_date },
    });

    reply = `If you increase your monthly savings towards **${targetGoal.name}** by **₹${delta.toLocaleString()}/mo** (total ₹${sim.new_monthly.toLocaleString()}/mo):
- You will finish **${sim.months_saved} months sooner**!
- Estimated completion shifts from ${new Date(sim.current_completion_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })} to **${new Date(sim.new_completion_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}**.`;
  } else if (isGoalCreation) {
    const targetAmount = extractAmount(text) || 50000;
    const months = extractMonths(text) || 6;

    let goalName = 'New Financial Goal';
    const forMatch = text.match(/(?:for|towards|to buy|to get|on)\s+([^,.\d]+?)(?:\s+in|\s+within|\s+by|\s+with|\s+target|$)/i);
    if (forMatch && forMatch[1].trim().length > 1) {
      goalName = forMatch[1].trim();
      goalName = goalName.charAt(0).toUpperCase() + goalName.slice(1);
    } else {
      if (lower.includes('laptop') || lower.includes('computer')) goalName = 'Work Laptop';
      else if (lower.includes('trip') || lower.includes('vacation') || lower.includes('travel') || lower.includes('wedding')) goalName = 'Goa Trip';
      else if (lower.includes('car') || lower.includes('bike') || lower.includes('vehicle')) goalName = 'Vehicle Down Payment';
      else if (lower.includes('phone') || lower.includes('iphone')) goalName = 'New Smartphone';
      else if (lower.includes('emergency')) goalName = 'Emergency Safety Net';
    }

    let category: GoalCategory = 'lifestyle';
    const catLower = (goalName + ' ' + text).toLowerCase();
    if (catLower.includes('laptop') || catLower.includes('phone') || catLower.includes('electronics')) category = 'electronics';
    else if (catLower.includes('trip') || catLower.includes('travel') || catLower.includes('vacation') || catLower.includes('wedding')) category = 'travel';
    else if (catLower.includes('car') || catLower.includes('bike') || catLower.includes('vehicle')) category = 'vehicle';
    else if (catLower.includes('emergency') || catLower.includes('safety')) category = 'safety_net';
    else if (catLower.includes('course') || catLower.includes('education')) category = 'education';

    const targetDate = addMonthsToDate(new Date().toISOString().split('T')[0], months);
    const monthlyReq = Math.ceil(targetAmount / months);

    const newGoal: Goal = {
      id: `goal-${Date.now()}`,
      name: goalName,
      target_amount: targetAmount,
      current_amount: 0,
      target_date: targetDate,
      priority: category === 'safety_net' ? 'critical' : months <= 6 ? 'high' : 'medium',
      category,
      status: 'active',
      monthly_required: monthlyReq,
      months_remaining: months,
      on_track: true,
      created_at: new Date().toISOString(),
    };

    updatedGoals.push(refreshGoalCalculations(newGoal));

    toolExecutions.push({
      name: 'create_goal',
      args: { name: goalName, target_amount: targetAmount, target_date: targetDate, months },
      result: { goal_id: newGoal.id, monthly_required: monthlyReq },
    });

    const activeGoals = updatedGoals.filter((g) => g.status !== 'archived').map(refreshGoalCalculations);
    const totalRequired = activeGoals.reduce((sum, g) => (g.status === 'active' ? sum + g.monthly_required : sum), 0);

    if (totalRequired > updatedBudget) {
      negotiationProposal = suggestReallocation(updatedGoals, updatedBudget);
      reply = `I have added **${goalName}** (Target: ₹${targetAmount.toLocaleString()} in ${months} months).

To reach this goal on time, you need to save **₹${monthlyReq.toLocaleString()}/month**. 

Because your total required savings is now **₹${totalRequired.toLocaleString()}/mo** against your **₹${updatedBudget.toLocaleString()}/mo** budget, I have prepared deterministic trade-off options below to keep your budget balanced.`;
    } else {
      reply = `I have set up your **${goalName}** goal!
- Target Amount: **₹${targetAmount.toLocaleString()}**
- Timeline: **${months} months** (by ${new Date(targetDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })})
- Required Monthly Savings: **₹${monthlyReq.toLocaleString()}/month**

Your total active monthly savings is **₹${totalRequired.toLocaleString()}/mo**, fully covered by your **₹${updatedBudget.toLocaleString()}/mo** budget.`;
    }
  } else if (isContribution && updatedGoals.length > 0) {
    const amount = extractAmount(text) || 5000;
    let targetGoal = updatedGoals.find((g) =>
      lower.includes(g.name.toLowerCase()) ||
      (lower.includes('laptop') && g.category === 'electronics') ||
      (lower.includes('emergency') && g.category === 'safety_net') ||
      (lower.includes('trip') && g.category === 'travel')
    ) || updatedGoals[0];

    targetGoal.current_amount += amount;
    const refreshed = refreshGoalCalculations(targetGoal);
    updatedGoals = updatedGoals.map((g) => (g.id === targetGoal.id ? refreshed : g));

    toolExecutions.push({
      name: 'log_contribution',
      args: { goal_id: targetGoal.id, amount },
      result: { new_current_amount: targetGoal.current_amount, new_monthly_required: refreshed.monthly_required },
    });

    reply = `Recorded deposit of **₹${amount.toLocaleString()}** towards **${targetGoal.name}**. 
New balance: **₹${targetGoal.current_amount.toLocaleString()} / ₹${targetGoal.target_amount.toLocaleString()}** (${Math.round((targetGoal.current_amount / targetGoal.target_amount) * 100)}%).
Required monthly savings is now **₹${refreshed.monthly_required.toLocaleString()}/mo**.`;
  } else {
    const activeGoals = updatedGoals.filter((g) => g.status !== 'archived').map(refreshGoalCalculations);
    const totalRequired = activeGoals.reduce((sum, g) => (g.status === 'active' ? sum + g.monthly_required : sum), 0);
    const deficit = Math.max(0, totalRequired - updatedBudget);

    if (deficit > 0) {
      negotiationProposal = suggestReallocation(updatedGoals, updatedBudget);
      reply = `You currently have **${activeGoals.length} active goals** requiring **₹${totalRequired.toLocaleString()}/month**, which is **₹${deficit.toLocaleString()}/mo** above your ₹${updatedBudget.toLocaleString()} budget.

I can help you prioritize safety net goals, adjust timelines, or simulate saving adjustments. You can speak or type your goal anytime!`;
    } else {
      reply = `You are in great shape! You have **${activeGoals.length} goals** requiring **₹${totalRequired.toLocaleString()}/month**, comfortably within your **₹${updatedBudget.toLocaleString()}** monthly budget.

Tell me if you would like to create a new goal, simulate saving more, or log a deposit.`;
    }
  }

  saveLocalGoals(updatedGoals);
  const summary = computeFinancialSummary(updatedGoals, updatedBudget);

  return {
    reply,
    goals: updatedGoals,
    summary,
    negotiationProposal,
    toolExecutions,
  };
}
