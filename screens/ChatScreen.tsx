import React, { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Image,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { launchImageLibrary } from "react-native-image-picker";
import {
  addDoc,
  auth,
  messagesCollection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  signOut,
  storage,
  ref,
  uploadBytes,
  getDownloadURL,
} from "../firebase";
import {
  saveMessagesToStorage,
  loadMessagesFromStorage,
  clearMessagesFromStorage,
  clearCredentials,
  type Message,
} from "../storage";

const fallbackName = "User";

export default function ChatScreen() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);

  const currentUser = auth.currentUser;
  const displayName = useMemo(
    () => currentUser?.displayName || currentUser?.email || fallbackName,
    [currentUser?.displayName, currentUser?.email]
  );

  // Load cached messages on mount (offline mode)
  useEffect(() => {
    if (currentUser?.uid) {
      loadCachedMessages();
    }
  }, [currentUser?.uid]);

  const loadCachedMessages = async () => {
    if (!currentUser?.uid) return;
    
    try {
      const cachedMessages = await loadMessagesFromStorage(currentUser.uid);
      setMessages(cachedMessages);
    } catch (error) {
      console.log("Failed to load cached messages:", error);
    }
  };

  const saveCachedMessages = async (msgs: Message[]) => {
    if (!currentUser?.uid) return;
    
    try {
      await saveMessagesToStorage(currentUser.uid, msgs);
    } catch (error) {
      console.log("Failed to save messages to cache:", error);
    }
  };

  useEffect(() => {
    const messagesQuery = query(messagesCollection, orderBy("createdAt", "asc"));
    const unsub = onSnapshot(messagesQuery, (snapshot) => {
      const parsed = snapshot.docs.map((doc) => {
        const data = doc.data() as {
          text?: string;
          createdAt?: { toDate?: () => Date };
          userId?: string;
          userName?: string;
          imageUrl?: string;
        };

        return {
          id: doc.id,
          text: data.text ?? "",
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : undefined,
          userId: data.userId,
          userName: data.userName,
          imageUrl: data.imageUrl,
        };
      });
      setMessages(parsed);
      // Save to cache for offline access
      saveCachedMessages(parsed);
    });

    return unsub;
  }, []);

  const handleSend = async () => {
    const text = message.trim();
    if (!text) return;

    setMessage("");
    try {
      await addDoc(messagesCollection, {
        text,
        createdAt: serverTimestamp(),
        userId: currentUser?.uid ?? "anon",
        userName: displayName,
      });
    } catch (error) {
      // If sending fails, rehydrate input so the message isn't lost.
      setMessage(text);
      Alert.alert("Error", "Failed to send message. Please try again.");
    }
  };

  const handleImagePicker = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: "photo",
        quality: 0.7,
        maxWidth: 1024,
        maxHeight: 1024,
      });

      if (result.didCancel) return;
      if (result.errorCode) {
        Alert.alert("Error", result.errorMessage || "Failed to pick image");
        return;
      }

      const asset = result.assets?.[0];
      if (!asset?.uri) {
        Alert.alert("Error", "No image selected");
        return;
      }

      // Save image URI to Firestore (no upload, very fast)
      try {
        await addDoc(messagesCollection, {
          text: "",
          imageUrl: asset.uri,
          createdAt: serverTimestamp(),
          userId: currentUser?.uid ?? "anon",
          userName: displayName,
        });
      } catch (saveError: any) {
        console.error("Save error details:", saveError);
        Alert.alert("Error", "Failed to save image. Please try again.");
      }
    } catch (error: any) {
      Alert.alert("Error", "Failed to pick image. Please try again.");
      console.error("Image picker error:", error);
    }
  };

  const handleSignOut = async () => {
    if (!currentUser?.uid) return;
    
    try {
      // Clear auto-login credentials
      await clearCredentials();
      // Clear current user's cached messages
      await clearMessagesFromStorage(currentUser.uid);
      await signOut(auth);
    } catch (error) {
      Alert.alert("Error", "Failed to sign out");
    }
  };

  const renderItem = ({ item }: { item: Message }) => {
    const isOwn = item.userId && currentUser?.uid === item.userId;
    return (
      <View style={[styles.messageWrapper, isOwn ? styles.messageWrapperOwn : styles.messageWrapperOther]}>
        {!isOwn && <Text style={styles.sender}>{item.userName || fallbackName}</Text>}
        <View
          style={[
            styles.messageBubble,
            isOwn ? styles.messageBubbleOwn : styles.messageBubbleOther,
          ]}
        >
          {item.imageUrl ? (
            <Image 
              source={{ uri: item.imageUrl }} 
              style={styles.messageImage}
              resizeMode="cover"
            />
          ) : null}
          
          {item.text ? (
            <Text style={[styles.messageText, isOwn ? styles.messageTextOwn : styles.messageTextOther]}>
              {item.text}
            </Text>
          ) : null}
          
          {item.createdAt && (
            <Text style={[styles.timestamp, isOwn ? styles.timestampOwn : styles.timestampOther]}>
              {item.createdAt.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Text>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {displayName.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle}>Chat</Text>
            <Text style={styles.headerSubtitle}>{displayName}</Text>
          </View>
        </View>
        <TouchableOpacity onPress={handleSignOut} style={styles.signOutButton}>
          <Text style={styles.signOutIcon}>↪</Text>
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={90}
      >
        <FlatList
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
        />

        <View style={styles.composer}>
          <TouchableOpacity
            style={styles.imageButton}
            onPress={handleImagePicker}
          >
            <Text style={styles.imageButtonText}>📷</Text>
          </TouchableOpacity>
          
          <TextInput
            placeholder="Type a message"
            placeholderTextColor="#94a3b8"
            value={message}
            onChangeText={setMessage}
            style={styles.input}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TouchableOpacity
            style={[
              styles.sendButton,
              !message.trim() && styles.sendButtonDisabled,
            ]}
            onPress={handleSend}
            disabled={!message.trim()}
          >
            <Text style={styles.sendLabel}>Send</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#f0f2f5",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e5e5",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#075E54",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  avatarText: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "600",
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    color: "#1a1a1a",
    fontSize: 17,
    fontWeight: "600",
  },
  headerSubtitle: {
    color: "#667781",
    fontSize: 13,
    marginTop: 1,
  },
  signOutButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#f0f2f5",
    justifyContent: "center",
    alignItems: "center",
  },
  signOutIcon: {
    fontSize: 18,
    color: "#667781",
  },
  container: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 12,
    paddingVertical: 16,
  },
  messageWrapper: {
    marginBottom: 8,
  },
  messageWrapperOwn: {
    alignItems: "flex-end",
  },
  messageWrapperOther: {
    alignItems: "flex-start",
  },
  sender: {
    color: "#075E54",
    fontWeight: "600",
    fontSize: 12,
    marginBottom: 4,
    marginLeft: 12,
  },
  messageBubble: {
    maxWidth: "78%",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
  },
  messageBubbleOwn: {
    backgroundColor: "#DCF8C6",
    borderBottomRightRadius: 4,
  },
  messageBubbleOther: {
    backgroundColor: "#ffffff",
    borderBottomLeftRadius: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
    elevation: 1,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 21,
  },
  messageTextOwn: {
    color: "#000000",
  },
  messageTextOther: {
    color: "#000000",
  },
  messageImage: {
    width: 200,
    height: 200,
    borderRadius: 12,
    marginBottom: 4,
  },
  timestamp: {
    fontSize: 11,
    marginTop: 4,
    alignSelf: "flex-end",
  },
  timestampOwn: {
    color: "rgba(0,0,0,0.45)",
  },
  timestampOther: {
    color: "rgba(0,0,0,0.45)",
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: "#f0f0f0",
    gap: 8,
  },
  imageButton: {
    backgroundColor: "#ffffff",
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  imageButtonDisabled: {
    opacity: 0.6,
  },
  imageButtonText: {
    fontSize: 20,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: "#ffffff",
    color: "#000000",
    fontSize: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  sendButton: {
    backgroundColor: "#075E54",
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  sendButtonDisabled: {
    backgroundColor: "#a0a0a0",
  },
  sendLabel: {
    color: "#ffffff",
    fontWeight: "600",
    fontSize: 14,
  },
});
