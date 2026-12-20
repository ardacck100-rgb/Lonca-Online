/**
 * Arka plan görevi: Android uygulama kapalıyken de ~30 dakikada bir (sistem uygun gördükçe)
 * etkinlikleri tazeler; yeni etkinlik bildirimi ve hatırlatma güncellemesi böyle gelir.
 * Bu dosya kök layout'ta içe aktarılır: görev tanımı modül yüklenirken yapılmalı.
 */
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { notificationsSupported, syncNotifications } from "./sync";

const TASK = "lonca-notification-sync";

if (notificationsSupported) {
  TaskManager.defineTask(TASK, async () => {
    try {
      await syncNotifications();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export async function registerBackgroundSync() {
  if (!notificationsSupported) return;
  try {
    if ((await BackgroundTask.getStatusAsync()) !== BackgroundTask.BackgroundTaskStatus.Available) return;
    if (!(await TaskManager.isTaskRegisteredAsync(TASK))) {
      await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 30 });
    }
  } catch {
    // Arka plan görevi kurulamazsa bildirimler yine uygulama açıldıkça güncellenir.
  }
}
