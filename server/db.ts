import initSqlJs, { Database } from 'sql.js';
import fs from 'fs';
import path from 'path';
import {
  Goal,
  Contribution,
  NegotiationProposal,
  ConversationTurn,
  GoalPriority,
  GoalCategory,
} from '../src/types.ts';
import { refreshGoalCalculations } from './mathEngine.ts';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'goalwise.sqlite');

export class SQLiteFinancialStore {
  private db: Database | null = null;
  private isInitialized: boolean = false;

  // Initialize SQLite database instance and tables
  public async init(): Promise<void> {
    if (this.isInitialized && this.db) return;

    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    const SQL = await initSqlJs();

    if (fs.existsSync(DB_PATH)) {
      try {
        const fileBuffer = fs.readFileSync(DB_PATH);
        this.db = new SQL.Database(fileBuffer);
      } catch (e) {
        console.warn('Could not read existing SQLite DB, creating fresh one:', e);
        this.db = new SQL.Database();
      }
    } else {
      this.db = new SQL.Database();
    }

    this.createTables();

    // Check if goals table is empty; if so, seed initial demo goals
    const goalsCount = this.getGoalsCount();
    if (goalsCount === 0) {
      this.seedDefaultGoals();
    }

    this.isInitialized = true;
    this.persistToDisk();
  }

  private createTables() {
    if (!this.db) return;

    this.db.run(`
      CREATE TABLE IF NOT EXISTS goals (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        target_amount REAL NOT NULL,
        current_amount REAL NOT NULL,
        target_date TEXT NOT NULL,
        priority TEXT NOT NULL,
        category TEXT NOT NULL,
        status TEXT NOT NULL,
        monthly_required REAL NOT NULL,
        months_remaining REAL NOT NULL,
        on_track INTEGER NOT NULL,
        projected_completion_date TEXT NOT NULL,
        created_at TEXT NOT NULL,
        notes TEXT
      );

      CREATE TABLE IF NOT EXISTS contributions (
        id TEXT PRIMARY KEY,
        goal_id TEXT NOT NULL,
        goal_name TEXT NOT NULL,
        amount REAL NOT NULL,
        date TEXT NOT NULL,
        note TEXT
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS proposals (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS conversation_history (
        id TEXT PRIMARY KEY,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        metadata TEXT
      );
    `);
  }

  private persistToDisk() {
    if (!this.db) return;
    try {
      const data = this.db.export();
      const buffer = Buffer.from(data);
      fs.writeFileSync(DB_PATH, buffer);
    } catch (err) {
      console.error('Error persisting SQLite database to disk:', err);
    }
  }

  private getGoalsCount(): number {
    if (!this.db) return 0;
    try {
      const res = this.db.exec('SELECT COUNT(*) as count FROM goals');
      if (res.length > 0 && res[0].values.length > 0) {
        return Number(res[0].values[0][0]);
      }
    } catch (err) {
      console.warn('Error counting goals:', err);
    }
    return 0;
  }

