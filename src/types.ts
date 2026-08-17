export type GoalPriority = 'critical' | 'high' | 'medium' | 'low';
export type GoalStatus = 'active' | 'paused' | 'completed' | 'archived';
export type GoalCategory = 'safety_net' | 'electronics' | 'travel' | 'vehicle' | 'education' | 'housing' | 'lifestyle' | 'other';

export interface Goal {
  id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  target_date: string; // YYYY-MM-DD
  priority: GoalPriority;
  category: GoalCategory;
  status: GoalStatus;
  monthly_required: number;
  months_remaining: number;
  on_track: boolean;
  projected_completion_date?: string;
  created_at: string;
  notes?: string;
}

export interface Contribution {
  id: string;
  goal_id: string;
  goal_name?: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface ProtectedGoalAllocation {
  goal_id: string;
  name: string;
  monthly_allocation: number;
  target_date: string;
  reasoning: string;
  priority: GoalPriority;
}

export interface ReducedGoalAllocation {
  goal_id: string;
  name: string;
  old_monthly_required: number;
  new_monthly_allocation: number;
  old_target_date: string;
  new_target_date: string;
  months_extended: number;
  reasoning: string;
  priority: GoalPriority;
}

export interface PausedGoalAllocation {
  goal_id: string;
  name: string;
  old_monthly_required: number;
  reasoning: string;
  priority: GoalPriority;
}

export interface NegotiationProposal {
  id: string;
  timestamp: string;
  monthly_budget: number;
  total_monthly_required: number;
  deficit: number;
  recommendation_summary: string;
  protected_goals: ProtectedGoalAllocation[];
  reduced_goals: ReducedGoalAllocation[];
  paused_goals: PausedGoalAllocation[];
  affected_goal_ids: string[];
  status: 'pending' | 'accepted' | 'rejected' | 'modified';
}

export interface SimulationTrajectoryPoint {
  month: string;
  baseline: number;
  simulated: number;
  target: number;
}

export interface SimulationResult {
  goal_id: string;
  goal_name: string;
  target_amount: number;
  current_amount: number;
  target_date: string;
  current_monthly: number;
  monthly_delta: number;
  new_monthly: number;
  current_completion_date: string;
  new_completion_date: string;
  months_saved: number; // positive means saved, negative means delayed
  trajectory: SimulationTrajectoryPoint[];
}

export interface MoneyHealth {
  score: number; // 0 to 100
  label: 'Excellent' | 'Strong' | 'Needs Rebalancing' | 'At Risk';
  on_track_ratio: number;
  emergency_fund_status: 'Healthy' | 'Building' | 'Missing';
  monthly_budget_utilization: number;
  description: string;
}

export interface FinancialSummary {
  total_saved: number;
  total_target: number;
  total_monthly_required: number;
  monthly_budget: number;
  active_goals_count: number;
  completed_goals_count: number;
  health: MoneyHealth;
}

export interface ToolCallExecution {
  name: string;
  args: Record<string, any>;
  result: any;
  explanation?: string;
}

export interface ConversationTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  audio_url?: string;
  tool_calls?: ToolCallExecution[];
  negotiation_proposal?: NegotiationProposal;
  simulation_result?: SimulationResult;
}

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';
