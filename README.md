# GoalWise AI — Agentic Voice-First Financial Planning & Goal Negotiation

> **GoalWise AI** is a production-grade, voice-first personal financial planning agent. Rather than acting as a simple calculation form or an LLM that guesses numbers, GoalWise AI combines **Gemini 3.7 Function Calling**, a **Deterministic Mathematical Finance Engine**, and a **Durable SQLite Persistence Layer** with an agentic **Multi-Turn Goal Negotiation Protocol (Protect → Reduce → Pause)**.

---

## 🏛️ System Architecture

```text
GoalWise AI
│
├── Voice Layer
│   ├── Speech-to-Text (Gemini Multimodal Audio + Web Speech API)
│   ├── Waveform Visualizer & Audio Synthesis Player
│   └── Text-to-Speech (Gemini Flash TTS + Native Speech Synthesis Fallback)
│
├── Agent Layer
│   ├── Gemini 3.7 Flash Model
│   ├── Strict Mathematical Grounding (0% LLM arithmetic hallucination)
│   ├── Dynamic Multi-Turn Conversational Memory
│   └── Multi-Step Tool Execution Loop (up to 4 automated reasoning steps)
│
├── Tool Layer
│   ├── Goal Management (create_goal, get_goals, update_goal, delete_goal)
│   ├── Contribution Tracking (log_contribution, recalculate_timeline)
│   ├── Goal Negotiation (suggest_reallocation, apply_negotiation_plan)
│   ├── What-if Simulation (simulate_scenario)
│   └── Financial Health Assessment (get_money_health)
│
├── Deterministic Finance Engine
│   ├── Timeline Calculation (t = ⌈(Target - Saved) / Monthly⌉)
│   ├── Monthly Requirement Derivation (M = (Target - Saved) / Months)
│   ├── Conflict Detection & Deficit Analysis (Budget vs. Sum of Active Goals)
│   └── Money Health Score Algorithm (0–100 Weighted Matrix)
│
└── Persistence Layer (SQLite / ACID Disk Synced)
    ├── data/goalwise.sqlite (Goals, Contributions, Proposals, Settings)
    ├── Schema Versioning & Auto-Migration
    └── Transactional Write-Through Cache
```

---

## 🌟 The Core Differentiator: Multi-Turn Goal Negotiation

### The Real-World Problem
When individuals set financial goals (e.g., buying a laptop, creating an emergency cushion, booking a holiday), their desired monthly savings often exceed their actual discretionary budget.

Traditional apps either:
1. **Silently accept conflicting inputs** (leading to failure), or
2. **Output a cold error message**: *"You don't have enough money."*

### GoalWise Solution: Protect → Reduce → Pause
When the user's active goals demand more than their available budget (e.g., ₹22,000/mo needed vs. ₹15,000/mo budget), GoalWise triggers **Goal Negotiation Mode**:

```text
   ┌────────────────────────────────────────────────────────┐
   │       Total Required: ₹22,000/mo  |  Budget: ₹15,000/mo │
   │                   Deficit: -₹7,000/mo                   │
   └───────────────────────────┬────────────────────────────┘
                               │
                               ▼
   ┌────────────────────────────────────────────────────────┐
   │ 1. PROTECT (Critical / Safety Net)                     │
   │    • Emergency Fund (₹8,000/mo) kept 100% intact       │
   │    • Rationale: Financial foundation cannot be broken. │
   └───────────────────────────┬────────────────────────────┘
                               │
                               ▼
   ┌────────────────────────────────────────────────────────┐
   │ 2. REDUCE & EXTEND (High Priority)                     │
   │    • Work Laptop scaled from ₹8,000/mo down to         │
   │      ₹7,000/mo. Timeline extended +2 months.           │
   └───────────────────────────┬────────────────────────────┘
                               │
                               ▼
   ┌────────────────────────────────────────────────────────┐
   │ 3. PAUSE (Discretionary / Low Priority)                │
   │    • Goa Trip (₹6,000/mo) temporarily paused to stay   │
   │      within the ₹15,000 limit.                         │
   └───────────────────────────┬────────────────────────────┘
                               │
                               ▼
            User Pushback & Dynamic Re-Negotiation
     "Actually, the trip is a wedding. It cannot move."
                               │
                               ▼
   ┌────────────────────────────────────────────────────────┐
   │ Re-negotiated Proposal:                                │
   │  • Emergency Fund: ₹8,000/mo (Protected)               │
   │  • Goa Wedding Trip: ₹6,000/mo (Locked by user)        │
   │  • Laptop: ₹1,000/mo remaining (Timeline extended)     │
   └────────────────────────────────────────────────────────┘
```

