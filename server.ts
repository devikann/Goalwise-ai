import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { GoogleGenAI, Modality } from '@google/genai';
import {
  initAgentStore,
  runAgentConversation,
  executeTool,
} from './server/agent.ts';
import { dbStore } from './server/db.ts';
import {
  computeFinancialSummary,
  refreshGoalCalculations,
  suggestReallocation,
  simulateScenario,
} from './server/mathEngine.ts';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Initialize SQLite persistence before handling routes
  await initAgentStore();
  console.log('[GoalWise Server] SQLite Persistence initialized.');

  // Middleware
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Helper for lazy Gemini client
  const getGenAI = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  };

  // -------------------------------------------------------------
  // API Routes
  // -------------------------------------------------------------

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'GoalWise AI',
      persistence: 'SQLite (Acid disk-synced)',
      timestamp: new Date().toISOString(),
    });
  });

  // Get current financial summary and goals
  app.get('/api/goals', (req, res) => {
    try {
      const activeGoals = dbStore.getGoals().filter((g) => g.status !== 'archived').map(refreshGoalCalculations);
      const budget = dbStore.getBudget();
      const contributions = dbStore.getContributions();
      const summary = computeFinancialSummary(activeGoals, budget, contributions);
      res.json({
        goals: activeGoals,
        contributions,
        monthly_budget: budget,
        summary,
        last_proposal: dbStore.getLastProposal(),
      });
    } catch (err: any) {
      console.error('Error fetching goals:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // Get financial summary
  app.get('/api/summary', (req, res) => {
    try {
      const activeGoals = dbStore.getGoals().filter((g) => g.status !== 'archived').map(refreshGoalCalculations);
      const budget = dbStore.getBudget();
      const contributions = dbStore.getContributions();
      const summary = computeFinancialSummary(activeGoals, budget, contributions);
      res.json(summary);
    } catch (err: any) {
      console.error('Error fetching summary:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // Get contributions
  app.get('/api/contributions', (req, res) => {
    try {
      res.json(dbStore.getContributions());
    } catch (err: any) {
      console.error('Error fetching contributions:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // Log Contribution via general route
  app.post('/api/contributions', (req, res) => {
    try {
      const { goal_id, amount, note, date } = req.body;
      const toolRes = executeTool('log_contribution', {
        goal_id,
        amount: Number(amount),
        date: date || new Date().toISOString().split('T')[0],
        note,
      });
      const activeGoals = dbStore.getGoals().filter((g) => g.status !== 'archived');
      const summary = computeFinancialSummary(activeGoals, dbStore.getBudget(), dbStore.getContributions());
      res.json({
        ...toolRes.result,
        summary,
        goals: activeGoals,
        contributions: dbStore.getContributions(),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Create Goal
  app.post('/api/goals', (req, res) => {
    try {
      const { name, target_amount, target_date, priority, category, initial_amount, notes } = req.body;
      const toolRes = executeTool('create_goal', {
        name,
        target_amount,
        target_date,
        priority,
        category,
        initial_amount,
        notes,
      });
      const activeGoals = dbStore.getGoals().filter((g) => g.status !== 'archived');
      const summary = computeFinancialSummary(activeGoals, dbStore.getBudget(), dbStore.getContributions());
      res.json({ ...toolRes.result, summary, goals: activeGoals });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Update Goal
  app.put('/api/goals/:id', (req, res) => {
    try {
      const goalId = req.params.id;
      const { new_target_amount, new_target_date, new_priority, new_status, new_current_amount } = req.body;
      const toolRes = executeTool('update_goal', {
        goal_id: goalId,
        new_target_amount,
        new_target_date,
        new_priority,
        new_status,
        new_current_amount,
      });
      const activeGoals = dbStore.getGoals().filter((g) => g.status !== 'archived');
      const summary = computeFinancialSummary(activeGoals, dbStore.getBudget(), dbStore.getContributions());
      res.json({ ...toolRes.result, summary, goals: activeGoals });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Delete Goal
  app.delete('/api/goals/:id', (req, res) => {
    try {
      const goalId = req.params.id;
      const confirmed = req.query.confirmed === 'true' || req.body?.confirmed === true;
      const toolRes = executeTool('delete_goal', {
        goal_id: goalId,
        confirmed,
      });
      const activeGoals = dbStore.getGoals().filter((g) => g.status !== 'archived');
      const summary = computeFinancialSummary(activeGoals, dbStore.getBudget(), dbStore.getContributions());
      res.json({ ...toolRes.result, summary, goals: activeGoals });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Log Contribution
  app.post('/api/goals/:id/contribute', (req, res) => {
    try {
      const goalId = req.params.id;
      const { amount, date, note } = req.body;
      const toolRes = executeTool('log_contribution', {
        goal_id: goalId,
        amount: Number(amount),
        date,
        note,
      });
      const activeGoals = dbStore.getGoals().filter((g) => g.status !== 'archived');
      const summary = computeFinancialSummary(activeGoals, dbStore.getBudget(), dbStore.getContributions());
      res.json({ ...toolRes.result, summary, goals: activeGoals, contributions: dbStore.getContributions() });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Update Budget
  app.post('/api/budget', (req, res) => {
    try {
      const { monthly_budget } = req.body;
      const budget = Number(monthly_budget) || dbStore.getBudget();
      dbStore.setBudget(budget);
      const activeGoals = dbStore.getGoals().filter((g) => g.status !== 'archived');
      const summary = computeFinancialSummary(activeGoals, budget, dbStore.getContributions());
      res.json({ success: true, monthly_budget: budget, summary, goals: activeGoals });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Run What-If Simulation
  app.post('/api/simulate', (req, res) => {
    try {
      const { goal_id, monthly_delta } = req.body;
      const goal = dbStore.getGoalById(goal_id);
      if (!goal) {
        return res.status(404).json({ error: 'Goal not found' });
      }
      const simulation = simulateScenario(goal, Number(monthly_delta));
      res.json({ simulation });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Apply Negotiation Plan
  app.post('/api/negotiation/apply', (req, res) => {
    try {
      const applyRes = executeTool('apply_negotiation_plan', {});
      const activeGoals = dbStore.getGoals().filter((g) => g.status !== 'archived');
      const budget = dbStore.getBudget();
      const summary = computeFinancialSummary(activeGoals, budget, dbStore.getContributions());
      return res.json({
        ...applyRes.result,
        summary,
        goals: activeGoals,
        contributions: dbStore.getContributions(),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Run Goal Negotiation Reallocation
  app.post('/api/negotiate', (req, res) => {
    try {
      const { monthly_budget, locked_constraints, apply } = req.body;
      const budget = Number(monthly_budget) || dbStore.getBudget();
      dbStore.setBudget(budget);

      if (apply) {
        const applyRes = executeTool('apply_negotiation_plan', {});
        const activeGoals = dbStore.getGoals().filter((g) => g.status !== 'archived');
        const summary = computeFinancialSummary(activeGoals, budget, dbStore.getContributions());
        return res.json({
          ...applyRes.result,
          summary,
          goals: activeGoals,
        });
      }

      const proposal = suggestReallocation(dbStore.getGoals(), budget, locked_constraints || {});
      dbStore.saveProposal(proposal);
      res.json({ proposal });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Reset Demo State
  app.post('/api/reset-demo', (req, res) => {
    try {
      const { mode } = req.body; // 'seed' or 'clean'
      if (mode === 'clean') {
        dbStore.resetToCleanSlate();
      } else {
        dbStore.seedDefaultGoals();
      }
      const activeGoals = dbStore.getGoals().filter((g) => g.status !== 'archived');
      const budget = dbStore.getBudget();
      const contributions = dbStore.getContributions();
      const summary = computeFinancialSummary(activeGoals, budget, contributions);
      res.json({
        success: true,
        goals: activeGoals,
        contributions,
        monthly_budget: budget,
        summary,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Conversational Chat with Gemini Agent (with full tool use)
  app.post('/api/chat', async (req, res) => {
    try {
      const { message } = req.body;
      if (!message || typeof message !== 'string') {
        return res.status(400).json({ error: 'Message text is required.' });
      }

      const conversationResult = await runAgentConversation(message);

      res.json({
        reply: conversationResult.reply,
        tool_calls: conversationResult.toolCallsExecuted,
        toolExecutions: conversationResult.toolCallsExecuted,
        negotiation_proposal: conversationResult.negotiationProposal,
        negotiationProposal: conversationResult.negotiationProposal,
        simulation_result: conversationResult.simulationResult,
        goals_updated: conversationResult.updatedGoals,
        goals: conversationResult.updatedGoals,
        summary: conversationResult.financialSummary,
        contributions: dbStore.getContributions(),
      });
    } catch (err: any) {
      console.error('Chat error:', err);
      res.status(500).json({
        error: err.message || 'Internal error in conversation agent.',
      });
    }
  });

  // Speech-to-Text Transcription via Gemini Multimodal Audio
  app.post('/api/transcribe', async (req, res) => {
    try {
      const { audio_base64, mime_type } = req.body;
      if (!audio_base64) {
        return res.status(400).json({ error: 'Audio base64 data required' });
      }

      const ai = getGenAI();
      const response = await ai.models.generateContent({
        model: 'gemini-3.7-flash',
        contents: [
          {
            parts: [
              {
                inlineData: {
                  mimeType: mime_type || 'audio/webm',
                  data: audio_base64,
                },
              },
              {
                text: 'Transcribe the spoken audio verbatim into plain text. Correctly format numbers, Indian Rupee (₹) amounts, months, and financial terms. Return ONLY the transcribed text without quotes or explanations.',
              },
            ],
          },
        ],
      });

      const text = response.text?.trim() || '';
      res.json({ text });
    } catch (err: any) {
      console.error('Transcription error:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // Text-to-Speech Generation using Gemini TTS
  app.post('/api/speak', async (req, res) => {
    try {
      const { text, voice } = req.body;
      if (!text) {
        return res.status(400).json({ error: 'Text required for TTS' });
      }

      const ai = getGenAI();
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-tts-preview',
        contents: [{ parts: [{ text: text.substring(0, 500) }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voice || 'Kore' },
            },
          },
        },
      });

      const audioBase64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (audioBase64) {
        res.json({ audio_base64: audioBase64, sample_rate: 24000 });
      } else {
        res.json({ fallback: true, message: 'Native browser speech fallback' });
      }
    } catch (err: any) {
      console.warn('Gemini TTS error (will use client fallback):', err.message);
      res.json({ fallback: true, error: err.message });
    }
  });

  // -------------------------------------------------------------
  // Vite & Static Asset Handling
  // -------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GoalWise AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