  public seedDefaultGoals() {
    if (!this.db) return;

    this.db.run('DELETE FROM goals');
    this.db.run('DELETE FROM contributions');
    this.db.run('DELETE FROM proposals');
    this.db.run('DELETE FROM conversation_history');

    const today = new Date();
    const addMonths = (m: number) => {
      const d = new Date(today);
      d.setMonth(d.getMonth() + m);
      return d.toISOString().split('T')[0];
    };

    const defaultGoals: Goal[] = [
      {
        id: 'goal_laptop',
        name: 'MacBook Pro / Work Laptop',
        target_amount: 80000,
        current_amount: 16000,
        target_date: addMonths(8),
        priority: 'high',
        category: 'electronics',
        status: 'active',
        monthly_required: 8000,
        months_remaining: 8,
        on_track: true,
        projected_completion_date: addMonths(8),
        created_at: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString(),
        notes: 'Required for freelance design work and development.',
      },
      {
        id: 'goal_emergency',
        name: 'Emergency Safety Buffer (3 Months)',
        target_amount: 60000,
        current_amount: 20000,
        target_date: addMonths(5),
        priority: 'critical',
        category: 'safety_net',
        status: 'active',
        monthly_required: 8000,
        months_remaining: 5,
        on_track: true,
        projected_completion_date: addMonths(5),
        created_at: new Date(Date.now() - 60 * 24 * 3600 * 1000).toISOString(),
        notes: 'Living expenses buffer kept in liquid high-yield account.',
      },
      {
        id: 'goal_trip',
        name: 'Goa Wedding Trip',
        target_amount: 30000,
        current_amount: 6000,
        target_date: addMonths(4),
        priority: 'high',
        category: 'travel',
        status: 'active',
        monthly_required: 6000,
        months_remaining: 4,
        on_track: true,
        projected_completion_date: addMonths(4),
        created_at: new Date(Date.now() - 15 * 24 * 3600 * 1000).toISOString(),
        notes: 'Flights and accommodation for friend’s wedding.',
      },
    ];

    const seededGoals = defaultGoals.map(refreshGoalCalculations);

    for (const g of seededGoals) {
      this.saveGoal(g);
    }

    const defaultContributions: Contribution[] = [
      {
        id: 'c1',
        goal_id: 'goal_laptop',
        goal_name: 'MacBook Pro / Work Laptop',
        amount: 8000,
        date: new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString().split('T')[0],
        note: 'Freelance client milestone payout',
      },
      {
        id: 'c2',
        goal_id: 'goal_emergency',
        goal_name: 'Emergency Safety Buffer (3 Months)',
        amount: 10000,
        date: new Date(Date.now() - 28 * 24 * 3600 * 1000).toISOString().split('T')[0],
        note: 'Monthly salary savings allocation',
      },
    ];

    for (const c of defaultContributions) {
      this.addContribution(c);
    }

    this.setBudget(15000);
    this.persistToDisk();
  }

  public resetToCleanSlate() {
    if (!this.db) return;
    this.db.run('DELETE FROM goals');
    this.db.run('DELETE FROM contributions');
    this.db.run('DELETE FROM proposals');
    this.db.run('DELETE FROM conversation_history');
    this.setBudget(15000);
    this.persistToDisk();
  }

  public getGoals(): Goal[] {
    if (!this.db) return [];
    try {
      const res = this.db.exec('SELECT * FROM goals ORDER BY created_at ASC');
      if (res.length === 0 || res[0].values.length === 0) return [];

      const columns = res[0].columns;
      const goals: Goal[] = res[0].values.map((row) => {
        const obj: any = {};
        columns.forEach((col, idx) => {
          obj[col] = row[idx];
        });
        return {
          id: String(obj.id),
          name: String(obj.name),
          target_amount: Number(obj.target_amount),
          current_amount: Number(obj.current_amount),
          target_date: String(obj.target_date),
          priority: obj.priority as GoalPriority,
          category: obj.category as GoalCategory,
          status: obj.status as any,
          monthly_required: Number(obj.monthly_required),
          months_remaining: Number(obj.months_remaining),
          on_track: Boolean(obj.on_track),
          projected_completion_date: String(obj.projected_completion_date),
          created_at: String(obj.created_at),
          notes: obj.notes ? String(obj.notes) : undefined,
        };
      });

      return goals.map(refreshGoalCalculations);
    } catch (err) {
      console.error('Error querying goals from SQLite:', err);
      return [];
    }
  }

  public getGoalById(id: string): Goal | null {
    const all = this.getGoals();
    return all.find((g) => g.id === id) || null;
  }

  public saveGoal(goal: Goal): void {
    if (!this.db) return;
    const refreshed = refreshGoalCalculations(goal);

    const stmt = `
      INSERT INTO goals (
        id, name, target_amount, current_amount, target_date, priority,
        category, status, monthly_required, months_remaining, on_track,
        projected_completion_date, created_at, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        target_amount = excluded.target_amount,
        current_amount = excluded.current_amount,
        target_date = excluded.target_date,
        priority = excluded.priority,
        category = excluded.category,
        status = excluded.status,
        monthly_required = excluded.monthly_required,
        months_remaining = excluded.months_remaining,
        on_track = excluded.on_track,
        projected_completion_date = excluded.projected_completion_date,
        notes = excluded.notes;
    `;

    this.db.run(stmt, [
      refreshed.id,
      refreshed.name,
      refreshed.target_amount,
      refreshed.current_amount,
      refreshed.target_date,
      refreshed.priority,
      refreshed.category,
      refreshed.status,
      refreshed.monthly_required,
      refreshed.months_remaining,
      refreshed.on_track ? 1 : 0,
      refreshed.projected_completion_date,
      refreshed.created_at,
      refreshed.notes || null,
    ]);

    this.persistToDisk();
  }

