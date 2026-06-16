'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useAppSelector, useAppDispatch } from '../../../src/store/hooks';
import { setProfile } from '../../../src/features/auth/authSlice';
import { useGetUserDataQuery, useUpdateProfileMutation } from '../../../src/store/api';
import { LoadingSkeleton } from '../../components/UiKit';
import { Sun, Moon } from 'lucide-react';

/* ── Reusable Toggle Switch ── */
function Toggle({ checked, onChange, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-telnyx-green/50 focus:ring-offset-2 dark:focus:ring-offset-gray-800 ${
        checked ? 'bg-telnyx-green' : 'bg-gray-300 dark:bg-gray-600'
      } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

/* ── Default notification preferences ── */
const DEFAULT_NOTIF_PREFS = {
  email: true,
  push: true,
  call: true,
  sms: false,
  quietHours: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '08:00',
};

function loadNotifPrefs() {
  if (typeof window === 'undefined') return DEFAULT_NOTIF_PREFS;
  try {
    const raw = localStorage.getItem('notificationPrefs');
    if (!raw) return DEFAULT_NOTIF_PREFS;
    return { ...DEFAULT_NOTIF_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_NOTIF_PREFS;
  }
}

function saveNotifPrefs(prefs) {
  try {
    localStorage.setItem('notificationPrefs', JSON.stringify(prefs));
  } catch { /* ignore quota errors */ }
}

function loadDarkMode() {
  if (typeof window === 'undefined') return false;
  const stored = localStorage.getItem('darkMode');
  if (stored !== null) return stored === 'true';
  return document.documentElement.classList.contains('dark');
}

function applyDarkMode(isDark) {
  if (isDark) {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
  localStorage.setItem('darkMode', String(isDark));
}

/* ── Main Component ── */
export default function ProfilePage() {
  const dispatch = useAppDispatch();
  const { username, firstName, lastName, avatarUrl } = useAppSelector((s) => s.auth);
  const { data: userData, refetch, isLoading: profileLoading } = useGetUserDataQuery(username, { skip: !username });
  const [updateProfile, { isLoading: isSaving }] = useUpdateProfileMutation();

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    assignedQueue: '',
  });
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [avatarFile, setAvatarFile] = useState(null);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  // Notification preferences
  const [notifPrefs, setNotifPrefs] = useState(DEFAULT_NOTIF_PREFS);
  const [notifSaved, setNotifSaved] = useState('');

  // Dark mode
  const [darkMode, setDarkMode] = useState(false);

  // Check push notification support
  const pushAvailable = typeof window !== 'undefined' && 'PushManager' in window;

  // Load preferences on mount
  useEffect(() => {
    setNotifPrefs(loadNotifPrefs());
    const dm = loadDarkMode();
    setDarkMode(dm);
    applyDarkMode(dm);
  }, []);

  // Sync form with Redux/fetched data
  useEffect(() => {
    setForm({
      firstName: firstName || userData?.firstName || '',
      lastName: lastName || userData?.lastName || '',
      assignedQueue: userData?.assignedQueue || 'General_Queue',
    });
    setAvatarPreview(avatarUrl || userData?.avatar || null);
  }, [firstName, lastName, avatarUrl, userData]);

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Image must be under 2MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAvatarPreview(reader.result);
      setAvatarFile(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setError('');
    setSuccess('');
    const body = {};
    if (form.firstName) body.firstName = form.firstName;
    if (form.lastName) body.lastName = form.lastName;
    body.assignedQueue = form.assignedQueue || 'General_Queue';
    if (avatarFile) body.avatar = avatarFile;

    try {
      await updateProfile({ username, ...body }).unwrap();
      dispatch(setProfile({
        firstName: form.firstName,
        lastName: form.lastName,
        avatarUrl: avatarPreview,
      }));
      setAvatarFile(null);
      setSuccess('Profile updated successfully');
      refetch();
    } catch (err) {
      setError(err?.data?.error || err?.data || 'Failed to update profile');
    }
  };

  // Notification preference updater
  const updateNotifPref = useCallback((key, value) => {
    setNotifPrefs((prev) => {
      const next = { ...prev, [key]: value };
      saveNotifPrefs(next);
      setNotifSaved('Preferences saved');
      setTimeout(() => setNotifSaved(''), 2000);
      return next;
    });
  }, []);

  // Dark mode toggle handler
  const handleDarkModeToggle = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      applyDarkMode(next);
      return next;
    });
  }, []);

  const initials = form.firstName && form.lastName ? `${form.firstName[0]}${form.lastName[0]}`.toUpperCase() : 'AG';

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-2xl font-bold text-gray-900 dark:text-white">Profile Settings</h1>

      {profileLoading ? (
        <div className="space-y-6">
          <LoadingSkeleton type="detail" lines={4} />
          <LoadingSkeleton type="card" lines={3} />
          <LoadingSkeleton type="card" lines={5} />
        </div>
      ) : (
      <div className="space-y-6">
        {/* Avatar Section */}
        <div className="rounded-card border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <h2 className="mb-4 text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wider">Profile Picture</h2>
          <div className="flex items-center gap-6">
            <div
              className="relative h-24 w-24 flex-shrink-0 cursor-pointer overflow-hidden rounded-full border-4 border-telnyx-green/20 transition-all hover:border-telnyx-green/50"
              onClick={() => fileRef.current?.click()}
            >
              {avatarPreview ? (
                <img src={avatarPreview} alt="Avatar" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-telnyx-green text-2xl font-bold text-white">
                  {initials}
                </div>
              )}
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 hover:opacity-100 transition-opacity">
                <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
            </div>
            <div>
              <button
                onClick={() => fileRef.current?.click()}
                className="rounded-btn bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 transition-colors dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
              >
                Change Picture
              </button>
              <p className="mt-1 text-xs text-gray-400">JPG or PNG, max 2MB</p>
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png" className="hidden" onChange={handleAvatarChange} />
          </div>
        </div>

        {/* Name Section */}
        <div className="rounded-card border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <h2 className="mb-4 text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wider">Personal Info</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400">First Name</label>
              <input
                type="text"
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="w-full rounded-btn border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-telnyx-green focus:outline-none focus:ring-1 focus:ring-telnyx-green dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400">Last Name</label>
              <input
                type="text"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="w-full rounded-btn border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-telnyx-green focus:outline-none focus:ring-1 focus:ring-telnyx-green dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              />
            </div>
          </div>
          <div className="mt-4">
            <label className="mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400">Assigned Queue</label>
            <input
              type="text"
              value={form.assignedQueue}
              onChange={(e) => setForm({ ...form, assignedQueue: e.target.value })}
              placeholder="General_Queue"
              className="w-full rounded-btn border border-gray-300 bg-white px-3 py-2 text-sm font-mono text-gray-900 focus:border-telnyx-green focus:outline-none focus:ring-1 focus:ring-telnyx-green dark:border-gray-600 dark:bg-gray-700 dark:text-white"
            />
            <p className="mt-1 text-[10px] text-gray-400">Queue this agent listens on for auto-routing (e.g. General_Queue, Sales_Queue, Support_Queue)</p>
          </div>
        </div>

        {/* Connection Info (read-only) */}
        <div className="rounded-card border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <h2 className="mb-4 text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wider">Connection Info</h2>
          <p className="mb-3 text-xs text-gray-400">Auto-generated when your account was created. These are managed by the system.</p>
          <div className="space-y-2 text-sm">
            {[
              { label: 'SIP Credential Connection', value: userData?.webrtcConnectionId },
              { label: 'Voice App ID', value: userData?.appConnectionId },
              { label: 'Outbound Voice Profile', value: userData?.outboundVoiceProfileId },
              { label: 'Messaging Profile', value: userData?.messagingProfileId },
              { label: 'Assigned Queue', value: userData?.assignedQueue || 'General_Queue', alwaysShow: true },
            ].map((item, i) => (
              <div key={i} className="flex justify-between items-center py-1.5 border-b border-gray-100 dark:border-gray-700 last:border-0">
                <span className="text-gray-500 dark:text-gray-400">{item.label}</span>
                <span className="font-mono text-gray-900 dark:text-white text-xs">
                  {item.value || <span className="text-yellow-500 italic">Not provisioned</span>}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Notification Preferences */}
        <div className="rounded-card border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wider">Notification Preferences</h2>
            {notifSaved && (
              <span className="text-xs font-medium text-telnyx-green transition-opacity">{notifSaved}</span>
            )}
          </div>
          <p className="mb-4 text-xs text-gray-400">Choose how you want to be notified about activity.</p>
          <div className="space-y-4">
            {/* Email */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">Email Notifications</p>
                <p className="text-xs text-gray-400">Receive updates via email</p>
              </div>
              <Toggle checked={notifPrefs.email} onChange={(v) => updateNotifPref('email', v)} />
            </div>

            {/* Push */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">Push Notifications</p>
                <p className="text-xs text-gray-400">
                  {pushAvailable ? 'Browser push alerts' : 'Push not available in this browser'}
                </p>
              </div>
              <Toggle checked={notifPrefs.push} onChange={(v) => updateNotifPref('push', v)} disabled={!pushAvailable} />
            </div>

            {/* Call */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">Call Notifications</p>
                <p className="text-xs text-gray-400">Alerts for incoming calls</p>
              </div>
              <Toggle checked={notifPrefs.call} onChange={(v) => updateNotifPref('call', v)} />
            </div>

            {/* SMS */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">SMS Notifications</p>
                <p className="text-xs text-gray-400">Text message alerts</p>
              </div>
              <Toggle checked={notifPrefs.sms} onChange={(v) => updateNotifPref('sms', v)} />
            </div>

            {/* Quiet Hours */}
            <div className="border-t border-gray-100 dark:border-gray-700 pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">Quiet Hours</p>
                  <p className="text-xs text-gray-400">Mute notifications during set hours</p>
                </div>
                <Toggle checked={notifPrefs.quietHours} onChange={(v) => updateNotifPref('quietHours', v)} />
              </div>
              {notifPrefs.quietHours && (
                <div className="mt-3 flex items-center gap-3 pl-1">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-gray-500 dark:text-gray-400">From</label>
                    <input
                      type="time"
                      value={notifPrefs.quietHoursStart}
                      onChange={(e) => updateNotifPref('quietHoursStart', e.target.value)}
                      className="rounded-btn border border-gray-300 bg-white px-2 py-1 text-xs text-gray-900 focus:border-telnyx-green focus:outline-none focus:ring-1 focus:ring-telnyx-green dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                  <span className="text-xs text-gray-400">—</span>
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-gray-500 dark:text-gray-400">To</label>
                    <input
                      type="time"
                      value={notifPrefs.quietHoursEnd}
                      onChange={(e) => updateNotifPref('quietHoursEnd', e.target.value)}
                      className="rounded-btn border border-gray-300 bg-white px-2 py-1 text-xs text-gray-900 focus:border-telnyx-green focus:outline-none focus:ring-1 focus:ring-telnyx-green dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Appearance */}
        <div className="rounded-card border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <h2 className="mb-4 text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wider">Appearance</h2>
          <p className="mb-4 text-xs text-gray-400">Customise how the interface looks.</p>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-300 ${darkMode ? 'bg-indigo-900/30' : 'bg-amber-100'}`}>
                {darkMode ? (
                  <Moon className="h-5 w-5 text-indigo-300 transition-all duration-300" />
                ) : (
                  <Sun className="h-5 w-5 text-amber-500 transition-all duration-300" />
                )}
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {darkMode ? 'Dark Mode' : 'Light Mode'}
                </p>
                <p className="text-xs text-gray-400">
                  {darkMode ? 'Easier on the eyes at night' : 'Bright and clean'}
                </p>
              </div>
            </div>
            <Toggle checked={darkMode} onChange={handleDarkModeToggle} />
          </div>
        </div>

        {/* Save */}
        {error && <div className="rounded-btn bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">{error}</div>}
        {success && <div className="rounded-btn bg-green-50 px-4 py-2 text-sm text-telnyx-green dark:bg-green-900/20">{success}</div>}
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="w-full rounded-btn bg-telnyx-green px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-telnyx-green/90 disabled:opacity-50"
        >
          {isSaving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
      )}
    </div>
  );
}
