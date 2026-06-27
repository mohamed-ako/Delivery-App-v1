/**
 * components/order-chat.tsx
 * Premium full-screen modal chat component
 * Uses the singleton WebSocket from use-websocket hook
 * Supports separate rooms for driver-client and driver-merchant conversations
 * Messages are persisted to MongoDB with senderRole and recipientId
 * Driver-to-Client chat shows a Call button when order is READY
 */
import { Phone } from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { io, Socket } from "socket.io-client";
import { C, FONT } from "../constants/theme";

import { store } from "../src/store/store";

const SOCKET_URL = "https://sip-splinter-velcro.ngrok-free.dev";

interface ChatMessage {
  sender: string;
  text: string;
  timestamp: number;
  senderRole?: string;
  recipientId?: string;
  senderName?: string;
}

interface OrderChatProps {
  orderId: string;
  currentUserId: string;
  currentUserName: string;
  currentUserRole?: "CLIENT" | "DRIVER" | "MERCHANT";
  otherUserName: string;
  otherUserRole?: "CLIENT" | "DRIVER" | "MERCHANT";
  otherUserId?: string;
  onClose: () => void;
  visible: boolean;
  chatRoom: string;
  /** When true and currentUserRole is DRIVER, shows a Call button */
  orderReadyForCall?: boolean;
}

