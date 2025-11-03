"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/lib/supabaseClient ";

export default function Chat({ user, selectedFriend, setSelectedFriend }) {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [friends, setFriends] = useState([]);
  const messagesEndRef = useRef(null);
  const [lastUpdate, setLastUpdate] = useState(Date.now()); // New state for triggering updates

  // useCallback se functions ko memoize karein
  const fetchFriends = useCallback(async () => {
    const { data, error } = await supabase
      .from("friendships")
      .select(`id, status, friend_id, user_id, user_email, friend_email`)
      .or(
        `and(friend_id.eq.${user.id},status.eq.accepted),and(user_id.eq.${user.id},status.eq.accepted)`
      );

    if (error) {
      console.log("Friends error:", error.message);
      return;
    }

    if (data && data.length > 0) {
      setFriends(data);
      if (!selectedFriend) {
        setSelectedFriend(data[0]);
      }
    }
  }, [user, selectedFriend, setSelectedFriend]);

  const fetchMessages = useCallback(async () => {
    if (!selectedFriend) return;

    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .or(
        `and(sender_id.eq.${user.id},receiver_id.eq.${selectedFriend.user_id}),and(sender_id.eq.${selectedFriend.user_id},receiver_id.eq.${user.id}),and(sender_id.eq.${user.id},receiver_id.eq.${selectedFriend.friend_id}),and(sender_id.eq.${selectedFriend.friend_id},receiver_id.eq.${user.id})`
      )
      .order("created_at", { ascending: true });

    

    if (error) {
      console.error("Error fetching messages:", error);
      return;
    }

    if (data) {
      setMessages(data);
    }
  }, [selectedFriend, user.id]); // Remove newMessage and Length dependencies

  const subscribeToMessages = useCallback(() => {
    if (!selectedFriend) return;

    // Pehle existing channels remove karo
    supabase.removeAllChannels();

    const targetUserId = user.id == selectedFriend.user_id
      ? selectedFriend.friend_id
      : selectedFriend.user_id;

    

    // BROAD SUBSCRIPTION - All messages where user is involved
    const subscription = supabase
      .channel(`user-${user.id}-messages`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `or(receiver_id.eq.${user.id},sender_id.eq.${user.id})`,
        },
        (payload) => {
          
          
          // Check if this message belongs to current conversation
          const isCurrentConversation = 
            (payload.new.sender_id === user.id && payload.new.receiver_id === targetUserId) ||
            (payload.new.receiver_id === user.id && payload.new.sender_id === targetUserId);

          if (isCurrentConversation) {
            
            
            setMessages((prev) => {
              // Avoid duplicates
              if (!prev.some((msg) => msg.id === payload.new.id)) {
                const updatedMessages = [...prev, payload.new];
                
                return updatedMessages;
              }
              
              return prev;
            });
            
            // Auto-scroll
            setTimeout(() => scrollToBottom(), 100);
          } 
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public", 
          table: "messages",
          filter: `or(receiver_id.eq.${user.id},sender_id.eq.${user.id})`,
        },
        (payload) => {
          console.log("Message updated:", payload.new);
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log("✅ Successfully subscribed to real-time messages");
        }
      });

    return subscription;
  }, [selectedFriend, user.id]);

  // Manual refresh function
  const refreshMessages = useCallback(() => {
    if (selectedFriend) {
      fetchMessages();
      setLastUpdate(Date.now()); // Trigger update
    }
  }, [selectedFriend, fetchMessages]);

  useEffect(() => {
    fetchFriends();
  }, [fetchFriends]);

  // Effect for messages - only when selectedFriend changes or manual refresh
  useEffect(() => {
    if (selectedFriend) {
      fetchMessages();
      const sub = subscribeToMessages();

      return () => {
        if (sub) {
          supabase.removeChannel(sub);
        }
      };
    }
  }, [selectedFriend, fetchMessages, subscribeToMessages, lastUpdate]); // Add lastUpdate dependency

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedFriend) return;

    const receiverId = user.id == selectedFriend.user_id
      ? selectedFriend.friend_id
      : selectedFriend.user_id;


    // Optimistically add message to UI immediately
    const optimisticMessage = {
      id: Date.now(), // Temporary ID
      sender_id: user.id,
      receiver_id: receiverId,
      content: newMessage,
      created_at: new Date().toISOString(),
      isOptimistic: true // Flag for optimistic update
    };

    setMessages(prev => [...prev, optimisticMessage]);
    setNewMessage("");

    // Send to server
    const { data, error } = await supabase
      .from("messages")
      .insert([
        {
          sender_id: user.id,
          receiver_id: receiverId,
          content: newMessage,
        },
      ])
      .select();

    if (error) {
      console.error("Error sending message:", error);
      alert("Message send failed: " + error.message);
      
      // Remove optimistic message if failed
      setMessages(prev => prev.filter(msg => msg.id !== optimisticMessage.id));
    } else {
      // Replace optimistic message with real one
      setMessages(prev => 
        prev.map(msg => 
          msg.id === optimisticMessage.id ? data[0] : msg
        )
      );
    }
  };

  const getFriendEmail = (friend) => {
    return friend.user_id === user.id ? friend.friend_email : friend.user_email;
  };

  return (
    <div className="flex h-[80vh] bg-white rounded-lg shadow-md">
      {/* Friends sidebar */}
      <div className="w-1/4 bg-gray-100 p-4 border-r">
        <h3 className="text-lg font-semibold mb-4 text-black">Friends</h3>

        {/* Refresh button */}
        <button 
          onClick={refreshMessages}
          className="mb-4 px-3 py-1 bg-green-500 text-white text-sm rounded cursor-pointer w-full"
        >
          Refresh Messages
        </button>

        <ul className="space-y-2">
          {friends.map((friend) => (
            <li
              key={friend.id}
              className={`p-3 rounded cursor-pointer text-black ${
                selectedFriend?.id === friend.id
                  ? "bg-blue-100 text-blue-800"
                  : "hover:bg-gray-200"
              }`}
              onClick={() => setSelectedFriend(friend)}
            >
              {getFriendEmail(friend).substring(0,17)}...
            </li>
          ))}
        </ul>
      </div>

      {/* Chat area */}
      <div className="flex-1 flex flex-col">
        {selectedFriend ? (
          <>
            <div className="p-4 border-b bg-white">
              <h3 className="text-lg font-semibold text-black">
                Chat with {getFriendEmail(selectedFriend)}
              </h3>
              <p className="text-xs text-gray-600">
                Your ID: {user.id.substring(0, 8)}... | Friend ID:{" "}
                {user.id == selectedFriend.user_id
                  ? selectedFriend.friend_id.substring(0, 8)
                  : selectedFriend.user_id.substring(0, 8)}
                ...
              </p>
              <button 
                onClick={refreshMessages}
                className="mt-2 px-3 py-1 bg-blue-500 text-white text-sm rounded"
              >
                Refresh Chat
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 bg-gray-50 chat-container">
              {messages.length === 0 ? (
                <div className="text-center text-gray-500 mt-10">
                  No messages yet. Start a conversation!
                </div>
              ) : (
                messages.map((message) => (
                  <div
                    key={message.id}
                    className={`mb-4 ${
                      message.sender_id === user.id ? "text-right" : ""
                    }`}
                  >
                    <div
                      className={`inline-block p-3 rounded-lg max-w-xs ${
                        message.sender_id === user.id
                          ? "bg-blue-500 text-white"
                          : "bg-green-100 border text-black border-green-300"
                      } ${message.isOptimistic ? 'opacity-70' : ''}`} // Dim optimistic messages
                    >
                      {message.content}
                      <div className="text-xs opacity-70 mt-1">
                        {message.sender_id === user.id ? "You" : "Friend"}
                        {message.isOptimistic && " (Sending...)"}
                      </div>
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      {new Date(message.created_at).toLocaleTimeString()}
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={sendMessage} className="p-4 border-t bg-white">
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type your message..."
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-black focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  Send
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            {friends.length === 0
              ? "No friends yet. Add some friends to start chatting!"
              : "Select a friend to start chatting"}
          </div>
        )}
      </div>
    </div>
  );
}
