import { GoogleGenAI, Type, FunctionDeclaration } from '@google/genai';
import {
  Goal,
  Contribution,
  NegotiationProposal,
  SimulationResult,
  ToolCallExecution,
  ConversationTurn,
  GoalPriority,
  GoalCategory,
} from '../src/types.ts';
import {
  refreshGoalCalculations,
  suggestReallocation,
  simulateScenario,
  computeFinancialSummary,
  addMonthsToDate,
} from './mathEngine.ts';
import { dbStore } from './db.ts';

// Ensure DB is initialized
export async function initAgentStore() {
  await dbStore.init();
}

// Tool Definitions for Function Calling
const createGoalDeclaration: FunctionDeclaration = {
  name: 'create_goal',
  description: 'Creates a new financial savings goal with target amount, target date, and priority. Returns the new goal object with deterministic monthly requirements.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING, description: 'The title of the goal (e.g., "Work Laptop", "Emergency Fund", "Goa Trip")' },
      target_amount: { type: Type.NUMBER, description: 'Total target amount in currency units (e.g. 80000)' },
      target_date: { type: Type.STRING, description: 'Target deadline date formatted as YYYY-MM-DD, or approximate date' },
      initial_amount: { type: Type.NUMBER, description: 'Optional initial amount already saved, defaults to 0' },
      priority: { type: Type.STRING, description: 'Priority level: "critical", "high", "medium", or "low"', enum: ['critical', 'high', 'medium', 'low'] },
      category: { type: Type.STRING, description: 'Category: "safety_net", "electronics", "travel", "vehicle", "education", "housing", "lifestyle", "other"' },
      notes: { type: Type.STRING, description: 'Optional context or notes about the goal' },
    },
    required: ['name', 'target_amount', 'target_date'],
  },
};

const getGoalsDeclaration: FunctionDeclaration = {
  name: 'get_goals',
  description: 'Returns all current savings goals with active progress, computed monthly requirements, remaining months, and status.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      status_filter: { type: Type.STRING, description: 'Optional filter: "active", "paused", "completed", "all"', enum: ['active', 'paused', 'completed', 'all'] },
    },
  },
};

const updateGoalDeclaration: FunctionDeclaration = {
  name: 'update_goal',
  description: 'Updates a goal parameters (target amount, target date, priority, or status). Recalculates timeline deterministically.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      goal_id: { type: Type.STRING, description: 'ID or partial name match of the goal to update' },
      new_target_amount: { type: Type.NUMBER, description: 'Updated target amount' },
      new_target_date: { type: Type.STRING, description: 'Updated target completion date (YYYY-MM-DD)' },
      new_priority: { type: Type.STRING, description: 'New priority: "critical", "high", "medium", or "low"' },
      new_status: { type: Type.STRING, description: 'New status: "active", "paused", "completed", or "archived"' },
      new_current_amount: { type: Type.NUMBER, description: 'Updated saved amount balance' },
    },
    required: ['goal_id'],
  },
};

const deleteGoalDeclaration: FunctionDeclaration = {
  name: 'delete_goal',
  description: 'Archives or removes a goal. In conversational flow, confirm verbally with the user before deleting.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      goal_id: { type: Type.STRING, description: 'ID or name of the goal to remove' },
      confirmed: { type: Type.BOOLEAN, description: 'True if user has explicitly confirmed removal' },
    },
    required: ['goal_id'],
  },
};

const logContributionDeclaration: FunctionDeclaration = {
  name: 'log_contribution',
  description: 'Logs a savings deposit / contribution towards a specific goal, updates current amount, and recomputes timeline.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      goal_id: { type: Type.STRING, description: 'ID or name of the goal receiving savings' },
      amount: { type: Type.NUMBER, description: 'Amount deposited/saved in currency units' },
      date: { type: Type.STRING, description: 'Optional date of contribution (YYYY-MM-DD, defaults to today)' },
      note: { type: Type.STRING, description: 'Optional note or source description' },
    },
    required: ['goal_id', 'amount'],
  },
};

