"use client";
import { Moon, Sun } from "lucide-react";
import { Button } from "./components/ui/button";
import { useTheme } from "./theme";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return <ThemeButton theme={theme} onChange={setTheme} />;
}
export function ThemeButton({
  theme,
  onChange,
  disabled,
}: {
  theme: "dark" | "light";
  onChange: (theme: "dark" | "light") => void;
  disabled?: boolean;
}) {
  const label =
    theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
  return (
    <Button
      variant="ghost"
      size="icon"
      disabled={disabled}
      onClick={() => onChange(theme === "dark" ? "light" : "dark")}
      aria-label={label}
      title={label}
      aria-pressed={theme === "dark"}
    >
      {theme === "dark" ? (
        <Sun aria-hidden="true" />
      ) : (
        <Moon aria-hidden="true" />
      )}
    </Button>
  );
}
