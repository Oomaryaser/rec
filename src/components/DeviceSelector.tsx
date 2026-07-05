"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  type AudioDevice,
  getSavedInputDevice,
  getSavedOutputDevice,
  loadAllAudioDevices,
  pickValidDevice,
  saveInputDevice,
  saveOutputDevice,
  supportsSinkId,
} from "@/lib/devices";

interface DeviceSelectorProps {
  selectedInput: string;
  selectedOutput: string;
  onInputChange: (deviceId: string) => void;
  onOutputChange: (deviceId: string) => void;
  disabled?: boolean;
}

export default function DeviceSelector({
  selectedInput,
  selectedOutput,
  onInputChange,
  onOutputChange,
  disabled = false,
}: DeviceSelectorProps) {
  const [inputs, setInputs] = useState<AudioDevice[]>([]);
  const [outputs, setOutputs] = useState<AudioDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const selectedInputRef = useRef(selectedInput);
  const selectedOutputRef = useRef(selectedOutput);

  selectedInputRef.current = selectedInput;
  selectedOutputRef.current = selectedOutput;

  const loadDevices = useCallback(async () => {
    setLoading(true);
    const { inputs: inDevs, outputs: outDevs } = await loadAllAudioDevices();
    setInputs(inDevs);
    setOutputs(outDevs);

    const nextInput = pickValidDevice(
      inDevs,
      getSavedInputDevice(),
      selectedInputRef.current
    );
    const nextOutput = pickValidDevice(
      outDevs,
      getSavedOutputDevice(),
      selectedOutputRef.current
    );

    if (nextInput !== selectedInputRef.current) onInputChange(nextInput);
    if (nextOutput !== selectedOutputRef.current) onOutputChange(nextOutput);

    setLoading(false);
  }, [onInputChange, onOutputChange]);

  useEffect(() => {
    loadDevices();
    navigator.mediaDevices?.addEventListener("devicechange", loadDevices);
    return () => {
      navigator.mediaDevices?.removeEventListener("devicechange", loadDevices);
    };
  }, [loadDevices]);

  const handleInputChange = (deviceId: string) => {
    onInputChange(deviceId);
    saveInputDevice(deviceId);
  };

  const handleOutputChange = (deviceId: string) => {
    onOutputChange(deviceId);
    saveOutputDevice(deviceId);
  };

  const selectClass =
    "w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:focus:ring-red-900";

  if (loading) {
    return (
      <div className="mb-5 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800">
        جاري تحميل أجهزة الصوت...
      </div>
    );
  }

  return (
    <div className="mb-5 grid gap-3 sm:grid-cols-2">
      <div>
        <label className="mb-2 flex items-center gap-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-red-100 text-xs text-red-600 dark:bg-red-950 dark:text-red-400">
            ↓
          </span>
          الإدخال — للتسجيل
        </label>
        {inputs.length === 0 ? (
          <p className="text-sm text-amber-600">لم يتم العثور على ميكروفون</p>
        ) : (
          <select
            value={selectedInput}
            onChange={(e) => handleInputChange(e.target.value)}
            disabled={disabled}
            className={selectClass}
          >
            {inputs.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label}
              </option>
            ))}
          </select>
        )}
        {inputs.length > 1 && (
          <p className="mt-1.5 text-xs text-zinc-400">
            {inputs.length} ميكروفونات متصلة
          </p>
        )}
      </div>

      <div>
        <label className="mb-2 flex items-center gap-2 text-sm font-medium text-zinc-700 dark:text-zinc-300">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-xs text-blue-600 dark:bg-blue-950 dark:text-blue-400">
            ↑
          </span>
          الإخراج — للاستماع
        </label>
        {!supportsSinkId() ? (
          <p className="text-sm text-amber-600">
            المتصفح لا يدعم اختيار مخرج الصوت — سيُستخدم الافتراضي
          </p>
        ) : outputs.length === 0 ? (
          <p className="text-sm text-amber-600">لم يتم العثور على مخرج صوت</p>
        ) : (
          <select
            value={selectedOutput}
            onChange={(e) => handleOutputChange(e.target.value)}
            disabled={disabled}
            className={selectClass}
          >
            {outputs.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label}
              </option>
            ))}
          </select>
        )}
        {outputs.length > 1 && (
          <p className="mt-1.5 text-xs text-zinc-400">
            {outputs.length} مخرجات متصلة
          </p>
        )}
      </div>
    </div>
  );
}
