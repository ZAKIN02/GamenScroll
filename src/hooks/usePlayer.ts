import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PLAYER_ID_KEY = '@gamefeed:playerId';

// Generate a simple unique player ID
function generatePlayerId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `player_${timestamp}_${random}`;
}

export function usePlayer() {
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadOrCreatePlayerId();
  }, []);

  const loadOrCreatePlayerId = async () => {
    try {
      let storedId = await AsyncStorage.getItem(PLAYER_ID_KEY);

      if (!storedId) {
        storedId = generatePlayerId();
        await AsyncStorage.setItem(PLAYER_ID_KEY, storedId);
      }

      setPlayerId(storedId);
    } catch (error) {
      // Fallback: generate temporary ID if storage fails
      setPlayerId(generatePlayerId());
    } finally {
      setIsLoading(false);
    }
  };

  return { playerId, isLoading };
}

// Generate unique session ID for each app session
export function generateSessionId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 6);
  return `session_${timestamp}_${random}`;
}
