"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient ";
import Auth from "@/components/Auth";
import Layout from "@/components/Layout";

export default function Home() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // In pages/index.jsx, update the useEffect hook
  useEffect(() => {
    // Check active sessions and sets the user
    const getSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setUser(session?.user ?? null);
      setLoading(false);
      
      if (session?.user) {
        // Create user profile if it doesn't exist
        const { error } = await supabase.from("users").upsert(
          {
            id: session.user.id,
            email: session.user.email,
          },
          {
            onConflict: "id",
          }
        );

        if (error) {
          console.error("Error creating user profile:", error);
        }
      }

    };

    getSession();

    // Listen for changes on auth state
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);

      if (session?.user) {
        // Create user profile if it doesn't exist
        const { error } = await supabase.from("users").upsert(
          {
            id: session.user.id,
            email: session.user.email,
          },
          {
            onConflict: "id",
          }
        );

        if (error) {
          console.error("Error creating user profile:", error);
        }
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      router.push("/chat");
    }
  }, [user, router]);

  if (loading) {
    return (
      <Layout>
        <div className="flex justify-center items-center h-64">
          <div className="text-gray-500">Loading...</div>
        </div>
      </Layout>
    );
  }

  return <Layout user={user}>{!user ? <Auth /> : null}</Layout>;
}