  public deleteGoal(id: string): boolean {
    if (!this.db) return false;
    this.db.run('DELETE FROM goals WHERE id = ?', [id]);
    this.persistToDisk();
    return true;
  }

  public getContributions(): Contribution[] {
    if (!this.db) return [];
    try {
      const res = this.db.exec('SELECT * FROM contributions ORDER BY date DESC');
      if (res.length === 0 || res[0].values.length === 0) return [];
      const columns = res[0].columns;
      return res[0].values.map((row) => {
        const obj: any = {};
        columns.forEach((col, idx) => {
          obj[col] = row[idx];
        });
        return {
          id: String(obj.id),
          goal_id: String(obj.goal_id),
          goal_name: String(obj.goal_name),
          amount: Number(obj.amount),
          date: String(obj.date),
          note: obj.note ? String(obj.note) : undefined,
        };
      });
    } catch (err) {
      console.error('Error reading contributions from SQLite:', err);
      return [];
    }
  }

  public addContribution(c: Contribution): void {
    if (!this.db) return;
    this.db.run(
      'INSERT INTO contributions (id, goal_id, goal_name, amount, date, note) VALUES (?, ?, ?, ?, ?, ?)',
      [c.id, c.goal_id, c.goal_name, c.amount, c.date, c.note || null]
    );
    this.persistToDisk();
  }

  public getBudget(): number {
    if (!this.db) return 15000;
    try {
      const res = this.db.exec("SELECT value FROM settings WHERE key = 'monthly_budget'");
      if (res.length > 0 && res[0].values.length > 0) {
        return Number(res[0].values[0][0]) || 15000;
      }
    } catch {
      // fallback
    }
    return 15000;
  }

  public setBudget(amount: number): void {
    if (!this.db) return;
    this.db.run(
      "INSERT INTO settings (key, value) VALUES ('monthly_budget', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      [String(amount)]
    );
    this.persistToDisk();
  }

  public getLastProposal(): NegotiationProposal | null {
    if (!this.db) return null;
    try {
      const res = this.db.exec("SELECT data FROM proposals WHERE status = 'pending' ORDER BY created_at DESC LIMIT 1");
      if (res.length > 0 && res[0].values.length > 0) {
        const jsonStr = String(res[0].values[0][0]);
        return JSON.parse(jsonStr);
      }
    } catch (err) {
      console.warn('Error reading last proposal:', err);
    }
    return null;
  }

  public saveProposal(proposal: NegotiationProposal | null): void {
    if (!this.db) return;
    if (!proposal) {
      this.db.run("UPDATE proposals SET status = 'dismissed' WHERE status = 'pending'");
    } else {
      this.db.run(
        "INSERT INTO proposals (id, data, status, created_at) VALUES (?, ?, ?, ?)",
        [proposal.id, JSON.stringify(proposal), proposal.status, new Date().toISOString()]
      );
    }
    this.persistToDisk();
  }

  public getHistory(): ConversationTurn[] {
    if (!this.db) return [];
    try {
      const res = this.db.exec('SELECT * FROM conversation_history ORDER BY timestamp ASC');
      if (res.length === 0 || res[0].values.length === 0) return [];
      const columns = res[0].columns;
      return res[0].values.map((row) => {
        const obj: any = {};
        columns.forEach((col, idx) => {
          obj[col] = row[idx];
        });
        const meta = obj.metadata ? JSON.parse(obj.metadata) : {};
        return {
          id: String(obj.id),
          role: obj.role as 'user' | 'assistant',
          content: String(obj.content),
          timestamp: String(obj.timestamp),
          ...meta,
        };
      });
    } catch (err) {
      console.warn('Error reading history:', err);
      return [];
    }
  }

  public addHistoryTurn(turn: ConversationTurn): void {
    if (!this.db) return;
    const meta = {
      tool_calls: turn.tool_calls,
      negotiation_proposal: turn.negotiation_proposal,
      simulation_result: turn.simulation_result,
    };
    this.db.run(
      'INSERT INTO conversation_history (id, role, content, timestamp, metadata) VALUES (?, ?, ?, ?, ?)',
      [turn.id, turn.role, turn.content, turn.timestamp, JSON.stringify(meta)]
    );
    this.persistToDisk();
  }
}

export const dbStore = new SQLiteFinancialStore();
