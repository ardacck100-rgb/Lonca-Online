import { Image, StyleSheet, View } from "react-native";
import { Text } from "@/components/ui";
import { colors } from "@/lib/theme";

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <View style={styles.row}>
      <Image source={require("@/assets/images/icon.png")} style={{ width: size, height: size, borderRadius: size / 4 }} />
      <Text style={[styles.text, { fontSize: size * 0.55 }]}>
        Lonca<Text style={[styles.text, { color: colors.accent, fontSize: size * 0.55 }]}>Online</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  text: { fontWeight: "800", letterSpacing: -0.5 },
});
