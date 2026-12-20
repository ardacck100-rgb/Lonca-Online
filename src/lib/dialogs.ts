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

/**
 * Birden çok seçenekli soru (ör. "Sadece bu" / "Bu ve sonrakiler"). Vazgeçilirse null.
 * Web'de (testler) seçenekler sırayla window.confirm ile sorulur.
 */
export function choose<T extends string>(
  title: string,
  message: string,
  options: { value: T; label: string; destructive?: boolean }[],
): Promise<T | null> {
  if (Platform.OS === "web") {
    for (const o of options) if (window.confirm(`${title}\n\n${message}\n\n${o.label}?`)) return Promise.resolve(o.value);
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: "Vazgeç", style: "cancel", onPress: () => resolve(null) },
        ...options.map((o) => ({ text: o.label, style: o.destructive ? ("destructive" as const) : ("default" as const), onPress: () => resolve(o.value) })),
      ],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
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
