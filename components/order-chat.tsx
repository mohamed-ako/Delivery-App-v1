/**
 * components/order-chat.tsx
 * Full-screen modal chat — real-time via the global singleton socket.
 *
 * WHY REUSE GLOBAL SOCKET:
 * The server emits newMessage to targeted rooms (client_X, merchant_X, drivers).
 * The global socket IS in those rooms (it authenticated with a JWT on startup).
 * A separate socket would never join those rooms and would miss all messages.
 *
 * REAL-TIME FLOW:
 *  1. On open: join chat room + load history from REST.
 *  2. Attach stable newMessage listener on global socket.
 *  3. Poll joinRoom every 2s for 10s (handles socket not ready on mount).
 *  4. On close: leave room + detach listener.
 */
import { Phone } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Linking,
    Modal,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, FONT } from '../constants/theme';
import { getGlobalSocket } from '../hooks/use-websocket';

const API_URL = 'https://sip-splinter-velcro.ngrok-free.dev/api';

interface ChatMessage {
  sender: string;
  text: string;
  timestamp: number;
  senderRole?: string;
  recipientId?: string;
  senderName?: string;
  _clientId?: string; // local dedup tag — never sent to server
}

interface OrderChatProps {
  orderId: string;
  currentUserId: string;
  currentUserName: string;
  currentUserRole?: 'CLIENT' | 'DRIVER' | 'MERCHANT';
  otherUserName: string;
  otherUserRole?: 'CLIENT' | 'DRIVER' | 'MERCHANT';
  otherUserId?: string;
  /** Raw phone number (nom field) for call / WhatsApp */
  otherUserPhone?: string;
  onClose: () => void;
  visible: boolean;
  chatRoom: string;
  orderReadyForCall?: boolean;
}

