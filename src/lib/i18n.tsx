import {
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { translations } from "./translations";

export type Language = "en" | "rw";
const COOKIE = "rgs_language";

const readRequestLanguage = createServerFn({ method: "GET" }).handler((): Language => {
  const cookie = getRequestHeader("cookie") ?? "";
  return /(?:^|;\s*)rgs_language=rw(?:;|$)/.test(cookie) ? "rw" : "en";
});

export const getInitialLanguage = () => readRequestLanguage();

type LanguageContextValue = { language: Language; setLanguage: (language: Language) => void };
const LanguageContext = createContext<LanguageContextValue>({
  language: "en",
  setLanguage: () => undefined,
});

export function LanguageProvider({
  initialLanguage,
  children,
}: {
  initialLanguage: Language;
  children: ReactNode;
}) {
  const [language, setLanguageState] = useState<Language>(initialLanguage);

  useEffect(() => {
    document.documentElement.lang = language === "rw" ? "rw-RW" : "en";
  }, [language]);

  const setLanguage = (next: Language) => {
    setLanguageState(next);
    document.cookie = `${COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function LanguageSelector({ className = "" }: { className?: string }) {
  const { language, setLanguage } = useLanguage();
  return (
    <label className={`inline-flex items-center gap-2 text-xs ${className}`}>
      <span className="sr-only">{language === "rw" ? "Ururimi" : "Language"}</span>
      <select
        aria-label={language === "rw" ? "Ururimi" : "Language"}
        value={language}
        onChange={(event) => setLanguage(event.target.value === "rw" ? "rw" : "en")}
        className="h-9 rounded-md border border-current/20 bg-background/90 px-2 text-foreground"
      >
        <option value="en">English</option>
        <option value="rw">Ikinyarwanda</option>
      </select>
    </label>
  );
}

export function t(text: string, language: Language) {
  if (language === "en") return text;
  const normalized = text.replace(/\s+/g, " ");
  return translations.rw[text] ?? translations.rw[normalized] ?? text;
}

const translatedAttributes = [
  "aria-label",
  "aria-description",
  "title",
  "placeholder",
  "alt",
] as const;

function localizeNode(node: ReactNode, language: Language): ReactNode {
  if (typeof node === "string") return t(node, language);
  if (Array.isArray(node)) return node.map((child) => localizeNode(child, language));
  if (!isValidElement<Record<string, unknown>>(node)) return node;

  const props = node.props;
  const nextProps: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (
      typeof value === "string" &&
      ![
        "className",
        "htmlFor",
        "id",
        "value",
        "name",
        "type",
        "to",
        "href",
        "role",
        "key",
      ].includes(key)
    ) {
      nextProps[key] = t(value, language);
    }
  }
  for (const attribute of translatedAttributes) {
    if (typeof props[attribute] === "string")
      nextProps[attribute] = t(props[attribute] as string, language);
  }
  if (props.children !== undefined)
    nextProps.children = localizeNode(props.children as ReactNode, language);
  return Object.keys(nextProps).length ? cloneElement(node, nextProps) : node;
}

export function Localized({ children }: { children: ReactNode }) {
  const { language } = useLanguage();
  return <>{localizeNode(children, language)}</>;
}