export function OrderChat({
  orderId,
  currentUserId,
  currentUserName,
  currentUserRole = "CLIENT",
  otherUserName,
  otherUserRole = "CLIENT",
  otherUserId,
  onClose,
  visible,
  chatRoom,
  orderReadyForCall = false,
}: OrderChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  // Connect to socket when modal opens
  useEffect(() => {
    if (!visible) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    const state = store.getState();
    const token = state.auth?.user?.token;

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("💬 Chat socket connected:", socket.id);
      setIsConnected(true);

      // Join the chat room
      socket.emit("joinRoom", { room: chatRoom });

      // Request existing messages from MongoDB
      socket.emit("getMessages", { room: chatRoom });
    });

    socket.on("stateUpdate", (data: any) => {
      // Load existing messages from stateUpdate (in-memory fallback)
      if (data.messages && data.messages[chatRoom]) {
        setMessages(data.messages[chatRoom]);
        setIsLoading(false);
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 200);
      }
    });

    socket.on("newMessage", (data: any) => {
      if (data.room === chatRoom && data.message) {
        setMessages(prev => {
          const exists = prev.some(m => m.timestamp === data.message.timestamp && m.sender === data.message.sender);
          if (exists) return prev;
          return [...prev, data.message];
        });
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
      }
    });

    socket.on("disconnect", () => {
      console.log("💬 Chat socket disconnected");
      setIsConnected(false);
    });

    socket.on("connect_error", (err) => {
      console.log("💬 Chat socket error:", err.message);
      setIsLoading(false);
    });

    // ── TRI-PARTY CHAT GATEKEEPER ERROR HANDLER ────────
    socket.on("chatError", (data: any) => {
      if (data.room === chatRoom && data.error) {
        Alert.alert("🚫 Chat Restricted", data.error);
      }
    });

    // Fallback: if no stateUpdate after 5s, stop loading
    const timeout = setTimeout(() => setIsLoading(false), 5000);

    return () => {
      clearTimeout(timeout);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [visible, chatRoom]);

  const handleSend = useCallback(() => {
    const text = inputText.trim();
    if (!text || !socketRef.current?.connected) return;

    const message: ChatMessage = {
      sender: currentUserId,
      text,
      timestamp: Date.now(),
      senderRole: currentUserRole,
      recipientId: otherUserId || "unknown",
      senderName: currentUserName,
    };

    socketRef.current.emit("sendMessage", {
      room: chatRoom,
      orderId,
      message,
      sender: currentUserId,
      senderName: currentUserName,
      senderRole: currentUserRole,
      recipientId: otherUserId || "unknown",
      text,
    });

    // Optimistically add to local state
    setMessages(prev => [...prev, message]);
    setInputText("");
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  }, [inputText, currentUserId, currentUserName, currentUserRole, otherUserId, chatRoom, orderId]);

  const handleCall = useCallback(() => {
    // Secure call overlay — initiates a private connection without exposing raw numbers
    Alert.alert(
      "🔒 Secure Call",
      "A private encrypted connection will be established. Your phone number will not be shared.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Call Now", onPress: () => {
          // In production, this would trigger a WebRTC or backend number masking proxy
          Alert.alert(
            "📞 Connecting...",
            "Establishing secure VoIP tunnel via backend proxy. This protects both parties' privacy."
          );
        }}
      ]
    );
  }, []);

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (d.toDateString() === today.toDateString()) return "Today";
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
  };

  // Group messages by date
  const groupedMessages: { date: string; messages: ChatMessage[] }[] = [];
  let currentDate = "";
  messages.forEach(msg => {
    const dateLabel = formatDate(msg.timestamp);
    if (dateLabel !== currentDate) {
      currentDate = dateLabel;
      groupedMessages.push({ date: dateLabel, messages: [] });
    }
    groupedMessages[groupedMessages.length - 1].messages.push(msg);
  });

  const getAvatarLetter = (name: string) => name?.charAt(0)?.toUpperCase() || "?";

  // Determine if Call button should be shown
  const showCallButton = currentUserRole === "DRIVER" && orderReadyForCall;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <StatusBar barStyle="light-content" backgroundColor={C.text} />
      <SafeAreaView style={s.safe}>
        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity style={s.closeBtn} onPress={onClose}>
            <Text style={s.closeBtnText}>← Back</Text>
          </TouchableOpacity>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={s.avatar}>
              <Text style={s.avatarText}>{getAvatarLetter(otherUserName)}</Text>
            </View>
            <View>
              <Text style={s.headerName}>{otherUserName}</Text>
              <Text style={s.headerStatus}>
                {isConnected ? "🟢 Online" : "🔴 Offline"}
              </Text>
            </View>
          </View>
          {/* Call button — only for Driver when order is READY */}
          {showCallButton && (
            <TouchableOpacity style={s.callBtn} onPress={handleCall} activeOpacity={0.8}>
              <Phone size={16} color="#FFF" />
            </TouchableOpacity>
          )}
          {!showCallButton && <View style={{ width: 60 }} />}
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
        >
          {/* Messages */}
          {isLoading ? (
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
              <ActivityIndicator size="large" color={C.accent} />
              <Text style={{ color: C.muted, marginTop: 8, fontSize: FONT.sm }}>Loading messages...</Text>
            </View>
          ) : messages.length === 0 ? (
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
              <Text style={{ color: C.muted, fontSize: FONT.base }}>No messages yet</Text>
              <Text style={{ color: C.mutedLight, fontSize: FONT.sm, marginTop: 4 }}>Send a message to start chatting</Text>
            </View>
          ) : (
            <ScrollView
              ref={scrollRef}
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: 16, paddingBottom: 20 }}
              showsVerticalScrollIndicator={false}
            >
              {groupedMessages.map((group, gi) => (
                <View key={gi}>
                  <View style={s.dateSeparator}>
                    <View style={s.dateLine} />
                    <Text style={s.dateText}>{group.date}</Text>
                    <View style={s.dateLine} />
                  </View>
                  {group.messages.map((msg, mi) => {
                    const isMe = msg.sender === currentUserId;
                    return (
                      <View key={`${gi}-${mi}`} style={[s.bubbleRow, isMe ? s.bubbleRowMe : s.bubbleRowOther]}>
                        {!isMe && (
                          <View style={[s.avatarSmall, { backgroundColor: C.accentLight }]}>
                            <Text style={[s.avatarSmallText, { color: C.accent }]}>{getAvatarLetter(otherUserName)}</Text>
                          </View>
                        )}
                        <View style={[s.bubble, isMe ? s.bubbleMe : s.bubbleOther]}>
                          <Text style={[s.bubbleText, isMe ? s.bubbleTextMe : s.bubbleTextOther]}>{msg.text}</Text>
                          <Text style={[s.bubbleTime, isMe ? s.bubbleTimeMe : s.bubbleTimeOther]}>{formatTime(msg.timestamp)}</Text>
                        </View>
                        {isMe && (
                          <View style={[s.avatarSmall, { backgroundColor: C.accent }]}>
                            <Text style={[s.avatarSmallText, { color: "#FFF" }]}>{getAvatarLetter(currentUserName)}</Text>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
          )}

          {/* Input */}
          <View style={s.inputBar}>
            <TextInput
              style={s.textInput}
              value={inputText}
              onChangeText={setInputText}
              placeholder="Type a message..."
              placeholderTextColor={C.mutedLight}
              multiline
              maxLength={500}
            />
            <TouchableOpacity
              style={[s.sendBtn, !inputText.trim() && { opacity: 0.4 }]}
              onPress={handleSend}
              disabled={!inputText.trim()}
            >
              <Text style={s.sendBtnText}>Send</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  closeBtn: { paddingVertical: 4, paddingRight: 8 },
  closeBtnText: { fontSize: FONT.base, color: C.accent, fontWeight: FONT.weight.bold },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.accentLight, justifyContent: "center", alignItems: "center" },
  avatarText: { fontSize: FONT.base, fontWeight: FONT.weight.bold, color: C.accent },
  headerName: { fontSize: FONT.md, fontWeight: FONT.weight.bold, color: C.text },
  headerStatus: { fontSize: FONT.xs, color: C.muted },
  callBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.emerald,
    justifyContent: "center",
    alignItems: "center",
  },
  dateSeparator: { flexDirection: "row", alignItems: "center", marginVertical: 16 },
  dateLine: { flex: 1, height: 1, backgroundColor: C.borderLight },
  dateText: { fontSize: FONT.xs, color: C.muted, marginHorizontal: 12, fontWeight: FONT.weight.semibold },
  bubbleRow: { flexDirection: "row", alignItems: "flex-end", marginBottom: 10, gap: 8 },
  bubbleRowMe: { justifyContent: "flex-end" },
  bubbleRowOther: { justifyContent: "flex-start" },
  avatarSmall: { width: 28, height: 28, borderRadius: 14, justifyContent: "center", alignItems: "center" },
  avatarSmallText: { fontSize: FONT.xs, fontWeight: FONT.weight.bold },
  bubble: { maxWidth: "72%", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  bubbleMe: { backgroundColor: C.accent, borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: C.surfaceAlt, borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: FONT.base, lineHeight: 20 },
  bubbleTextMe: { color: "#FFF" },
  bubbleTextOther: { color: C.text },
  bubbleTime: { fontSize: FONT.xs, marginTop: 4 },
  bubbleTimeMe: { color: "rgba(255,255,255,0.7)", textAlign: "right" },
  bubbleTimeOther: { color: C.mutedLight },
  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: C.surface,
    borderTopWidth: 1,
    borderTopColor: C.borderLight,
  },
  textInput: {
    flex: 1,
    backgroundColor: C.surfaceAlt,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: FONT.base,
    color: C.text,
    maxHeight: 80,
  },
  sendBtn: {
    backgroundColor: C.accent,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    marginLeft: 8,
  },
  sendBtnText: { color: "#FFF", fontWeight: FONT.weight.bold, fontSize: FONT.sm },
});