"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ScriptPrompterView from "@/components/ScriptPrompterView";
import {
  copyStylesToWindow,
  createPrompterChannel,
  type PrompterState,
} from "@/lib/prompterSync";

type RecorderStatus = "recording" | "paused";

interface FloatingScriptPrompterProps {
  enabled: boolean;
  script: string;
  duration: number;
  status: RecorderStatus;
  isTestMode?: boolean;
  testSeconds?: number;
  scrollSpeed: number;
  fontSize: number;
  onScrollSpeedChange: (speed: number) => void;
  onFontSizeChange: (size: number) => void;
}

type FloatMode = "pip" | "popup";

export default function FloatingScriptPrompter({
  enabled,
  script,
  duration,
  status,
  isTestMode = false,
  testSeconds = 10,
  scrollSpeed,
  fontSize,
  onScrollSpeedChange,
  onFontSizeChange,
}: FloatingScriptPrompterProps) {
  const [pipContainer, setPipContainer] = useState<HTMLElement | null>(null);
  const [mode, setMode] = useState<FloatMode | null>(null);
  const popupRef = useRef<Window | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (!enabled) {
      if (window.documentPictureInPicture?.window) {
        window.documentPictureInPicture.window.close();
      }
      if (popupRef.current && !popupRef.current.closed) {
        popupRef.current.close();
      }
      popupRef.current = null;
      setPipContainer(null);
      setMode(null);
      channelRef.current?.close();
      channelRef.current = null;
      return;
    }

    let cancelled = false;

    async function openFloating() {
      if (window.documentPictureInPicture) {
        try {
          const pipWindow = await window.documentPictureInPicture.requestWindow({
            width: 420,
            height: 580,
          });
          if (cancelled) {
            pipWindow.close();
            return;
          }

          copyStylesToWindow(pipWindow);
          const root = pipWindow.document.createElement("div");
          root.id = "prompter-root";
          root.style.height = "100vh";
          root.style.display = "flex";
          root.style.flexDirection = "column";
          pipWindow.document.body.appendChild(root);

          pipWindow.addEventListener("pagehide", () => {
            setPipContainer(null);
            setMode(null);
          });

          setPipContainer(root);
          setMode("pip");
          return;
        } catch {
          // fallback to popup
        }
      }

      const popup = window.open(
        "/prompter",
        "rec-script-prompter",
        "popup,width=420,height=580,menubar=no,toolbar=no,location=no,status=no,resizable=yes"
      );

      if (!popup || cancelled) return;

      popupRef.current = popup;
      setMode("popup");

      const onClose = setInterval(() => {
        if (popup.closed) {
          clearInterval(onClose);
          popupRef.current = null;
          setMode(null);
        }
      }, 500);
    }

    openFloating();

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || mode !== "popup") return;

    const channel = createPrompterChannel();
    channelRef.current = channel;

    const publish = () => {
      const state: PrompterState = {
        script,
        duration,
        status,
        isTestMode,
        testSeconds,
        scrollSpeed,
        fontSize,
      };
      channel.postMessage(state);
    };

    publish();
    const interval = setInterval(publish, 100);

    return () => {
      clearInterval(interval);
      channel.close();
      if (channelRef.current === channel) channelRef.current = null;
    };
  }, [
    enabled,
    mode,
    script,
    duration,
    status,
    isTestMode,
    testSeconds,
    scrollSpeed,
    fontSize,
  ]);

  if (!enabled || mode !== "pip" || !pipContainer) return null;

  return createPortal(
    <ScriptPrompterView
      script={script}
      duration={duration}
      status={status}
      isTestMode={isTestMode}
      testSeconds={testSeconds}
      scrollSpeed={scrollSpeed}
      fontSize={fontSize}
      onScrollSpeedChange={onScrollSpeedChange}
      onFontSizeChange={onFontSizeChange}
      compact
    />,
    pipContainer
  );
}
