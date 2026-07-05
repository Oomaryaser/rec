"use client";

import { useEffect, useState } from "react";
import ScriptPrompterView from "@/components/ScriptPrompterView";
import {
  createPrompterChannel,
  type PrompterState,
  type PrompterStatus,
} from "@/lib/prompterSync";
import { SCROLL_SPEED_DEFAULT } from "@/lib/script";

const EMPTY_STATE: PrompterState = {
  script: "في انتظار السكريبت...",
  duration: 0,
  status: "recording",
  isTestMode: false,
  testSeconds: 10,
  scrollSpeed: SCROLL_SPEED_DEFAULT,
  fontSize: 26,
};

export default function PrompterPage() {
  const [state, setState] = useState<PrompterState>(EMPTY_STATE);
  const [scrollSpeed, setScrollSpeed] = useState(SCROLL_SPEED_DEFAULT);
  const [fontSize, setFontSize] = useState(26);

  useEffect(() => {
    document.documentElement.classList.add("dark");
    document.documentElement.setAttribute("dir", "rtl");
    document.body.style.margin = "0";
    document.body.style.background = "#09090b";
    document.body.style.overflow = "hidden";
  }, []);

  useEffect(() => {
    const channel = createPrompterChannel();

    channel.onmessage = (event: MessageEvent<PrompterState>) => {
      setState(event.data);
      setScrollSpeed(event.data.scrollSpeed);
      setFontSize(event.data.fontSize);
    };

    return () => channel.close();
  }, []);

  return (
    <div className="flex h-screen flex-col">
      <ScriptPrompterView
        script={state.script}
        duration={state.duration}
        status={state.status as PrompterStatus}
        isTestMode={state.isTestMode}
        testSeconds={state.testSeconds}
        scrollSpeed={scrollSpeed}
        fontSize={fontSize}
        onScrollSpeedChange={setScrollSpeed}
        onFontSizeChange={setFontSize}
        compact
      />
    </div>
  );
}