export function OrderChat({
  orderId,
  currentUserId,
  currentUserName,
  currentUserRole = 'CLIENT',
  otherUserName,
  otherUserRole = 'CLIENT',
  otherUserId,
  otherUserPhone,
  onClose,
  visible,
  chatRoom,
  orderReadyForCall = false,
}: OrderChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  // Track IDs of optimistically-added messages so we can skip the server echo
  const pendingClientIds = useRef<Set<string>>(new Set());

  // ── Stable event handlers (useCallback so on/off see the same reference) ──
  const handleNewMessage = useCallback(
    (data: any) => {
      if (data.room !== chatRoom) return;
      if (!data.message) return;

      setMessages(prev => {
        // If this is a server echo of one of our optimistic messages, skip it.
        // The server never knows our _clientId, so we match by sender + approximate timestamp (±3s).
        if (data.message.sender === prev[prev.length - 1]?.sender) {
          const serverTs: number = data.message.timestamp;
          const matched = Array.from(pendingClientIds.current).some(cid => {
            // cid format: "senderId_timestamp"
            const parts = cid.split('_');
            const clientTs = parseInt(parts[parts.length - 1], 10);
            return Math.abs(serverTs - clientTs) < 3000;
          });
          if (matched) {
            // Remove the matched clientId so we don't suppress future messages
            pendingClientIds.current.forEach(cid => {
              const parts = cid.split('_');
              const clientTs = parseInt(parts[parts.length - 1], 10);
              if (Math.abs(serverTs - clientTs) < 3000) pendingClientIds.current.delete(cid);
            });
            return prev; // skip — already shown optimistically
          }
        }

        // Standard dedup by sender + timestamp, or unique client ID
        const exists = prev.some(
          m =>
            (m._clientId && m._clientId === data.message._clientId) ||
            (m.timestamp === data.message.timestamp && m.sender === data.message.sender),
        );
        if (exists) return prev;
        return [...prev, data.message];
      });
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    },
    [chatRoom],
  );

  const handleChatError = useCallback(
    (data: any) => {
      if (data.room === chatRoom && data.error) {
        Alert.alert('🚫 Chat Restricted', data.error);
      }
    },
    [chatRoom],
  );

  // ── Open / close effect ───────────────────────────────────────────────────
  useEffect(() => {
    if (!visible) return;

    let isActive = true;

    // Attach to socket — re-tries until connected
    const tryAttach = () => {
      const socket = getGlobalSocket();
      if (!socket) return;
      setIsConnected(socket.connected);
      if (socket.connected) {
        socket.emit('joinRoom', { room: chatRoom });
      }
      socket.off('newMessage', handleNewMessage);
      socket.off('chatError', handleChatError);
      socket.on('newMessage', handleNewMessage);
      socket.on('chatError', handleChatError);
    };

    tryAttach();

    // Poll joinRoom every 2s for 10s in case socket wasn't ready
    let pollCount = 0;
    const poll = setInterval(() => {
      if (!isActive) { clearInterval(poll); return; }
      pollCount++;
      const s = getGlobalSocket();
      if (s?.connected) {
        s.emit('joinRoom', { room: chatRoom });
        setIsConnected(true);
      }
      if (pollCount >= 5) clearInterval(poll);
    }, 2000);

    // Load history from REST endpoint
    setIsLoading(true);
    fetch(`${API_URL}/messages/${encodeURIComponent(chatRoom)}`)
      .then(r => r.json())
      .then((data: any) => {
        if (!isActive) return;
        const history: ChatMessage[] = (data.messages || []).map((m: any) => ({
          sender: m.senderId || m.sender,
          text: m.text,
          timestamp: m.timestamp
            ? new Date(m.timestamp).getTime()
            : Date.now(),
          senderRole: m.senderRole,
          recipientId: m.recipientId,
          senderName: m.senderName || m.senderId || m.sender,
        }));
        setMessages(history);
        setIsLoading(false);
        setTimeout(
          () => scrollRef.current?.scrollToEnd({ animated: false }),
          100,
        );
      })
      .catch(() => {
        if (isActive) setIsLoading(false);
      });

    return () => {
      isActive = false;
      clearInterval(poll);
      const s = getGlobalSocket();
      s?.off('newMessage', handleNewMessage);
      s?.off('chatError', handleChatError);
      s?.emit('leaveRoom', { room: chatRoom });
    };
  }, [visible, chatRoom, handleNewMessage, handleChatError]);

  // ── Send message ──────────────────────────────────────────────────────────
  const handleSend = useCallback(() => {
    const text = inputText.trim();
    const socket = getGlobalSocket();
    if (!text || !socket?.connected) return;

    const ts = Date.now();
    const clientId = `${currentUserId}_${ts}`;

    const message: ChatMessage = {
      sender: currentUserId,
      text,
      timestamp: ts,
      senderRole: currentUserRole,
      recipientId: otherUserId || 'unknown',
      senderName: currentUserName,
      _clientId: clientId,
    };

    // Register this optimistic message so the server echo can be suppressed
    pendingClientIds.current.add(clientId);
    // Auto-clean after 10s in case the server never echoes
    setTimeout(() => pendingClientIds.current.delete(clientId), 10_000);

    socket.emit('sendMessage', {
      room: chatRoom,
      orderId,
      message,
      sender: currentUserId,
      senderName: currentUserName,
      senderRole: currentUserRole,
      recipientId: otherUserId || 'unknown',
      text,
    });

    // Optimistic add
    setMessages(prev => [...prev, message]);
    setInputText('');
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
  }, [
    inputText,
    currentUserId,
    currentUserName,
    currentUserRole,
    otherUserId,
    chatRoom,
    orderId,
  ]);

  // ── Deep-link helpers ─────────────────────────────────────────────────────
  const handleCall = useCallback(() => {
    if (!otherUserPhone) {
      Alert.alert('No phone', 'Phone number not available.');
      return;
    }
    const clean = otherUserPhone.replace(/[\s\-]/g, '');
    Linking.openURL(`tel:${clean}`).catch(() =>
      Alert.alert('Error', 'Could not open dialer.'),
    );
  }, [otherUserPhone]);

  const handleWhatsApp = useCallback(() => {
    if (!otherUserPhone) {
      Alert.alert('No phone', 'Phone number not available.');
      return;
    }
    const clean = otherUserPhone.replace(/[\s\-\+]/g, '');
    const msg = encodeURIComponent('مرحبا، كيف يمكنني مساعدتك؟');
    Linking.openURL(`https://wa.me/${clean}?text=${msg}`).catch(() =>
      Alert.alert('Error', 'Could not open WhatsApp.'),
    );
  }, [otherUserPhone]);

  // ── Formatting helpers ────────────────────────────────────────────────────
  const formatTime = (ts: number) =>
    new Date(ts).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString([], {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  };

  // Group by date
  const groupedMessages: { date: string; messages: ChatMessage[] }[] = [];
  let curDate = '';
  messages.forEach(msg => {
    const label = formatDate(msg.timestamp);
    if (label !== curDate) {
      curDate = label;
      groupedMessages.push({ date: label, messages: [] });
    }
    groupedMessages[groupedMessages.length - 1].messages.push(msg);
  });

  const letter = (name: string) => name?.charAt(0)?.toUpperCase() || '?';
  const showCallBtns = orderReadyForCall && !!otherUserPhone;
  const connected = getGlobalSocket()?.connected ?? false;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <StatusBar barStyle="light-content" backgroundColor={C.text} />
      <SafeAreaView style={s.safe}>
        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity style={s.closeBtn} onPress={onClose}>
            <Text style={s.closeBtnText}>← Back</Text>
          </TouchableOpacity>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <View style={s.avatar}>
              <Text style={s.avatarText}>{letter(otherUserName)}</Text>
            </View>
            <View>
              <Text style={s.headerName}>{otherUserName}</Text>
              <Text style={s.headerStatus}>
                {connected ? '🟢 Online' : '🔴 Connecting...'}
              </Text>
            </View>
          </View>

          {/* Call + WhatsApp buttons in header */}
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {showCallBtns && (
              <>
                <TouchableOpacity
                  style={[s.actionBtn, { backgroundColor: C.blue }]}
                  onPress={handleCall}
                >
                  <Phone size={15} color="#FFF" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.actionBtn, { backgroundColor: C.emerald }]}
                  onPress={handleWhatsApp}
                >
                  <Text style={{ fontSize: 15 }}>💬</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          {/* Messages */}
          {isLoading ? (
            <View style={s.center}>
              <ActivityIndicator size="large" color={C.accent} />
              <Text style={s.loadingText}>Loading messages...</Text>
            </View>
          ) : messages.length === 0 ? (
            <View style={s.center}>
              <Text style={s.emptyText}>No messages yet</Text>
              <Text style={s.emptySubText}>Send a message to start chatting</Text>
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
                      <View
                        key={`${gi}-${mi}`}
                        style={[
                          s.bubbleRow,
                          isMe ? s.bubbleRowMe : s.bubbleRowOther,
                        ]}
                      >
                        {!isMe && (
                          <View
                            style={[
                              s.avatarSmall,
                              { backgroundColor: C.accentLight },
                            ]}
                          >
                            <Text
                              style={[
                                s.avatarSmallText,
                                { color: C.accent },
                              ]}
                            >
                              {letter(otherUserName)}
                            </Text>
                          </View>
                        )}
                        <View
                          style={[
                            s.bubble,
                            isMe ? s.bubbleMe : s.bubbleOther,
                          ]}
                        >
                          <Text
                            style={[
                              s.bubbleText,
                              isMe ? s.bubbleTextMe : s.bubbleTextOther,
                            ]}
                          >
                            {msg.text}
                          </Text>
                          <Text
                            style={[
                              s.bubbleTime,
                              isMe ? s.bubbleTimeMe : s.bubbleTimeOther,
                            ]}
                          >
                            {formatTime(msg.timestamp)}
                          </Text>
                        </View>
                        {isMe && (
                          <View
                            style={[
                              s.avatarSmall,
                              { backgroundColor: C.accent },
                            ]}
                          >
                            <Text
                              style={[
                                s.avatarSmallText,
                                { color: '#FFF' },
                              ]}
                            >
                              {letter(currentUserName)}
                            </Text>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
          )}

          {/* Input bar */}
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
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
    gap: 8,
  },
  closeBtn: { paddingVertical: 4, paddingRight: 4 },
  closeBtnText: {
    fontSize: FONT.base,
    color: C.accent,
    fontWeight: FONT.weight.bold,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.accentLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: FONT.base,
    fontWeight: FONT.weight.bold,
    color: C.accent,
  },
  headerName: {
    fontSize: FONT.md,
    fontWeight: FONT.weight.bold,
    color: C.text,
  },
  headerStatus: { fontSize: FONT.xs, color: C.muted },
  actionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: { color: C.muted, marginTop: 8, fontSize: FONT.sm },
  emptyText: { color: C.muted, fontSize: FONT.base },
  emptySubText: { color: C.mutedLight, fontSize: FONT.sm, marginTop: 4 },
  dateSeparator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
  },
  dateLine: { flex: 1, height: 1, backgroundColor: C.borderLight },
  dateText: {
    fontSize: FONT.xs,
    color: C.muted,
    marginHorizontal: 12,
    fontWeight: FONT.weight.semibold,
  },
  bubbleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 10,
    gap: 8,
  },
  bubbleRowMe: { justifyContent: 'flex-end' },
  bubbleRowOther: { justifyContent: 'flex-start' },
  avatarSmall: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarSmallText: { fontSize: FONT.xs, fontWeight: FONT.weight.bold },
  bubble: {
    maxWidth: '72%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  bubbleMe: { backgroundColor: C.accent, borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: C.surfaceAlt, borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: FONT.base, lineHeight: 20 },
  bubbleTextMe: { color: '#FFF' },
  bubbleTextOther: { color: C.text },
  bubbleTime: { fontSize: FONT.xs, marginTop: 4 },
  bubbleTimeMe: { color: 'rgba(255,255,255,0.7)', textAlign: 'right' },
  bubbleTimeOther: { color: C.mutedLight },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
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
  sendBtnText: {
    color: '#FFF',
    fontWeight: FONT.weight.bold,
    fontSize: FONT.sm,
  },
});
