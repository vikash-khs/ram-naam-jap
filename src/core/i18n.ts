export type AppLanguage="hi"|"en";
const messages={
  hi:{
    onboardingTitle:"अपनी साधना की शुरुआत करें",
    onboardingBody:"अपनी भाषा और माला चुनें। आपकी पसंद इस फ़ोन में सुरक्षित रहेगी।",
    language:"भाषा",
    hindi:"हिन्दी",
    english:"English",
    malaSize:"माला में नाम",
    dailyGoal:"दैनिक लक्ष्य (माला)",
    reduceMotion:"कम एनिमेशन",
    fontSize:"पाठ का आकार",
    distractionFree:"एकाग्र साधना मोड",
    finish:"साधना आरंभ करें",
    preferences:"साधना प्राथमिकताएँ",
    on:"चालू",
    off:"बंद",
    compact:"सामान्य",
    comfortable:"बड़ा",
    large:"बहुत बड़ा",
    focusOn:"एकाग्र मोड चालू करें",
    focusOff:"सामान्य दृश्य पर लौटें",
    jap:"जाप",
    mala:"माला"
  },
  en:{
    onboardingTitle:"Set up your Sadhana",
    onboardingBody:"Choose your language and mala size. Your preferences stay on this device.",
    language:"Language",
    hindi:"हिन्दी",
    english:"English",
    malaSize:"Names per mala",
    dailyGoal:"Daily goal (malas)",
    reduceMotion:"Reduce animations",
    fontSize:"Text size",
    distractionFree:"Distraction-free mode",
    finish:"Begin Sadhana",
    preferences:"Sadhana preferences",
    on:"On",
    off:"Off",
    compact:"Default",
    comfortable:"Large",
    large:"Extra large",
    focusOn:"Enable focus mode",
    focusOff:"Return to full view",
    jap:"Jap",
    mala:"Mala"
  }
} as const;
export type MessageKey=keyof typeof messages.hi;
export function t(language:AppLanguage,key:MessageKey):string{return messages[language][key];}
