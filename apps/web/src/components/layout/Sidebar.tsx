import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Ticket,
  Users,
  Settings,
  ShieldAlert,
  BarChart3,
  FileText,
  Clock,
  Menu,
  X,
  LogOut as Logout,
  BookOpen,
  ShieldCheck,
  Sun,
  Moon,
  MessageCircle,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { NotificationBell } from "../incidents/NotificationBell";

const navItems = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Incidents", href: "/incidents", icon: Ticket },
  { name: "AI Chatbot", href: "/chatbot", icon: MessageCircle },
  { name: "Service Catalog", href: "/catalog", icon: FileText },
  { name: "Knowledge Base", href: "/kb", icon: BookOpen },
  { name: "Analytics", href: "/analytics", icon: BarChart3 },
  { name: "Problems", href: "/problems", icon: ShieldAlert },
  { name: "Changes", href: "/changes", icon: Clock },
  { name: "Notifications", href: "/notifications", icon: MessageCircle },
  { name: "Settings", href: "/settings", icon: Settings },
];

const roleMenuItems = {
  admin: [
    { name: "Users", href: "/admin/users", icon: Users },
    { name: "Roles", href: "/admin/roles", icon: ShieldCheck },
  ],
  manager: [
    { name: "SLA Policies", href: "/admin/sla", icon: ShieldAlert },
    { name: "Catalog", href: "/admin/catalog", icon: FileText },
  ],
};

export function Sidebar({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const userRoles = user?.roles ?? [];
  const isAdmin = userRoles.includes("admin");
  const isManager = userRoles.includes("manager");

  const adminItems = isAdmin ? roleMenuItems.admin : [];
  const managerItems = isManager ? roleMenuItems.manager : [];

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-50 h-full w-64 bg-white border-r border-gray-200 transform transition-transform duration-300",
        isOpen ? "translate-x-0" : "-translate-x-full",
      )}
    >
      <div className="flex items-center justify-between h-12 px-4">
        <span className="font-bold text-xl tracking-tight text-blue-700">
          ITSM
        </span>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="mt-4 space-y-1 px-3" aria-label="Main navigation">
        {navItems.map((item) => {
          const isActive = location.pathname === item.href;
          return (
            <Link
              key={item.name}
              to={item.href}
              className={cn(
                "flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-blue-50 text-blue-600"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900",
              )}
              aria-current={isActive ? "page" : undefined}
            >
              <item.icon className="mr-3 h-4 w-5" aria-hidden="true" />
              <span className="sr-only sm:sr-only">{item.name}</span>
              {item.name}
            </Link>
          );
        })}
        {[...adminItems, ...managerItems].map((item) => {
          const isActive = location.pathname === item.href;
          return (
            <Link
              key={item.name}
              to={item.href}
              className={cn(
                "flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-blue-50 text-blue-600"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900",
              )}
              aria-current={isActive ? "page" : undefined}
            >
              <item.icon className="mr-3 h-4 w-5" aria-hidden="true" />
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-100">
        <Button
          variant="destructive"
          size="sm"
          onClick={() => navigate("/login")}
          className="w-full"
        >
          <Logout className="mr-2 h-4 w-5" />
          Sign out
        </Button>
      </div>
    </aside>
  );
}

export function Navbar({
  setIsSidebarOpen,
  isDark,
  toggleDarkMode,
}: {
  setIsSidebarOpen: (v: boolean) => void;
  isDark: boolean;
  toggleDarkMode: () => void;
}) {
  return (
    <nav className="sticky top-0 z-40 flex h-12 items-center justify-between px-4 border-b border-gray-200 bg-white dark:bg-gray-800 dark:border-gray-700">
      <div className="flex items-center gap-4">
        <button
          onClick={() => setIsSidebarOpen(true)}
          className="text-gray-400 hover:text-gray-600 md:hidden dark:text-gray-400"
          aria-label="Toggle navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <span className="font-semibold text-gray-700 hidden md:block dark:text-gray-300">
          ITSM Platform
        </span>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={toggleDarkMode}
          className="p-2 rounded-md text-gray-400 hover:text-gray-600 dark:text-gray-400 dark:hover:text-blue-400 transition-colors"
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        >
          {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
        <NotificationBell />
        <span className="hidden sm:block text-sm text-gray-600 dark:text-gray-400">
          Welcome back
        </span>
        <div className="flex items-center gap-2 pl-2 border-l border-gray-200 dark:border-gray-700">
          <span className="hidden sm:block text-sm font-medium text-gray-900 dark:text-gray-100">
            Jordan Reyes
          </span>
          <div className="h-8 w-8 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-blue-700 dark:text-blue-400 font-medium text-sm">
            JR
          </div>
        </div>
      </div>
    </nav>
  );
}
