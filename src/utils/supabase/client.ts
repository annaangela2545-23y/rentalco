import { createClient } from '@supabase/supabase-js';
import { projectId, publicAnonKey } from '../../../utils/supabase/info';

export const supabase = createClient(
  `https://${projectId}.supabase.co`,
  publicAnonKey,
);

export type UserRole = 'customer' | 'admin';

export function getRoleFromUser(user: { user_metadata?: { role?: string } } | null): UserRole {
  return user?.user_metadata?.role === 'admin' ? 'admin' : 'customer';
}