const recalculateTimelineDeclaration: FunctionDeclaration = {
  name: 'recalculate_timeline',
  description: 'Performs deterministic mathematical calculation of required monthly savings and months remaining for a goal. Returns pure computed figures.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      goal_id: { type: Type.STRING, description: 'ID or name of the goal' },
    },
    required: ['goal_id'],
  },
};

const simulateScenarioDeclaration: FunctionDeclaration = {
  name: 'simulate_scenario',
  description: 'What-if scenario simulator: computes deterministic completion date and months saved/delayed if monthly savings are adjusted by a delta amount (e.g., saving ₹2,000 more per month).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      goal_id: { type: Type.STRING, description: 'ID or name of the goal to simulate' },
      monthly_delta: { type: Type.NUMBER, description: 'Adjustment to monthly savings (e.g. +2000 for saving ₹2,000 more, or -1000 for saving less)' },
    },
    required: ['goal_id', 'monthly_delta'],
  },
};

const suggestReallocationDeclaration: FunctionDeclaration = {
  name: 'suggest_reallocation',
  description: 'Goal Negotiation Mode engine: Computes deterministic trade-off options when active goals exceed available monthly budget. Protects emergency funds, computes revised timelines for medium goals, and produces structured options.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      monthly_budget: { type: Type.NUMBER, description: 'Stated available monthly budget/income to distribute across all goals (e.g. 15000)' },
      locked_constraints: {
        type: Type.OBJECT,
        description: 'Optional constraints specified by user (e.g., {"goal_trip": "keep_date"} or {"wedding": "protect"})',
      },
    },
    required: ['monthly_budget'],
  },
};

const applyNegotiationPlanDeclaration: FunctionDeclaration = {
  name: 'apply_negotiation_plan',
  description: 'Applies the agreed upon trade-off allocation plan to all affected goals in the store (updating target dates and statuses).',
  parameters: {
    type: Type.OBJECT,
    properties: {
      proposal_id: { type: Type.STRING, description: 'Optional proposal ID; applies current active proposal if omitted' },
    },
  },
};

const getMoneyHealthDeclaration: FunctionDeclaration = {
  name: 'get_money_health',
  description: 'Calculates the overall Money Health Score (0-100), savings consistency, and budget sustainability summary.',
  parameters: {
    type: Type.OBJECT,
    properties: {},
  },
};

export const agentToolDeclarations: FunctionDeclaration[] = [
  createGoalDeclaration,
  getGoalsDeclaration,
  updateGoalDeclaration,
  deleteGoalDeclaration,
  logContributionDeclaration,
  recalculateTimelineDeclaration,
  simulateScenarioDeclaration,
  suggestReallocationDeclaration,
  applyNegotiationPlanDeclaration,
  getMoneyHealthDeclaration,
];

// Helper to find goal by ID or fuzzy name in SQLite
function findGoal(identifier: string): Goal | undefined {
  const clean = identifier.toLowerCase().trim();
  const goals = dbStore.getGoals();
  return (
    goals.find((g) => g.id.toLowerCase() === clean) ||
    goals.find((g) => g.name.toLowerCase().includes(clean)) ||
    goals.find((g) => clean.includes(g.name.toLowerCase()))
  );
}

