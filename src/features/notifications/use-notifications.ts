import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";
import { AppState } from "react-native";
import { registerBackgroundSync } from "./background";
import { notificationsSupported, requestPermission, syncNotifications } from "./sync";

if (notificationsSupported) {
  // Uygulama açıkken gelen bildirim de üstte görünsün.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

const handled = new Set<string>();

function openFrom(response: Notifications.NotificationResponse | null) {
  if (!response) return;
  const key = `${response.notification.request.identifier}@${response.notification.date}`;
  if (handled.has(key)) return; // aynı bildirim (ör. yeniden girişte) ikinci kez açılmasın
  handled.add(key);
  const url = response.notification.request.content.data?.url;
  if (typeof url === "string" && url.startsWith("/")) router.push(url as never);
}

/**
 * Giriş yapılmış alanda bir kez kullanılır: izin ister, arka plan görevini kurar,
 * uygulama öne geldikçe bildirimleri tazeler ve bildirime dokununca ilgili etkinliği açar.
 */
export function useNotifications(enabled: boolean) {
  useEffect(() => {
    if (!notificationsSupported || !enabled) return;
    void (async () => {
      await requestPermission();
      await registerBackgroundSync();
      await syncNotifications();
      openFrom(await Notifications.getLastNotificationResponseAsync());
    })();

    const tap = Notifications.addNotificationResponseReceivedListener(openFrom);
    const app = AppState.addEventListener("change", (s) => {
      if (s === "active") void syncNotifications();
    });
    return () => {
      tap.remove();
      app.remove();
    };
  }, [enabled]);
}
