"use client";

import DeviceSelector from "@/components/DeviceSelector";
import AudioEnhancerToggle from "@/components/AudioEnhancerToggle";
import MonitorMuteToggle from "@/components/MonitorMuteToggle";
import ScreenRecordingToggle from "@/components/ScreenRecordingToggle";

interface AudioSettingsProps {
  selectedInput: string;
  selectedOutput: string;
  onInputChange: (id: string) => void;
  onOutputChange: (id: string) => void;
  enhancerEnabled: boolean;
  onEnhancerChange: (v: boolean) => void;
  monitorMuted: boolean;
  onMonitorMutedChange: (v: boolean) => void;
  screenEnabled: boolean;
  onScreenChange: (v: boolean) => void;
  disabled?: boolean;
  isLive?: boolean;
}

export default function AudioSettings({
  selectedInput,
  selectedOutput,
  onInputChange,
  onOutputChange,
  enhancerEnabled,
  onEnhancerChange,
  monitorMuted,
  onMonitorMutedChange,
  screenEnabled,
  onScreenChange,
  disabled = false,
  isLive = false,
}: AudioSettingsProps) {
  return (
    <div className="space-y-4">
      <ScreenRecordingToggle
        enabled={screenEnabled}
        onChange={onScreenChange}
        disabled={disabled}
      />
      <DeviceSelector
        selectedInput={selectedInput}
        selectedOutput={selectedOutput}
        onInputChange={onInputChange}
        onOutputChange={onOutputChange}
        disabled={disabled}
      />
      <AudioEnhancerToggle
        enabled={enhancerEnabled}
        onChange={onEnhancerChange}
        disabled={disabled}
      />
      <MonitorMuteToggle
        muted={monitorMuted}
        onChange={onMonitorMutedChange}
        isLive={isLive}
      />
    </div>
  );
}