### Why This Matters for Technical Assessment
- **Multi-Turn Context Maintenance**: The agent remembers previous state and dynamically updates its constraints when the user pushes back verbally.
- **Explainable Reasoning**: Every recommendation includes a clear, human-understandable justification.
- **User Agency**: The plan is only finalized when the user confirms verbally or clicks *"Accept & Apply Plan"*.

---

## 🧮 Deterministic Financial Engine vs. LLM Hallucinations

LLMs are notorious for arithmetic inaccuracies, hallucinated interest figures, and drift when doing multi-step calculations. 

**GoalWise AI solves this with strict separation of concerns:**
* **LLM's Role**: Natural language understanding, intent extraction, dialogue empathy, and tool dispatch.
* **Deterministic Engine's Role**: 100% of arithmetic, dates, percentages, timelines, deficits, and health scores.

### Core Mathematical Formulations

1. **Monthly Savings Requirement**:
   $$\text{Monthly Required} = \left\lceil \frac{\text{Target Amount} - \text{Current Saved}}{\max(1, \text{Months Remaining})} \right\rceil$$

2. **Projected Completion Date**:
   $$\text{Months Needed} = \left\lceil \frac{\text{Target Amount} - \text{Current Saved}}{\text{Monthly Allocation}} \right\rceil$$
   $$\text{Completion Date} = \text{Current Date} + \text{Months Needed}$$

3. **What-If Delta Simulation**:
   $$\text{New Monthly} = \text{Monthly Required} + \Delta$$
   $$\Delta_{\text{Months}} = \text{Original Months} - \left\lceil \frac{\text{Remaining Amount}}{\text{New Monthly}} \right\rceil$$

4. **Money Health Score (0–100 Weighted Metric)**:
   $$\text{Score} = (\text{Budget Feasibility} \times 0.40) + (\text{Emergency Buffer} \times 0.30) + (\text{On-Track Ratio} \times 0.20) + (\text{Savings Velocity} \times 0.10)$$

---

## 🛠️ Tool Layer & Function Calling Matrix

| Tool Name | Parameters | Purpose | Side Effect |
| :--- | :--- | :--- | :--- |
| `create_goal` | `name`, `target_amount`, `target_date`, `priority`, `category`, `initial_amount` | Creates new financial target | Persisted to SQLite, recalculates timeline |
| `get_goals` | `status_filter` | Queries active goals & totals | Computes real-time budget deficit/surplus |
| `update_goal` | `goal_id`, `new_target_amount`, `new_target_date`, `new_priority`, `new_status` | Modifies parameters | Deterministic recalculation of monthly savings |
| `delete_goal` | `goal_id`, `confirmed` | Safely archives a goal | Requires explicit voice/button confirmation |
| `log_contribution` | `goal_id`, `amount`, `date`, `note` | Records savings deposit | Updates balance, drops future monthly requirement |
| `recalculate_timeline` | `goal_id` | Verifies progress math | Returns exact months remaining & on-track status |
| `simulate_scenario` | `goal_id`, `monthly_delta` | "What if I save +₹X/mo?" | Returns months saved and exact completion date |
| `suggest_reallocation` | `monthly_budget`, `locked_constraints` | Runs Protect→Reduce→Pause | Produces structured negotiation trade-off proposal |
| `apply_negotiation_plan` | `proposal_id` | Applies agreed reallocation | Updates target dates and statuses in SQLite |
| `get_money_health` | *none* | Computes 0–100 Health Score | Aggregates portfolio risk metrics |

---

## 💾 Durable SQLite Persistence

