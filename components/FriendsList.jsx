"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient ";

export default function FriendsList({ user }) {
  const [friends, setFriends] = useState([]);
  const [requests, setRequests] = useState([]);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (user) {
      fetchFriends();
      fetchFriendRequests();
    }
  }, [user]);

  const fetchFriends = async () => {
    const { data, error } = await supabase
      .from("friendships")
      .select(
        `*`
        // friend:users!friendships_friend_id_fkey (id, email)
      )
      .or(
        `and(user_id.eq.${user.id},status.eq.accepted),and(friend_id.eq.${user.id},status.eq.accepted)`
      );

    if (!error && data) {
      setFriends(data);
    }
  };
//.map((item) => item.friend)
  const fetchFriendRequests = async () => {
    const { data, error } = await supabase
      .from("friendships")
      .select(
        `
        id,
        user:users!friendships_user_id_fkey (id, email)
      `
      )
      .eq("friend_id", user.id)
      .eq("status", "pending");

    if (!error && data) {
      setRequests(data.map((item) => item.user));
    }
  };

  const sendFriendRequest = async (e) => {
    e.preventDefault();
    setMessage("");
    // First check if user exists
    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("id")
      .eq("email", email)
      .single();

  

    if (userError || !userData) {
      setMessage("User not found");
      return;
    }

    if (userData.id === user.id) {
      setMessage("You cannot add yourself as a friend");
      return;
    }

    // Check if friendship already exists
    const { data: existingFriendship, error: checkError } = await supabase
      .from("friendships")
      .select("id, status")
      .or(
        `and(user_id.eq.${user.id},status.eq.accepted),and(friend_id.eq.${user.id},status.eq.accepted)`
      )
      .single();

    if (existingFriendship) {
      if (existingFriendship.status === "pending") {
        setMessage("Friend request already sent");
      } else {
        setMessage("This user is already your friend");
      }
      return;
    }

    // Create friend request
    const { error } = await supabase.from("friendships").insert([
      {
        user_id: user.id,
        friend_id: userData.id,
        status: "pending",
      },
    ]);

    if (error) {
      setMessage("Error sending friend request: " + error.message);
    } else {
      setMessage("Friend request sent successfully!");
      setEmail("");
      fetchFriendRequests(); // Refresh requests list
    }
  };

  const acceptFriendRequest = async (requestId, friendId) => {
    const { error } = await supabase
      .from("friendships")
      .update({ status: "accepted" })
      .eq("user_id", requestId.toString()); // yahan .toString() ka use karo


    if (!error) {
      setRequests(requests.filter((req) => req.id !== friendId));
      fetchFriends(); // Refresh friends list
      setMessage("Friend request accepted!");
    } else {
      setMessage("Error accepting request: " + error.message);
    }
  };
  return (
    <div className="max-w-2xl mx-auto bg-white p-6 rounded-lg shadow-md">
      <h2 className="text-2xl font-bold mb-6 text-black">Friends</h2>

      <form onSubmit={sendFriendRequest} className="mb-6">
        <div className="flex space-x-2">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter friend's email"
            className="flex-1 px-3 py-2 text-black border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          />
          <button
            type="submit"
            className="px-4  py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Add Friend
          </button>
        </div>
      </form>

      {message && (
        <div
          className={`mb-4 p-3 rounded-md ${
            message.includes("accepted") || message.includes("successfully")
              ? "bg-green-100 text-green-800"
              : "bg-red-100 text-red-800"
          }`}
        >
          {message}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <div>
          <h3 className="text-lg font-semibold mb-3 text-black">
            Friend Requests
          </h3>
          {requests.length === 0 ? (
            <p className="text-gray-500">No pending requests</p>
          ) : (
            <ul className="space-y-2">
              {requests.map((request) => (
                <li
                  key={request.id}
                  className="flex justify-between items-center p-2 text-black bg-gray-50 rounded"
                >
                  <span>{request.email}</span>
                  <button
                    onClick={() => acceptFriendRequest(request.id, request.id)}
                    className="px-3 py-1 bg-green-600 text-white text-sm rounded hover:bg-green-700"
                  >
                    Accept
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-3 text-black">
            Your Friends
          </h3>
          {friends.length === 0 ? (
            <p className="text-gray-500">No friends yet</p>
          ) : (
            <ul className="space-y-2">
              {friends.map((friend) => (
                <li
                  key={friend.id}
                  className="p-2 text-black bg-gray-50 rounded"
                >
                  {friend.user_email==user.email?friend.friend_email:friend.user_email}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
