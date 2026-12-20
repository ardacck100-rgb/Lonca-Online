import * as Linking from "expo-linking";
import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { Button, Card, Text } from "@/components/ui";
import { colors, space } from "@/lib/theme";
import { checkForUpdate, type AvailableUpdate } from "./check";

/** Yeni APK yayınlandıysa ana ekranda gösterilir. Web derlemesinde (testler) gösterilmez. */
export function UpdateBanner() {
  const [update, setUpdate] = useState<AvailableUpdate | null>(null);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    let alive = true;
    void checkForUpdate().then((u) => alive && setUpdate(u));
    return () => {
      alive = false;
    };
  }, []);

  if (!update) return null;
  return (
    <Card style={{ borderColor: colors.accent, gap: space.sm }}>
      <Text variant="heading">Yeni sürüm: {update.version}</Text>
      <Text variant="muted">İndirip açınca mevcut uygulamanın üstüne kurulur; verilerin kaybolmaz.</Text>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <Button title="İndir" size="sm" onPress={() => Linking.openURL(update.downloadUrl)} />
        <Button title="Neler yeni?" size="sm" variant="secondary" onPress={() => Linking.openURL(update.pageUrl)} />
      </View>
    </Card>
  );
}