GoalWise uses **WebAssembly SQLite** with write-through disk synchronization (`data/goalwise.sqlite`). 

### Database Schema

```sql
CREATE TABLE goals (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  target_amount REAL NOT NULL,
  current_amount REAL NOT NULL,
  target_date TEXT NOT NULL,
  priority TEXT NOT NULL,       -- 'critical' | 'high' | 'medium' | 'low'
  category TEXT NOT NULL,       -- 'safety_net' | 'electronics' | 'travel' | etc.
  status TEXT NOT NULL,         -- 'active' | 'paused' | 'completed' | 'archived'
  monthly_required REAL NOT NULL,
  months_remaining REAL NOT NULL,
  on_track INTEGER NOT NULL,
  projected_completion_date TEXT NOT NULL,
  created_at TEXT NOT NULL,
  notes TEXT
);

CREATE TABLE contributions (
  id TEXT PRIMARY KEY,
  goal_id TEXT NOT NULL,
  goal_name TEXT NOT NULL,
  amount REAL NOT NULL,
  date TEXT NOT NULL,
  note TEXT
);

CREATE TABLE proposals (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  status TEXT NOT NULL,         -- 'pending' | 'accepted' | 'dismissed'
  created_at TEXT NOT NULL
);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

- **Crash Resilience**: Server reboots or page refreshes retain all user modifications.
- **Clean Reset Utilities**: Supports 1-click reset to pristine state or default assessment seeds.

---

## 🎙️ Demo Script Walkthrough

For evaluating GoalWise AI, follow this 5-step demonstration flow:

### Step 1: Goal Creation by Voice
- **Spoken Input**: *"I want to save ₹80,000 for a laptop in 8 months"*
- **Agent Action**: Calls `create_goal`.
- **Outcome**: Deterministically calculates ₹10,000/mo needed. Goal appears on the interactive canvas.

### Step 2: Log a Savings Contribution
- **Spoken Input**: *"I just saved ₹5,000 for my laptop from freelance work"*
- **Agent Action**: Calls `log_contribution`.
- **Outcome**: Confetti triggers, balance updates, and remaining monthly requirement drops.

### Step 3: What-If Scenario Simulation
- **Spoken Input**: *"What if I save ₹2,000 more a month on my laptop?"*
- **Agent Action**: Calls `simulate_scenario(monthly_delta: +2000)`.
- **Outcome**: Exact calculation showing completion date moves earlier by ~2 months.

### Step 4: Goal Negotiation (Centerpiece)
- **Spoken Input**: *"I want to save for a laptop, emergency fund, and Goa trip, but I only have ₹15,000 a month"*
- **Agent Action**: Calls `suggest_reallocation(monthly_budget: 15000)`.
- **Outcome**: Protects Emergency Fund, reduces Laptop, pauses Goa Trip. Presents interactive negotiation card.

### Step 5: Multi-Turn Pushback & Plan Confirmation
- **Spoken Input**: *"Actually, the Goa trip is my best friend's wedding so it cannot move"*
- **Agent Action**: Calls `suggest_reallocation` with constraint `{"goal_trip": "keep_date"}`.
- **Outcome**: Recomputes trade-off to protect the trip and dynamically adjusts the remaining goals. Spoken confirmation: *"Yes, apply this plan"* commits changes to SQLite.

---

## 💻 Tech Stack & Dependencies

- **Frontend**: React 19, TypeScript, Tailwind CSS, Motion animations, Lucide icons, Canvas-Confetti, Recharts.
- **Backend**: Express 4, Node.js, `@google/genai` (Gemini 3.7 Flash & Gemini TTS), `sql.js` (WebAssembly SQLite).
- **Audio**: Web Audio API waveform visualizer, MediaRecorder WebM streaming, client-side fallback SpeechSynthesis.
- **Development environment**: VS Code deployed on Firebase Hosting.
- **AI tools/platforms used**: Claude, Gemini API Key,

---

## 🔒 Security & Financial Disclaimer

GoalWise AI is built for personal financial planning, timeline tracking, and budgeting organization. It computes mathematical calculations based on user-provided parameters. It does not offer regulated financial, investment, lending, or tax advice.
