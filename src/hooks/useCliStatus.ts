import { useEffect } from "react";
import { useCliStore } from "../stores/cli.store";
import { commands } from "../bindings";

export function useCliStatus() {
  const { setGh, setClaude, setLoading } = useCliStore();

  useEffect(() => {
    async function check() {
      setLoading(true);
      try {
        const [gh, claude] = await Promise.all([
          commands.detectGh(),
          commands.detectClaude(),
        ]);
        setGh(gh);
        setClaude(claude);
      } catch {
        // Store null on error — banner will show error state
        setGh({ found: false, path: null, auth_ok: null });
        setClaude({ found: false, path: null, auth_ok: null });
      } finally {
        setLoading(false);
      }
    }
    check();
  }, []); // Run once on mount — every app launch
}
