import { Button } from "./components/motion/button/base"
import { Calendar, Home, Mail, Music, Settings, Sparkles } from "lucide-react";
import { useState } from "react";
import { Dock, DockItem, DockSeparator } from "@/components/motion/dock";
export function App() {
  return (
    <div className="flex min-h-svh p-6">
      <div className="flex max-w-md min-w-0 flex-col gap-4 text-sm leading-loose">
        <Button>Hello</Button>
      </div>
    </div>
  )
}




export function DockPreview() {
  const [active, setActive] = useState("home");
  const items = [
    { id: "home", icon: Home, label: "Home" },
    { id: "mail", icon: Mail, label: "Mail" },
    { id: "calendar", icon: Calendar, label: "Calendar" },
    { id: "music", icon: Music, label: "Music" },
    { id: "discover", icon: Sparkles, label: "Discover" },
  ];

  return (
    <div className="flex w-full justify-center">
      <Dock>
        {items.map(({ id, icon: Icon, label }) => (
          <DockItem
            key={id}
            aria-label={label}
            active={active === id}
            onClick={() => setActive(id)}
          >
            <Icon className="h-5 w-5" />
          </DockItem>
        ))}
        <DockSeparator />
        <DockItem
          aria-label="Settings"
          active={active === "settings"}
          onClick={() => setActive("settings")}
        >
          <Settings className="h-5 w-5" />
        </DockItem>

      </Dock>
    </div>
  );
}


export default App
