export const PROMPTER_CHANNEL = "rec-script-prompter";

export type PrompterStatus = "recording" | "paused";

export interface PrompterState {
  script: string;
  duration: number;
  status: PrompterStatus;
  isTestMode: boolean;
  testSeconds: number;
  scrollSpeed: number;
  fontSize: number;
}

export function createPrompterChannel(): BroadcastChannel {
  return new BroadcastChannel(PROMPTER_CHANNEL);
}

export function copyStylesToWindow(target: Window) {
  const targetDoc = target.document;

  [...document.styleSheets].forEach((sheet) => {
    try {
      if (sheet.cssRules) {
        const style = targetDoc.createElement("style");
        [...sheet.cssRules].forEach((rule) => {
          style.appendChild(targetDoc.createTextNode(rule.cssText));
        });
        targetDoc.head.appendChild(style);
      }
    } catch {
      if (sheet.href) {
        const link = targetDoc.createElement("link");
        link.rel = "stylesheet";
        link.href = sheet.href;
        targetDoc.head.appendChild(link);
      }
    }
  });

  targetDoc.documentElement.classList.add("dark");
  targetDoc.documentElement.setAttribute("dir", "rtl");
  targetDoc.documentElement.setAttribute("lang", "ar");
  targetDoc.body.style.margin = "0";
  targetDoc.body.style.background = "#09090b";
  targetDoc.body.style.overflow = "hidden";
}
