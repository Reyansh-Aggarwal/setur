import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

function Toggle({ checked, onChange }: { checked: boolean, onChange: (c: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="relative w-[34px] h-[20px] rounded-[10px] border-[0.5px] cursor-pointer transition-[background-color,border-color] duration-300 shrink-0 outline-none"
      style={{
        backgroundColor: checked ? 'var(--tprimary)' : '#1e1c1a',
        borderColor: checked ? '#2a7a40' : '#2e2c29',
      }}
    >
      <div
        className="absolute top-[2px] left-[2px] w-[14px] h-[14px] rounded-full transition-transform duration-300"
        style={{
          backgroundColor: checked ? 'var(--tsecondary)' : '#4a4845',
          transform: checked ? 'translateX(14px)' : 'translateX(0px)'
        }}
      />
    </button>
  );
}

export default function Settings() {
  const [autostart, setAutostart] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const as = await invoke<boolean>("get_autostart_enabled");
        setAutostart(as);
      } catch (err) {
        console.error("Failed to load settings:", err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleAutostartChange = async (val: boolean) => {
    setAutostart(val);
    try {
      await invoke("set_autostart", { enabled: val });
    } catch (err) {
      console.error(err);
      setAutostart(!val); // revert
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-[#0f0e0d] text-[#d0cdc6] overflow-hidden">
        <div className="flex items-center justify-center flex-1">
          <div className="w-6 h-6 rounded-full border-2 border-zinc-700 border-t-indigo-500 animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 h-full bg-surface text-[#d0cdc6] overflow-hidden">
      {/* Header */}
      <div className="flex flex-row items-center px-[20px] pt-[14px] pb-[13px] border-b-[0.5px] border-border shrink-0">
        <span className="text-[14px] font-medium text-tsecondary">Settings</span>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-[20px] flex flex-col gap-1.5">

        {/* Group 1 */}
        <div className="text-[11px] uppercase tracking-[0.09em] text-tpurp pb-[7px]">Startup</div>
        <div className="flex items-center justify-between p-[11px_14px] bg-raised border-[0.5px] border-border rounded-[7px] mb-[4px] hover:border-[#282522] transition-[background-color,border-color] duration-100 gap-[16px]">
          <div className="flex flex-col gap-px">
            <span className="text-[13px] text-tprimary">Launch on startup</span>
            <span className="text-[11px] text-tmuted">Show the boot window automatically when Windows starts</span>
          </div>
          <Toggle checked={autostart} onChange={handleAutostartChange} />
        </div>

        {/* Group 2 */}
        <div className="text-[11px] uppercase tracking-[0.09em] text-tpurp pb-[7px] mt-[10px]">About</div>
        <div className="flex items-center justify-between p-[11px_14px] bg-raised border-[0.5px] border-[#1e1c1a] rounded-[7px] mb-[4px] hover:border-[#282522] transition-[background-color,border-color] duration-100 gap-[16px]">
          <div className="flex flex-col gap-px">
            <span className="text-[13px] text-tprimary">Version</span>
            <span className="text-[11px] text-tmuted">Setur v0.1.1</span>
          </div>
        </div>

      </div>
    </div>
  );
}
