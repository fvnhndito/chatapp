import AsyncStorage from "@react-native-async-storage/async-storage";

export type Message = {
  id: string;
  text: string;
  createdAt?: Date;
  userId?: string;
  userName?: string;
  imageUrl?: string;
};

// Storage keys
const MESSAGES_PREFIX = "@messages_cache_";

/**
 * Get storage key for specific user
 */
export const getMessagesKey = (userId: string): string => {
  return `${MESSAGES_PREFIX}${userId}`;
};

/**
 * Save messages to local storage for specific user
 */
export const saveMessagesToStorage = async (
  userId: string,
  messages: Message[]
): Promise<void> => {
  try {
    const key = getMessagesKey(userId);
    const serializedMessages = JSON.stringify(messages);
    await AsyncStorage.setItem(key, serializedMessages);
  } catch (error) {
    console.error("Failed to save messages to storage:", error);
  }
};

/**
 * Load messages from local storage for specific user
 */
export const loadMessagesFromStorage = async (
  userId: string
): Promise<Message[]> => {
  try {
    const key = getMessagesKey(userId);
    const serializedMessages = await AsyncStorage.getItem(key);
    
    if (!serializedMessages) {
      return [];
    }

    const messages = JSON.parse(serializedMessages);
    
    // Convert date strings back to Date objects
    return messages.map((msg: any) => ({
      ...msg,
      createdAt: msg.createdAt ? new Date(msg.createdAt) : undefined,
    }));
  } catch (error) {
    console.error("Failed to load messages from storage:", error);
    return [];
  }
};

/**
 * Clear messages from storage for specific user
 */
export const clearMessagesFromStorage = async (
  userId: string
): Promise<void> => {
  try {
    const key = getMessagesKey(userId);
    await AsyncStorage.removeItem(key);
  } catch (error) {
    console.error("Failed to clear messages from storage:", error);
  }
};

/**
 * Clear all messages from storage (all users)
 */
export const clearAllMessagesFromStorage = async (): Promise<void> => {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const messageKeys = keys.filter((key) => key.startsWith(MESSAGES_PREFIX));
    await AsyncStorage.multiRemove(messageKeys);
  } catch (error) {
    console.error("Failed to clear all messages from storage:", error);
  }
};

/**
 * Save user credentials for auto-login
 */
export const saveCredentials = async (
  email: string,
  password: string
): Promise<void> => {
  try {
    await AsyncStorage.setItem("@user_email", email);
    await AsyncStorage.setItem("@user_password", password);
  } catch (error) {
    console.error("Failed to save credentials:", error);
  }
};

/**
 * Load saved credentials
 */
export const loadCredentials = async (): Promise<{
  email: string | null;
  password: string | null;
}> => {
  try {
    const email = await AsyncStorage.getItem("@user_email");
    const password = await AsyncStorage.getItem("@user_password");
    return { email, password };
  } catch (error) {
    console.error("Failed to load credentials:", error);
    return { email: null, password: null };
  }
};

/**
 * Clear saved credentials
 */
export const clearCredentials = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem("@user_email");
    await AsyncStorage.removeItem("@user_password");
  } catch (error) {
    console.error("Failed to clear credentials:", error);
  }
};
