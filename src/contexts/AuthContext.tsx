import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { Profile } from '../types/database';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      (() => {
        setUser(session?.user ?? null);
        if (session?.user) {
          fetchProfile(session.user.id);
        } else {
          setProfile(null);
          setLoading(false);
        }
      })();
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (userId: string) => {
    try {
      console.log('Fetching profile for userId:', userId);
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) throw error;
      console.log('Profile data received:', data);
      setProfile(data);
      console.log('Profile state after update:', data);
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
      });

      if (error) throw error;

      // Profiles are created automatically by the database trigger
      // `handle_auth_user_created` (see supabase/migrations). Inserting a
      // profiles row from the client during signup can race with auth and be
      // blocked by RLS because the user isn't yet authenticated. To set
      // additional profile fields (like `full_name`) do that after sign-in:
      //
      // await supabase.from('profiles').update({ full_name: fullName }).eq('id', data.user.id);
      void fullName;

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const { data: signInData, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      // Fetch profile immediately after sign in
      if (signInData.user) {
        await fetchProfile(signInData.user.id);
      }

      // Log user activity
      const { data: userData } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('email', email)
        .single();

      await supabase.from('user_activity').insert({
        email,
        full_name: userData?.full_name,
        action: 'sign_in'
      });

      console.log('User signed in:', {
        email,
        full_name: userData?.full_name,
        timestamp: new Date().toISOString()
      });

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signOut = async () => {
    const email = user?.email || null;
    const fullName = profile?.full_name || null;
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    if (email) {
      try {
        await supabase.from('user_activity').insert({
          email,
          full_name: fullName,
          action: 'sign_out',
        });
      } catch (e) {
        console.error('Error logging sign out:', e);
      }
    }
  };

  const isAdmin = profile?.role === 'admin';

  return (
    <AuthContext.Provider value={{ user, profile, loading, signUp, signIn, signOut, isAdmin }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
