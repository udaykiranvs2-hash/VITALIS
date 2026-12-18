import crypto from 'crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import supabase from '../config/supabase.js';

const memoryUsers = globalThis.__vitalisMemoryUsers ?? (globalThis.__vitalisMemoryUsers = new Map());
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const storageFile = path.join(__dirname, '../../data/users.json');


const normalizeEmail = (email) => (email || '').toLowerCase().trim();
const generateId = () => (crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex'));

const demoUserSeed = {
  id: 'demo-user',
  name: 'Demo User',
  email: 'demo@example.com',
  authProvider: 'email',
  role: 'user',
  profile: { fullName: 'Demo User' },
  reports: [],
  appointments: [],
  notifications: [],
  history: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

const mapSupabaseUser = (row) => {
  if (!row) return null;
  return {
    ...row,
    _id: String(row.id),
    id: String(row.id),
    name: row.name || '',
    email: normalizeEmail(row.email),
    authProvider: row.auth_provider || 'email',
    role: row.role || 'user',
    profile: row.profile || {},
    reports: row.reports || [],
    appointments: row.appointments || [],
    notifications: row.notifications || [],
    history: row.history || [],
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
    save: async function save() {
      return updateUser(this.id, this);
    }
  };
};

const mapToSupabaseRow = (data) => {
  return {
    id: data.id ? String(data.id) : (data._id ? String(data._id) : generateId()),
    name: data.name || '',
    email: normalizeEmail(data.email),
    password_hash: data.passwordHash || data.password_hash || 'supabase-auth',
    auth_provider: data.authProvider || data.auth_provider || 'email',
    role: data.role || 'user',
    profile: data.profile || {},
    reports: data.reports || [],
    appointments: data.appointments || [],
    notifications: data.notifications || [],
    history: data.history || [],
    created_at: data.createdAt || data.created_at || new Date().toISOString(),
    updated_at: data.updatedAt || data.updated_at || new Date().toISOString()
  };
};

const mapPartialSupabaseUpdates = (updates) => {
  const patch = { updated_at: new Date().toISOString() };
  if (updates.name !== undefined) patch.name = updates.name;
  if (updates.email !== undefined) patch.email = normalizeEmail(updates.email);
  if (updates.authProvider !== undefined || updates.auth_provider !== undefined) {
    patch.auth_provider = updates.authProvider ?? updates.auth_provider;
  }
  if (updates.role !== undefined) patch.role = updates.role;
  if (updates.profile !== undefined) patch.profile = updates.profile;
  if (updates.reports !== undefined) patch.reports = updates.reports;
  if (updates.appointments !== undefined) patch.appointments = updates.appointments;
  if (updates.notifications !== undefined) patch.notifications = updates.notifications;
  if (updates.history !== undefined) patch.history = updates.history;
  if (updates.passwordHash !== undefined || updates.password_hash !== undefined) {
    patch.password_hash = updates.passwordHash ?? updates.password_hash;
  }
  return patch;
};

const toUserRecord = (data) => {
  const idStr = data.id ? String(data.id) : (data._id ? String(data._id) : generateId());
  return {
    _id: idStr,
    id: idStr,
    name: data.name || '',
    email: normalizeEmail(data.email),
    authProvider: data.authProvider || data.auth_provider || 'email',
    role: data.role || 'user',
    profile: data.profile || {},
    reports: data.reports || [],
    appointments: data.appointments || [],
    notifications: data.notifications || [],
    history: data.history || [],
    createdAt: data.createdAt || data.created_at || new Date().toISOString(),
    updatedAt: data.updatedAt || data.updated_at || new Date().toISOString(),
    save: async function save() {
      return updateUser(this.id, this);
    }
  };
};

const createMemoryUser = async (data) => {
  const user = toUserRecord(data);
  memoryUsers.set(user.id, user);
  await persistUsers();
  return mapSupabaseUser(user);
};

const persistUsers = async () => {
  try {
    const users = Array.from(new Set(memoryUsers.values())).map((user) => ({
      _id: user._id,
      id: user.id,
      name: user.name,
      email: user.email,
      authProvider: user.authProvider,
      role: user.role,
      profile: user.profile || {},
      reports: user.reports || [],
      appointments: user.appointments || [],
      notifications: user.notifications || [],
      history: user.history || [],
      createdAt: user.createdAt,
      updatedAt: user.updatedAt
    }));

    await fs.mkdir(path.dirname(storageFile), { recursive: true });
    await fs.writeFile(storageFile, JSON.stringify(users, null, 2), 'utf8');
  } catch (e) {
    console.warn('[LOCAL STORE] persist error:', e.message);
  }
};

const loadUsersFromDisk = async () => {
  try {
    const raw = await fs.readFile(storageFile, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
  }
  return [];
};

const getUserById = (id) => {
  if (!id) return null;
  const targetId = String(id);
  return Array.from(memoryUsers.values()).find((user) => String(user.id) === targetId || String(user._id) === targetId) || null;
};

export const isSupabaseConnected = () => !!supabase;
export const isMongoConnected = isSupabaseConnected;


const ensureSeedUsers = async () => {
  if (memoryUsers.size > 0) {
    return;
  }

  const storedUsers = await loadUsersFromDisk();
  if (storedUsers.length > 0) {
    storedUsers.forEach((userData) => {
      const rec = toUserRecord(userData);
      memoryUsers.set(rec.id, rec);
    });
    return;
  }

  await createMemoryUser(demoUserSeed);
};

export const findUserByEmail = async (email) => {
  const targetEmail = normalizeEmail(email);
  if (isSupabaseConnected()) {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('email', targetEmail)
        .maybeSingle();

      if (error) {
        console.warn('[SUPABASE STORE] findUserByEmail query note:', error.message);
      } else if (data) {
        return mapSupabaseUser(data);
      }
    } catch (err) {
      console.warn('[SUPABASE STORE] findUserByEmail error:', err.message);
    }
  }

  await ensureSeedUsers();
  const memUser = Array.from(memoryUsers.values()).find((user) => user.email === targetEmail);
  return memUser ? mapSupabaseUser(memUser) : null;
};

export const findUserById = async (id) => {
  if (!id) return null;
  const targetId = String(id);

  if (isSupabaseConnected()) {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', targetId)
        .maybeSingle();

      if (error) {
        console.warn('[SUPABASE STORE] findUserById query note:', error.message);
      } else if (data) {
        return mapSupabaseUser(data);
      }
    } catch (err) {
      console.warn('[SUPABASE STORE] findUserById error:', err.message);
    }
  }

  await ensureSeedUsers();
  const memUser = getUserById(targetId);
  return memUser ? mapSupabaseUser(memUser) : null;
};

export const findUserByResetToken = async (token) => {
  if (!token) return null;

  if (isSupabaseConnected()) {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('reset_token', token)
        .maybeSingle();

      if (error) {
        console.warn('[SUPABASE STORE] findUserByResetToken query note:', error.message);
      } else if (data) {
        return mapSupabaseUser(data);
      }
    } catch (err) {
      console.warn('[SUPABASE STORE] findUserByResetToken error:', err.message);
    }
  }

  await ensureSeedUsers();
  const memUser = Array.from(memoryUsers.values()).find((user) => user.resetToken === token);
  return memUser ? mapSupabaseUser(memUser) : null;
};