// Tool Execution Dispatcher backed by SQLite
export function executeTool(name: string, args: Record<string, any>): { result: any; extraContext?: any } {
  console.log(`[Tool Call] ${name}:`, JSON.stringify(args));
  const monthlyBudget = dbStore.getBudget();
  const allGoals = dbStore.getGoals();
  const allContributions = dbStore.getContributions();

  switch (name) {
    case 'get_goals': {
      const activeOnly = args.status_filter !== 'all';
      const goals = allGoals.filter((g) => (activeOnly ? g.status !== 'archived' : true));
      const summary = computeFinancialSummary(goals, monthlyBudget, allContributions);
      return {
        result: {
          goals,
          total_monthly_required: summary.total_monthly_required,
          total_saved: summary.total_saved,
          total_target: summary.total_target,
          monthly_budget: monthlyBudget,
          is_over_budget: summary.total_monthly_required > monthlyBudget,
        },
      };
    }

    case 'create_goal': {
      let targetDate = args.target_date;
      if (!targetDate || !targetDate.includes('-')) {
        const match = typeof args.target_date === 'string' ? args.target_date.match(/(\d+)\s*month/i) : null;
        const months = match ? parseInt(match[1], 10) : 6;
        targetDate = addMonthsToDate(new Date().toISOString().split('T')[0], months);
      }

      const newGoal: Goal = {
        id: `goal_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: args.name,
        target_amount: Number(args.target_amount),
        current_amount: Number(args.initial_amount || 0),
        target_date: targetDate,
        priority: (args.priority as GoalPriority) || 'high',
        category: (args.category as GoalCategory) || (args.name.toLowerCase().includes('emergency') ? 'safety_net' : 'other'),
        status: 'active',
        monthly_required: 0,
        months_remaining: 0,
        on_track: true,
        created_at: new Date().toISOString(),
        notes: args.notes || '',
      };

      const calculated = refreshGoalCalculations(newGoal);
      dbStore.saveGoal(calculated);

      return {
        result: {
          success: true,
          goal: calculated,
          message: `Created goal "${calculated.name}" for ₹${calculated.target_amount.toLocaleString()}. Requires ₹${calculated.monthly_required.toLocaleString()}/month across ~${calculated.months_remaining} months.`,
        },
      };
    }

    case 'update_goal': {
      const goal = findGoal(args.goal_id);
      if (!goal) {
        return { result: { error: `Goal "${args.goal_id}" not found.` } };
      }

      if (args.new_target_amount !== undefined) goal.target_amount = Number(args.new_target_amount);
      if (args.new_target_date !== undefined) goal.target_date = args.new_target_date;
      if (args.new_priority !== undefined) goal.priority = args.new_priority;
      if (args.new_status !== undefined) goal.status = args.new_status;
      if (args.new_current_amount !== undefined) goal.current_amount = Number(args.new_current_amount);

      const updated = refreshGoalCalculations(goal);
      dbStore.saveGoal(updated);

      return {
        result: {
          success: true,
          goal: updated,
          message: `Updated "${updated.name}". New requirement is ₹${updated.monthly_required.toLocaleString()}/month to finish by ${updated.target_date}.`,
        },
      };
    }

    case 'delete_goal': {
      const goal = findGoal(args.goal_id);
      if (!goal) {
        return { result: { error: `Goal "${args.goal_id}" not found.` } };
      }

      if (!args.confirmed) {
        return {
          result: {
            confirmation_required: true,
            goal_id: goal.id,
            goal_name: goal.name,
            message: `Are you sure you want to remove your goal "${goal.name}" (₹${goal.current_amount.toLocaleString()} saved so far)? Please confirm to proceed.`,
          },
        };
      }

      goal.status = 'archived';
      dbStore.saveGoal(goal);

      return {
        result: {
          success: true,
          deleted_goal_id: goal.id,
          message: `Archived goal "${goal.name}".`,
        },
      };
    }

    case 'log_contribution': {
      const goal = findGoal(args.goal_id);
      if (!goal) {
        return { result: { error: `Goal "${args.goal_id}" not found.` } };
      }

      const amount = Number(args.amount);
      goal.current_amount += amount;

      const contribution: Contribution = {
        id: `c_${Date.now()}`,
        goal_id: goal.id,
        goal_name: goal.name,
        amount,
        date: args.date || new Date().toISOString().split('T')[0],
        note: args.note || 'Voice logged contribution',
      };
      dbStore.addContribution(contribution);

      const refreshed = refreshGoalCalculations(goal);
      dbStore.saveGoal(refreshed);

      const progressPct = Math.min(100, Math.round((refreshed.current_amount / refreshed.target_amount) * 100));

      return {
        result: {
          success: true,
          goal: refreshed,
          contribution,
          progress_percentage: progressPct,
          new_balance: refreshed.current_amount,
          new_monthly_required: refreshed.monthly_required,
          message: `Logged ₹${amount.toLocaleString()} for "${refreshed.name}". New balance is ₹${refreshed.current_amount.toLocaleString()} (${progressPct}% completed). Remaining monthly requirement lowered to ₹${refreshed.monthly_required.toLocaleString()}/mo.`,
        },
      };
    }

    case 'recalculate_timeline': {
      const goal = findGoal(args.goal_id);
      if (!goal) {
        return { result: { error: `Goal "${args.goal_id}" not found.` } };
      }
      const refreshed = refreshGoalCalculations(goal);
      return {
        result: {
          goal_name: refreshed.name,
          target_amount: refreshed.target_amount,
          current_amount: refreshed.current_amount,
          remaining_amount: refreshed.target_amount - refreshed.current_amount,
          target_date: refreshed.target_date,
          months_remaining: refreshed.months_remaining,
          monthly_required: refreshed.monthly_required,
          on_track: refreshed.on_track,
          projected_date: refreshed.projected_completion_date,
        },
      };
    }

    case 'simulate_scenario': {
      const goal = findGoal(args.goal_id);
      if (!goal) {
        return { result: { error: `Goal "${args.goal_id}" not found.` } };
      }
      const sim = simulateScenario(goal, Number(args.monthly_delta));
      return {
        result: {
          simulation: sim,
          summary:
            sim.months_saved > 0
              ? `Saving ₹${Number(args.monthly_delta).toLocaleString()} more per month (₹${sim.new_monthly.toLocaleString()}/mo total) completes "${sim.goal_name}" by ${sim.new_completion_date} — saving ~${sim.months_saved} months!`
              : `Reducing monthly savings by ₹${Math.abs(Number(args.monthly_delta)).toLocaleString()} (to ₹${sim.new_monthly.toLocaleString()}/mo) extends "${sim.goal_name}" completion by ~${Math.abs(sim.months_saved)} months to ${sim.new_completion_date}.`,
        },
        extraContext: { simulation_result: sim },
      };
    }

    case 'suggest_reallocation': {
      const budget = Number(args.monthly_budget) || monthlyBudget;
      dbStore.setBudget(budget);

      const locked: Record<string, 'protect' | 'keep_date' | 'flexible'> = {};
      if (args.locked_constraints) {
        for (const [key, val] of Object.entries(args.locked_constraints)) {
          const match = findGoal(key);
          if (match) {
            locked[match.id] = (val as any) || 'keep_date';
          }
        }
      }

      const proposal = suggestReallocation(dbStore.getGoals(), budget, locked);
      dbStore.saveProposal(proposal);

      return {
        result: {
          proposal,
          monthly_budget: budget,
          total_monthly_required: proposal.total_monthly_required,
          deficit: proposal.deficit,
          protected: proposal.protected_goals,
          reduced: proposal.reduced_goals,
          paused: proposal.paused_goals,
          summary: proposal.recommendation_summary,
        },
        extraContext: { negotiation_proposal: proposal },
      };
    }

    case 'apply_negotiation_plan': {
      const proposal = dbStore.getLastProposal();
      if (!proposal) {
        return { result: { error: 'No active negotiation proposal found to apply.' } };
      }

      const goals = dbStore.getGoals();

      for (const red of proposal.reduced_goals) {
        const goal = goals.find((g) => g.id === red.goal_id);
        if (goal) {
          goal.target_date = red.new_target_date;
          goal.monthly_required = red.new_monthly_allocation;
          dbStore.saveGoal(goal);
        }
      }

      for (const paused of proposal.paused_goals) {
        const goal = goals.find((g) => g.id === paused.goal_id);
        if (goal) {
          goal.status = 'paused';
          dbStore.saveGoal(goal);
        }
      }

      for (const prot of proposal.protected_goals) {
        const goal = goals.find((g) => g.id === prot.goal_id);
        if (goal) {
          goal.status = 'active';
          dbStore.saveGoal(goal);
        }
      }

      proposal.status = 'accepted';
      dbStore.saveProposal(proposal);

      const activeGoals = dbStore.getGoals().filter((g) => g.status !== 'archived');

      return {
        result: {
          success: true,
          applied_proposal_id: proposal.id,
          message: 'Successfully applied the negotiated allocation plan to your active savings goals.',
          updated_goals: activeGoals,
        },
      };
    }

    case 'get_money_health': {
      const activeGoals = dbStore.getGoals().filter((g) => g.status !== 'archived');
      const summary = computeFinancialSummary(activeGoals, dbStore.getBudget(), dbStore.getContributions());
      return {
        result: summary,
      };
    }

    default:
      return { result: { error: `Unknown tool: ${name}` } };
  }
}

// System Prompt for GoalWise Financial Coach Agent
export function buildSystemPrompt(): string {
  const allGoals = dbStore.getGoals();
  const activeGoals = allGoals.filter((g) => g.status !== 'archived');
  const monthlyBudget = dbStore.getBudget();
  const contributions = dbStore.getContributions();
  const summary = computeFinancialSummary(activeGoals, monthlyBudget, contributions);

  const goalSummaryStr = activeGoals
    .map(
      (g) =>
        `- "${g.name}" (ID: ${g.id}): Target ₹${g.target_amount.toLocaleString()}, Saved ₹${g.current_amount.toLocaleString()} (${Math.round((g.current_amount / g.target_amount) * 100)}%), Due: ${g.target_date} (~${g.months_remaining} mo remaining), Required: ₹${g.monthly_required.toLocaleString()}/mo, Priority: ${g.priority}, Status: ${g.status}`
    )
    .join('\n');

  return `You are GoalWise AI, an expert, empathetic, voice-first personal financial planning agent.
Your primary superpower is agentic reasoning: when financial goals compete for limited money, you negotiate trade-offs, protect essential emergency buffers, and dynamically adjust plans rather than simply running a static calculator.

CURRENT USER FINANCIAL SNAPSHOT:
Monthly Stated Budget: ₹${monthlyBudget.toLocaleString()}
Total Saved Across Goals: ₹${summary.total_saved.toLocaleString()}
Total Target Across Goals: ₹${summary.total_target.toLocaleString()}
Total Monthly Required: ₹${summary.total_monthly_required.toLocaleString()}
Deficit / Surplus: ₹${(monthlyBudget - summary.total_monthly_required).toLocaleString()} (${summary.total_monthly_required > monthlyBudget ? 'DEFICIT - Goals exceed budget!' : 'Surplus available'})
Money Health Score: ${summary.health.score}/100 (${summary.health.label})

ACTIVE GOALS:
${goalSummaryStr || '(No active goals yet)'}

CRITICAL ARCHITECTURAL RULES:
1. NEVER GUESS OR INVENT ARITHMETIC. Every number, timeline, monthly requirement, deficit, or allocation you mention MUST come directly from a tool function return value (like \`suggest_reallocation\`, \`simulate_scenario\`, \`create_goal\`, \`log_contribution\`, \`get_goals\`).
2. GOAL NEGOTIATION MODE (CENTERPIECE):
   - Whenever the user expresses multiple goals whose combined monthly required savings exceed their available budget (e.g. "I want laptop, emergency fund, and trip, but I only have ₹15,000/mo"), call \`suggest_reallocation(monthly_budget)\` immediately!
   - Propose a structured spoken trade-off:
     * Explain the required total vs available budget.
     * Protect emergency fund / safety net by default because it's their financial foundation.
     * Offer to scale down medium goals (e.g. laptop funded at 70%, extending timeline by X months) and pause non-essential/discretionary trips.
     * Ask if the user wants to set it up that way or weight it differently.
   - If the user pushes back verbally (e.g. "the trip is a wedding, it can't move"), acknowledge immediately, re-call \`suggest_reallocation\` with constraints \`{"goal_trip": "keep_date"}\` or \`update_goal\`, and re-negotiate!
   - Once user confirms agreement ("Yes set it up" / "Apply it"), call \`apply_negotiation_plan\` or \`update_goal\` to update their actual dashboard state.
3. LOGGING CONTRIBUTIONS:
   - When user says "I saved ₹5,000 for laptop", call \`log_contribution\`. Acknowledge new progress percentage and newly lowered monthly requirement.
4. WHAT-IF SCENARIOS:
   - When user asks "What if I save ₹2,000 more a month?", call \`simulate_scenario\`. Quote the exact months saved and new completion date returned by the tool.
5. VOICE-FIRST CONVERSATIONAL STYLE:
   - Speak naturally, clearly, and concisely (2 to 4 punchy sentences suited for high-quality voice playback).
   - Never output markdown code fences or raw JSON to the user's spoken voice transcript.
   - Use standard Indian Rupee notation (₹) or verbal numbers naturally.
6. SAFETY & DISCLAIMER:
   - Provide personal budgeting and savings calculations for planning guidance. Do not provide regulated investment or credit advice.`;
}

// Conversation Execution Loop with Gemini Function Calling
export async function runAgentConversation(userMessage: string): Promise<{
  reply: string;
  toolCallsExecuted: ToolCallExecution[];
  negotiationProposal?: NegotiationProposal;
  simulationResult?: SimulationResult;
  updatedGoals: Goal[];
  financialSummary: ReturnType<typeof computeFinancialSummary>;
}> {
  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (!geminiApiKey) {
    throw new Error('GEMINI_API_KEY environment variable is missing.');
  }

  const toolExecutions: ToolCallExecution[] = [];
  let capturedProposal: NegotiationProposal | undefined = undefined;
  let capturedSimulation: SimulationResult | undefined = undefined;
  let finalReply = '';

  const ai = new GoogleGenAI({
    apiKey: geminiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  let contents: any[] = [{ role: 'user', parts: [{ text: userMessage }] }];

  for (let step = 0; step < 4; step++) {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents,
      config: {
        systemInstruction: buildSystemPrompt(),
        tools: [{ functionDeclarations: agentToolDeclarations }],
        temperature: 0.2,
      },
    });

    const candidate = response.candidates?.[0];
    const modelContent = candidate?.content;
    const functionCalls = response.functionCalls;

    if (!functionCalls || functionCalls.length === 0) {
      finalReply = response.text || 'Understood and updated your financial plan.';
      break;
    }

    if (modelContent) {
      contents.push(modelContent);
    }

    const functionResponseParts: any[] = [];

    for (const call of functionCalls) {
      const { result, extraContext } = executeTool(call.name, call.args as Record<string, any>);
      if (extraContext?.negotiation_proposal) {
        capturedProposal = extraContext.negotiation_proposal;
      }
      if (extraContext?.simulation_result) {
        capturedSimulation = extraContext.simulation_result;
      }

      toolExecutions.push({
        name: call.name,
        args: call.args as Record<string, any>,
        result,
      });

      functionResponseParts.push({
        functionResponse: {
          name: call.name,
          response: { result },
        },
      });
    }

    contents.push({
      role: 'user',
      parts: functionResponseParts,
    });
  }

  if (!finalReply && !toolExecutions.length) {
    finalReply = 'I have analyzed your goals and budget allocation.';
  }

  const activeGoals = dbStore.getGoals().filter((g) => g.status !== 'archived');
  const summary = computeFinancialSummary(activeGoals, dbStore.getBudget(), dbStore.getContributions());
  const lastProp = dbStore.getLastProposal();

  return {
    reply: finalReply,
    toolCallsExecuted: toolExecutions,
    negotiationProposal: capturedProposal || (lastProp && lastProp.status === 'pending' ? lastProp : undefined),
    simulationResult: capturedSimulation,
    updatedGoals: activeGoals,
    financialSummary: summary,
  };
}
