import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";
import { SUPABASE_KEY as key, SUPABASE_URL as url } from "./config";
import type { Database } from "./database.types";

/** Derleme sırasında Supabase adresi/anahtarı verilmediyse uygulama bir ayar ekranı gösterir. */
export const isConfigured = Boolean(url && key);

export const supabase = createClient<Database>(url || "http://localhost", key || "missing", {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: "pkce",
  },
});

// Uygulama ön plandayken oturumu yenile; arka plandayken dur (Supabase önerisi).
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