const stripMissingMetaColumns = (obj) => {
  const { auth_provider, created_at, updated_at, ...rest } = obj;
  return rest;
};

const isMissingOptionalColumnError = (err) => {
  const msg = err?.message || '';
  return (
    msg.includes('auth_provider') ||
    msg.includes('created_at') ||
    msg.includes('updated_at')
  );
};

export const createUser = async (data) => {
  const row = mapToSupabaseRow(data);

  if (isSupabaseConnected()) {
    try {
      let { data: created, error } = await supabase
        .from('users')
        .insert([row])
        .select()
        .single();

      if (error && isMissingOptionalColumnError(error)) {
        ({ data: created, error } = await supabase
          .from('users')
          .insert([stripMissingMetaColumns(row)])
          .select()
          .single());
      }

      if (error) {
        console.warn('[SUPABASE STORE] createUser insert note:', error.message);
      } else if (created) {
        const user = mapSupabaseUser(created);
        memoryUsers.set(user.id, user);
        return user;
      }
    } catch (err) {
      console.warn('[SUPABASE STORE] createUser error:', err.message);
    }
  }

  await ensureSeedUsers();
  return createMemoryUser(data);
};

export const updateUser = async (id, updates) => {
  if (!id) return null;
  const targetId = String(id);
  const patchData = mapPartialSupabaseUpdates(updates);

  if (isSupabaseConnected()) {
    try {
      let { data: updated, error } = await supabase
        .from('users')
        .update(patchData)
        .eq('id', targetId)
        .select()
        .maybeSingle();

      if (error && isMissingOptionalColumnError(error)) {
        const strippedPatch = stripMissingMetaColumns(patchData);
        if (Object.keys(strippedPatch).length > 0) {
          ({ data: updated, error } = await supabase
            .from('users')
            .update(strippedPatch)
            .eq('id', targetId)
            .select()
            .maybeSingle());
        } else {
          error = null;
        }
      }

      if (error) {
        console.warn('[SUPABASE STORE] updateUser patch note:', error.message);
      } else if (updated) {
        const user = mapSupabaseUser(updated);
        memoryUsers.set(user.id, user);
        return user;
      }
    } catch (err) {
      console.warn('[SUPABASE STORE] updateUser error:', err.message);
    }
  }

  await ensureSeedUsers();
  const existingUser = getUserById(targetId);
  if (!existingUser) {
    return null;
  }

  const updatedUser = {
    ...existingUser,
    ...updates,
    id: existingUser.id,
    _id: existingUser._id,
    email: normalizeEmail(updates.email || existingUser.email)
  };
  memoryUsers.set(targetId, updatedUser);
  await persistUsers();
  return mapSupabaseUser(updatedUser);
};
