import Link from "next/link";
import { supabase } from "@/lib/supabaseClient ";

export default function Layout({ children, user }) {
  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  return (
    <div className="min-h-screen bg-gray-100 ">
      <nav className="bg-blue-600 text-white w-full p-4 fixed">
        <div className="container mx-auto flex justify-between items-center">
          <Link href="/" className="text-xl font-bold">
            ChatApp
          </Link>

          <div className="flex items-center space-x-4">
            {user ? (
              <>
                <span>Hello, {user.email}</span>
                <Link href="/friends" className="hover:underline">
                  Friends
                </Link>
                <Link href="/chat" className="hover:underline">
                  Chat
                </Link>
                <button
                  onClick={handleLogout}
                  className="bg-blue-700 px-3 py-1 rounded hover:bg-blue-800"
                >
                  Logout
                </button>
              </>
            ) : (
              <Link href="/" className="hover:underline">
                Login
              </Link>
            )}
          </div>
        </div>
      </nav>

      <main className="container mx-auto p-4 pt-25">{children}</main>
    </div>
  );
}
