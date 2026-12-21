import { invoke } from "@tauri-apps/api/core";
import { useEffect, useMemo, useState } from "react";
import type { AppEntry, AppInfo, Preset } from "../types/presets";



interface BuilderProps {
  presetId?: string | null; // null for new preset
  onSaved: () => void;
  onRefresh?: (id: string) => void;
  onCancel: () => void;
}

export default function Builder({ presetId, onSaved, onCancel }: BuilderProps) {
  // Global / local Id
  const [localPresetId] = useState<string>(presetId || crypto.randomUUID());

  // Form State
  const [name, setName] = useState("");
  const [color, setColor] = useState("#4aad6a");
  const [selectedApps, setSelectedApps] = useState<AppEntry[]>([]);
  const [urls, setUrls] = useState<string[]>([]);

  // Edit Detail State
  const [isEditingDetail, setIsEditingDetail] = useState(!presetId);
  const [draftName, setDraftName] = useState("");
  const [draftColor, setDraftColor] = useState("#4aad6a");

  // Local UI State
  const [availableApps, setAvailableApps] = useState<AppInfo[]>([]);
  const [search, setSearch] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // Load Initial Data
  useEffect(() => {
    setLoading(true);
    Promise.all([
      invoke<AppInfo[]>("get_installed_apps"),
      presetId ? invoke<Preset[]>("load_presets") : Promise.resolve([]),
    ])
      .then(([apps, presets]) => {
        // Deduplicate apps by path to avoid identical entries, and sort alphabetically
        const unique = Array.from(new Map(apps.map((a) => [a.path.toLowerCase(), a])).values());
        unique.sort((a, b) => a.name.localeCompare(b.name));
        setAvailableApps(unique);

        if (presetId) {
          const found = presets.find((p) => p.id === presetId);
          if (found) {
            setName(found.name);
            setDraftName(found.name);
            setColor(found.color || "#4aad6a");
            setDraftColor(found.color || "#4aad6a");
            setSelectedApps(found.apps);
            setUrls(found.urls);
          }
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [presetId]);

 

  // Derived filtered apps
  const filteredApps = useMemo(() => {
    if (!search.trim()) return availableApps;
    const lower = search.toLowerCase();
    return availableApps.filter(
      (app) => app.name.toLowerCase().includes(lower) || app.path.toLowerCase().includes(lower)
    );
  }, [availableApps, search]);

  // Handlers
  const toggleApp = (app: AppInfo) => {

    setSelectedApps((prev) => {
      if (prev.some((p) => p.path === app.path)) {
        return prev.filter((p) => p.path !== app.path);
      } else {
        return [...prev, { name: app.name, path: app.path }];
      }
    });
  };

  const handleAddUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;

    // Simple URL validation (can prepend https:// if missing)
    let finalUrl = trimmed;
    if (!/^https?:\/\//i.test(finalUrl)) {
      finalUrl = `https://${finalUrl}`;
    }

    if (!urls.includes(finalUrl)) {
      setUrls((prev) => [...prev, finalUrl]);
    }
    setUrlInput("");
  };

  const removeUrl = (urlToRemove: string) => {
    setUrls((prev) => prev.filter((u) => u !== urlToRemove));
  };

  const handleCommitEdit = async () => {
    if (!draftName.trim()) return;
    setName(draftName.trim());
    setColor(draftColor);
    setIsEditingDetail(false);

    // Save immediate to backend
    const presetObj: Preset = {
      id: localPresetId,
      name: draftName.trim(),
      color: draftColor,
      apps: selectedApps,
      urls,
    };
    try {
      await invoke("save_preset", { preset: presetObj });
    } catch (err) {
      console.error("Failed to save preset details:", err);
    }
  };

  const handleCancelEdit = () => {
    setDraftName(name);
    setDraftColor(color);
    setIsEditingDetail(false);
  };

  const handleSave = async () => {
    if (!name.trim()) return;

    setSaving(true);
    const preset: Preset = {
      id: localPresetId,
      name: name.trim(),
      color,
      apps: selectedApps,
      urls,
    };

    try {
      await invoke("save_preset", { preset });
      setShowSuccess(true);
      setTimeout(() => {
        setShowSuccess(false);
        onSaved();
      }, 2500);
    } catch (err) {
      console.error("Failed to save preset:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!presetId) return;
    try {
      await invoke("delete_preset", { id: presetId });
      onSaved(); // Return to list and refresh
    } catch (err) {
      console.error("Failed to delete preset:", err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center w-full h-full text-text-secondary">
        <div className="w-6 h-6 rounded-full border-2 border-border border-t-accent-green animate-spin" />
      </div>
    );
  }

  return (
    <div
      className="flex flex-col flex-1 h-full bg-surface text-[#d0cdc6] overflow-hidden"
      style={{ '--accent': color } as React.CSSProperties}
    >
      {/* ── Header ── */}
      <div className="flex flex-row justify-between items-center px-5 pt-[14px] pb-[13px] border-b-[0.5px] border-border shrink-0">
        <div className="flex flex-row items-center gap-2">
          {isEditingDetail ? (
            <span className="text-[13px] text-[#6a6763] font-medium">Editing preset</span>
          ) : (
            <>
              <div
                className="w-[8px] h-[8px] rounded-full shrink-0"
                style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}80` }}
              />
              <span className="text-[14px] font-medium text-[#d0cdc6] truncate max-w-[200px] block">{name}</span>
              <button
                onClick={() => {
                  setDraftName(name);
                  setDraftColor(color);
                  setIsEditingDetail(true);
                }}
                className="flex items-center justify-center p-[2px] text-[#6a6763] hover:text-[#d0cdc6] transition-colors outline-none cursor-pointer"
                title="Rename"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                </svg>
              </button>
            </>
          )}
        </div>
        <div className="flex flex-row items-center gap-[6px]">
          <button onClick={onCancel}className={"flex items-center text-[20px] rounded-lg p-2 "+
              "border-[0.5px] border-black text-tsecondary shadow-[3px_3px_#000] active:translate-0.75 active:shadow-[0_0_#000] active:outline-none cursor-pointer"+ 
              " transition-[background-color,border-color,color] duration-500 ease-out  outline-none shrink-0 group"}
            title="Cancel">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-tsecondary group-hover:text-tpurp"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>

          {presetId && (
            <button
              onClick={handleDelete}
              className={"flex items-center text-[20px] rounded-lg p-2 "+
              "border-[0.5px] border-black text-tsecondary shadow-[3px_3px_#000] active:translate-0.75 active:shadow-[0_0_#000] active:bg-black/10 active:outline-none cursor-pointer"+ 
              " transition-[background-color,border-color,color] duration-500 ease-out  outline-none shrink-0 group"}
              title="Delete Preset"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-tsecondary group-hover:text-danger">
                <path d="M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
            </button>
          )}

          <button onClick={handleSave} disabled={saving || !name.trim()} className={"flex items-center text-[20px] rounded-lg p-2 "+
              "border-[0.5px] border-black text-tsecondary shadow-[3px_3px_#000] active:translate-0.75 active:shadow-[0_0_#000] active:outline-none cursor-pointer"+ 
              " transition-[background-color,border-color,color] duration-500 ease-out  outline-none shrink-0 group"} title="Save">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-tsecondary group-hover:text-accent-green"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
          </button>

          <button
            onClick={async () => {
              try {
                await invoke("launch_draft", { apps: selectedApps, urls: urls });
              } catch (err) {
                console.error("Failed to launch draft:", err);
              }
            }}
            className={"flex items-center gap-1 text-[12px] text-tsecondary rounded-lg px-2 py-1.5 "+
              "border-[0.5px] border-black bg-yellow-700 "+ 
              "shadow-[3px_3px_#000] active:translate-0.75 active:shadow-[0_0_#000] active:outline-none " +
              "transition-[background-color,border-color,color] duration-500 ease-out cursor-pointer outline-none shrink-0"}
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" className="group-hover:brightness-110 transition-colors">
              <polygon points="5 3 19 12 5 21 5 3"></polygon>
            </svg>
            <span className="text-[12px] font-medium group-hover:brightness-110 transition-colors">Launch</span>
          </button>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
        {isEditingDetail && (
          <div className="flex flex-col gap-[12px] pb-[16px] border-b-[0.5px] border-border shrink-0 ">
            {/* Name field */}
            <div className="flex flex-col gap-[6px]">
              <label className="text-[11px] uppercase tracking-[0.08em] text-tmuted">Preset name</label>
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                style={{
                  '--focus-color': draftColor
                } as any}
                className="flex-1 h-8 bg-raised border-[0.5px] border-tmuted focus:border-[var(--focus-color)] focus:shadow-[0_0_0_2px_var(--focus-color)] focus:shadow-opacity-[0.12] rounded-[7px] px-[10px] text-[13px] font-medium text-[#d4d1ca] font-inherit outline-none transition-all"
                autoFocus
              />
            </div>
            {/* Dot color picker */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] uppercase tracking-[0.08em] text-tmuted">Dot color</label>
              <div className="flex flex-row gap-2">
                {['#4aad6a', '#5a8ad4', '#c4883a', '#9a6ac8', '#E5534B', '#4ab8c4', '#a8a5a0'].map(c => (
                  <div
                    key={c}
                    onClick={() => setDraftColor(c)}
                    onKeyDown={(e) => e.key === 'Enter' && setDraftColor(c)}
                    role="button"
                    tabIndex={0}
                    className="w-4 h-4 rounded-full cursor-pointer shrink-0 transition-[transform,box-shadow] duration-100 outline-none hover:scale-110 active:scale-95"
                    style={{
                      backgroundColor: c,
                      boxShadow: draftColor === c ? `0 0 0 2px #131211, 0 0 0 3.5px ${c}` : 'none'
                    }}
                  />
                ))}
              </div>
            </div>
            {/* Action buttons */}
            <div className="flex gap-1.5 mt-0.5">
              <button
                onClick={handleCommitEdit}
                className={"flex items-center gap-1 text-[12px] text-tsecondary rounded-lg px-3 py-1.5 "+
              "border-[0.5px] border-black bg-yellow-700 "+ 
              "shadow-[3px_3px_#000] active:translate-0.75 active:shadow-[0_0_#000] active:outline-none " +
              "transition-[background-color,border-color,color] duration-500 ease-out cursor-pointer outline-none shrink-0"}
              >
                Save & Back
              </button>
              <button
                onClick={handleCancelEdit}
                className={"flex items-center gap-1 text-[12px]  rounded-lg px-3 py-1.5 "+
              "border-[0.5px] border-black text-tsecondary shadow-[3px_3px_#000] active:translate-0.75 active:shadow-[0_0_#000] active:outline-none cursor-pointer"+ 
              " transition-[background-color,border-color,color] duration-500 ease-out  outline-none shrink-0"}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Selected Items */}
        <div className="flex flex-col gap-2">
          <div className="text-[11px] uppercase tracking-[0.09em] text-tmuted mt-[6px] mb-1">Includes</div>

          {selectedApps.map((app) => (
            <div key={app.path} className="flex items-center gap-[10px] p-[8px_10px] rounded-[7px] border-[0.5px] border-border bg-raised hover:border-tpurp transition-colors group">
              <div className="w-[22px] h-[22px] flex items-center justify-center shrink-0 -translate-0.5 shadow-[2px_2px_#000] border-[0.5px] border-tprimary rounded-[5px]">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-tsecondary"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
              </div>
              <span className="text-[12.5px] text-tprimary flex-1 truncate">{app.name}</span>
              <span className="text-[11px] text-tprimary px-[7px] py-[2px] border-[0.5px] border-tprimary rounded-sm shrink-0">App</span>
              <button type="button" onClick={() => toggleApp({ ...app, icon_path: null })} className={"flex items-center gap-1 text-[12px]  rounded-lg p-1 "+
              "border-[0.5px] border-black text-tsecondary shadow-[2px_2px_#000] -translate-0.5 active:translate-0 active:shadow-[0_0_#000] active:outline-none cursor-pointer"+ 
              " transition-[background-color,border-color,color] duration-500 ease-out  outline-none shrink-0"}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
          ))}

          {urls.map((url) => (
            <div key={url} className="flex items-center gap-[10px] p-[8px_10px] rounded-[7px] border-[0.5px] border-border bg-raised hover:border-tpurp transition-colors group">
              <div className="w-[22px] h-[22px] flex items-center justify-center shrink-0 -translate-0.5 shadow-[2px_2px_#000] border-[0.5px] border-tprimary rounded-[5px]">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-tsecondary"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
              </div>
              <span className="text-[12.5px] text-tprimary flex-1 truncate">{url}</span>
              <span className="text-[11px] text-tprimary px-[7px] py-[2px] border-[0.5px] border-tprimary rounded-[4px] shrink-0">URL</span>
              <button type="button" onClick={() => removeUrl(url)} 
                 className={"flex items-center gap-1 text-[12px]  rounded-lg p-1 "+
              "border-[0.5px] border-black text-tsecondary shadow-[2px_2px_#000] -translate-0.5 active:translate-0 active:shadow-[0_0_#000] active:outline-none cursor-pointer"+ 
              " transition-[background-color,border-color,color] duration-500 ease-out  outline-none shrink-0"}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
          ))}


          {selectedApps.length === 0 && urls.length === 0 && (
            <div className="text-[12px] text-tsecondary/80 py-2">No items added yet.</div>
          )}
        </div>
        <div className="text-[11px] uppercase tracking-[0.09em] text-tmuted mt-[16px] mb-[4px]">Custom URLs</div>
        <div className="flex gap-[8px]">
          <input
            type="text"
            placeholder="github.com"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            className="flex-1 bg-raised border-[0.5px] border-border focus:border-tprimary rounded-[7px] px-[12px] py-[6px] text-[12.5px] text-tsecondary placeholder:text-tsecondary/60 outline-none transition-all"
          />
          <button
            type="button"
            onClick={handleAddUrl}
            disabled={!urlInput.trim()}
             className={"flex items-center gap-1 text-[12px]  rounded-lg px-3 py-0.5 -translate-0.75 "+
              "border-[0.5px] border-black text-tsecondary shadow-[3px_3px_#000] active:translate-0 active:shadow-[0_0_#000] active:bg-black/10 active:outline-none cursor-pointer"+ 
              " transition-[background-color,border-color,color] duration-500 ease-out  outline-none shrink-0"}
          >
            Add
          </button>
        </div>
        {/* Applications Section */}
        <div className="flex flex-col flex-1 mt-4">
          <div className="text-[11px] uppercase tracking-[0.09em] text-tmuted mt-[6px] mb-[4px]">Library</div>

          <div className="relative mb-2">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#52504c]"
              fill="none" viewBox="0 0 24 24" stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Search applications..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-raised border-[0.5px] border-border focus:border-tprimary rounded-[7px] pl-[32px] pr-[12px] py-[6px] text-[12.5px] text-tsecondary placeholder:text-tsecondary/60 outline-none transition-all"
            />
          </div>

          <div className="flex flex-col overflow-y-auto max-h-[300px]">
            {filteredApps.length === 0 ? (
              <div className="py-4 text-center text-[12.5px] text-[#52504c]">No applications found.</div>
            ) : (
              <div className="flex flex-col">
                {filteredApps.map((app) => {
                  const isSelected = selectedApps.some((p) => p.path === app.path);
                  if (isSelected) return null; // hide from library if already included
                  return (
                    <label
                      key={app.path}
                      className={`flex items-center gap-[10px] p-[6px_8px] rounded-[6px] hover:bg-raised cursor-pointer transition-colors group`}
                    >
                      <div className="relative flex items-center justify-center w-[16px] h-[16px] shrink-0">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleApp(app)}
                          style={{
                            backgroundColor: isSelected ? color : 'transparent',
                            borderColor: isSelected ? color : 'var(--tprimary)'
                          }}
                          className="peer appearance-none w-[16px] h-[16px] border-[0.5px] rounded-[3px] transition-colors cursor-pointer outline-none shadow-[2px_2px_#000] -translate-0.5 active:translate-0 active:shadow-none"
                        />
                        <svg
                          className="absolute w-[10px] h-[10px] text-tsecondary pointer-events-none opacity-0 peer-active:opacity-100 transition-opacity"
                          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </div>
                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[12.5px] text-tsecondary truncate group-hover:text-tprimary transition-colors">
                            {app.name}
                          </span>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Success Toast */}
      {showSuccess && (
        <div className="absolute top-[80px] right-[20px] z-50 animate-[fadeSlideUp_0.25s_ease-out]">
          <div className="flex items-center gap-[10px] bg-raised border-[0.5px] border-tpurp text-[#d0cdc6] text-[12.5px] rounded-[8px] px-[14px] py-[8px] shadow-2xl">
            <div className="flex items-center justify-center w-[18px] h-[18px] rounded-full bg-[#132a1a] text-[#52ad72]">
              <svg className="w-[10px] h-[10px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <span>Saved perfectly</span>
          </div>
        </div>
      )}
    </div>
  );
}
