import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Home, Calendar, Users, RefreshCw, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/panel", icon: Home, label: "Panel" },
  { href: "/jornadas", icon: Calendar, label: "Jornadas" },
  { href: "/agenda", icon: Clock, label: "Agenda" },
  { href: "/reagendar", icon: RefreshCw, label: "Reagendar" },
  { href: "/clientas", icon: Users, label: "Clientas" },
];

export function AppLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="flex h-[100dvh] w-full bg-background overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col bg-card border-r border-border shadow-sm">
        <div className="p-6">
          <h1 className="text-2xl font-semibold text-primary">DepiControl</h1>
          <p className="text-sm text-muted-foreground">Tu centro de belleza</p>
        </div>
        <nav className="flex-1 px-4 space-y-2">
          {NAV_ITEMS.map((item) => {
            const isActive = location === item.href || (location === "/" && item.href === "/panel");
            return (
              <Link key={item.href} href={item.href} className="block">
                <div
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200",
                    isActive 
                      ? "bg-primary text-primary-foreground shadow-sm" 
                      : "text-foreground hover:bg-secondary hover:text-secondary-foreground"
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="font-medium">{item.label}</span>
                </div>
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col h-full relative overflow-y-auto overflow-x-hidden pb-[80px] md:pb-0">
        <div className="md:hidden p-4 border-b border-border bg-card/80 backdrop-blur-md sticky top-0 z-10">
           <h1 className="text-xl font-semibold text-primary">DepiControl</h1>
        </div>
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-[80px] bg-card border-t border-border flex items-center justify-around px-2 pb-safe z-50 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        {NAV_ITEMS.map((item) => {
          const isActive = location === item.href || (location === "/" && item.href === "/panel");
          return (
            <Link key={item.href} href={item.href} className="flex-1">
              <div
                className={cn(
                  "flex flex-col items-center justify-center gap-1 w-full py-2 transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <item.icon className={cn("w-6 h-6", isActive && "fill-primary/20")} strokeWidth={isActive ? 2.5 : 2} />
                <span className="text-[10px] font-medium">{item.label}</span>
              </div>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
