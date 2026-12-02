import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Save,
  Trash2,
  User,
  Volume2,
} from 'lucide-react';
import { Layout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { getAvailableVoices, isSpeechSynthesisSupported } from '../lib/voice';

export function SettingsPage() {
  const {
    user,
    refreshUser,
    logout,
    systemStatus,
    localHeuristicOptIn,
    setLocalHeuristicOptIn,
  } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(user?.profile.displayName || '');
  const [bio, setBio] = useState(user?.profile.bio || '');
  const [lifeStage, setLifeStage] = useState(user?.profile.lifeStage || '');
  const [location, setLocation] = useState(user?.profile.location || '');
  const [coreValuesText, setCoreValuesText] = useState(
    (user?.profile.coreValues || []).join(', ')
  );
  const [voicePreference, setVoicePreference] = useState(
    user?.profile.voicePreference || 'default'
  );
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!isSpeechSynthesisSupported()) return;
    const updateVoices = () => setVoices(getAvailableVoices());
    updateVoices();
    window.speechSynthesis.onvoiceschanged = updateVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSavedNotice('');
    try {
      const coreValues = coreValuesText
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
        .slice(0, 8);

      await apiRequest('/profile', {
        method: 'PUT',
        body: JSON.stringify({
          displayName,
          bio,
          lifeStage,
          location,
          coreValues,
          voicePreference,
        }),
      });
      await refreshUser();
      setSavedNotice('Profile and voice preferences saved.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    setError('');
    try {
      await apiRequest('/profile', { method: 'DELETE' });
      await logout().catch(() => {});
      navigate('/');
    } catch (err) {
      setError((err as Error).message);
      setDeleting(false);
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-10 space-y-8">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-sky-300">
            Account &amp; Calibration
          </p>
          <h1 className="font-display text-4xl text-white mt-1">Settings</h1>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">
            {error}
          </div>
        )}
        {savedNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
            <CheckCircle2 className="h-4 w-4" />
            <span>{savedNotice}</span>
          </div>
        )}

        {/* Profile & Voice Form */}
        <form onSubmit={handleSaveProfile} className="glass-panel rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2.5">
            <User className="h-5 w-5 text-violet-300" />
            <h2 className="font-display text-2xl text-white">Profile &amp; Context</h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                Display Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl bg-[#070b18] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-400"
              />
            </div>

            <div>
              <label htmlFor="prof-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                Email
              </label>
              <input
                id="prof-email"
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full rounded-xl bg-[#070b18]/50 border border-white/10 px-3.5 py-2.5 text-sm text-slate-400"
              />
            </div>

            <div>
              <label htmlFor="prof-stage" className="block text-xs font-medium text-slate-300 mb-1.5">
                Current Life Stage
              </label>
              <input
                id="prof-stage"
                type="text"
                value={lifeStage}
                onChange={(e) => setLifeStage(e.target.value)}
                placeholder="e.g., Mid-career pivot, Post-grad transition"
                className="w-full rounded-xl bg-[#070b18] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-400"
              />
            </div>

            <div>
              <label htmlFor="prof-location" className="block text-xs font-medium text-slate-300 mb-1.5">
                Current Location
              </label>
              <input
                id="prof-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Toronto, Canada"
                className="w-full rounded-xl bg-[#070b18] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-400"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prof-values" className="block text-xs font-medium text-slate-300 mb-1.5">
              Core Values (comma-separated)
            </label>
            <input
              id="prof-values"
              type="text"
              value={coreValuesText}
              onChange={(e) => setCoreValuesText(e.target.value)}
              placeholder="Autonomy, Family closeness, Creative mastery"
              className="w-full rounded-xl bg-[#070b18] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-400"
            />
          </div>

          <div>
            <label htmlFor="prof-bio" className="block text-xs font-medium text-slate-300 mb-1.5">
              Personal Context Note
            </label>
            <textarea
              id="prof-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Optional context your Future Selves can keep in mind…"
              className="w-full rounded-xl bg-[#070b18] border border-white/15 p-3 text-sm text-white focus:outline-none focus:border-violet-400"
            />
          </div>

          <div className="pt-2 border-t border-white/10">
            <label
              htmlFor="prof-voice"
              className="flex items-center gap-2 text-xs font-medium text-slate-300 mb-1.5"
            >
              <Volume2 className="h-4 w-4 text-sky-300" />
              Preferred Spoken Voice (Browser SpeechSynthesis)
            </label>
            <select
              id="prof-voice"
              value={voicePreference}
              onChange={(e) => setVoicePreference(e.target.value)}
              className="w-full sm:w-96 rounded-xl bg-[#070b18] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-400"
            >
              <option value="default">Automatic Natural English Voice</option>
              {voices.map((v) => (
                <option key={`${v.name}-${v.lang}`} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-gradient-to-r from-violet-600 to-sky-500 text-white hover:brightness-110 transition disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save Settings'}
          </button>
        </form>

        {/* Server Integration & Environment Configuration Diagnostics */}
        {systemStatus && (
          <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-4">
            <div className="flex items-center gap-2.5">
              <Cpu className="h-5 w-5 text-sky-300" />
              <h2 className="font-display text-2xl text-white">
                AI &amp; External Service Configuration
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              All AI and email secrets remain strictly server-side in <code className="text-slate-200">.env</code>. No API keys are ever exposed to browser code.
            </p>

            <div className="space-y-2.5">
              {systemStatus.requiredEnvVars.map((item) => (
                <div
                  key={item.key}
                  className="rounded-2xl bg-[#070b18]/80 border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-mono text-xs text-white">{item.key}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{item.purpose}</p>
                  </div>
                  <span
                    className={`self-start sm:self-center px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                      item.configured
                        ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                    }`}
                  >
                    {item.configured ? 'Configured' : 'Not Configured'}
                  </span>
                </div>
              ))}
            </div>

            {!systemStatus.aiConfigured && systemStatus.allowLocalSynthesisFallback && (
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4">
                <div className="text-xs text-amber-100">
                  <strong>Transparent Local Heuristic Mode:</strong> Allows end-to-end testing without an external LLM key (clearly labeled as local heuristic output).
                </div>
                <input
                  type="checkbox"
                  aria-label="Enable Transparent Local Heuristic Mode"
                  checked={localHeuristicOptIn}
                  onChange={(e) => setLocalHeuristicOptIn(e.target.checked)}
                  className="h-4 w-4 accent-amber-400 cursor-pointer"
                />
              </div>
            )}
          </div>
        )}

        {/* Danger Zone: Account Deletion */}
        <div className="rounded-3xl border border-rose-500/25 bg-rose-950/20 p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-rose-200">
            <AlertTriangle className="h-5 w-5 text-rose-400" />
            <h2 className="font-display text-2xl">Delete Account</h2>
          </div>
          <p className="text-sm text-slate-300">
            Permanently remove your account, profile, explorations, branched scenarios, Future Self conversations, echoes, and reflections.
          </p>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border border-rose-400/40 text-rose-200 hover:bg-rose-500/20 transition cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              Delete My Account
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteAccount}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
              >
                {deleting ? 'Deleting…' : 'Yes, Permanently Delete Everything'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium border border-white/15 text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
