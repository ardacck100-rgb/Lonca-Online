import * as Linking from "expo-linking";
import { useEffect, useState } from "react";
import { Banner, Button, Card, Loading, Screen, SelectField, Text, ToggleRow } from "@/components/ui";
import { DEFAULT_SETTINGS, REMINDER_OPTIONS, type NotifySettings } from "@/features/notifications/plan";
import { loadSettings, saveSettings } from "@/features/notifications/settings";
import { hasPermission, notificationsSupported, requestPermission, syncNotifications } from "@/features/notifications/sync";
import { space } from "@/lib/theme";

export default function NotificationSettingsScreen() {
  const [settings, setSettings] = useState<NotifySettings | null>(null);
  const [granted, setGranted] = useState<boolean | null>(null);

  useEffect(() => {
    void Promise.all([loadSettings(), hasPermission()]).then(([s, g]) => {
      setSettings(s);
      setGranted(g);
    });
  }, []);

  async function update(patch: Partial<NotifySettings>) {
    const next = { ...(settings ?? DEFAULT_SETTINGS), ...patch };
    setSettings(next);
    await saveSettings(next);
    void syncNotifications();
  }

  async function ask() {
    const ok = await requestPermission();
    setGranted(ok);
    if (ok) void syncNotifications();
    else void Linking.openSettings();
  }

  if (!settings || granted === null) return <Loading />;
  if (!notificationsSupported) {
    return (
      <Screen>
        <Text variant="muted">Bildirimler yalnızca telefon uygulamasında çalışır.</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      {!granted ? (
        <Card style={{ gap: space.sm }}>
          <Banner message="Bildirim izni kapalı. Hatırlatmalar için izin ver." />
          <Button title="İzin ver" onPress={ask} />
        </Card>
      ) : null}
      <Card style={{ gap: space.lg }}>
        <ToggleRow
          label="Etkinlik hatırlatması"
          hint="Etkinlik başlamadan önce telefonuna bildirim gelir."
          value={settings.reminders}
          onChange={(v) => update({ reminders: v })}
        />
        <SelectField
          label="Ne kadar önce"
          value={String(settings.minutesBefore)}
          options={REMINDER_OPTIONS.map((m) => ({
            value: String(m),
            label: m >= 60 ? `${m / 60} saat önce` : `${m} dakika önce`,
          }))}
          onChange={(v) => update({ minutesBefore: Number(v) })}
        />
        <ToggleRow
          label="Yanıt vermediklerimi de hatırlat"
          hint="Kapalıysa sadece Katılıyorum veya Belki dediğin etkinlikler. Yokum dediklerin hiç hatırlatılmaz."
          value={settings.includeUnanswered}
          onChange={(v) => update({ includeUnanswered: v })}
          disabled={!settings.reminders}
        />
        <ToggleRow
          label="Yeni etkinlik bildirimi"
          hint="Loncana yeni etkinlik eklenince haber ver."
          value={settings.newEvents}
          onChange={(v) => update({ newEvents: v })}
        />
      </Card>
      <Text variant="small">
        Bildirimler sunucusuz çalışır: telefonun, uygulama kapalıyken de yaklaşık yarım saatte bir loncalarını
        kontrol eder. Pil tasarrufu modu bu kontrolü geciktirebilir; uygulamayı açtığında hemen güncellenir.
      </Text>
    </Screen>
  );
}
