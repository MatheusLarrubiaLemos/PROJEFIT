import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Toque curto de confirmação ao salvar (§8.9). Na web não há motor de vibração. */
export function hapticSuccess(): void {
  if (Platform.OS === 'web') return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}
