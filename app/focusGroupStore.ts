import { supabase } from "@/lib/supabase";
import { isDemoMode } from "./taskStore";
import { isFocusConfig, type FocusConfig } from "./focusGroups";

const demoKey = "pineapple-demo-focus-groups";

export async function loadFocusGroups(syncCode: string): Promise<{ config: FocusConfig | null; revision: number } | null> {
  try {
    if (isDemoMode) {
      const raw = localStorage.getItem(demoKey);
      if (!raw) return { config: null, revision: 0 };
      const config: unknown = JSON.parse(raw);
      return isFocusConfig(config) ? { config, revision: 1 } : null;
    }
    if (!supabase) return null;
    const { data, error } = await supabase.rpc("read_attention_focus", { workspace_code: syncCode });
    if (error) return null;
    if (data === null) return { config: null, revision: 0 };
    return isFocusConfig(data.config) && Number.isInteger(data.revision) && data.revision > 0
      ? { config: data.config, revision: data.revision } : null;
  } catch {
    return null;
  }
}

export async function saveFocusGroups(syncCode: string, config: FocusConfig, revision: number): Promise<number | null> {
  try {
    if (!isFocusConfig(config)) return null;
    if (isDemoMode) {
      localStorage.setItem(demoKey, JSON.stringify(config));
      return 1;
    }
    if (!supabase) return null;
    const { data, error } = await supabase.rpc("write_attention_focus", {
      workspace_code: syncCode, new_config: config, expected_revision: revision,
    });
    return !error && data === revision + 1 ? data : null;
  } catch {
    return null;
  }
}
