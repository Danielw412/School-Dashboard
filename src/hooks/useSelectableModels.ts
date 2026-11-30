import { schoolApi } from "../api";
import { claudeModelNames, modelLabel, modelNames } from "../models";
import { usePolling } from "./usePolling";

const builtIn = modelNames.map((id) => ({ id, label: modelLabel(id) }));
const claude = claudeModelNames.map((id) => ({ id, label: modelLabel(id) }));

// Show the dashboard's model choices while the selected machine's report loads.
export function useSelectableModels() {
  const state = usePolling(schoolApi.agentModels);
  return {
    selectable: state.data?.selectable ?? builtIn,
    claude: state.data?.claude?.selectable ?? claude,
    models: state.data,
    refresh: state.refresh,
  };
}
