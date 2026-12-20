import * as Clipboard from "expo-clipboard";
import { Alert, Platform, Share } from "react-native";

/** Onay penceresi (web'de tarayıcı penceresi). */
export function confirm(title: string, message: string, confirmLabel = "Evet"): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: "Vazgeç", style: "cancel", onPress: () => resolve(false) },
      { text: confirmLabel, style: "destructive", onPress: () => resolve(true) },
    ]);
  });
}

/** Paylaşım menüsü; desteklenmiyorsa panoya kopyalar. Dönen değer: "shared" | "copied". */
export async function shareText(message: string): Promise<"shared" | "copied"> {
  if (Platform.OS !== "web") {
    try {
      await Share.share({ message });
      return "shared";
    } catch {
      // panoya düş
    }
  }
  await Clipboard.setStringAsync(message);
  return "copied";
}
