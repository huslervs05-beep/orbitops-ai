import React, { useEffect, useState } from 'react';
import { Save, Cpu, Sun, Moon, Webhook } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { AiModeBanner } from '../../components/ui/Common';

export default function SettingsPage() {
  const { user, setUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    name: user?.name || '',
    companyName: user?.companyName || '',
    n8nWebhookUrl: user?.n8nWebhookUrl || '',
    autoScoreLeads: user?.autoScoreLeads ?? true,
  });
  const [aiStatus, setAiStatus] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/ai/status').then((res) => setAiStatus(res.aiStatus)).catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/auth/settings', form);
      setUser(res.user);
      showToast('Settings saved to PostgreSQL', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <div className="text-[11px] font-mono text-primary uppercase tracking-widest mb-1">
          SYSTEM CONFIGURATION
        </div>
        <h1 className="font-display text-3xl font-bold text-on-surface">Workspace Settings</h1>
      </div>

      {/* AI Service Diagnostics */}
      <div className="bg-surface-container border border-outline-variant/50 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Cpu className="w-4 h-4 text-primary" /> AI Intelligence Service Status
          </h2>
          <span className="text-xs font-mono text-outline">
            {aiStatus?.reachable ? 'FastAPI Connected' : 'Fallback Active'}
          </span>
        </div>
        <AiModeBanner
          isFallback={aiStatus ? aiStatus.mode !== 'live-gemini' : true}
          modelUsed={aiStatus?.model || 'demo-fallback-heuristic'}
          notice={
            aiStatus?.geminiConfigured
              ? undefined
              : 'GEMINI_API_KEY is not set in ai-service/.env. Demo fallback mode is active so all workflows remain functional.'
          }
        />
      </div>

      {/* Appearance */}
      <div className="bg-surface-container border border-outline-variant/50 p-6 flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-bold">Interface Theme</h2>
          <p className="text-xs font-mono text-outline">Switch between Obsidian Dark and Daylight Operational modes.</p>
        </div>
        <button
          onClick={toggleTheme}
          className="px-4 py-2.5 border border-outline-variant bg-surface-low hover:border-primary text-xs font-mono uppercase inline-flex items-center gap-2"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-tertiary" /> : <Moon className="w-4 h-4 text-secondary" />}
          Current: {theme.toUpperCase()}
        </button>
      </div>

      {/* Profile & Integrations */}
      <form onSubmit={handleSave} className="bg-surface-container border border-outline-variant/50 p-6 space-y-5 text-xs font-mono">
        <h2 className="font-display text-lg font-bold text-on-surface">Operator Profile &amp; Automation</h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <label className="space-y-1">
            <span className="text-outline uppercase">Operator Name</span>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface"
            />
          </label>
          <label className="space-y-1">
            <span className="text-outline uppercase">Company / Workspace</span>
            <input
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-outline uppercase flex items-center gap-1.5">
            <Webhook className="w-3.5 h-3.5 text-primary" /> n8n Automation Webhook URL (Optional)
          </span>
          <input
            type="url"
            value={form.n8nWebhookUrl}
            onChange={(e) => setForm({ ...form, n8nWebhookUrl: e.target.value })}
            placeholder="https://your-n8n-instance/webhook/orbitops-approved"
            className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface"
          />
          <span className="text-[10px] text-outline block">
            When configured, approving items in the Approval Queue dispatches a signed payload to this n8n webhook.
          </span>
        </label>

        <label className="flex items-center gap-2 text-on-surface-variant">
          <input
            type="checkbox"
            checked={form.autoScoreLeads}
            onChange={(e) => setForm({ ...form, autoScoreLeads: e.target.checked })}
          />
          Auto-score newly created and imported leads using AI service
        </label>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-primary text-on-primary font-bold uppercase inline-flex items-center gap-2"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
