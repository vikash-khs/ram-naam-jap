import * as fs from "fs";
import * as path from "path";

/**
 * Guards the English mode: every piece of Hindi text in the main screen must go through L("हिन्दी","English").
 * Only internal tab/state keys and a few deliberate words (logo, language name, Hindi greetings) are allowed.
 */
const ALLOWED = ["साधना", "ध्यान", "वाणी", "प्रगति", "अधिक", "ट्रेंड", "मानस", "महाराज जी", "हिन्दी", "राम", "सुप्रभात", "शुभ दोपहर", "शुभ संध्या", "शुभ रात्रि"];

function stripLCalls(src: string): string {
  let out = "";
  for (let i = 0; i < src.length; i++) {
    const isCall = src.startsWith("L(", i) && !/[A-Za-z0-9_$.]/.test(src[i - 1] || "");
    if (!isCall) { out += src[i]; continue; }
    let depth = 0, j = i + 1, quote: string | null = null;
    for (; j < src.length; j++) {
      const ch = src[j];
      if (quote) { if (ch === "\\") j++; else if (ch === quote) quote = null; continue; }
      if (ch === "\"" || ch === "'" || ch === "`") quote = ch;
      else if (ch === "(") depth++;
      else if (ch === ")" && --depth === 0) break;
    }
    out += "L()";
    i = j;
  }
  return out;
}

describe("English translation coverage", () => {
  it("has no untranslated Hindi text in App.tsx", () => {
    let src = stripLCalls(fs.readFileSync(path.join(__dirname, "../App.tsx"), "utf8"));
    for (const word of ALLOWED) src = src.split("\"" + word + "\"").join("\"\"").split(">" + word + "<").join("><");
    const leftovers = src.split("\n").map((line, i) => [i + 1, line] as const).filter(([, line]) => /[ऀ-ॿ]/.test(line));
    expect(leftovers.map(([n, line]) => n + ": " + line.trim().slice(0, 80))).toEqual([]);
  });
});
